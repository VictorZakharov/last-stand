// lab behind --isolate. Charge the entire callback (including after-draw work), never
// the sum of nested timers. Draw the actual scene on every sampled game frame.
import type { Lab, Report } from './lab';
import { ownerName } from '../../../src/engine/slowMeshes';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { LampShadows } from '../../../src/engine/lampShadows';
import { StillMaps } from '../../../src/engine/stillMaps';
import { kitSent, nodesFollowed } from '../../../src/ui/kit/kitCounts';
import { overFrame, render, updateCamera } from '../../../src/core/renderer';
import { perfClock } from '../../../src/core/perfClock';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { closeHall, focusedSpare, hallFocus, hallHeroes, hallOpen, hallSlots } from '../../../src/game/hall';
import { lastFrameMs, lastFrameParts } from '../../../src/perf/frameParts';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';
import { panelsOpen } from '../../../src/ui/menus';
import { openHall } from './hallMoves';
import { timeCalls } from './timing';
import { callbacks, LIMIT, threadMark } from './callbacks';
import { workerFrames } from './workerFrames';

const AFTER = 24;
const BAG = 13;
const now = () => window.__labClock.realNow();
const ms = (v: number) => v.toFixed(1);

async function refresh(): Promise<void> {
  window.__labClock.flow(true);
  try { await window.__labClock.realFrame(); }
  finally { window.__labClock.flow(false); }
}

async function focus(lab: Lab, index: number): Promise<void> {
  if (!await openHall(lab)) throw new Error('handoff: could not open the hall');
  if (hallFocus() !== index) await lab.step(1, () => ({ keys: [String(index + 1)] }));
  await lab.step(60);
  if (hallFocus() !== index || !hallSlots()[index]?.playable || !G.arena.hallShown || !heroSelectOpen()) {
    throw new Error('handoff: focus did not settle on ' + CLASS_IDS[index]);
  }
}

/** Diagnostic only. Leave the selection UI in place. Isolate the actual scene cut and
 *  camera, including the first village draw, with no profile, HUD or simulation work. */
function sceneOnly(): string {
  const panels = overFrame.panels, labels = overFrame.labels;
  const bridge = RUST.bridge!;
  const stats = bridge.stats;
  let calls = 0;
  const draw = bridge.draw;
  bridge.draw = function (...args) {
    calls++;
    return draw.apply(this, args);
  };
  overFrame.panels = overFrame.labels = () => {};
  try {
    const start = now();
    closeHall();
    updateCamera(0, G.player.pos, G.player.model.height, G.player.obj.position.y);
    const cut = now();
    render();
    const end = now();
    if (calls !== 1 || G.arena.hallShown || !heroSelectOpen()) throw new Error('handoff: scene isolation failed');
    return `scene only (partial, outside gate): ${ms(end - start)} ms, cut ${ms(cut - start)}, `
      + `draw ${ms(end - cut)}, prepare/write/submit `
      + [stats.placeMs, stats.walkMs, stats.engineMs].map(ms).join('/');
  } finally {
    bridge.draw = draw;
    overFrame.panels = panels;
    overFrame.labels = labels;
    closeHeroSelect();
  }
}

/** Measure each real exit and the next 24 callbacks, then draw only the scene for comparison. */
export async function handoff(lab: Lab, strict: boolean, canary: boolean, threads: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  const clock = perfClock.now, drawing = lab.drawing;
  const bridge = RUST.bridge!;
  const first = G.player.cls.id;
  const own = CLASS_IDS.indexOf(first), other = CLASS_IDS.findIndex(id => id !== first);
  const select = StillMaps.prototype.select;
  const changes: string[] = [];
  StillMaps.prototype.select = function (requests, capacity) {
    const selected = select.call(this, requests, capacity);
    changes.push(selected.map(map => {
      const light = map.light as { id: number };
      return `${light.id}@${map.slot} ${map.pending ? 'bake' : 'kept'} ${map.reach}m ${map.key}`;
    }).join(', ') || 'none');
    return selected;
  };
  try {
    for (const mode of ['Back', 'same', 'switch', 'scene'] as const) {
      const index = mode === 'switch' ? other : CLASS_IDS.indexOf(G.player.cls.id);
      await focus(lab, index);
      lab.drawing = true;
      perfClock.now = now;
      await lab.step(2);
      await refresh();
      if (mode === 'scene') {
        lines.push(sceneOnly());
        break;
      }
      const want = CLASS_IDS[mode === 'switch' ? other : own];
      const row = hallHeroes().map(h => h.player.obj);
      const outgoing = G.player;
      if (bridge.stage.seen(outgoing.obj) || row.length !== CLASS_IDS.length) {
        throw new Error('handoff: outgoing player visible or incomplete row');
      }
      const frames: number[] = [];
      const worker = workerFrames();
      if (worker) await worker.ready();
      const place = timeCalls(bridge.stage, 'place'), records = timeCalls(bridge.draws, 'frame');
      const lamps = timeCalls(LampShadows.prototype, 'keepOwn'), faces = timeCalls(LampShadows.prototype, 'step');
      const handle = bridge.handle;
      const add = handle.draw_on_node, drop = handle.drop_node_drawn;
      const target = mode === 'switch' ? focusedSpare() : outgoing;
      const rung = target?.heroAsOne.drawnAsOne ? target.heroAsOne.rungNow : 'unprepared';
      // Keep the original resource identities, then name replacements after the timed callback.
      const before = target?.heroAsOne.slotsDrawn() ?? [];
      // A/B also runs on revisions without the in-place draw operation.
      const replace = handle.set_node_drawn_mesh;
      let retargets = 0;
      // An A/B baseline may predate mesh replacement.
      if (replace) handle.set_node_drawn_mesh = function (...args) {
        retargets++;
        return replace.apply(this, args);
      };
      const written: number[] = [];
      const activate = target && timeCalls(target, 'unstowed');
      const sync = target && timeCalls(target.heroAsOne, 'sync');
      const levels = target && timeCalls(target.farDetail, 'update');
      let adds = 0, drops = 0, heroAdds = 0;
      handle.draw_on_node = function (...args) {
        adds++;
        written.push(args[0]);
        if (args[0] === G.player.obj.engineId) heroAdds++;
        return add.apply(this, args);
      };
      handle.drop_node_drawn = function (...args) {
        drops++;
        return drop.apply(this, args);
      };
      try {
        for (let i = 0; i <= AFTER; i++) {
          if (i) await refresh();
          const keys = !i ? [mode === 'Back' ? 'e' : 'enter'] : i === BAG || i === BAG + 4 ? ['i'] : [];
          const sent = kitSent(), followed = nodesFollowed();
          worker?.begin(!!keys.length, threads ? mode + '+' + i : '');
          if (threads) threadMark(mode + '+' + i, 'start');
          // The promise may resolve after the bitmap. Close the step before the lab yields.
          await lab.step(1, () => ({ keys }), threads ? () => threadMark(mode + '+' + i, 'end') : undefined);
          if (worker) await worker.end();
          const elapsed = lastFrameMs(), parts = lastFrameParts();
          if (!i && (!bridge.stage.seen(G.player.obj) || !G.player.heroAsOne.merged
            || row.some(root => root.parent && bridge.stage.seen(root))
            || (G.player === outgoing) !== (mode !== 'switch'))) {
            throw new Error(`handoff: wrong first-frame roots on ${mode}`);
          }
          if (!parts.some(p => p.name === 'render: drawn (Rust)') || !(elapsed > 0)
            || hallOpen() || heroSelectOpen() || G.arena.hallShown || G.player.cls.id !== want
            || !!panelsOpen() !== (i >= BAG && i < BAG + 4)) throw new Error(`handoff: invalid ${mode} +${i}`);
          const cost = (part: string) => parts.find(p => p.name === part)?.ms ?? 0;
          const ui = parts.filter(p => p.name.startsWith('render:') && !p.name.includes('drawn'))
            .reduce((s, p) => s + p.ms, 0);
          const s = bridge.stats;
          const locals = place.lap(), writes = records.lap();
          const still = lamps.lap(), shadow = faces.lap();
          frames.push(elapsed);
          if (i === 0 || keys.length || elapsed >= LIMIT) {
            lines.push(`${mode} +${i} ${ms(elapsed)} ms: input/update/UI/draw `
              + [cost('input and view'), cost('update'), ui, cost('render: drawn (Rust)')].map(ms).join('/')
              + `, prepare/write/submit ${[s.placeMs, s.walkMs, s.engineMs].map(ms).join('/')}, `
              + `stage ${ms(locals)} (${bridge.stage.count.written}), records ${ms(writes)} (+${adds}/-${drops}), `
              + `lamps ${ms(still)}/${ms(shadow)}, panels ${nodesFollowed() - followed}/${kitSent() - sent}, `
              + `after draw ${ms(cost('lobby loading'))}`);
          }
          if (!i) {
            lines.push(`  ${mode} ${G.player.cls.id} merged records written ${heroAdds}, `
              + `rung ${target === G.player ? rung : 'unprepared'} to ${G.player.heroAsOne.rungNow}, `
              + `new meshes ${s.newMeshes}, moved ${s.movedMeshes}`);
            const after = G.player.heroAsOne.slotsDrawn();
            const changed = after.filter((slot, n) => slot.drawn !== before[n]?.drawn);
            lines.push(`  ${mode} ${changed.length}/${after.length} body slots changed geometry, `
              + `${changed.filter(slot => slot.whole === slot.drawn).length} returned to the original mesh`);
            lines.push('  retained draws with a new mesh ' + retargets);
            const names = new Map<string, number>();
            for (const id of written) {
              const name = ownerName(bridge.stage.nodeOf(id) ?? undefined) || '(unnamed)';
              names.set(name, (names.get(name) ?? 0) + 1);
            }
            const top = [...names].sort((a, b) => b[1] - a[1]).slice(0, 6);
            lines.push(`  ${mode} activation/merge/detail ms `
              + [activate, sync, levels].map(timer => ms(timer?.lap() ?? 0)).join('/')
              + ', writes ' + top.map(([name, n]) => name + ' ×' + n).join(', '));
          }
          adds = drops = 0;
        }
      } finally {
        if (replace) handle.set_node_drawn_mesh = replace;
        activate?.stop();
        sync?.stop();
        levels?.stop();
        worker?.stop();
        handle.draw_on_node = add;
        handle.drop_node_drawn = drop;
        place.stop();
        records.stop();
        lamps.stop();
        faces.stop();
      }
      const report = callbacks(mode, frames, strict, problems);
      if (worker) lines.push(...worker.report(mode, strict, problems));
      lines.push(report, '  all ms: ' + frames.map(ms).join(' '));
      if (canary) {
        const faults: string[] = [];
        callbacks(mode, [1, 1, LIMIT], true, faults);
        if (!faults.length) problems.push('missed a 20 ms callback after the choice');
        else lines.push('canary: caught 20 ms after the choice');
      }
      perfClock.now = clock;
      lab.drawing = drawing;
      await lab.step(90);
    }
    lines.push('Static light transitions (light@slot, range, place/props/family/merged)', ...changes);
    return { text: lines.join('\n'), problems, counts: { measured: (AFTER + 1) * 3 } };
  } finally {
    StillMaps.prototype.select = select;
    perfClock.now = clock;
    lab.drawing = drawing;
  }
}

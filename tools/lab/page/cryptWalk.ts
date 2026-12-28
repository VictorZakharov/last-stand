// A performance report ended on the Crypt road. Replay the endpoint by the game's own path, from the same
// position before and after the background build. Keep the real pacing of the warm-up between frames.
import { G } from '../../../src/state';
import { RUST, rustSceneSize } from '../../../src/engine';
import { cameraYaw, cameraZoom, faceCamera, setZoom, viewMode } from '../../../src/core/renderer';
import { qualityLevel } from '../../../src/core/quality';
import { PORTAL_AT, PORTAL_NEAR, portalPlace, START_SPOTS, type StartSpot } from '../../../src/data/village';
import { behindFrame, buildingBehind, priorityWork, queuedBehind } from '../../../src/game/behind';
import { daisBuilding } from '../../../src/game/hall';
import { fightWork } from '../../../src/game/fightAhead';
import { behindWork } from '../../../src/game/warmup';
import { goTo } from '../../../src/game/village';
import { isWarming } from '../../../src/game/warm';
import { lastFrameMs, lastFrameParts } from '../../../src/perf/frameParts';
import { callbacks, threadMark } from './callbacks';
import { workerFrames } from './workerFrames';
import { delivery } from '../../../src/engine/pkg/runtime/delivery';
import { lastPerfFrame, observePerfHud, perfClock } from '../../../src/ui/perfHud';
import { detailOnPage, type Lab } from './lab';
import { quantile } from './lobbyFrames';
import type { LobbyStarted } from './lobbyStart';

const END = { x: 22.1, z: -16.1 };
const ZOOM = 0.45;
const MAX_WALK = 800;
const MAX_WAIT = 4500;
const QUIET = 60;
const near = 'fight in the crypt near';
const built = 'fight in the crypt built ahead';
const skills = 'other heroes skills submitted';
const forest = 'fight in the forest near';
const portal = portalPlace('crypt');
const distance = (): number => Math.hypot(G.player.pos.x - portal.x, G.player.pos.z - portal.z);
const marked = (name: string): boolean => performance.getEntriesByName(name).length > 0;
const reached = (): boolean => Math.hypot(G.player.pos.x - END.x, G.player.pos.z - END.z) < 0.65;
const clock = (): number => window.__labClock.realNow();

/** The engine's three CPU spans are inside render. The post-draw queue is charged to update. */
async function read(lab: Lab, label?: string) {
  behindFrame.ms = 0;
  behindFrame.pieces = 0;
  behindFrame.slowest = '';
  behindFrame.longest = 0;
  let priority = 0, slowest = '', peak = 0;
  priorityWork.read = (key, piece, ms) => {
    priority += ms;
    if (ms > peak) {
      slowest = `${key} #${piece}`;
      peak = ms;
    }
  };
  if (label) threadMark(label, 'start');
  // End in the synchronous measure callback. Every 30th WebGL step yields
  // to the browser before resolving and can already accept this bitmap.
  await lab.step(1, undefined, label ? () => threadMark(label, 'end') : undefined);
  priorityWork.read = null;
  const timing = lastPerfFrame();
  const stats = RUST.bridge!.stats;
  const longest = lastFrameParts().reduce((a, b) => a.ms > b.ms ? a : b);
  const row = {
    frame: lastFrameMs(), longest, stages: timing?.stages,
    update: timing?.upd ?? 0, render: timing?.rnd ?? 0, player: timing?.stages.player ?? 0,
    arena: timing?.stages.arena ?? 0, village: timing?.stages.village ?? 0,
    place: stats.placeMs, write: stats.walkMs, engine: stats.engineMs, draws: stats.draws + stats.shadowDraws,
    queue: behindFrame.ms, piece: behindFrame.slowest, warming: isWarming(), close: distance() < PORTAL_NEAR,
    pieceMs: behindFrame.longest, priority, slowest, peak,
    built: marked(built), steps: behindFrame.pieces, slices: behindWork.slices.splice(0),
  };
  // Let the timers, worker replies and WebGL queries run. Don't include a browser refresh in CPU time.
  window.__labClock.flow(true);
  try {
    await window.__labClock.realFrame();
  } finally {
    window.__labClock.flow(false);
  }
  return row;
}

type Row = Awaited<ReturnType<typeof read>>;

function summary(label: string, rows: Row[]): string {
  if (!rows.length) return `${label}: no frames`;
  const keys = [
    'update', 'player', 'arena', 'village', 'render', 'place', 'write', 'engine', 'draws', 'queue', 'priority',
  ] as const;
  const means = keys.map(key =>
    `${key} ${(rows.reduce((total, r) => total + r[key], 0) / rows.length).toFixed(2)}`);
  const p95 = quantile(rows.map(r => r.render), 0.95);
  const frames = rows.map(r => r.frame);
  const worst = rows.reduce((a, b) => a.frame > b.frame ? a : b);
  const over = frames.filter(ms => ms >= 20).length;
  const outliers = rows.filter(r => r.frame >= 20).sort((a, b) => b.frame - a.frame).slice(0, 6);
  const details = label.startsWith('  ') ? [] : outliers.map(r => {
    const stages = Object.entries(r.stages ?? {}).filter(([, ms]) => ms >= 3)
      .map(([key, ms]) => `${key} ${ms.toFixed(1)}`).join(', ');
    return `    #${rows.indexOf(r) + 1} ${r.frame.toFixed(1)}${r.warming ? ' warming' : ''} `
      + `(${r.longest.name} ${r.longest.ms.toFixed(1)}, place/write/engine `
      + [r.place, r.write, r.engine].map(ms => ms.toFixed(1)).join('/')
      + (stages ? ', ' + stages : '') + (r.piece ? `, ${r.piece} ${r.pieceMs.toFixed(1)}` : '')
      + (r.slowest ? `, priority ${r.priority.toFixed(1)} incl. ${r.slowest} ${r.peak.toFixed(1)}` : '') + ')';
  });
  const peak = rows.reduce((a, b) => a.queue > b.queue ? a : b);
  const slices = rows.flatMap(r => r.slices).sort((a, b) => b.ms - a.ms);
  const peaks = slices.map(s => `${s.part} ${s.ms.toFixed(2)}`);
  // Keep the duration of the individual piece separate from its whole frame's queue time.
  const spares = new Map<string, Row>();
  for (const row of rows) {
    const spare = /^(spare \w+)'s piece/.exec(row.piece)?.[1];
    if (spare && (spares.get(spare)?.pieceMs ?? -1) < row.pieceMs) spares.set(spare, row);
  }
  const parts = [...spares.values()].map(r => `${r.piece} ${r.pieceMs.toFixed(2)}`);
  return `${label} (${rows.length}): ${means.join(', ')}, render p95 ${p95.toFixed(2)}, `
    + `peak queue ${peak.queue.toFixed(2)} (${peak.piece || 'none'}), warming ${rows.filter(r => r.warming).length}`
    + `, ${rows.reduce((sum, r) => sum + r.steps, 0)} queue steps`
    + `\n  callback elapsed (ms): p95 ${quantile(frames, 0.95).toFixed(2)}, p99 ${quantile(frames, 0.99).toFixed(2)}, `
    + `${over}/${rows.length} >=20, peak ${worst.frame.toFixed(2)} at #${rows.indexOf(worst) + 1} `
    + `(${worst.longest.name} ${worst.longest.ms.toFixed(2)}, queue ${worst.queue.toFixed(2)} `
    + `${worst.piece || 'idle'}, engine ${worst.engine.toFixed(2)})`
    + (details.length ? '\n' + details.join('\n') : '')
    + (parts.length ? `\n  longest spare steps among frame peaks (ms): ${parts.join(', ')}` : '')
    + (peaks.length ? `\n  ${peaks.length} skill builds, peak step per skill (ms): ${peaks.join(', ')}` : '');
}

function reportWalk(label: string, rows: Row[]): string[] {
  return [summary(label, rows), summary('  outside', rows.filter(r => !r.close)),
    summary('  within preparation range', rows.filter(r => r.close))];
}

function place({ at: [x, z], facing }: StartSpot): void {
  G.player.walkTo = null;
  G.player.place(G.player.pos.clone().set(x, 0, z), facing);
  faceCamera(facing);
}

/** The campfire is in range even at rest. Only a walk towards the Thornwood should start its build. */
async function campfire(step: () => Promise<Row>): Promise<void> {
  const gate = portalPlace('forest');
  place(START_SPOTS[1]);
  const range = (): number => Math.hypot(gate.x - G.player.pos.x, gate.z - G.player.pos.z);
  const start = range();
  if (start >= PORTAL_NEAR || start <= PORTAL_AT) throw new Error('lab: campfire no longer in preparation range');
  for (let i = 0; i < 10; i++) await step();
  if (marked(forest)) throw new Error('lab: Thornwood started at rest or on the way to the Crypt');
  goTo(0, 0);
  for (let i = 0; i < 15; i++) await step();
  if (range() <= start || marked(forest)) {
    throw new Error('lab: expected to leave the campfire without preparing Thornwood');
  }
  place(START_SPOTS[1]);
  goTo(gate.x, gate.z);
  for (let i = 0; i < 60 && !marked(forest); i++) await step();
  if (!marked(forest) || range() >= start || range() <= PORTAL_AT) {
    throw new Error('lab: missed the Thornwood approach');
  }
}

/** Always leave from the fountain, looking north, whichever spawn the game chose. */
async function atFountain(step: () => Promise<Row>, frames: number): Promise<Row[]> {
  place(START_SPOTS[0]);
  setZoom(ZOOM);
  const rows: Row[] = [];
  for (let i = 0; i < frames; i++) rows.push(await step());
  if (viewMode() !== 'top' || Math.abs(cameraZoom() - ZOOM) > 0.01 || Math.abs(Math.sin(cameraYaw() / 2)) > 0.01) {
    throw new Error('lab: wrong view, zoom or camera angle');
  }
  if (distance() < PORTAL_NEAR || reached()) throw new Error('lab: already within Crypt preparation range');
  return rows;
}

/** A real approach using walkTo. The canary never starts walking. */
async function walk(step: () => Promise<Row>, canary: boolean): Promise<Row[]> {
  if (!canary) {
    delivery.input?.();
    goTo(END.x, END.z);
  }
  const rows: Row[] = [];
  for (let i = 0; i < (canary ? 30 : MAX_WALK) && !reached(); i++) rows.push(await step());
  return rows;
}

/** A return's first and repeat approaches with the browser's clock running during the game's paced warm-ups. */
export async function cryptWalk(lab: Lab, canary: boolean, strict: boolean, threads: boolean): Promise<LobbyStarted> {
  const times: number[] = [];
  const worker = workerFrames();
  const step = async () => {
    const label = threads ? '#' + (times.length + 1) : undefined;
    worker?.begin(false, label);
    const row = await read(lab, label);
    if (worker) await worker.end();
    times.push(row.frame);
    return row;
  };
  const drawing = lab.drawing, now = perfClock.now;
  const lines: string[] = [];
  const problems: string[] = [];
  const turns: { part: string; step: number; ms: number }[] = [];
  fightWork.read = (part, step, ms) => turns.push({ part, step, ms });
  behindWork.observe = true;
  lab.drawing = true;
  perfClock.now = clock;
  observePerfHud(true);
  detailOnPage(false);
  try {
    if (worker) await worker.ready();
    const idle = await atFountain(step, canary ? 90 : 360);
    const { width, height } = rustSceneSize();
    lines.push(`${RUST.backend} ${qualityLevel()} ${width}x${height} ${G.player.cls.id}, `
      + `zoom ${cameraZoom().toFixed(2)}`);
    if (marked(near)) throw new Error('lab: the Crypt was already approached before the walk');
    lines.push(summary('at the fountain', idle));
    const first = await walk(step, canary);
    const arrived = reached() && marked(near) && first.some(r => !r.close) && first.some(r => r.close);
    if (canary) {
      if (arrived) problems.push('canary missed the stationary hero');
      lines.push(`stationary canary ${problems.length ? 'missed' : 'caught'}`);
    } else if (!arrived) {
      problems.push(`no approach at ${G.player.pos.x},${G.player.pos.z}, near ${marked(near)}`);
    } else {
      lines.push(...reportWalk('first walk', first));
      const wait: Row[] = [];
      let quiet = 0;
      while (wait.length < MAX_WAIT && quiet < QUIET) {
        wait.push(await step());
        quiet = marked(built) && marked(skills) && !isWarming() && !buildingBehind() && !daisBuilding() ? quiet + 1 : 0;
      }
      const ahead = wait.filter(r => !r.built);
      if (ahead.length) lines.push(summary('until Crypt built', ahead));
      const slow = turns.sort((a, b) => b.ms - a.ms);
      if (!slow.some(t => t.part === 'crypt') || !slow.some(t => t.part !== 'crypt')) {
        problems.push('missing arena or foe build');
      }
      const worst = slow.slice(0, 14).map(t => `${t.part} ${t.step} ${t.ms.toFixed(2)}`);
      lines.push(`  slowest fight steps (ms): ${worst.join(', ')}`);
      lines.push(summary('remaining work', wait.filter(r => r.built)));
      if (quiet < QUIET) {
        const jobs = queuedBehind().join(', ');
        problems.push(`still preparing: built ${marked(built)}, skills ${marked(skills)}, ${jobs}`);
      } else {
        await atFountain(step, 90);
        const again = await walk(step, false);
        if (!reached() || !again.some(r => !r.close) || !again.some(r => r.close)) {
          problems.push('repeat walk did not reach the same spot');
        } else lines.push(...reportWalk('repeat walk', again));
        if (!first.some(r => r.render > 0) || !again.some(r => r.engine > 0)) problems.push('missing CPU timings');
      }
    }
    await campfire(step);
    lines.push(callbacks('entire route', times, strict, problems));
    if (worker) lines.push(...worker.report('entire route', strict, problems));
    lines.push('Thornwood stayed cold until approached from the campfire');
  } finally {
    worker?.stop();
    fightWork.read = null;
    priorityWork.read = null;
    behindWork.observe = false;
    behindWork.slices.length = 0;
    lab.drawing = drawing;
    perfClock.now = now;
    observePerfHud(false);
    detailOnPage(true);
  }
  return { text: lines.join('\n'), problems, counts: { measured: times.length }, slow: '' };
}

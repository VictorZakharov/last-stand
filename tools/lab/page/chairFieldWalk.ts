// `lab chairfield`'s walks and probes in the chair field's room (data/houses/chairs.ts): the hero walked from where he
// arrives into the field on his own feet, W held, the game's own movement deciding where he stops; the camera wheeled
// in and out among the chairs; and the game's frame on the page's thread with the field and without it.
import { putAway } from '../../../src/perf/consent';
import type { Lab, Pictured } from './lab';
import { chairFieldState } from '../../../src/engine/chairField';
import { render } from '../../../src/core/renderer';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { ARRIVE, CHAIR_FIELD, FIELD_HALF } from '../../../src/data/houses/chairs';
import { CHAIR_SOLID, CORE } from '../../../src/game/chairFieldChairs';

/** the first row's z (m): reached, he walked into the field */
export const FIRST_ROW = -FIELD_HALF;
/** where he stands among the first rows (m) */
const AMONG: [number, number] = [ARRIVE.x, FIRST_ROW + 2.2];
/** the most frames walked */
const MOST_FRAMES = 1200;

/** Targets reached and frames spent walking the chair field. */
export interface Walked { reached: number; frames: number; by: string }

/** The hero walked from where he arrives with `key` held (w: into the field, s: away), till he's past
 *  `until` (m, along z) or stopped: how far along z he got. */
export async function walkFrom(lab: Lab, key: 'w' | 's', until: number): Promise<Walked> {
  await viewAs(lab, 'third');
  await stand(lab, [ARRIVE.x, ARRIVE.z], 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  const way = key === 'w' ? 1 : -1;
  let still = 0, last = G.player.pos.z, frames = 0, reached = last;
  for (; frames < MOST_FRAMES && reached * way < until * way; frames++) {
    await lab.step(1, () => ({ keys: [key] }));
    faceCamera(0);
    reached = way > 0 ? Math.max(reached, G.player.pos.z) : Math.min(reached, G.player.pos.z);
    still = Math.abs(G.player.pos.z - last) < 0.002 ? still + 1 : 0;
    last = G.player.pos.z;
    if (still > 60) break;
  }
  return { reached, frames, by: whatStops() };
}

/** W held straight at a chair of the first row from in front of it: how near its middle he came (m), and the
 *  problem when he walked into it. `canary` takes the chairs' circles away. */
export async function intoAChair(lab: Lab, canary: boolean): Promise<{ line: string; problem: string | null }> {
  const chair = { x: CHAIR_FIELD.spacing / 2, z: FIRST_ROW };
  CHAIR_SOLID.on = !canary;
  try {
    await stand(lab, [chair.x, chair.z - 1.5], 0);
    faceCamera(0);
    settleCamera(G.player.pos);
    let nearest = Infinity;
    for (let i = 0; i < 120; i++) {
      await lab.step(1, () => ({ keys: ['w'] }));
      faceCamera(0);
      nearest = Math.min(nearest, Math.hypot(G.player.pos.x - chair.x, G.player.pos.z - chair.z));
    }
    // (a frame's step may take him a few centimetres into the circle before it pushes him out: held to the chair's
    // own half depth past its circle at the nearest, and clear of the circle where he ends)
    const least = CORE.r + G.player.radius - 0.02;
    const ends = Math.hypot(G.player.pos.x - chair.x, G.player.pos.z - chair.z);
    const into = nearest < CORE.r + 0.35 || ends < least;
    return {
      line: `  W held at a chair of the first row: ${nearest.toFixed(2)} m from its middle at the nearest, he ends at `
        + `z ${G.player.pos.z.toFixed(2)} (its circle ${CORE.r} m and his ${G.player.radius})`,
      problem: into ? `walked into a chair: ${nearest.toFixed(2)} m from its middle at the nearest, ${ends.toFixed(2)} `
        + `where he ends (${least.toFixed(2)} at least)` : null,
    };
  } finally {
    CHAIR_SOLID.on = true;
  }
}

/** What stands by him where he stopped: the wall's room ahead and what bounds it. */
function whatStops(): string {
  const { x, z } = G.player.pos;
  const room = G.arena.wall.roomOut(x, z, G.player.radius);
  const bound = G.arena.wall.boundAt(x, z);
  return `at (${x.toFixed(2)}, ${z.toFixed(2)}): the wall's room out ${room.toFixed(2)} m, bounded there by `
    + (bound ? `"${bound.name}" at ${bound.y.toFixed(1)} m up` : "the wall's face");
}

/** Him among the first rows, the camera wheeled in and out: each the cut's view as handed over and a picture. */
export async function zoomProbe(lab: Lab): Promise<{ lines: string[]; pictures: Pictured[] }> {
  await viewAs(lab, 'third');
  await stand(lab, AMONG, 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  const lines: string[] = [], pictures: Pictured[] = [];
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  for (const [name, wheel] of [['zoomed in', -1200], ['zoomed out', 2400]] as const) {
    for (let i = 0; i < 12; i++) await lab.wheel(middle, wheel / 12);
    await lab.step(90);
    render();
    const v = chairFieldState().view;
    const eye = [v[16], v[17], v[18]];
    const dist = Math.hypot(eye[0] - G.player.pos.x, eye[2] - (FIRST_ROW + 1.5));
    lines.push(`  ${name}: eye (${eye.map((n) => n.toFixed(2)).join(', ')}), `
      + `${dist.toFixed(1)} m to the row before him, `
      + `${v[19].toFixed(0)} pixels a metre at 1 m (height ${chairFieldState().height}, ${innerWidth}x${innerHeight} `
      + `at ${devicePixelRatio}), the most error ${v[20]} px`);
    putAway();
    pictures.push(await lab.screen(`chairs ${name}`));
  }
  return { lines, pictures };
}

/** The game's own frame on the page's thread (the perf overlay's "CPU": update and render), the hero standing among
 *  the chairs and where he arrives, the field shown and hidden in turns: trimmed means (ms) and the stages that
 *  differ most. */
export async function cpuProbe(lab: Lab): Promise<string[]> {
  const { observePerfHud, lastPerfFrame } = await import('../../../src/ui/perfHud');
  const { perfClock } = await import('../../../src/core/perfClock');
  const pageNow = perfClock.now;
  perfClock.now = () => window.__labClock.realNow();
  observePerfHud(true);
  const lines: string[] = [];
  // (the page's clock ticks in 0.1 ms: a median of its readings is a tick, a mean of the middle 80% isn't)
  const mean = (values: number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    const kept = sorted.slice(Math.floor(values.length / 10), Math.ceil(values.length * 0.9));
    return kept.reduce((sum, value) => sum + value, 0) / Math.max(kept.length, 1);
  };
  try {
    await viewAs(lab, 'third');
    const places = [['among the chairs', AMONG], ['where he arrives', [ARRIVE.x, ARRIVE.z]]] as const;
    for (const [name, at] of places) {
      await stand(lab, at, 0);
      faceCamera(0);
      settleCamera(G.player.pos);
      const sides = { on: { cpu: [] as number[], upd: [] as number[], rnd: [] as number[], cut: [] as number[] },
        off: { cpu: [] as number[], upd: [] as number[], rnd: [] as number[], cut: [] as number[] } };
      const stageSums = { on: {} as Record<string, number>, off: {} as Record<string, number> };
      for (let round = 0; round < 4; round++) {
        for (const side of ['off', 'on'] as const) {
          CHAIR_FIELD.shown = side === 'on';
          await lab.step(10);
          for (let frame = 0; frame < 40; frame++) {
            await lab.step(1);
            const last = lastPerfFrame();
            if (!last) continue;
            sides[side].cpu.push(last.cpu);
            sides[side].upd.push(last.upd);
            sides[side].rnd.push(last.rnd);
            sides[side].cut.push(side === 'on' ? chairFieldState().cutMs : 0);
            for (const [stage, ms] of Object.entries(last.stages)) {
              stageSums[side][stage] = (stageSums[side][stage] ?? 0) + ms / 160;
            }
          }
        }
      }
      CHAIR_FIELD.shown = true;
      const show = (side: 'on' | 'off'): string => `${mean(sides[side].cpu).toFixed(2)} `
        + `(update ${mean(sides[side].upd).toFixed(2)}, render ${mean(sides[side].rnd).toFixed(2)})`;
      const stages = Object.keys({ ...stageSums.on, ...stageSums.off })
        .map((stage) => [stage, (stageSums.on[stage] ?? 0) - (stageSums.off[stage] ?? 0)] as const)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4)
        .map(([stage, ms]) => `${stage} ${ms >= 0 ? '+' : ''}${ms.toFixed(2)}`).join(', ');
      lines.push(`  the game's frame on the page's thread ${name}: with the field ${show('on')} | `
        + `without ${show('off')} ms;`
        + ` the cut call ${mean(sides.on.cut).toFixed(2)} ms; stages most changed: ${stages || 'none timed'}`);
    }
  } finally {
    observePerfHud(false);
    perfClock.now = pageNow;
  }
  return lines;
}

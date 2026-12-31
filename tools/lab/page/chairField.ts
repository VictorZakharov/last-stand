// `lab chairfield`: the chair field's room (data/houses/chairs.ts, PR 1537's demonstration of Bulwark's virtual
// geometry), 10,000 copies of a 108,424-triangle chair cut on the GPU (src/engine/chairField.ts): the hero walked into
// the field, the camera wheeled in and out among the chairs, the game's frame on the page's
// thread with the field and without, and the GPU time at Skyline's views of it with the free camera (low among the
// chairs, down an aisle, across it from a height, from its side, straight down from overhead) beside the same view
// with the field taken out, and a picture of each. `--finest k` leaves the chair's k finest levels out (the same field
// of a chair made with fewer triangles), to read whether the frame's cost follows the source's triangles. The views
// are timed in turns, with and without the field, so a load on the shared GPU falls on both. The field counts as drawn
// where its frame has one draw more than the frame without it (the clusters' one indirect draw); the canary leaves it
// out of the "with" frames, and every view must then fail. Then its shadows seen from overhead
// (lab/page/chairFieldShadow.ts), which the canary has its sun cast none of. Last, the tape round it
// (lab/page/chairFieldTape.ts): a countdown past it called off stepping back in, and S held till he's back in the
// village; the canary leaves the countdown running once begun, which that must catch too.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { render } from '../../../src/core/renderer';
// (the prompt to send a performance report, which a slow boot asks, put away before each picture)
import { putAway } from '../../../src/perf/consent';
import * as quality from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { RUST } from '../../../src/engine';
import { chairFieldBoot, chairFieldState, DEFAULT_FOLDER } from '../../../src/engine/chairField';
import { ARRIVE, CHAIR_FIELD } from '../../../src/data/houses/chairs';
import { medianOf, timedRenders } from './gpuTurns';
import { endFlight, flewFrom, flyTo, takeFlight, whereFlown, type Flown } from './perfFly';
import { standAt } from './draws';
import { cpuProbe, FIRST_ROW, intoAChair, walkFrom, zoomProbe } from './chairFieldWalk';
import { tapeProbe } from './chairFieldTape';
import { shadowProbe } from './chairFieldShadow';
import { goInto } from './decorStand';
import { faultsSoFar } from '../../../src/engine/said';

/** Room setup and probes for the chair field. */
export interface ChairFieldCommand {
  frames: number;
  /** the largest error drawn in pixels, 0: the page's own */
  px: number;
  rounds: number;
  finest: number;
  level?: string;
  folder: string;
  canary: boolean;
  tune: Record<string, number[]>;
}

/** the frames let pass at a view before it's timed (the cut's second pass reads the frame before's depth) */
const SETTLE = 20;
/** how long the page runs on its own after the walk in before the field is pictured (ms, the browser's clock):
 *  after the lab's stepped walk the field showed only after real time had passed (not after 5 frames drawn at once,
 *  once in three not after 30; whole after 2 s), where in Chrome at its own pace it's whole the frame it's in view
 *  (`npm run stalls -- --scenario lobby --url "<dev build>/?go=chairs"`). Cause not found. */
const FIRST_MS = 2000;
/** the longest waited for the field to load (its GLB is 6 MB and its levels 4 MB, parsed on the page), ms */
const LOAD_MS = 120_000;

interface View { name: string; flown: Flown }

/** Skyline's views of its field (`runner/src/gallery/field.rs`'s `camera`), turned round to face the field's front
 *  from where he arrives (its chairs turned too): x and z negated about the field's middle, the yaw a half turn on.
 *  The panorama rises to 30 m from Skyline's 20. */
function views(): View[] {
  const half = (CHAIR_FIELD.side - 1) * CHAIR_FIELD.spacing / 2;
  const at = (x: number, y: number, z: number, yaw: number, pitch: number): Flown => ({
    pos: new Vec3(-x, y, -z), yaw: yaw + Math.PI, pitch,
  });
  return [
    { name: 'close, at the first row', flown: at(0.75, 1.41, half + 0.94, 0, -0.015) },
    { name: 'down an aisle, among the chairs', flown: at(0, 1.62, 48, 0, -0.04) },
    { name: 'panorama, across it from 30 m up', flown: at(30, 30, 94, 0.34, -0.435) },
    { name: 'its side, low', flown: at(-half - 2.4, 1.2, half + 0.15, -1.51, -0.15) },
    { name: 'overhead, 60 m up (under the fog)', flown: at(0, 60, 0.1, 0, -1.5703) },
    { name: 'overhead, 188 m up (Skyline\'s, in the fog)', flown: at(0, 188, 0.1, 0, -1.5703) },
  ];
}

/** Check movement and placement in the chair field. */
export async function chairField(lab: Lab, command: ChairFieldCommand): Promise<Report> {
  for (const [path, values] of Object.entries(command.tune)) window.__tune?.(path, values);
  CHAIR_FIELD.mostPixels = command.px;
  if (command.level) quality.useQuality(command.level as QualityLevel);
  const engine = RUST.bridge?.handle;
  if (!engine) throw new Error('lab: chairfield: the engine has not started');
  // (its load timed by the browser's clock: the page's stands still within a step)
  const { perfClock } = await import('../../../src/core/perfClock');
  const pageNow = perfClock.now;
  perfClock.now = () => window.__labClock.realNow();
  chairFieldBoot(engine, command.folder || DEFAULT_FOLDER, command.finest);
  // (the page's clock is the lab's, standing still within a step: waited for by the timer's)
  for (let waited = 0; waited < LOAD_MS && !chairFieldState().loaded && !chairFieldState().failed; waited += 100) {
    await new Promise((done) => setTimeout(done, 100));
  }
  perfClock.now = pageNow;
  const state = chairFieldState();
  if (!state.loaded) throw new Error(`lab: chairfield: the field never loaded: ${state.failed || 'timed out'}`);
  // (set up after the load: waited for by the timer's clock, the game paused itself and stayed paused)
  await standAt(lab, { village: true, view: 'top', biome: 'forest' });
  await goInto(lab, 'chairs');
  const { clusters, triangles, took } = state.loaded;
  const chairs = CHAIR_FIELD.side ** 2;
  const lines = [
    `the chair field's room, ${quality.qualityLevel()}, ${innerWidth * devicePixelRatio}x`
      + `${innerHeight * devicePixelRatio} drawn`,
    `  ${clusters} clusters over ${triangles.length} levels (${triangles.join(', ')} triangles a chair), `
      + `${chairs} chairs: ${(triangles[0] * chairs / 1e6).toFixed(1)} million triangles at the finest`,
    `  its load: ${(took.bytes / 1e6).toFixed(1)} MB fetched in ${took.fetched.toFixed(0)} ms (the lab's server), `
      + `its GLB read in ${took.read.toFixed(0)} ms, handed to the engine in ${took.handed.toFixed(0)} ms `
      + 'on the page\'s thread',
    `  GPU ms by the engine's timestamps, the median of ${command.rounds} turns of ${command.frames} frames each way: `
      + 'with the field | without | its cost; the frame\'s draws',
  ];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  // (the walk into the field from where he arrives)
  const into = await walkFrom(lab, 'w', FIRST_ROW + 3);
  lines.push(`  walked into the field from z ${ARRIVE.z.toFixed(1)}: to z ${into.reached.toFixed(1)} `
    + `in ${into.frames} frames (the first row at z ${FIRST_ROW.toFixed(1)})`);
  if (into.reached < FIRST_ROW) problems.push(`the walk in: stopped ${into.by}, short of the field`);
  const blocked = await intoAChair(lab, command.canary);
  lines.push(blocked.line);
  if (blocked.problem) problems.push(blocked.problem);
  // (drawn every frame of the browser's own for `FIRST_MS` first: the walk's frames weren't)
  const drew = lab.drawing;
  lab.drawing = true;
  for (const until = window.__labClock.realNow() + FIRST_MS; window.__labClock.realNow() < until;) {
    render();
    await window.__labClock.realFrame();
  }
  lab.drawing = drew;
  putAway();
  moments.push(await lab.screen('walked into the field'));
  lines.push(...await cpuProbe(lab));
  const zoom = await zoomProbe(lab);
  lines.push(...zoom.lines);
  moments.push(...zoom.pictures);
  const drawing = lab.drawing;
  lab.drawing = true;
  takeFlight();
  const realNow = (): number => window.__labClock.realNow();
  const frameAt = async (view: View, shown: boolean): Promise<{ times: number[]; draws: number; cpu: number[] }> => {
    CHAIR_FIELD.shown = shown;
    flyTo(view.flown);
    await lab.step(SETTLE);
    if (!flewFrom(view.flown)) throw new Error(`lab: chairfield: the free camera never flew to ${view.name}`);
    const cpu: number[] = [];
    const times = await timedRenders(() => {
      const began = realNow();
      render();
      cpu.push(realNow() - began);
    }, command.frames);
    return { times, draws: RUST.bridge!.stats.draws, cpu };
  };
  try {
    // (every view drawn once with the field first: its maps and pipelines made before anything is timed)
    for (const view of views()) await frameAt(view, true);
    for (const view of views()) {
      const withIt: number[] = [], without: number[] = [];
      const cpuWith: number[] = [], cpuWithout: number[] = [];
      let drawsWith = 0, drawsWithout = 0;
      for (let round = 0; round < command.rounds; round++) {
        const off = await frameAt(view, false);
        const on = await frameAt(view, !command.canary);
        without.push(medianOf(off.times));
        withIt.push(medianOf(on.times));
        (cpuWith.push(medianOf(on.cpu)), cpuWithout.push(medianOf(off.cpu)));
        (drawsWith = on.draws, drawsWithout = off.draws);
      }
      putAway();
      moments.push(await lab.screen(`chairs: ${view.name}`));
      const [a, b] = [medianOf(withIt), medianOf(without)];
      lines.push(`  ${view.name} (${whereFlown(view.flown)}): ${a.toFixed(2)} | ${b.toFixed(2)} | `
        + `${(a - b).toFixed(2)} ms; ${drawsWith} draws (${drawsWithout} without); the page's render `
        + `${medianOf(cpuWith).toFixed(2)} | ${medianOf(cpuWithout).toFixed(2)} ms`);
      if (drawsWith !== drawsWithout + 1) problems.push(`${view.name}: the field's draw not made`);
    }
    const overhead = views().find((view) => view.name.startsWith('overhead'))!;
    const shadows = await shadowProbe(async () => {
      await frameAt(overhead, true);
      putAway();
      // (drawn again just before it's read: a WebGPU canvas is read only in the task that drew it)
      render();
    }, command.canary);
    lines.push(shadows.line);
    if (shadows.problem) problems.push(shadows.problem);
  } finally {
    CHAIR_FIELD.shown = true;
    endFlight();
    lab.drawing = drawing;
  }
  const tape = await tapeProbe(lab, command.canary);
  lines.push(...tape.lines);
  problems.push(...tape.problems);
  moments.push(...tape.pictures);
  const faults = faultsSoFar();
  if (faults.length) problems.push(`the engine said: ${faults.slice(0, 8).join(' | ')}`);
  return { text: lines.join('\n'), problems, moments };
}

// `lab ownclusters`: the game's own still meshes drawn as Bulwark's virtual geometry (src/engine/clustered.ts, the
// village trees' bark): each mesh's levels and clusters as made on the page, then at views of the village's trees
// (where the trees stand: close to a trunk, among them, across the wood from above, at noon and by midnight) the
// frame drawn with them as clusters and as they were (`clusters.on`) in turns: the GPU's time each way and the two
// pictures against each other, pixel by pixel, at one moment of the game's clock. As clusters the picture must stay
// the picture: at most a tenth of the bark's own pixels (those that change as it's taken away) changed. Its canary
// hides the meshes and leaves their cut unasked (`clusters.cut` 0): they vanish, which the pictures must catch.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { render } from '../../../src/core/renderer';
import { putAway } from '../../../src/perf/consent';
import * as quality from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { RUST } from '../../../src/engine';
import { CLUSTERS, clusteredState } from '../../../src/engine/clustered';
import { G } from '../../../src/state';
import { medianOf, timedRenders } from './gpuTurns';
import { endFlight, flewFrom, flyTo, takeFlight, whereFlown, type Flown } from './perfFly';
import { standAt } from './draws';
import { readOpaque } from './pixels';
import { faultsSoFar } from '../../../src/engine/said';
import type { InstancedMesh } from '../../../src/engine/api/index.ts';

/** Static mesh setup for testing virtual clusters. */
export interface OwnClustersCommand {
  frames: number;
  rounds: number;
  level?: string;
  /** the largest error drawn in pixels, 0: the page's own */
  px: number;
  canary: boolean;
  tune: Record<string, number[]>;
}

/** the frames let pass at a view before it's timed (the cut's second pass reads the frame before's depth) */
const SETTLE = 20;
/** the longest waited for the clusters to be made (ms of the browser's clock) */
const MAKE_MS = 30_000;
/** the frames drawn at one moment before a picture of it is read */
const HELD_FRAMES = 4;
/** a pixel changed: its three channels' sum moved by more than `by`; the bark's share of the picture (the pixels
 *  that change as it's taken away) at least `least`, and as clusters at most `most` of that changed */
const ALIKE = { by: 30, least: 0.0005, most: 0.1 };

interface View { name: string; hour: number; flown: Flown }

/** The camera at `pos` looking at `target` (the free camera looks along -z turned by its yaw, then pitched). */
function lookingAt(pos: Vec3, target: Vec3): Flown {
  const way = target.clone().sub(pos);
  return { pos, yaw: Math.atan2(-way.x, -way.z), pitch: Math.atan2(way.y, Math.hypot(way.x, way.z)) };
}

/** The bark meshes drawn as clusters, as the village built them. */
function barks(): InstancedMesh[] {
  const names = new Set(clusteredState().map((entry) => entry.name));
  const found: InstancedMesh[] = [];
  G.scene.traverse((node) => { if (names.has(node.name)) found.push(node as InstancedMesh); });
  return found;
}

/** Where the trees stand (x, z), every bark's instances. */
function treeSpots(): Vec3[] {
  const spots: Vec3[] = [];
  for (const mesh of barks()) {
    const m = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) spots.push(new Vec3(m[i * 16 + 12], 0, m[i * 16 + 14]));
  }
  return spots;
}

/** Views of the trees: close to the tree nearest the square, among the trees there, across the wood from above
 *  and straight down on it, at noon; the view among them again by midnight (the lamps' shadows). */
function views(): View[] {
  const spots = treeSpots();
  if (!spots.length) throw new Error('lab: ownclusters: no trees drawn as clusters');
  const middle = new Vec3();
  const near = spots.reduce((a, b) => (a.length() < b.length() ? a : b));
  const away = near.clone().setY(0).normalize();
  const wood = spots.reduce((sum, s) => sum.add(s), new Vec3()).multiplyScalar(1 / spots.length);
  const close = lookingAt(near.clone().sub(away.clone().multiplyScalar(3)).setY(1.6), near.clone().setY(2.2));
  const among = lookingAt(near.clone().sub(away.clone().multiplyScalar(9)).setY(1.8), near.clone().add(away
    .clone().multiplyScalar(20)).setY(3));
  const across = lookingAt(middle.clone().setY(30), wood.clone().setY(0));
  const down: Flown = { pos: wood.clone().setY(60), yaw: 0, pitch: -1.5703 };
  return [
    { name: 'close to a tree, 3 m', hour: 12, flown: close },
    { name: 'among the trees', hour: 12, flown: among },
    { name: 'across the wood from 30 m up', hour: 12, flown: across },
    { name: 'straight down on the wood from 60 m', hour: 12, flown: down },
    { name: 'among the trees by midnight', hour: 0, flown: among },
  ];
}

/** The share of pixels that differ between `a` and `b` by more than `ALIKE.by`. */
function changed(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let differ = 0;
  for (let k = 0; k < a.length; k += 4) {
    if (Math.abs(a[k] + a[k + 1] + a[k + 2] - b[k] - b[k + 1] - b[k + 2]) > ALIKE.by) differ++;
  }
  return differ / (a.length / 4);
}

/** Inspect how the engine clusters the game’s static meshes. */
export async function ownClusters(lab: Lab, command: OwnClustersCommand): Promise<Report> {
  for (const [path, values] of Object.entries(command.tune)) window.__tune?.(path, values);
  if (command.level) quality.useQuality(command.level as QualityLevel);
  if (command.px > 0) CLUSTERS.px = command.px;
  if (!RUST.bridge?.handle) throw new Error('lab: ownclusters: the engine has not started');
  await standAt(lab, { village: true, view: 'top', biome: 'forest', hour: 12 });
  const drawing = lab.drawing;
  lab.drawing = true;
  // (made as the engine first draws them, timed by the browser's clock: the page's stands still within a step)
  const { perfClock } = await import('../../../src/core/perfClock');
  const pageNow = perfClock.now;
  perfClock.now = () => window.__labClock.realNow();
  for (let waited = 0; waited < MAKE_MS; waited += 100) {
    const made = clusteredState();
    if (made.length && made.every((entry) => entry.on || entry.failed)) break;
    await lab.step(1);
    await new Promise((done) => setTimeout(done, 100));
  }
  perfClock.now = pageNow;
  const made = clusteredState();
  const lines = [`the game's own meshes as clusters, ${quality.qualityLevel()}, `
    + `${innerWidth * devicePixelRatio}x${innerHeight * devicePixelRatio} drawn, at most ${CLUSTERS.px} px of error`];
  const problems: string[] = [];
  for (const entry of made) {
    lines.push(`  ${entry.name}: ${entry.instances} instances, ${entry.clusters} clusters over ${entry.levels.length} `
      + `levels (${entry.levels.map((level) => level.triangles).join(', ')} triangles), made in `
      + `${entry.madeMs.toFixed(0)} ms (its work ${entry.workMs.toFixed(1)} ms), `
      + `handed over in ${entry.handedMs.toFixed(1)} ms`
      + (entry.failed ? `: ${entry.failed}` : ''));
    if (!entry.on) problems.push(`${entry.name}: not drawn as clusters (${entry.failed || 'never made'})`);
  }
  if (!made.length) problems.push('no mesh drawn as clusters');
  lines.push(`  GPU ms by the engine's timestamps, the median of ${command.rounds} turns of ${command.frames} frames `
    + 'each way: as clusters | as it was | the change; the frame\'s draws; the picture changed');
  const moments: Pictured[] = [];
  const realNow = (): number => window.__labClock.realNow();
  const frameAt = async (view: View, on: boolean): Promise<{ times: number[]; draws: number; cpu: number[] }> => {
    CLUSTERS.on = on ? 1 : 0;
    CLUSTERS.cut = on && command.canary ? 0 : 1;
    flyTo(view.flown);
    await lab.step(SETTLE);
    if (!flewFrom(view.flown)) throw new Error(`lab: ownclusters: the free camera never flew to ${view.name}`);
    const cpu: number[] = [];
    const times = await timedRenders(() => {
      const began = realNow();
      render();
      cpu.push(realNow() - began);
    }, command.frames);
    return { times, draws: RUST.bridge!.stats.draws, cpu };
  };
  /** the picture as it is drawn now, `on` or not, at the moment the game's clock stands at (the grass and the
   *  leaves sway with it): drawn a few times first (the cut's second pass reads the frame before's depth), the
   *  last just before it's read (a WebGPU canvas is read in the task that drew it) */
  const pictureNow = (on: boolean, cut = !command.canary): Uint8ClampedArray => {
    CLUSTERS.on = on ? 1 : 0;
    CLUSTERS.cut = !on || cut ? 1 : 0;
    for (let k = 0; k < HELD_FRAMES; k++) render();
    return readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }).data;
  };
  let hour = -1;
  try {
    for (const view of views()) {
      if (view.hour !== hour) {
        endFlight();
        await standAt(lab, { village: true, view: 'top', biome: 'forest', hour: hour = view.hour });
        takeFlight();
        await frameAt(view, true);
      }
      const as: number[] = [], was: number[] = [], cpuAs: number[] = [], cpuWas: number[] = [];
      let drawsAs = 0, drawsWas = 0;
      for (let round = 0; round < command.rounds; round++) {
        const off = await frameAt(view, false);
        const on = await frameAt(view, true);
        (was.push(medianOf(off.times)), as.push(medianOf(on.times)));
        (cpuWas.push(medianOf(off.cpu)), cpuAs.push(medianOf(on.cpu)));
        (drawsWas = off.draws, drawsAs = on.draws);
      }
      await frameAt(view, true);
      putAway();
      const before = pictureNow(false), bark = changed(before, pictureNow(true, false));
      const share = changed(pictureNow(true), before);
      await frameAt(view, true);
      putAway();
      moments.push(await lab.screen(`as clusters: ${view.name}`));
      await frameAt(view, false);
      putAway();
      moments.push(await lab.screen(`as it was: ${view.name}`));
      const [a, b] = [medianOf(as), medianOf(was)];
      lines.push(`  ${view.name} (${whereFlown(view.flown)}): ${a.toFixed(2)} | ${b.toFixed(2)} | `
        + `${(a - b).toFixed(2)} ms; ${drawsAs} draws (${drawsWas} as it was); the page's render `
        + `${medianOf(cpuAs).toFixed(2)} | ${medianOf(cpuWas).toFixed(2)} ms; the bark ${(bark * 100).toFixed(2)}% of `
        + `the picture, ${(share * 100).toFixed(3)}% changed: `
        + `${(share / Math.max(bark, 1e-9) * 100).toFixed(1)}% of it`);
      if (bark < ALIKE.least) {
        problems.push(`${view.name}: the bark ${(bark * 100).toFixed(2)}% of it, too little to read`);
      } else if (share > ALIKE.most * bark) {
        problems.push(`${view.name}: ${(share / bark * 100).toFixed(1)}% of the bark's pixels changed`);
      }
    }
  } finally {
    CLUSTERS.on = 1;
    CLUSTERS.cut = 1;
    endFlight();
    lab.drawing = drawing;
  }
  const faults = faultsSoFar();
  if (faults.length) problems.push(`the engine said: ${faults.slice(0, 8).join(' | ')}`);
  return { text: lines.join('\n'), problems, moments };
}

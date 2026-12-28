// Measure the skill's real warm-up, excluding the wait for each frame.
import { buildScarecrow, scarecrowOutline } from '../../../src/entities/models/scarecrow';
import { perfClock } from '../../../src/core/perfClock';
import { skillSamples } from '../../../src/game/warmup';
import { quantile } from './lobbyFrames';
import { type Checked, failed, passed } from './rustPixels';
import type { Mesh, Node } from './sceneApi';

/** Only on a cold page. Callers check that the preparation actually yielded. */
export async function coldSamples(skill: string) {
  const clock = window.__labClock;
  const now = perfClock.now;
  perfClock.now = clock.realNow;
  const slices: number[] = [];
  try {
    let start = clock.realNow();
    const samples = await skillSamples(skill, async () => {
      slices.push(clock.realNow() - start);
      await clock.realFrame();
      start = clock.realNow();
    });
    slices.push(clock.realNow() - start);
    const timing = `${slices.length} slices, p95 ${quantile(slices, 0.95).toFixed(2)} ms, `
      + `peak ${Math.max(...slices).toFixed(2)} ms, assembly ${slices.at(-1)!.toFixed(2)} ms`;
    return { samples, slices, timing };
  } finally {
    perfClock.now = now;
  }
}

function meshes(root: Node): Mesh[] {
  const parts: Mesh[] = [];
  root.traverse(node => {
    if ((node as Mesh).isMesh) parts.push(node as Mesh);
  });
  return parts;
}

/** The cast has its own joints and meshes, but uses exactly what was built between frames. */
export async function strawmanWarm(): Promise<Checked> {
  const { samples, slices, timing } = await coldSamples('strawman');
  if (samples.length !== 3 || slices.length < 2) return failed(`expected cold Strawman, use --cold (${timing})`);
  const warm = meshes(samples[0]);
  const cast = meshes(buildScarecrow().root);
  if (warm.length !== 5 || cast.length !== warm.length || (samples[1] as Mesh).geometry !== scarecrowOutline()) {
    return failed('incomplete Strawman or changed preview outline');
  }
  for (const [i, piece] of cast.entries()) {
    const sample = warm[i];
    if (piece === sample || piece.geometry !== sample.geometry || piece.material !== sample.material) {
      return failed(`Strawman did not reuse the prepared parts on a new ${piece.name} mesh`);
    }
  }
  return passed(`Strawman, ${timing}, five meshes and the preview reused the prepared geometry`);
}

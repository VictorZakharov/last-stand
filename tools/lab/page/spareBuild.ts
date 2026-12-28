// Time the actual offstage build. A queue piece number alone can't say whether the page
// built a mesh, merged it or sent it to the engine. Keep the simplifier in its real worker.
import { spareSteps } from '../../../src/game/hall';
import { preloadHeads } from '../../../src/entities/models/head';
import { heroDetail } from '../../../src/entities/models/armor';
import { MESHES_ADDED } from '../../../src/engine/slowMeshes';
import { perfClock } from '../../../src/core/perfClock';
import { detailOnPage } from './lab';
import { type Checked, failed, passed } from './rustPixels';
import { quantile } from './lobbyFrames';

async function oneSpare(round: number): Promise<Checked> {
  const clock = window.__labClock;
  const steps = spareSteps('warrior');
  const rows: { piece: number; ms: number; name: string; bytes: number; count: number }[] = [];
  let first = -1, merged = -1;
  let since = clock.realNow();
  for (;;) {
    const piece = rows.length;
    MESHES_ADDED.clear();
    const start = clock.realNow();
    const step = steps.next();
    const ms = clock.realNow() - start;
    if (!step.done && step.value) await step.value;
    let name = merged >= 0 ? 'merge' : 'build';
    let bytes = 0, count = 0;
    for (const [key, mesh] of MESHES_ADDED) {
      if (first < 0) first = piece;
      if (merged < 0 && key.includes('as one')) merged = piece;
      count += mesh.count;
      bytes += mesh.bytes;
    }
    if (bytes) name = `send ${count} (${Math.round(bytes / 1024)} KiB)`;
    rows.push({ piece, ms, name, bytes, count });
    if (step.done) {
      step.value.dispose();
      break;
    }
    if (clock.realNow() - since >= 2) {
      await clock.realFrame();
      since = clock.realNow();
    }
  }
  if (first <= 0 || merged <= first) return failed('missing individual or merged warrior uploads');
  // The old three-mesh handoff failed this even on machines where its elapsed time was small.
  const burst = rows.find(row => row.count > 1);
  if (burst) return failed(`warrior piece ${burst.piece} uploaded ${burst.count} meshes in one step`);
  const p95 = quantile(rows.map(r => r.ms), 0.95);
  const total = rows.reduce((sum, row) => sum + row.ms, 0);
  const biggest = (from: number, to: number): string => {
    const row = rows.slice(from, to).reduce((a, b) => a.bytes >= b.bytes ? a : b);
    return `${row.piece} ${row.name}`;
  };
  const sizes = `largest uploads ${biggest(first, merged)}, ${biggest(merged, rows.length)}`;
  const slowest = rows.sort((a, b) => b.ms - a.ms).slice(0, 8);
  return passed(`warrior ${round}, ${rows.length} pieces, uploads from ${first}, merged from ${merged}, ${sizes}, `
    + `total ${total.toFixed(1)} ms, p95 ${p95.toFixed(2)} ms. Longest pieces (ms) `
    + slowest.map(r => `${r.piece} ${r.name} ${r.ms.toFixed(2)}`).join(', '));
}

/** Run the actual generator three times, without drawing a frame inside a measured span. */
export async function spareBuild(): Promise<Checked[]> {
  await preloadHeads(heroDetail());
  const now = perfClock.now;
  perfClock.now = window.__labClock.realNow;
  detailOnPage(false);
  try {
    const checks: Checked[] = [];
    for (let round = 1; round <= 3; round++) checks.push(await oneSpare(round));
    return checks;
  } finally {
    detailOnPage(true);
    perfClock.now = now;
  }
}

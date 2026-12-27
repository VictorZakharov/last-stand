// A Colossus Form sample built as on the walk to a portal. A second, uninterrupted paint
// checks every pixel. Keep wall time between animation frames out of the slice measurements.
import { colossusSteel } from '../../../src/entities/models/colossusShell';
import { forgeSkin } from '../../../src/entities/models/colossusMetal';
import { built } from '../../../src/entities/models/steps';
import { perfClock } from '../../../src/core/perfClock';
import { skillSamples } from '../../../src/game/warmup';
import { quantile } from './lobbyFrames';
import { type Checked, failed, passed } from './rustPixels';

function pixels(canvas: HTMLCanvasElement): Uint8ClampedArray {
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** Only on a cold page so an earlier warm-up cannot make this check pass without doing the work. */
export async function colossusWarm(): Promise<Checked> {
  const clock = window.__labClock;
  const now = perfClock.now;
  perfClock.now = clock.realNow;
  const slices: number[] = [];
  try {
    let start = clock.realNow();
    const samples = await skillSamples('colossusForm', async () => {
      slices.push(clock.realNow() - start);
      await clock.realFrame();
      start = clock.realNow();
    });
    slices.push(clock.realNow() - start);
    if (samples.length !== 4 || slices.length < 2) {
      return failed(`expected cold Colossus Form, use --cold (got ${samples.length} meshes, ${slices.length} slices)`);
    }
    const painted = colossusSteel();
    const actual = pixels(painted.image);
    start = clock.realNow();
    const whole = built(forgeSkin());
    const elapsed = clock.realNow() - start;
    const expected = pixels(whole.image);
    whole.dispose();
    if (!expected.length || actual.length !== expected.length || actual.some((v, i) => v !== expected[i])) {
      const changed = actual.reduce((n, v, i) => n + Number(v !== expected[i]), 0);
      return failed(`painting Colossus Form in slices changed ${changed} channels in its metal texture`);
    }
    return passed(`Colossus Form, steel alone in one task ${elapsed.toFixed(2)} ms, all four samples in `
      + `${slices.length} slices, p95 ${quantile(slices, 0.95).toFixed(2)} ms, `
      + `peak ${Math.max(...slices).toFixed(2)} ms, assembly `
      + `${slices.at(-1)!.toFixed(2)} ms, ${actual.length / 4} identical pixels`);
  } finally {
    perfClock.now = now;
  }
}

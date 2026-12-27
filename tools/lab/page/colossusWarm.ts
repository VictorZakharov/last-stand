// A Colossus Form sample built as on the walk to a portal. A second, uninterrupted paint
// checks every pixel. Keep wall time between animation frames out of the slice measurements.
import { colossusSteel } from '../../../src/entities/models/colossusShell';
import { forgeSkin } from '../../../src/entities/models/colossusMetal';
import { built } from '../../../src/entities/models/steps';
import { coldSamples } from './skillWarm';
import { type Checked, failed, passed } from './rustPixels';

function pixels(canvas: HTMLCanvasElement): Uint8ClampedArray {
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** Only on a cold page so an earlier warm-up cannot make this check pass without doing the work. */
export async function colossusWarm(): Promise<Checked> {
  const clock = window.__labClock;
  const { samples, slices, timing } = await coldSamples('colossusForm');
  if (samples.length !== 4 || slices.length < 2) {
    return failed(`expected cold Colossus Form, use --cold (got ${samples.length} meshes, ${slices.length} slices)`);
  }
  const painted = colossusSteel();
  const actual = pixels(painted.image);
  const start = clock.realNow();
  const whole = built(forgeSkin());
  const elapsed = clock.realNow() - start;
  const expected = pixels(whole.image);
  whole.dispose();
  if (!expected.length || actual.length !== expected.length || actual.some((v, i) => v !== expected[i])) {
    const changed = actual.reduce((n, v, i) => n + Number(v !== expected[i]), 0);
    return failed(`painting Colossus Form in slices changed ${changed} channels in its metal texture`);
  }
  return passed(`Colossus Form, steel alone in one task ${elapsed.toFixed(2)} ms, all four samples in `
    + `${timing}, ${actual.length / 4} identical pixels`);
}

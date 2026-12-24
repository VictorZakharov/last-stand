// `lab stillrooms`, what a room's bake costs: its lights baked again with the shadow of what stands still and with
// none (src/engine/stillRooms.ts), each frame of the bake timed by the browser's clock from its drawing to the GPU's
// end of it, over what a frame takes with nothing to bake. It's paid once, as the room is first shown at a plain
// level. The times are this PC's and move with its load, so they are said and judged by nothing.
import { render } from '../../../src/core/renderer';
import { gpuDone } from '../../../src/core/webgpu';
import { RUST } from '../../../src/engine';

/** how many frames with nothing to bake the usual frame is read over */
const STEADY_FRAMES = 30;
/** the most frames a bake is given */
const BAKE_FRAMES = 300;

/** One frame drawn and waited for on the GPU, ms. */
async function frameTime(): Promise<number> {
  const began = window.__labClock.realNow();
  render();
  await gpuDone();
  return window.__labClock.realNow() - began;
}

/** The middle one of `times`. */
function middleOf(times: readonly number[]): number {
  const sorted = [...times].sort((one, other) => one - other);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Every frame of the room's bake, `shadowed` or not, timed: it begins in the first, as the shadows' switch turns. */
async function bakeFrames(shadowed: number): Promise<number[]> {
  RUST.tune.cacheShadows = shadowed;
  const times = [await frameTime()];
  while (RUST.bridge?.lightCacheBaking()) {
    if (times.length > BAKE_FRAMES) throw new Error('stillrooms: the room\'s lights never came to be baked');
    times.push(await frameTime());
  }
  return times;
}

/** What the room's bake costs with its lights' shadows and without, a line each; the room baked and shown before. */
export async function bakeCost(): Promise<string[]> {
  const kept = RUST.tune.cacheShadows;
  try {
    // (each bakes the other's anew; the first of each also makes what the engine keeps for it after)
    await bakeFrames(0);
    await bakeFrames(kept);
    const steady: number[] = [];
    for (let frame = 0; frame < STEADY_FRAMES; frame++) steady.push(await frameTime());
    const usual = middleOf(steady);
    const said = (name: string, times: readonly number[]): string => {
      const over = times.map((time) => time - usual);
      const whole = over.reduce((sum, time) => sum + time, 0);
      return `    ${name}: ${times.length} frames, ${whole.toFixed(1)} ms over their usual ${usual.toFixed(1)} each, `
        + `${Math.max(...over).toFixed(1)} at most in one`;
    };
    const bare = said('with no shadow', await bakeFrames(0));
    const shadowed = said('with its shadows', await bakeFrames(kept));
    return ['  what the bake costs, once (this PC\'s time, moved by its load):', bare, shadowed];
  } finally {
    RUST.tune.cacheShadows = kept;
  }
}

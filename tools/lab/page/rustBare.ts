// `lab rustcheck`'s check of the pipelines made for the barest level alone (Bulwark's `set_lit_mode`'s `bare`,
// `rust.bareShader`): at Very low the engine draws the scene by the plain levels' shaders with what the plain level
// shades with past the barest compiled out. They must draw the frame the plain levels' own draw there, to the
// pixel, and be other pipelines, kept through the switch. From a phone's profile (an S25 Edge at Very low,
// 6WCT-FND1): the lit shading 3.7 ms of an 11.8 ms frame, and a frame 1.4 to 2.7 ms shorter by the plain levels'
// shaders, whose branches no pixel took before either.
import type { Lab } from './lab';
import { type Checked, failed, passed, pixelsIn } from './rustPixels';
import { apartShare, percent, switched } from './rustPlain';
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';
import { qualityLevel, setQuality } from '../../../src/core/quality';

/** the frames a level switched to is given first, the game running: its shadows' maps drawn again, its light
 *  baked, the frame's exposure come to rest */
const LEVEL_FRAMES = 120;
/** the share of the frame that may be apart between two pictures of it held still (a spark, a mote) */
const STILL_SHARE = 0.0005;
/** the least share of the frame the barest level's pipelines must change at Low (the canary) */
const CANARY_SHARE = 0.01;

/** The pictures the check reads: Very low by the plain levels' pipelines, by the barest level's, by the plain ones
 *  again, and Low by its own and by the barest level's; with the pipelines asked for switching back and on again. */
interface BarePictures {
  plain: Uint8ClampedArray;
  bare: Uint8ClampedArray;
  again: Uint8ClampedArray;
  low: Uint8ClampedArray;
  forced: Uint8ClampedArray;
  askedAfter: number;
}

/** Very low and Low pictured each way, the game held still for each level's pictures. */
async function pictured(lab: Lab, paused: boolean): Promise<BarePictures> {
  // (Very low drawn by the plain levels' pipelines first: on by default, stepping there would make the bare ones)
  RUST.tune.bareShader = 0;
  setQuality('verylow');
  await lab.step(LEVEL_FRAMES);
  G.paused = true;
  await switched(lab, 0, 'bareShader');
  const plain = await pixelsIn(lab, undefined, 'bare: the plain levels\' pipelines');
  await switched(lab, 1, 'bareShader');
  const bare = await pixelsIn(lab, undefined, 'bare: the barest level\'s pipelines');
  const askedBack = await switched(lab, 0, 'bareShader');
  const again = await pixelsIn(lab, undefined, 'bare: the plain levels\' pipelines again');
  const askedAgain = await switched(lab, 1, 'bareShader');
  await switched(lab, 0, 'bareShader');
  G.paused = paused;
  setQuality('low');
  await lab.step(LEVEL_FRAMES);
  G.paused = true;
  await switched(lab, 0, 'bareShader');
  const low = await pixelsIn(lab, undefined, 'bare: Low');
  await switched(lab, 2, 'bareShader');
  const forced = await pixelsIn(lab, undefined, 'bare: Low by the barest level\'s pipelines');
  return { plain, bare, again, low, forced, askedAfter: askedBack + askedAgain };
}

/**
 * At Very low the pipelines made for the barest level alone draw the frame the plain levels' own draw: the game
 * held still, the frame pictured with the switch off, on, and off again. Switching back and on again asks for no
 * pipeline (each making's are kept). The canary: the switch forced at Low (`rust.bareShader=2`), where the barest
 * level's pipelines must draw another frame, the roughness maps and what the surroundings mirror gone from it.
 */
export async function bareShaderSameFrame(lab: Lab): Promise<Checked> {
  const level = qualityLevel();
  const tuned = RUST.tune.bareShader;
  const drawing = lab.drawing;
  const paused = G.paused;
  lab.drawing = true;
  try {
    const pictures = await pictured(lab, paused);
    const still = apartShare(pictures.plain, pictures.again);
    const apart = apartShare(pictures.plain, pictures.bare);
    const canary = apartShare(pictures.low, pictures.forced);
    if (still > STILL_SHARE) {
      return failed(`the frame held still moved between two pictures of it (${percent(still)} of its pixels)`);
    }
    if (apart > STILL_SHARE) {
      return failed(`at Very low the barest level's pipelines draw ${percent(apart)} of the frame's pixels apart `
        + 'from the plain levels\' own');
    }
    if (pictures.askedAfter > 0) {
      return failed(`switching back and on again asked for ${pictures.askedAfter} pipelines: each making's are kept`);
    }
    if (canary < CANARY_SHARE) {
      return failed(`the canary: at Low the barest level's pipelines changed ${percent(canary)} of the frame, as if `
        + 'not drawn with');
    }
    return passed(`the barest level's pipelines draw Very low's frame as the plain levels' own do (${percent(apart)} `
      + `of its pixels apart, two pictures of the plain ones' ${percent(still)}; no pipeline made switching back and `
      + `on again; forced at Low they change ${percent(canary)} of the frame)`);
  } finally {
    G.paused = paused;
    RUST.tune.bareShader = tuned;
    setQuality(level);
    await lab.step(6);
    lab.drawing = drawing;
  }
}

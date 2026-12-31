// `lab rustcheck`'s check of the light in the air (src/engine/air.ts, Bulwark's gpu/volume.rs): at noon in the
// village the level's grid of cells reaches the engine, and the air it lights changes the frame, well over what two
// frames alike differ by, while leaving its light near what it was without it. The level hands its cells over by
// hand (`airCells` in data/quality.ts, the grade's `airCells`, the bridge's `Air`): a setting the engine never gets
// is a setting that does nothing. Its first look added light and took none (`kept` 0.6): the frame's mean up to 1.78
// times in the crypt and 1.68 in the village by day, the darks lifted 2 to 4 times (from play: "too bright, it made
// all scenes brighter").
import type { Lab } from './lab';
import { AIR_SWITCH as AIR } from './airSwitch';
import { holdAdaptation } from '../../../src/core/renderer';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { QUALITY } from '../../../src/data/quality';
import { type Checked, blocksShift, failed, passed, pictureIn } from './rustPixels';

/** the least the air must move the frame's blocks on average (of 255), and how many times two frames alike differ:
 *  a thin haze moves every block a little, under the step a shadow's check counts (0.6% of blocks counted so). It
 *  moves them 0.61 with the contact shade held out and the eye held, two
 * frames alike 0.09, the level's cells none 0.17 */
const AIR_LEAST = 0.35;
const OVER_NOISE = 4;
/** the most the air may raise the frame's mean light at this stand, as a share of it without the air: x0.994 now, the
 *  first look x1.045 (other stands read up to x1.08 now, by `lab light`) */
const BRIGHTER_MOST = 1.02;
/** the frames the stand is given to settle after the air is switched, the eye's adaptation with it */
const SETTLE_FRAMES = 60;
/** the frames the eye is given to settle before it's held */
const EYE_FRAMES = 240;
/** the first look, which brightened every place: the brightness's canary (its 0.025 a metre as the village has it at
 *  noon, where the day now thins the air to 0.52 of what's asked) */
const TOO_BRIGHT = { kept: 0.6, thick: 0.048, sun: 1 };
/** the contact shade the volume pass draws beside the air, held out of every reading: `AIR.on` switches both, and with
 *  it the first look read x0.976 to 0.991, its light hidden in the shade, and a frame with no light in the air at all
 *  would still have read as changed by it */
const NO_SHADE = { occlusion: 0 };

/** What the air does to the frame now: how far its blocks moved (of 255), how far two frames alike differ, and its
 *  mean light against the frame's without it. */
interface AirRead { changed: number; noise: number; brighter: number }

/** The mean of a picture's channels, as a share of white. */
function meanLight(picture: ImageData): number {
  const data = picture.data;
  let sum = 0;
  for (let at = 0; at < data.length; at += 4) sum += data[at] + data[at + 1] + data[at + 2];
  return sum / (data.length / 4) / (3 * 255);
}

/** How much of the frame the air changes now, how much two frames alike differ, and how much brighter it is. */
async function airChanges(lab: Lab, label: string): Promise<AirRead> {
  await lab.step(SETTLE_FRAMES);
  const one = await pictureIn(lab, undefined, `${label}, the air on`);
  await lab.step(2);
  const again = await pictureIn(lab, undefined, `${label}, the air on, again`);
  const on = AIR.on;
  AIR.on = 0;
  let none: ImageData;
  try {
    await lab.step(SETTLE_FRAMES);
    none = await pictureIn(lab, undefined, `${label}, the air off`);
  } finally {
    AIR.on = on;
    await lab.step(2);
  }
  const brighter = meanLight(one) / Math.max(meanLight(none), 1e-6);
  return { changed: blocksShift(one, none), noise: blocksShift(one, again), brighter };
}

/** Whether the air changes enough of the frame, over the noise. */
const seen = ({ changed, noise }: AirRead): boolean => changed >= AIR_LEAST && changed >= noise * OVER_NOISE;

/** A block's move in words. */
const share = (value: number): string => `${value.toFixed(2)} of 255`;

/** The look's numbers set to `look` while `read` runs, and put back. */
async function withLook<Read>(look: Record<string, number>, read: () => Promise<Read>): Promise<Read> {
  const air = AIR as unknown as Record<string, number>;
  const kept = Object.fromEntries(Object.keys(look).map((name) => [name, air[name]]));
  Object.assign(air, look);
  try {
    return await read();
  } finally {
    Object.assign(air, kept);
  }
}

/**
 * At the level in use (one with air: High as the lab boots): the frame with the air and without it differ over a
 * good share of it, its mean light raised by `BRIGHTER_MOST` at most. The canaries: the level's cells planted as none,
 * as a level that never handed them over, must leave the frame as it is without the air; the first look, which
 * brightened every place, must read brighter than the limit.
 */
export const airAsTheLevelAsks = (lab: Lab): Promise<Checked> => withLook(NO_SHADE, () => airAlone(lab));

/** The check, the contact shade held out and the eye held as it settles without it: adapting still, two frames alike
 *  read 3.4 of 255 apart, and it evened out the brightness read. */
async function airAlone(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing;
  // (each step drawn: the eye and the air settle over the frames drawn, and stepped undrawn neither moved)
  lab.drawing = true;
  await lab.step(EYE_FRAMES);
  holdAdaptation(true);
  try {
    return await airRead(lab);
  } finally {
    holdAdaptation(false);
    lab.drawing = drawing;
  }
}

/** The readings and their canaries. */
async function airRead(lab: Lab): Promise<Checked> {
  const level = qualityLevel();
  // (none on a commit with no air: an A/B's main)
  const cells = QUALITY[level].airCells ?? 0;
  if (cells <= 0) return failed(`the level in use (${level}) has no light in the air to check`);
  const drawn = await airChanges(lab, 'the village at noon');
  const tooBright = await withLook(TOO_BRIGHT, () => airChanges(lab, 'the village at noon, the first look'));
  QUALITY[level].airCells = 0;
  let planted: AirRead;
  try {
    useQuality(level);
    planted = await airChanges(lab, 'the village at noon, the canary');
  } finally {
    QUALITY[level].airCells = cells;
    useQuality(level);
    await lab.step(2);
  }
  const said = `the air (${cells} cells across, ${level}) moves the village's frame at noon `
    + `${share(drawn.changed)} a block (two frames alike ${share(drawn.noise)}), its light `
    + `x${drawn.brighter.toFixed(3)} (the first look's x${tooBright.brighter.toFixed(3)}); the canary, the level's `
    + `cells none: ${share(planted.changed)}`;
  if (!seen(drawn)) return failed(`the light in the air changes next to nothing: ${said}`);
  if (drawn.brighter > BRIGHTER_MOST) return failed(`the light in the air brightens the frame: ${said}`);
  if (tooBright.brighter <= BRIGHTER_MOST) return failed(`canary: the first look reads no brighter: ${said}`);
  if (seen(planted)) return failed(`canary: the level's cells none, the air still changes the frame: ${said}`);
  return passed(said);
}

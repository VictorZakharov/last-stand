// `lab trials`' stone chamber (`src/world/houses/trials.ts`, its stone's card `src/ui/screens/trials/`): the Waking
// Stone's light read off the engine's frame as it comes and goes (brighter than the cavern round it, its glow rising
// and falling over its slow pulse, never faster than the 1.5 flashes a second the root's rules allow), the frame's cost
// as he stands in the chamber, and the stone's card opened by E: within the window, Escape putting it away (its Begin
// begins the trial's fight: `lab trialfight` presses it). Its canaries: the stone's
// group hidden (no light of its own left to read) and the
// card made wider than the window.
import { Vec3, type Node } from './sceneApi.ts';
import { boxOf, type Lab, type Pictured } from './lab';
import { readOpaque, type Area } from './pixels';
import { plantLayout } from './kitPlant';
import { stand, useByE } from './houses';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { STONE } from '../../../src/data/houses/trials';
import { CAMERA } from '../../../src/data/balance';
import { putAway } from '../../../src/perf/consent';
import { faceCamera, lookBy, settleCamera, viewPitch } from '../../../src/core/renderer';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { builtRoom } from './roomFrame';

/** the frames the stone's light is read over: 6 s at the lab's 60, more than one whole pulse of 0.22 a second */
const LIGHT_FRAMES = 360;
/** the lab's frames a second */
const FRAMES_A_SECOND = 60;
/** the half-width of the box read round the stone's middle on the screen (css px) */
const BOX_HALF = 36;
/** how far over the stone's foot its middle is read (m) */
const STONE_MIDDLE = STONE.float;
/** the stone is dark rock with veins of light: its box's brightest pixels (this share of them) are its veins */
const VEIN_SHARE = 0.04;
/** its veins at their dimmest must be this many times as bright as the frame round it */
const BRIGHTER_THAN_ROUND = 2;
/** its light must rise this much across a pulse (its brightest over its dimmest), or it stands still */
const PULSE_LEAST = 1.2;
/** the most flashes a second the root's rules allow anything large to make */
const FLASHES_MOST = 1.5;
/** how far off the stone he stands to read it, across and toward the way up (m) */
const SIDE_STAND = 5;
/** the frames whose cost is timed standing in the chamber */
const COST_FRAMES = 90;
/** the frames for a card to open or close */
const CARD_FRAMES = 6;

/** What the stone's part of a run found. */
export interface StoneSeen {
  lines: string[];
  problems: string[];
  /** whether its canaries were caught (only read on a canary run) */
  caught: boolean;
}

/** The mean brightness of `image` (0 to 1, the mean of its channels). */
function brightnessOf(image: ImageData): number {
  let sum = 0;
  for (let k = 0; k < image.data.length; k += 4) sum += image.data[k] + image.data[k + 1] + image.data[k + 2];
  return sum / (image.data.length / 4) / 765;
}

/** The brightness of `image`'s brightest `share` of pixels at their dimmest (0 to 1). */
function brightestOf(image: ImageData, share: number): number {
  const values: number[] = [];
  for (let k = 0; k < image.data.length; k += 4) {
    values.push((image.data[k] + image.data[k + 1] + image.data[k + 2]) / 765);
  }
  values.sort((a, b) => b - a);
  return values[Math.floor(values.length * share)];
}

/** The box round the stone's middle as the screen shows it (css px), or null if it's behind the camera. */
function stoneBox(): Area | null {
  const at = new Vec3(STONE.x, STONE_MIDDLE, STONE.z).project(G.camera);
  if (at.z > 1) return null;
  const x = (at.x + 1) / 2 * innerWidth;
  const y = (1 - at.y) / 2 * innerHeight;
  return { left: x - BOX_HALF, top: y - BOX_HALF, width: BOX_HALF * 2, height: BOX_HALF * 2 };
}

/** The whole window's area (css px). */
const windowArea = (): Area => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });

/** How many times a series rises through its middle (with a margin each side, so noise counts none). */
function risesOf(series: number[]): number {
  const low = Math.min(...series);
  const high = Math.max(...series);
  const middle = (low + high) / 2;
  const margin = (high - low) * 0.2;
  let rises = 0;
  let above = series[0] > middle;
  for (const value of series) {
    if (!above && value > middle + margin) {
      above = true;
      rises++;
    } else if (above && value < middle - margin) above = false;
  }
  return rises;
}

/** The stone's group in the chamber's room (named as `world/houses/trials.ts` builds it). */
function stoneGroup(): Node {
  const found = builtRoom('trials').group.getObjectByName('waking stone');
  if (!found) throw new Error('lab: trials: the chamber has no "waking stone" named');
  return found;
}

/** The stone's light over `LIGHT_FRAMES`: its box's brightness frame by frame, and the frame round it. */
async function lightSeries(lab: Lab): Promise<{ stone: number[]; veins: number[]; round: number[] }> {
  const box = stoneBox();
  if (!box) throw new Error('lab: trials: the stone is behind the camera');
  if (box.top < 0 || box.top + box.height > innerHeight || box.left < 0 || box.left + box.width > innerWidth)
    throw new Error('lab: trials: the stone is outside the camera frame');
  const stone: number[] = [];
  const veins: number[] = [];
  const round: number[] = [];
  for (let frame = 0; frame < LIGHT_FRAMES; frame++) {
    await lab.step(1);
    const seen = readOpaque(box);
    stone.push(brightnessOf(seen));
    veins.push(brightestOf(seen, VEIN_SHARE));
    if (frame % 30 === 0) round.push(brightnessOf(readOpaque(windowArea())));
  }
  return { stone, veins, round };
}

/** The stone's light read, its problems said (with `hidden` the canary's: the stone hidden, no light of its own). */
async function lightProblems(lab: Lab, hidden: boolean): Promise<{ line: string; problems: string[] }> {
  const { stone, veins, round } = await lightSeries(lab);
  const veinsDimmest = Math.min(...veins);
  const dimmest = Math.min(...stone);
  const brightest = Math.max(...stone);
  const roundMean = round.reduce((a, b) => a + b, 0) / round.length;
  const flashes = risesOf(stone) / (LIGHT_FRAMES / FRAMES_A_SECOND);
  const problems: string[] = [];
  const what = hidden ? 'with the stone hidden' : 'the stone';
  if (veinsDimmest < roundMean * BRIGHTER_THAN_ROUND) {
    problems.push(`${what}: its veins at their dimmest ${veinsDimmest.toFixed(3)}, under ${BRIGHTER_THAN_ROUND} `
      + `times the frame round it (${roundMean.toFixed(3)})`);
  }
  if (brightest < dimmest * PULSE_LEAST) {
    problems.push(`${what}: its light stands still (${dimmest.toFixed(3)} to ${brightest.toFixed(3)})`);
  }
  if (flashes > FLASHES_MOST) problems.push(`${what}: ${flashes.toFixed(2)} flashes a second, over ${FLASHES_MOST}`);
  const line = `${what}: its light ${dimmest.toFixed(3)} to ${brightest.toFixed(3)} of white (x${(brightest / dimmest)
    .toFixed(2)} over a pulse), its veins at least ${veinsDimmest.toFixed(3)}, the frame round it ${roundMean
    .toFixed(3)}, ${flashes.toFixed(2)} rises a second`;
  return { line, problems };
}

/** The frame's mean and slowest time standing in the chamber (ms, the browser's clock), each frame drawn. */
async function frameCost(lab: Lab): Promise<{ mean: number; worst: number }> {
  const times: number[] = [];
  for (let i = 0; i < COST_FRAMES; i++) {
    const from = window.__labClock.realNow();
    await lab.step(1);
    await window.__labClock.realFrame();
    times.push(window.__labClock.realNow() - from);
  }
  times.sort((a, b) => a - b);
  return { mean: times.reduce((a, b) => a + b, 0) / times.length, worst: times[times.length - 1] };
}

/** Whether `r` lies within the window. */
const withinWindow = (r: DOMRect): boolean =>
  r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;

/** The stone's card opened by E and checked; with `plant`, made wider than the window first (its canary). */
async function cardProblems(lab: Lab, moments: Pictured[], plant: boolean): Promise<{ lines: string[];
  problems: string[]; caught: boolean }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const stoneUse = villageObject('trialStone');
  if (!stoneUse) throw new Error('lab: trials: no trialStone object in the chamber');
  await stand(lab, stoneUse.stand, Math.PI);
  await useByE(lab, stoneUse, problems);
  await lab.step(CARD_FRAMES);
  if (!trialsOpen()) {
    problems.push('the stone\'s card: E at the stone opened nothing');
    return { lines, problems, caught: false };
  }
  const box = document.querySelector<HTMLElement>('#trials .tr-box')!;
  const unplant = plant ? await plantLayout(lab, box, { width: innerWidth * 2 }) : null;
  const parts = ['.tr-box', '.tr-name', '.tr-begin', '.tr-leave'];
  const rectOf = (sel: string): DOMRect => boxOf(document.querySelector(`#trials ${sel}`)!);
  const outside = parts.filter((sel) => !withinWindow(rectOf(sel)));
  await unplant?.();
  const caught = plant && outside.length > 0;
  if (!plant && outside.length) problems.push(`the stone's card: ${outside.join(', ')} leave the window`);
  const name = document.querySelector('#trials .tr-name')?.textContent ?? '';
  if (!name) problems.push('the stone\'s card names no trial');
  moments.push(await lab.screen('trials-card', [`the stone's card: ${name}`]));
  const r = boxOf(box);
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(CARD_FRAMES);
  if (trialsOpen()) problems.push('the stone\'s card: Escape left it open');
  lines.push(`the stone's card: "${name}", ${Math.round(r.width)}x${Math.round(r.height)} css px in a `
    + `${innerWidth}x${innerHeight} window, closed by Escape`);
  return { lines, problems, caught };
}

/** The chamber's stone: its light, the frame's cost and its card (`canary`: the stone hidden, the card too wide). */
export async function stoneChecked(lab: Lab, moments: Pictured[], canary: boolean): Promise<StoneSeen> {
  const lines: string[] = [];
  const problems: string[] = [];
  // (stood off to one side of it and back, the stone before him and clear of his body over the shoulder)
  const facing = Math.atan2(-SIDE_STAND, -SIDE_STAND);
  await stand(lab, [STONE.x + SIDE_STAND, STONE.z + SIDE_STAND], facing);
  // (the camera brought round behind him: left as the last stand had it, the stone stood at the frame's corner)
  // The stone floats above eye level. At the walking pitch the sample can land
  // on the loading report instead of the veins, with the rock above the frame.
  putAway();
  const pitch = viewPitch();
  faceCamera(facing);
  lookBy(0, (-0.16 - pitch) / CAMERA.lookSpeed);
  settleCamera(G.player.pos);
  await lab.step(30);
  const cost = await frameCost(lab);
  const fps = 1000 / cost.mean;
  lines.push(`in the chamber: frames ${cost.mean.toFixed(1)} ms on average (${fps.toFixed(0)} a second on this PC, `
    + `capped by its display), the slowest ${cost.worst.toFixed(1)} ms`);
  const light = await lightProblems(lab, false);
  lines.push(light.line);
  problems.push(...light.problems);
  moments.push(await lab.screen('trials-stone-near', ['the Waking Stone close up']));
  let lightCaught = true;
  if (canary) {
    const group = stoneGroup();
    group.visible = false;
    try {
      const hidden = await lightProblems(lab, true);
      lines.push(hidden.line);
      lightCaught = hidden.problems.length > 0;
    } finally {
      group.visible = true;
    }
  }
  lookBy(0, (pitch - viewPitch()) / CAMERA.lookSpeed);
  const card = await cardProblems(lab, moments, canary);
  lines.push(...card.lines);
  problems.push(...card.problems);
  if (canary) {
    const hiddenSeen = lightCaught ? 'found' : 'unseen';
    const wideSeen = card.caught ? 'found' : 'unseen';
    lines.push(`canary: the stone hidden ${hiddenSeen}, its card too wide ${wideSeen}`);
  }
  return { lines, problems, caught: lightCaught && card.caught };
}

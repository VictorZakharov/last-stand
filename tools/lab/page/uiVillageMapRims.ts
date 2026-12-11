// tools/lab ui `villageMapUnfold`'s rims: the frame along the unfolding sheet's outer rim, in the clear margin round
// its panels' paper, drawn the same with the panels as without them. From the owner, of the map unfolding seen
// from above: "there is thin grey/white line at the top ... it appears briefly, then disappears". The engine read every
// map repeated at its edges, so a panel's clear rim took its picture's far edge, the opaque fold, as its smaller
// levels were read: a pale line round the sheet as its leaves turned (Bulwark's `CLAMPED_FLAG`, the game's
// `TUNE.edgesClamped`). Read at moments of the unfolding: the panels drawn, then left undrawn two frames (the engine
// shows a change of `visible` a frame late) and read, and a frame after that read again, which says what the world
// moves there by itself (the grass, the dim behind the sheet deepening). Its canary reads every map repeated again.
import { leavesShown, panelsUnseen, rimsShown } from '../../../src/ui/villageMapLeaves';
import { setVillageMap } from '../../../src/ui/villageMap';
import { project } from '../../../src/ui/floaters';
import { TUNE } from '../../../src/engine/globals';
import { CHANGED_BY } from './changedPixels';
import { readOpaque } from './pixels';
import { rimPoints, type ScreenPoint, type ScreenRim } from './rimPoints';
import type { Lab } from './lab';
import type { Vec3 } from '../../../src/engine/api/index.ts';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_RIM_CANARY = { name: 'a line along the rim', what: 'every map read repeated at its edges' };
/** frames for the map to fold away (`FOLD_TIME` in `ui/villageMap.ts`, and some) */
const FOLD_FRAMES = 70;
/** the frames into the unfolding the rim is read at: its leaves turning, the line's moments */
const READ_AT = [20, 25, 30, 35, 40];
/** how far into the clear margin round the paper its rim is read, a share of the margin's least depth: the line lay
 *  on the quad's own edge, and read at half that depth the canary changed 0.2% of the points, as the fix does */
const CLEAR_WITHIN = 0.1;
/** the most of the rim's points the panels may change past what the world changes there by itself: with the fix
 *  0.3% at most, the canary 1.9 to 11.8% */
const CHANGED_MOST = 0.01;

/** The rim read at one moment: how many points, how many the panels change, how many the world alone. */
interface RimRead {
  frame: number;
  points: number;
  changed: number;
  moving: number;
}

/** What the rims' reads say, and what of them is wrong. */
export interface RimsFound {
  lines: string[];
  problems: string[];
}

/** The pixel of `image` (the whole window, at the drawing buffer's pixels) at `point` (css px): its red, green and
 *  blue, or none off the picture. */
function pixelAt(image: ImageData, point: ScreenPoint): number[] | null {
  const ratio = image.width / innerWidth;
  const x = Math.floor(point.x * ratio);
  const y = Math.floor(point.y * ratio);
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return null;
  const at = (y * image.width + x) * 4;
  return [image.data[at], image.data[at + 1], image.data[at + 2]];
}

/** How many of `points` differ between pictures `one` and `other` past a frame's grain. */
function changedAt(points: ScreenPoint[], one: ImageData, other: ImageData): number {
  let count = 0;
  for (const point of points) {
    const first = pixelAt(one, point);
    const second = pixelAt(other, point);
    if (!first || !second) continue;
    const by = Math.abs(first[0] - second[0]) + Math.abs(first[1] - second[1]) + Math.abs(first[2] - second[2]);
    if (by > CHANGED_BY) count++;
  }
  return count;
}

/** The whole window as just drawn. */
const wholeFrame = (): ImageData => readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });

/** The rim's points as the sheet stands now. */
function rimNow(): ScreenPoint[] {
  const onScreen = ([from, to]: Vec3[]): ScreenRim => ({
    from: project(from.x, from.y, from.z),
    to: project(to.x, to.y, to.z),
  });
  const quads = leavesShown().map((corners) => corners.map((corner) => project(corner.x, corner.y, corner.z)));
  return rimPoints(rimsShown(CLEAR_WITHIN).map(onScreen), quads);
}

/** The rim read now: the frame with the panels, without them, and a frame after. */
async function readRim(lab: Lab, frame: number): Promise<RimRead> {
  const points = rimNow();
  const shown = wholeFrame();
  panelsUnseen(true);
  await lab.step(2);
  const without = wholeFrame();
  await lab.step(1);
  const again = wholeFrame();
  panelsUnseen(false);
  const changed = changedAt(points, shown, without);
  const moving = changedAt(points, without, again);
  return { frame, points: points.length, changed, moving };
}

/** The map put away, then opened and its rim read at `READ_AT`. */
async function readRims(lab: Lab): Promise<RimRead[]> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  setVillageMap(true);
  const reads: RimRead[] = [];
  let frame = 0;
  for (const at of READ_AT) {
    await lab.step(at - frame);
    reads.push(await readRim(lab, at));
    frame = at + 3;
  }
  return reads;
}

/** How much of a read's rim the panels change, past the world: a share of its points. */
const rimShare = (read: RimRead): number => Math.max(0, read.changed - read.moving) / Math.max(1, read.points);

/** What the reads say, and what of them is wrong, as `state`'s problems. */
function rimsFound(reads: RimRead[], state: string): RimsFound {
  const read = reads.filter((each) => each.points > 0);
  const problems: string[] = [];
  if (!read.length) problems.push(`${state}: no rim read: the sheet never showed at its moments`);
  const over = read.filter((each) => rimShare(each) > CHANGED_MOST);
  for (const each of over) {
    problems.push(`${state}: ${VILLAGE_MAP_RIM_CANARY.name}: ${(rimShare(each) * 100).toFixed(1)}% of the `
      + `rim's ${each.points} points drawn by the panels at frame ${each.frame} (${each.moving} moved by the world)`);
  }
  const shares = read.map((each) => `${(rimShare(each) * 100).toFixed(1)}%`).join(' ');
  const line = `  its rim, where the paper is clear, changed by the panels at frames ${READ_AT.join(', ')}: ${shares}`;
  return { lines: [line], problems };
}

/** The rims read through an unfolding, as `state`'s problems (in the view the page is in: the unfolding's own state
 *  reads from above, `villageMapViews` over the shoulder); with the canary, again with every map read repeated,
 *  which must be found. */
export async function villageMapRims(canary: boolean, lab: Lab, state = 'villageMapUnfold'): Promise<RimsFound> {
  const found = rimsFound(await readRims(lab), state);
  if (!canary) return found;
  const held = TUNE.edgesClamped;
  TUNE.edgesClamped = 0;
  const planted = rimsFound(await readRims(lab), state);
  TUNE.edgesClamped = held;
  const plantedLines = planted.lines.map((line) => `${line} (canary: ${VILLAGE_MAP_RIM_CANARY.what})`);
  return { lines: [...found.lines, ...plantedLines], problems: [...found.problems, ...planted.problems] };
}

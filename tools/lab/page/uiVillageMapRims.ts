// tools/lab ui `villageMapUnfold`'s rims: the frame along the unfolding sheet's outer rim, in the clear margin round
// its panels' paper, drawn the same with the panels as without them. From the owner, of the map unfolding seen
// from above: "there is thin grey/white line at the top ... it appears briefly, then disappears". The engine read every
// map repeated at its edges, so a panel's clear rim took its picture's far edge, the opaque fold, as its smaller
// levels were read: a pale line round the sheet as its leaves turned (Bulwark's `CLAMPED_FLAG`, the game's
// `TUNE.edgesClamped`). Read at moments of the unfolding, each drawn again with nothing moved on: with the panels,
// without them, and without them once more, which says what a moment drawn twice differs by itself (its grain).
// Stepped on between its reads, the grass swaying beside the paper read as a line round it, 1.2 to 1.9% of the rim.
// Its canary reads every map repeated again. A read over the limit keeps a pair of close-ups for the state's pictures.
import { leavesShown, panelsUnseen, rimsShown } from '../../../src/ui/villageMapLeaves';
import { setVillageMap } from '../../../src/ui/villageMap';
import { project } from '../../../src/ui/floaters';
import { TUNE } from '../../../src/engine/globals';
import * as renderer from '../../../src/core/renderer';
import { CHANGED_BY } from './changedPixels';
import { readOpaque } from './pixels';
import { rimPoints, type RimPoint, type ScreenPoint, type ScreenRim } from './rimPoints';
import type { Lab, Pictured } from './lab';
import type { Vec3 } from '../../../src/engine/api/index.ts';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_RIM_CANARY = { name: 'a line along the rim', what: 'every map read repeated at its edges' };
/** frames for the map to fold away (`FOLD_TIME` in `ui/villageMap.ts`, and some) */
const FOLD_FRAMES = 70;
/** how many times a moment is drawn for a read: the engine shows a change of `visible` a frame late */
const DRAWN = 2;
/** the frames into the unfolding the rim is read at: its leaves turning, the line's moments */
const READ_AT = [20, 25, 30, 35, 40];
/** how far into the clear margin round the paper its rim is read, a share of the margin's least depth: the line lay
 *  on the quad's own edge, and read at half that depth the canary changed 0.2% of the points, as the fix does */
const CLEAR_WITHIN = 0.1;
/** how far off the rim (css px) a point is held to: a line stops short of it, the sheet's soft shade on a wall close
 *  behind it goes past (the Thornwood's sign: 7% of the rim read as a line) */
const BESIDE = 3;
/** the most of the rim's points a line may be drawn along past what differs there by itself: with the fix 0.1% at
 *  most, the canary 6.3 to 23% from above, and over the shoulder the margin left uncut 3.6 to 11.3% */
const CHANGED_MOST = 0.02;

/** a close-up's size round what changed (the drawing buffer's pixels) and how many times its pixels it's pictured */
const PAIR = { width: 320, height: 160, magnify: 3 };

/** the close-ups of the reads over the limit, till the state's pictures take them */
const pairs: Pictured[] = [];

/** The rim read at one moment: how many points, how many the panels change, how many differ drawn twice. */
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

/** How far pictures `one` and `other` differ at `point`: their channels' differences together (0 off them). */
function changeAt(point: ScreenPoint, one: ImageData, other: ImageData): number {
  const first = pixelAt(one, point);
  const second = pixelAt(other, point);
  if (!first || !second) return 0;
  return Math.abs(first[0] - second[0]) + Math.abs(first[1] - second[1]) + Math.abs(first[2] - second[2]);
}

/** The point `BESIDE` off `point` straight across its rim, to `side` (1 or -1). */
const beside = ({ x, y, across }: RimPoint, side: number): ScreenPoint =>
  ({ x: x + across.x * BESIDE * side, y: y + across.y * BESIDE * side });

/** Those of `points` where pictures `one` and `other` differ by a line: past a frame's grain more than they do
 *  beside the rim, on the side they differ less (the paper lies on the other). */
function changedAt(points: RimPoint[], one: ImageData, other: ImageData): ScreenPoint[] {
  return points.filter((point) => {
    const by = changeAt(point, one, other);
    if (by <= CHANGED_BY) return false;
    const round = Math.min(changeAt(beside(point, 1), one, other), changeAt(beside(point, -1), one, other));
    return by - round > CHANGED_BY;
  });
}

/** Of the changed points, the middle one: along the rim they lie in its longest run, not at a stray one. */
const middleChanged = (changed: ScreenPoint[]): ScreenPoint => changed[Math.floor(changed.length / 2)];

/** The moment close up round `at`: with the panels over without them. */
function keepPair(frame: number, at: ScreenPoint, shown: ImageData, without: ImageData): void {
  const ratio = shown.width / innerWidth;
  const left = Math.round(at.x * ratio - PAIR.width / 2);
  const top = Math.round(at.y * ratio - PAIR.height / 2);
  const small = document.createElement('canvas');
  small.width = PAIR.width;
  small.height = PAIR.height * 2;
  const drawn = small.getContext('2d')!;
  drawn.putImageData(shown, -left, -top, left, top, PAIR.width, PAIR.height);
  drawn.putImageData(without, -left, PAIR.height - top, left, top, PAIR.width, PAIR.height);
  const pair = document.createElement('canvas');
  pair.width = small.width * PAIR.magnify;
  pair.height = small.height * PAIR.magnify;
  const context = pair.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(small, 0, 0, pair.width, pair.height);
  const tile = { view: 'screen' as const, png: pair.toDataURL('image/png'), width: pair.width, height: pair.height };
  pairs.push({ label: `the rim at frame ${frame}`, tiles: [tile], notes: ['with the panels over without them'] });
}

/** The close-ups kept of the reads over the limit, given once. */
export const rimPairs = (): Pictured[] => pairs.splice(0);

/** The whole window as just drawn. */
const wholeFrame = (): ImageData => readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });

/** The rim's points as the sheet stands now. */
function rimNow(): RimPoint[] {
  const onScreen = ([from, to]: Vec3[]): ScreenRim => ({
    from: project(from.x, from.y, from.z),
    to: project(to.x, to.y, to.z),
  });
  const quads = leavesShown().map((corners) => corners.map((corner) => project(corner.x, corner.y, corner.z)));
  return rimPoints(rimsShown(CLEAR_WITHIN).map(onScreen), quads);
}

/** The moment as it stands, drawn and read: no frame of the game's between. */
function momentDrawn(): ImageData {
  for (let time = 0; time < DRAWN; time++) renderer.render();
  return wholeFrame();
}

/** The rim read now: the moment with the panels, without them, and without them again. */
function readRim(frame: number): RimRead {
  const points = rimNow();
  const shown = momentDrawn();
  panelsUnseen(true);
  const without = momentDrawn();
  const again = momentDrawn();
  panelsUnseen(false);
  const changed = changedAt(points, shown, without);
  const moving = changedAt(points, without, again);
  const read = { frame, points: points.length, changed: changed.length, moving: moving.length };
  if (rimShare(read) > CHANGED_MOST) keepPair(frame, middleChanged(changed), shown, without);
  return read;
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
    reads.push(readRim(at));
    frame = at;
  }
  return reads;
}

/** How much of a read's rim the panels change, past what differs by itself: a share of its points. */
const rimShare = (read: RimRead): number => Math.max(0, read.changed - read.moving) / Math.max(1, read.points);

/** What the reads say, and what of them is wrong, as `state`'s problems. */
function rimsFound(reads: RimRead[], state: string): RimsFound {
  const read = reads.filter((each) => each.points > 0);
  const problems: string[] = [];
  if (!read.length) problems.push(`${state}: no rim read: the sheet never showed at its moments`);
  const over = read.filter((each) => rimShare(each) > CHANGED_MOST);
  for (const each of over) {
    problems.push(`${state}: ${VILLAGE_MAP_RIM_CANARY.name}: ${(rimShare(each) * 100).toFixed(1)}% of the `
      + `rim's ${each.points} points drawn by the panels at frame ${each.frame} (${each.moving} differ drawn twice)`);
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

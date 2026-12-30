// tools/lab ui `villageMapUnfold`: the village's map as it unfolds (src/ui/villageMapFold.ts), with motion let run
// (the lab's pages ask for reduced motion, under which it opens flat and fades). From the owner: "how it unfolds
// should be fancy too", then, of panels squeezed flat on the screen: "map unfolds flat... so it doesn't give a 3D
// feeling". It unfolds as a real sheet before the camera now (src/ui/villageMapLeaves.ts), so it's read off that
// sheet's panels, their corners through the camera onto the screen, every few frames from M to flat: it starts a
// folded packet, a leaf wide and half the sheet tall; it's seen in depth (a leaf's far edge drawn shorter than its
// near one); across the screen it only ever opens, but for the little a leant sheet's dropped half is drawn narrower
// as the sheet comes upright (`CLOSES_MOST`; down it, the leant packet is drawn shorter as it rises to the eye's
// height: `leavesAt`'s unit test holds the fold itself to opening); it settles where the flat sheet lies, which then
// takes its place. Pictured at six moments. Its canary opens it with motion reduced, which shows no packet and
// nothing in depth.
import { setVillageMap } from '../../../src/ui/villageMap';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { project } from '../../../src/ui/floaters';
import { boxOf } from './lab';
import { rimPairs, villageMapRims } from './uiVillageMapRims';
import type { Lab, Pictured } from './lab';
import type { TouchFound } from './uiTouch';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_UNFOLD_CANARY = { name: 'never a folded packet', what: 'the map opened with motion reduced' };
/** frames for the map to unfold or fold (`FOLD_TIME` in `ui/villageMap.ts`, and some), and between two reads */
const FOLD_FRAMES = 70;
/** the frames more till the flat sheet has come to its own light and the real one under it is gone (`LIT_TIME`
 *  there) */
const LIT_FRAMES = 44;
const READ_EVERY = 4;
/** the frames into the unfolding each picture is taken at */
const PICTURED_AT = [7, 19, 29, 41, 53, 70];
/** the frames into it the state stands at for its own picture and checks of the page */
const HELD_AT = 35;
/** the most of the sheet the folded packet may show across and down, and how much shorter a leaf's far edge must be
 *  drawn than its near one at some moment for the sheet to read as one in space (a share of the near edge). Down, the
 *  packet is its upper half leant back and the lower half hung edge on behind the fold across: 71% of the sheet's
 *  height at the most with no perspective at all (the lean's cosine and sine, halved), under 62% on a desktop, a
 *  tablet and a phone held sideways and 64% on a phone held upright, whose sheet is small for its distance */
const PACKET_MOST = { across: 0.3, down: 0.72 };
const DEPTH_LEAST = 0.08;
/** the shortest an edge is read at (css px): a leaf seen edge on has edges a pixel or two long, which say nothing */
const EDGE_LEAST_PX = 40;
/** how far it may close between two reads (a share of the sheet's width: the leant sheet's dropped half hangs
 *  nearer the eye than the fold across it and goes back as the sheet comes upright, drawn up to 2% narrower, which
 *  closes no fold; a leaf folding back is a quarter of it), how far the settled sheet's edges may lie from the flat
 *  one's (a share of its width), and how far in the flat one must be once it's open (`--vm-flat`) */
const CLOSES_MOST = 0.03;
const SETTLES_WITHIN = 0.012;
const FLAT_LEAST = 0.99;

/** A point on the screen (css px). */
interface Point {
  x: number;
  y: number;
}

/** A box on the screen (css px). */
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The real sheet at a moment of its unfolding: its box on the screen (none: it isn't shown), how much shorter the
 *  most foreshortened panel's far edge is than its near one, and how far in the flat sheet is. */
interface Unfolding {
  frame: number;
  box: Box | null;
  depth: number;
  flat: number;
}

/** A moment the real sheet showed at. */
type Shown = Unfolding & { box: Box };

/** How much shorter the shorter of two opposite edges is than the longer, as a share of the longer; 0 for edges too
 *  short to read. */
function shorter(one: number, other: number): number {
  const longest = Math.max(one, other);
  return longest >= EDGE_LEAST_PX ? 1 - Math.min(one, other) / longest : 0;
}

/** How far `quad` (lower left, lower right, upper right, upper left) is from a rectangle seen square on: the most
 *  one of its edges is shorter than the edge across from it. */
function foreshortened(quad: Point[]): number {
  const span = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y);
  const [lowLeft, lowRight, upRight, upLeft] = quad;
  const acrossWays = shorter(span(lowLeft, lowRight), span(upLeft, upRight));
  const upWays = shorter(span(lowLeft, upLeft), span(lowRight, upRight));
  return Math.max(acrossWays, upWays);
}

/** How far in the flat sheet is (`--vm-flat` on the map's root). */
function flatNow(): number {
  const root = document.querySelector<HTMLElement>('#vmap');
  return root ? Number(root.style.getPropertyValue('--vm-flat')) || 0 : 0;
}

/** The box round `points`. */
function boxRound(points: Point[]): Box {
  return {
    left: Math.min(...points.map((point) => point.x)),
    right: Math.max(...points.map((point) => point.x)),
    top: Math.min(...points.map((point) => point.y)),
    bottom: Math.max(...points.map((point) => point.y)),
  };
}

/** The map read at `frame` of its unfolding. */
function readUnfolding(frame: number): Unfolding {
  const quads = leavesShown().map((corners) => corners.map((corner) => project(corner.x, corner.y, corner.z)));
  const flat = flatNow();
  if (!quads.length) return { frame, box: null, depth: 0, flat };
  return { frame, box: boxRound(quads.flat()), depth: Math.max(...quads.map(foreshortened)), flat };
}

/** The map put away, then opened and read every few frames till it lies flat. */
async function unfoldRead(lab: Lab): Promise<Unfolding[]> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  setVillageMap(true);
  const read: Unfolding[] = [];
  for (let frame = READ_EVERY; frame <= FOLD_FRAMES; frame += READ_EVERY) {
    await lab.step(READ_EVERY);
    read.push(readUnfolding(frame));
  }
  await lab.step(LIT_FRAMES);
  read.push(readUnfolding(FOLD_FRAMES + LIT_FRAMES));
  return read;
}

const across = (moment: Shown): number => moment.box.right - moment.box.left;
const down = (moment: Shown): number => moment.box.bottom - moment.box.top;
const share = (px: number, of: number): string => `${((px / of) * 100).toFixed(0)}%`;

/** How far the settled sheet's edges lie from the flat one's (css px). */
function offFlat(last: Shown, sheet: DOMRect): number {
  return Math.max(
    Math.abs(last.box.left - sheet.left),
    Math.abs(last.box.right - sheet.right),
    Math.abs(last.box.top - sheet.top),
    Math.abs(last.box.bottom - sheet.bottom),
  );
}

/** What's wrong with how the sheet opened: no packet to begin with, never in depth, narrowing on the way. */
function openingProblems(shown: Shown[], sheet: DOMRect): string[] {
  const problems: string[] = [];
  const first = shown[0];
  if (!first || across(first) > PACKET_MOST.across * sheet.width || down(first) > PACKET_MOST.down * sheet.height) {
    const seen = first
      ? `${share(across(first), sheet.width)} of the sheet across and ${share(down(first), sheet.height)} down at `
        + `frame ${first.frame}`
      : 'no folded sheet was shown';
    problems.push(`${VILLAGE_MAP_UNFOLD_CANARY.name}: ${seen}`);
  }
  const deepest = Math.max(0, ...shown.map((moment) => moment.depth));
  if (deepest < DEPTH_LEAST) {
    problems.push(`never seen in depth: a leaf's far edge at most ${(deepest * 100).toFixed(0)}% shorter than its `
      + 'near one');
  }
  for (const [i, moment] of shown.entries()) {
    const before = shown[i - 1];
    if (!before) continue;
    const closed = across(before) - across(moment);
    if (closed <= CLOSES_MOST * sheet.width) continue;
    problems.push(`it closed ${closed.toFixed(1)} px at frame ${moment.frame}`);
  }
  return problems;
}

/** What's wrong with how it ended: settled off the flat sheet's place, or the flat sheet not in its stead. */
function settlingProblems(shown: Shown[], end: Unfolding, sheet: DOMRect): string[] {
  const problems: string[] = [];
  const last = shown[shown.length - 1];
  if (last && offFlat(last, sheet) > SETTLES_WITHIN * sheet.width) {
    problems.push(`it settles ${offFlat(last, sheet).toFixed(1)} px off where the flat sheet lies (frame `
      + `${last.frame})`);
  }
  if (end.box || end.flat < FLAT_LEAST) {
    problems.push(`the flat sheet hasn't taken its place once open (in ${end.flat.toFixed(2)}, the folded one `
      + `${end.box ? 'still shown' : 'gone'})`);
  }
  return problems;
}

/** What an unfolding's reads say, and what of it is wrong. */
function unfoldFound(read: Unfolding[]): TouchFound {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const shown = read.filter((moment): moment is Shown => moment.box !== null);
  const found = [...openingProblems(shown, sheet), ...settlingProblems(shown, read[read.length - 1], sheet)];
  const problems = found.map((problem) => `villageMapUnfold: ${problem}`);
  const first = shown[0];
  if (!first) return { lines: [], problems };
  const deepest = Math.max(...shown.map((moment) => moment.depth));
  const widths = shown.map((moment) => share(across(moment), sheet.width)).join(' ');
  const lines = [
    `  unfolds from a packet ${share(across(first), sheet.width)} of the sheet across, `
      + `${share(down(first), sheet.height)} down, to the whole of it, a leaf's far edge up to `
      + `${(deepest * 100).toFixed(0)}% shorter than its near one on the way`,
    `  across, every ${READ_EVERY} frames: ${widths}`,
  ];
  return { lines, problems };
}

/** The map unfolding, motion let run, held part open. */
export async function openVillageMapUnfold(lab: Lab): Promise<void> {
  await lab.reduceMotion(false);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  setVillageMap(true);
  await lab.step(HELD_AT);
}

/** The unfolding read from M to flat, and its rim (`uiVillageMapRims.ts`); with the canary, again with motion
 *  reduced and with every map read repeated, each of which must be found. */
export async function villageMapUnfolds(canary: boolean, lab: Lab): Promise<TouchFound> {
  const found = unfoldFound(await unfoldRead(lab));
  const rims = await villageMapRims(canary, lab);
  const lines = [...found.lines, ...rims.lines];
  if (!canary) return { lines, problems: [...found.problems, ...rims.problems] };
  await lab.reduceMotion(true);
  const planted = unfoldFound(await unfoldRead(lab));
  await lab.reduceMotion(false);
  return { lines, problems: [...found.problems, ...rims.problems, ...planted.problems] };
}

/** The unfolding pictured at its moments, the sheet's box alone, and its rim close up where it was over its limit. */
export async function villageMapUnfoldPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  setVillageMap(true);
  const pictured: Pictured[] = rimPairs();
  let frame = 0;
  for (const at of PICTURED_AT) {
    await lab.step(at - frame);
    frame = at;
    pictured.push(await lab.screen(`unfolding, frame ${at}`, [], '#vmap'));
  }
  return pictured;
}

/** The map put away, and motion reduced again. */
export async function closeVillageMapUnfold(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  await lab.reduceMotion(true);
}

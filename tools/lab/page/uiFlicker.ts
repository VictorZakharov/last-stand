// A screen's switches (its tabs, its sections, its entries) each read off the engine's canvas before the click,
// every frame after it and once nothing is left to paint or lay out: each frame between must show, pixel by pixel,
// what was there before or what settles (a page held a frame or two till its words are painted is no flicker), so
// any part of the screen drawn empty, laid out otherwise first or shifted after
// is one. From play: "in guide and in play together
// when switching tabs there is noticeable flicker and/or layout shift". `uiTabSwitch.ts` is the pause menu's, which
// found the first (its pages' texts unmeasured their first frame). The canary hides the switched-to screen its first
// frame, which must be read as a flicker.
import { boxOf, type Lab, type Pictured } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { atlasRepacks } from '../../../src/ui/overlay/layer';
import { labelsWaiting } from '../../../src/ui/kit/kitCounts';
// (as a namespace: an A/B's other tree may not have it, and a named import would stop the module loading)
import * as sheet from '../../../src/ui/kit/sheet';

/** A switch: what it's called in the report and how it's made, as a player makes it (a click on the control). */
export interface Switch {
  name: string;
  go: () => void;
}

/** A screen whose switches are read: the element whose drawn box is read, and its switches in turn. */
export interface Switches {
  /** the state's name, said in each problem */
  state: string;
  /** the element read: the part of the screen a switch changes, and what lies round it */
  cell: string;
  switches: Switch[];
  /** the canary's plant: the screen hidden for the switch's first frame, given back by the function it returns */
  hide: () => () => void;
}

/** the most frames a switch is given to settle, and the most of its pixels a frame between may differ by */
const SETTLE_MOST = 40;
const CHANGED_MOST = 0.005;
/** the most frames a switch may take to show its page: a tenth of a second at 144 a second, its old page drawn whole
 *  meanwhile. It was 3 while a frame painted up to 90 texts; at 32 texts and 240,000 pixels a frame (`PAINTS_A_FRAME`,
 *  `PAINTS` in src/ui/kit/kitCounts.ts, against stalls of 24 to 229 ms) a page of the guide takes 4 to 14 */
const SHOWN_MOST = 15;
/** and where its box holds more pixels than this (an upright tablet's, at two pixels to one): a frame paints texts by
 *  their pixels, so a hero's page there takes 17 */
const LARGE_SCREEN = { pixels: 3e6, most: 20 };
/** how far apart a pixel's channels may be (summed, of 255 each) and still be the same: a frame's grain */
const GRAIN = 24;

/** the problem the canary must raise */
export const FLICKER_CANARY = { name: 'flickers', what: 'the screen hidden its first frame' };

/** the worst switch's first frame and settled one, pictured */
const worst: { apart: number; images: ImageData[] } = { apart: -1, images: [] };

/** The cell as it's drawn on the engine's canvas, this frame. */
function cellNow(selector: string): ImageData {
  const cell = document.querySelector(selector);
  if (!cell) throw new Error(`flicker: no ${selector}`);
  const box = boxOf(cell);
  return readOpaque({ left: box.left, top: box.top, width: box.width, height: box.height });
}

/** Whether a tree's build is still being made in steps, or holds a rewrite till it's ready (where the tree has
 *  them). */
function stepping(): boolean {
  const trees = sheet as { treesUnfinished?: () => boolean; treesHolding?: () => boolean };
  return (trees.treesUnfinished?.() ?? false) || (trees.treesHolding?.() ?? false);
}

/** Whether a screen is still being made: a text left to paint, a tree built in steps or holding a rewrite. */
export const screenMaking = (): boolean => labelsWaiting() || stepping();

/** Frames stepped until nothing is left to make, at most `SETTLE_MOST`. */
async function settle(lab: Lab): Promise<void> {
  let frames = 0;
  do {
    await lab.step(1);
    frames++;
  } while (screenMaking() && frames < SETTLE_MOST);
  await lab.step(2);
}

/** Whether pixel `at` (its first channel's index) of two pictures is the same, within a frame's grain. */
function samePixel(one: Uint8ClampedArray, other: Uint8ClampedArray, at: number): boolean {
  const apart = Math.abs(one[at] - other[at]) + Math.abs(one[at + 1] - other[at + 1])
    + Math.abs(one[at + 2] - other[at + 2]);
  return apart <= GRAIN;
}

/** The share of `frame`'s pixels that are neither what `before` showed there nor what `settled` does. */
function neitherShare(frame: ImageData, before: ImageData, settled: ImageData): number {
  const sized = (picture: ImageData) => picture.width === frame.width && picture.height === frame.height;
  if (!sized(before) || !sized(settled)) return 1;
  let neither = 0;
  for (let at = 0; at < frame.data.length; at += 4) {
    if (!samePixel(frame.data, before.data, at) && !samePixel(frame.data, settled.data, at)) neither++;
  }
  return neither / (frame.data.length / 4);
}

/** The most frames a switch may take to show in the box `cell` finds. */
function mostFrames(cell: string): number {
  const { width, height } = cellNow(cell);
  return width * height > LARGE_SCREEN.pixels ? LARGE_SCREEN.most : SHOWN_MOST;
}

/** How many frames after the click the settled page first shows (within `CHANGED_MOST` of it): from play, "switching
 *  tabs takes 1-2sec, no flicker, but still unacceptable, should be instant". */
function framesTillShown(between: ImageData[], settled: ImageData): number {
  const shownAt = between.findIndex((frame) => neitherShare(frame, settled, settled) <= CHANGED_MOST);
  return shownAt < 0 ? between.length + 1 : shownAt + 1;
}

/** One switch as read: the worst share of a frame between apart from both sides, and the frames it took to show. */
interface Switched {
  apart: number;
  frames: number;
  wait: string;
}

/** What each frame waited for in turn, a run of the same said once with its length (`text+hold x4, ready`), and how
 *  far each run's worst frame was from both sides where it was at all. */
function runsOf(waits: string[], aparts: number[]): string {
  const runs: { wait: string; frames: number; apart: number }[] = [];
  waits.forEach((wait, i) => {
    const last = runs.at(-1);
    if (last?.wait === wait) {
      last.frames++;
      last.apart = Math.max(last.apart, aparts[i]);
    } else runs.push({ wait, frames: 1, apart: aparts[i] });
  });
  return runs.map(({ wait, frames, apart }) => wait + (frames > 1 ? ` x${frames}` : '')
    + (apart > CHANGED_MOST ? ` (${(apart * 100).toFixed(1)}% apart)` : '')).join(', ');
}

/** The frames after `go` till it settles, against what showed before and what settles: the worst share apart. */
async function oneSwitch(lab: Lab, screen: Switches, go: () => void, canary: boolean): Promise<Switched> {
  const before = cellNow(screen.cell);
  go();
  const unplant = canary ? screen.hide() : null;
  const between: ImageData[] = [];
  const repacks = atlasRepacks.count;
  const waits: string[] = [];
  let pending = '';
  do {
    await lab.step(1);
    between.push(cellNow(screen.cell));
    waits.push([labelsWaiting() && 'text', sheet.treesUnfinished?.() && 'layout',
      sheet.treesHolding?.() && 'hold'].filter(Boolean).join('+') || 'ready');
    if (between.length === SHOWN_MOST + 1) pending = textsUnpainted().slice(0, 4).join(', ').slice(0, 150);
    unplant?.();
    // (the browser let go between frames, as a player's is, once the frame is read: a picture of the new page loads on
    // its time, and stepped without a break it never came while the page waited for it)
    await window.__labClock.realFrame();
  } while (screenMaking() && between.length < SETTLE_MOST);
  await settle(lab);
  const settled = cellNow(screen.cell);
  const aparts: number[] = [];
  for (const frame of between) {
    const share = neitherShare(frame, before, settled);
    aparts.push(share);
    if (share > worst.apart) {
      worst.apart = share;
      worst.images = [frame, settled];
    }
  }
  const frames = framesTillShown(between, settled);
  const wait = runsOf(waits, aparts) + ', atlas repacks ' + (atlasRepacks.count - repacks)
    + (pending ? ', missing ' + pending : '');
  return { apart: Math.max(...aparts), frames, wait };
}

/** Each switch drawn whole from its first frame: a line for each, a problem for each that flickers. */
export async function switchesShown(lab: Lab, screen: Switches, canary: boolean):
  Promise<{ lines: string[]; problems: string[] }> {
  worst.apart = -1;
  worst.images = [];
  await settle(lab);
  const lines: string[] = [];
  const problems: string[] = [];
  for (const each of screen.switches) {
    const { apart, frames, wait } = await oneSwitch(lab, screen, each.go, canary);
    const said = `${each.name}: ${(apart * 100).toFixed(2)}% of a frame between neither before nor settled`;
    lines.push(`  ${said}, shown in ${frames} frame${frames === 1 ? '' : 's'}`);
    if (apart > CHANGED_MOST) problems.push(`${screen.state}: ${FLICKER_CANARY.name}: ${said} (${wait})`);
    if (frames > mostFrames(screen.cell))
      problems.push(`${screen.state}: ${each.name}: shown ${frames} frames after the click (${wait})`);
  }
  return { lines, problems };
}

/** The worst switch's first frame and settled one. */
export async function worstSwitchPictured(): Promise<Pictured[]> {
  return worst.images.map((image, at) => ({
    label: at ? 'the worst switch, settled' : 'the worst switch, its worst frame between',
    tiles: [{ view: 'screen', png: canvasOf(image).toDataURL('image/png'), width: image.width, height: image.height }],
    notes: [],
  }));
}

/** A click on the first element matching `selector`, as a player's: the switch's control. */
export function clickOn(selector: string): () => void {
  return () => {
    const control = document.querySelector<HTMLElement>(selector);
    if (!control) throw new Error(`flicker: no ${selector} to click`);
    control.click();
  };
}

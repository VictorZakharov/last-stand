// The atlas the world's overlays are drawn from (ui/overlay): one texture, every label painted into a slot of its
// own when it changes, and the slots painted in a frame sent together as it's drawn (`atlasRows.ts`).
import { overlayAtlas, overlayCanStream, overlayFree, overlayPaint } from '../../engine/overlay';
import { AtlasRows } from './atlasRows';

import { growForShelf, sideForLabels, MIN_SIDE, MAX_SIDE } from './atlasSize';
/** a slot's height rounds up to one of these (px): each shelf of the atlas holds slots of one height (a downed
 *  partner's marker is some 200 px of art, 1000 at an 8K screen's UI scale at 100%) */
const HEIGHTS = [16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024];
/** the tallest label a slot holds (px): one taller is never drawn, so a tall picture is painted at most this tall */
export const TALLEST_SLOT = HEIGHTS[HEIGHTS.length - 1];
/** a full atlas is packed again (every label shown painted anew) when this share of it is slots given back, or as
 *  soon as those would hold this many times the label that didn't fit: kept for a quarter alone, the bug report's
 *  words grown a line at a time and its report's lines shown and put away filled shelves of every height with
 *  slots given back, under a quarter of the atlas, and the next label didn't fit (#973) */
const REPACK_SPARE = 0.25;
const REPACK_WANTED = 2;
/** a full atlas is packed again too when what's painted in it now would fill no more than this share of it packed:
 *  a scrolled page's words given back left slots of their own widths, which the words scrolled in fitted none of, and
 *  the guide's pages filled it with half of it free (#973) */
const REPACK_LIVE = 0.6;
/** a nearly full atlas (less than this share of its rows left) with a quarter of it given back is packed again
 *  before it's painted into: waiting for a label to find no room, that label was drawn blank a frame till the next
 *  frame's repack (Create room's first text after the guide, `lab ui --states guideSwitch,coopSwitch`) */
const NEAR_FULL = 0.1;
/** a slot's width rounds up to a multiple of this (px) */
const WIDTH_STEP = 16;
/** a slot holds a label of up to this many times its size, and this many px more (more would waste it) */
const SLACK = 2;
const SLACK_PX = 16;
/** px left clear after each slot, right and below, and before the first of each, along the atlas's own edges: a label
 *  filling its slot was sampled, filtered, with a row of the slot under it (a party card's words underlined in its
 *  life bar's red, #973), and one at the atlas's edge with its own row again, not a clear one, so the guide's tabs
 *  had a top edge a shade lighter wherever a repack put them there (`lab guidewalk --still`) */
const GUTTER = 2;

/** A slot: its region of the atlas, px from the top left. */
export interface Slot { x: number; y: number; w: number; h: number }

interface Shelf { y: number; h: number; used: number }

const shelves: Shelf[] = [];
/** slots given back, by their height, for the next label of that height they hold (a fight's numbers come in every
 *  width: kept for their own width alone, the atlas filled with slots no new one fitted) */
const spare = new Map<number, Slot[]>();
let nextY = GUTTER;
let side = MIN_SIDE;
/** the area of the slots given back, px, and whether a slot was asked for that didn't fit */
let spareArea = 0;
/** the area of every slot placed on a shelf (px): less the spare, what's painted in the atlas now */
let placedArea = 0;
let full = false;
/** the area of the last slot asked for that didn't fit (px) */
let wantedArea = 0;
/** the rows labels are painted on, sent to the atlas as the frame is drawn */
let rows = new AtlasRows(side, GUTTER, overlayPaint);
let warned = false;
/** what holds the atlas, said in a dev build's error as it fills (the labels': `layer.ts`) */
export const ATLAS_HELD = { by: (): string => '' };
/** Largest side required by actual shelf exhaustion, independent of the current display ratio. */
let shelfFloor = MIN_SIDE;
let pendingSide = 0;
/** whether a slot was placed on a shelf, or all of them taken off, since the engine was told what's free (`sendPainted`) */
let placedSince = true;
/** whether it was packed again and no slot given back since: packing it again frees nothing, so a label that finds no
 *  room then wants it grown. Each shelf holds one height, and a pack keeps every height's shelves: with the minimap's
 *  pictures shown (#1255) the village map's four 742 px pictures needed a shelf of 1024 below the 1392 rows packed,
 *  its live area under `REPACK_LIVE` read it crowded, and it was packed again every frame unchanged, the map never
 *  drawn (#1257) */
let packedAsIs = false;

/** The atlas's side, px. */
export const atlasSide = (): number => side;

/** The atlas made in the engine at its side (cleared when that changes); false before the engine has started. */
export const atlasReady = (): boolean => overlayAtlas(side);

/** Whether `slot` holds a label of `w` by `h` px, and isn't too large for it. */
export function fits(slot: Slot, w: number, h: number): boolean {
  return slot.w >= w && slot.h >= h && slot.w <= w * SLACK + SLACK_PX && slot.h <= h * SLACK + SLACK_PX;
}

/** The narrowest slot given back of `height` that holds a label of `w` by `h` px, taken off the list; or null. */
function reuse(height: number, w: number, h: number): Slot | null {
  const list = spare.get(height);
  if (!list) return null;
  let best = -1;
  for (let i = 0; i < list.length; i++) {
    if (fits(list[i], w, h) && (best < 0 || list[i].w < list[best].w)) best = i;
  }
  if (best < 0) return null;
  const [slot] = list.splice(best, 1);
  spareArea -= slot.w * slot.h;
  return slot;
}

/** The size class a label of `w` by `h` px takes: its slot's width and height. */
function sizeClass(w: number, h: number): { w: number; h: number } | null {
  const height = HEIGHTS.find((x) => x >= h);
  const widest = side - GUTTER;
  if (height === undefined || w > widest) return null;
  return { w: Math.min(widest, Math.ceil(w / WIDTH_STEP) * WIDTH_STEP), h: height };
}

/** The area of the slot a label of `w` by `h` px takes (px; none for one no slot holds). */
export function slotArea(w: number, h: number): number {
  const size = sizeClass(w, h);
  return size ? size.w * size.h : 0;
}

/** A slot for a label of `w` by `h` px, or null when none fits (the atlas is full: the label isn't drawn). */
export function takeSlot(w: number, h: number, drain?: () => void): Slot | null {
  const size = sizeClass(Math.max(1, w), Math.max(1, h));
  if (!size) return null;
  const given = reuse(size.h, Math.max(1, w), Math.max(1, h));
  if (given) return given;
  let shelf = shelves.find((s) => s.h === size.h && s.used + size.w <= side);
  if (!shelf) {
    if (nextY + size.h + GUTTER > side) {
      // Idle labels still count as live until the next repack. Release them
      // before deciding whether a repack would make room for a tall picture. Once a drain made no room the atlas
      // is full till it's packed again: draining at every refused label after that threw the warm pool away and
      // painted it again, frame after frame, in a fight's crowd of numbers.
      if (drain && !full) {
        drain();
        return takeSlot(w, h);
      }
      full = true;
      wantedArea = size.w * size.h;
      if (!crowded() && side < MAX_SIDE) {
        pendingSide = Math.max(pendingSide, growForShelf(side, nextY, size.h, GUTTER));
      }
      if (!crowded() && !pendingSide && !warned && import.meta.env.DEV) {
        const live = Math.round((100 * (placedArea - spareArea)) / (side * side));
        const wanted = `${w}x${h} wanted`;
        console.error(`overlay: the label atlas is full (${side} px, ${live}% of it shown now, ${wanted}): ${ATLAS_HELD.by()}`);
      }
      warned = true;
      return null;
    }
    shelf = { y: nextY, h: size.h, used: GUTTER };
    shelves.push(shelf);
    nextY += size.h + GUTTER;
  }
  const slot = { x: shelf.used, y: shelf.y, w: size.w, h: size.h };
  shelf.used += size.w + GUTTER;
  placedSince = true;
  placedArea += size.w * size.h;
  return slot;
}

/** Whether the atlas is full of slots given back, and so worth packing again. */
const crowded = (): boolean => !packedAsIs && ((full && (spareArea >= REPACK_SPARE * side * side
  || spareArea >= REPACK_WANTED * wantedArea || placedArea - spareArea <= REPACK_LIVE * side * side))
  || (side - nextY < NEAR_FULL * side && spareArea >= REPACK_SPARE * side * side));

/** Whether it's packed again next frame though it isn't full: a screen that grew it is gone (`shrinkAtlas`). */
let shrinks = false;
/** The atlas packed again next frame, down to `to` px a side where what's painted still fits that well: what a screen
 *  kept ready grew it to is given back as it closes, and never held for the rest of the visit (`ui/guide/turning.ts`:
 *  the guide's pages take it from 2560 px to 5120, 26 MB on the GPU to 105). */
export function shrinkAtlas(to: number): void {
  if (side <= to) return;
  shelfFloor = Math.min(shelfFloor, to);
  shrinks = true;
}

/** Whether the atlas should be emptied for every label shown to be painted again: full of slots given back, or
 *  too small for what's shown (grown as it's emptied). */
export const atlasCrowded = (): boolean => crowded() || pendingSide > 0 || shrinks;

/** Why the atlas would be emptied now, as a harness says it: given back, too small, or none. */
export const crowdedWhy = (): string => (pendingSide ? 'too small' : crowded() ? 'full of slots given back'
  : shrinks ? 'larger than it needs' : 'none');

/** The atlas's side for labels painted at `ratio` canvas pixels per px of their art. */
function sideFor(ratio: number): number {
  return sideForLabels(ratio, shelfFloor);
}

/** Whether labels painted at `ratio` want a larger atlas than this one (it's grown for them as it's next packed). */
export const atlasOutgrown = (ratio: number): boolean => sideFor(ratio) > side;

/**
 * Empties the atlas, for labels painted at up to `ratio` canvas pixels per px of their art: every slot is free again,
 * and the atlas is the size for that ratio (made again on its next use when that changed: the labels' material takes
 * it from `atlasTexture`). Larger where `holds` px of slots go back into it at once (a repack's, painted at a finer
 * ratio than this one), so they fill no more than `REPACK_LIVE` of it; the next time it's emptied it's the ratio's.
 */
export function clearAtlas(ratio: number, holds = 0): void {
  shelfFloor = Math.max(shelfFloor, pendingSide);
  pendingSide = 0;
  shrinks = false;
  const wanted = sideForLabels(ratio, shelfFloor, holds / REPACK_LIVE);
  if (wanted !== side) {
    side = wanted;
    rows = new AtlasRows(side, GUTTER, overlayPaint);
  }
  shelves.length = 0;
  spare.clear();
  rows.forget();
  nextY = GUTTER;
  placedSince = true;
  spareArea = 0;
  placedArea = 0;
  full = false;
  wantedArea = 0;
  warned = false;
  packedAsIs = true;
}

/** The share of the atlas's rows its shelves take (the perf report's). */
export const atlasUse = (): number => nextY / side;
/** The share of its area that's painted and not given back. */
export const atlasLive = (): number => (placedArea - spareArea) / (side * side);

/** Gives a slot back for the next label it holds. */
export function freeSlot(slot: Slot): void {
  let list = spare.get(slot.h);
  if (!list) spare.set(slot.h, (list = []));
  list.push(slot);
  spareArea += slot.w * slot.h;
  packedAsIs = false;
}

/** The context a label is painted on, cleared over its slot and held to it, and how far along it the slot starts
 *  (px: the art's own place). */
export function paintAt(slot: Slot, stream = false): { c: CanvasRenderingContext2D; x: number } {
  return rows.paint(slot, stream && overlayCanStream(), overlayCanStream());
}

/** The label painted on `slot` done, sent with the frame (`sendPainted`): false where it can't be yet (the engine
 *  not started), the label to be painted again. */
export function uploadSlot(slot: Slot): boolean {
  rows.painted(slot);
  return atlasReady();
}

/** The parts of it no slot was ever placed in since it was packed (x, y, width, height each): the ends of its shelves, and the
 *  rows under them all. A tall shelf with one picture on it leaves the most: they're half of a laptop's atlas. */
function freeParts(): Uint32Array {
  const ends = shelves.flatMap(({ y, h, used }) => (used < side ? [used, y, side - used, h] : []));
  return Uint32Array.from([...ends, 0, nextY, side, side - nextY]);
}

/** The slots painted since the last frame sent to the atlas, a copy a run of them side by side: before the engine
 *  draws the frame. The engine is told first where it's still free: it keeps what stands still of a picture of shapes there
 *  (Bulwark's gpu/shapes_kept.rs), and clears it where they've come since. */
export function sendPainted(): void {
  if (placedSince && atlasReady()) {
    placedSince = false;
    overlayFree(freeParts());
  }
  rows.send();
}

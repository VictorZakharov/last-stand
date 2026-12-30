// What the kit counts as it goes (#973): the changes it sent the engine, the panels taken away, the frames it was
// brought up to date for and what runs before each, and the texts painted a frame (`PAINTS_A_FRAME`). Read by what
// keeps a list of panels (`press.ts`), a tree that settles once it sends nothing (`sheet.ts`), and the lab.

import { perfClock } from '../../core/perfClock';
import { tunable } from '../../core/tuning';
import { SCALE_FITS, sizeMoving } from '../scale';
import { takeKeptWrites } from '../domCache';

const everyFrame = new Set<() => void>();
/** the frames the panels were brought up to date for */
let frames = 0;
/** how many changes panels have sent the engine (a style, a look, a text or a picture) */
let sent = 0;
/** how many panels were taken away */
let removed = 0;

/** how many times a box laid out was read, or a tree asked to follow on (a box not laid out, a look on the clock) */
let layoutAsked = 0;

/** A box laid out read, or a tree asked to follow on: what follows its element then reads what may change without
 *  its markup changing, so it's followed again in a frame that follows only what isn't settled (`sheet.ts`). */
export const countLayoutRead = (): void => {
  layoutAsked++;
};
/** How many times a box laid out was read so far (`countLayoutRead`). */
export const layoutReads = (): number => layoutAsked;

let followedNodes = 0;
/** A node of a sheet followed (its rules gathered and sent): what a change costs the sheets, counted by the lab. */
export const countFollowed = (): void => {
  followedNodes++;
};
/** How many nodes the sheets have followed so far (`countFollowed`). */
export const nodesFollowed = (): number => followedNodes;

let matchedNodes = 0;
/** A node of a sheet matched against its rules anew, what it's matched by having changed (`ownKey`): most of what a
 *  follow costs, counted by the lab. */
export const countMatched = (): void => {
  matchedNodes++;
};
/** How many nodes the sheets have matched anew so far (`countMatched`). */
export const nodesMatched = (): number => matchedNodes;

/** A change sent the engine. */
export const countSent = (): void => {
  sent++;
};
/** A panel taken away. */
export const countRemoved = (): void => {
  removed++;
};
/** How many changes panels have sent the engine so far: a tree that sent none in a frame has settled. */
export const kitSent = (): number => sent;
/** How many panels were taken away so far: what keeps a list of them sweeps it only as this moves. */
export const panelsRemoved = (): number => removed;
/** Which frame the panels are being brought up to date for: what's read once a frame is keyed by it. */
export const kitFrame = (): number => frames;

/** `tick` run before each frame's panels are brought up to date (an animation's step), until `stop` is called. */
export function onFrame(tick: () => void): () => void {
  everyFrame.add(tick);
  return () => everyFrame.delete(tick);
}

/** The ticks run before each frame: what the kit does each frame, for the lab's measure of its cost (`lab ui
 *  --cost`). */
export const frameTicks = (): ReadonlySet<() => void> => everyFrame;

/** Time each follower in place for the lab. Wrapping callbacks in the set would break their stop functions. */
export const frameProbe: { measure?: (tick: () => void, ms: number) => void } = {};

let frameBegan = 0;
let sheetTicksRan = 0;
let sheetsDeferred = false;

/** Milliseconds spent in the current `beginFrame()` pass (0 under a frozen lab clock). */
export const frameElapsedMs = (): number => perfClock.now() - frameBegan;
/** Count a `SheetTree.tick()` that ran its follow pass in this frame. */
export const markSheetTickRan = (): void => { sheetTicksRan++; };
/** How many `SheetTree.tick()` passes have run so far in this `beginFrame()`. */
export const sheetTicksRanNow = (): number => sheetTicksRan;
/** Note that a sheet deferred its follow pass to the next frame for time budget. */
export const markSheetDeferred = (): void => { sheetsDeferred = true; };
/** Whether any sheet deferred its follow pass in the most recent `beginFrame()`. */
export const anySheetDeferred = (): boolean => sheetsDeferred;

/** A new frame begun: its ticks run. */
export function beginFrame(): void {
  frames++;
  frameBegan = perfClock.now();
  sheetTicksRan = 0;
  sheetsDeferred = false;
  // (what the game wrote this frame, seen by the followers' kept reads, `readKept`)
  takeKeptWrites();
  const measure = frameProbe.measure;
  if (!measure) {
    for (const tick of everyFrame) tick();
    return;
  }
  for (const tick of everyFrame) {
    const start = perfClock.now();
    tick();
    measure(tick, perfClock.now() - start);
  }
}

/** the texts painted in a frame at most, the rest in the frames after (a big screen's shown over a few): Skia defers
 *  2D text rasterisation until `sendPainted()`, so 90 texts painted in `< 1.5 ms` still stalled `sendPainted()` 24 ms
 *  on desktop and 80–229 ms on Mac/Android (traces 3H56-RD95, R8V5-P5MD, FBS4-X1B7); 32 still completes a guide page
 *  within `MADE_FRAMES` (6) while cutting peak single-frame `sendPainted()` work ~3x */
const PAINTS_A_FRAME = 32;
/** past these ms of a frame's painting no more texts are painted, once `least` are: 90 were 7 to 18 ms of a
 *  guide page's first frame (`lab guidewalk`). On the page's clock, which a harness stands still within a frame, so
 *  there the count and pixel cap hold them. `px` caps pixels queued in a frame so large pictures don't pile into a
 *  single `sendPainted()` flush (at least 1 paint always proceeds so a large picture never starves). */
const PAINTS = tunable('kitPaints', { ms: 1.5, least: 8, px: 240_000 });
let paintsLeft = PAINTS_A_FRAME;
let pixelsPainted = 0;
/** of those, how many painted at another ratio (drawn stretched meanwhile) are painted again at this one a frame:
 *  apart from the texts with nothing painted, which a window's change of scale would otherwise hold back (a wrapped
 *  text broken again at its new width) */
const RESTALES_A_FRAME = 12;
let restalesLeft = RESTALES_A_FRAME;
/** when this frame's painting began, by `perfClock` */
let paintsBegan = 0;
/** whether some text waited for a later frame to be painted */
let paintsWaiting = false;

let sharpened = 0;
/** How many texts drawn stretched have been painted again at the ratio they're drawn at, so far (the lab's). */
export const textsSharpened = (): number => sharpened;

/** whether the frame begun paints every text asked for (`paintWhole`), or only panels of specific scales (e.g.
 *  `'bar'` for the bottom bar's sculpted pieces so they swap atomically without dragging the pause menu's texts
 *  into the same frame) */
let wholeNow = false;
let wholeNext = false;
let wholeScalesNow = new Set<string>();
const wholeScalesNext = new Set<string>();
/** how many frames after the scales are fitted a text with nothing painted is painted at once, whatever the frame's
 *  paints: a text broken again at its new width is, in that frame or the next (`wrapAgain`) */
const REFITTED_FRAMES = 3;
/** the frames left of those, and the fits of the scales seen (`SCALE_FITS`) */
let refittedFrames = 0;
let fitsSeen = 0;
/** A lab canary's: `budgeted`, a frame asked to paint whole, and a text with nothing painted after the scales are
 *  fitted, keep to the frame's paints, as before (`lab resize --hud`); `sharpenWhole`, a frame painted whole paints
 *  every text drawn stretched too, as before. */
export const PAINT_PLANT = { budgeted: false, sharpenWhole: false };

/** The frame about to be painted paints every text with nothing painted, however many: asked where a whole screen's
 *  pictures change at once (a new ratio's emptied atlas, or with `scaled` the bottom bar's pieces made so they swap
 *  atomically without pulling unrelated screens into that frame). Held to the frame's paints, such a screen was drawn
 *  in parts over the frames after, blank where a text still waited (from play: "when toggling full screen, it
 *  flashes", "it shows in pieces, rather than whole"). */
export function paintWhole(scaled?: string): void {
  if (scaled) wholeScalesNext.add(scaled);
  else wholeNext = true;
}

/** The frame's texts to paint begun: `PAINTS_A_FRAME` of them, or all (`paintWhole`). */
export function beginPaints(): void {
  wholeNow = wholeNext && !PAINT_PLANT.budgeted;
  wholeScalesNow = PAINT_PLANT.budgeted ? new Set() : new Set(wholeScalesNext);
  wholeScalesNext.clear();
  refittedFrames = Math.max(0, refittedFrames - 1);
  if (SCALE_FITS.fitted !== fitsSeen && !PAINT_PLANT.budgeted) refittedFrames = REFITTED_FRAMES;
  fitsSeen = SCALE_FITS.fitted;
  wholeNext = false;
  paintsLeft = PAINTS_A_FRAME;
  pixelsPainted = 0;
  aheadPaints = 0;
  aheadPainted = 0;
  restalesLeft = RESTALES_A_FRAME;
  paintsWaiting = false;
  paintsBegan = perfClock.now();
}

/** What a frame may take of a screen's part made ahead, out of sight: of its elements followed the first time, and
 *  again of its texts painted, `least` whatever they take and then till `ms`, `most` at most; and the atlas pixels
 *  painted (at least one text, whatever its size). */
export interface AheadPace { least: number; ms: number; most: number; px: number }
let ahead: AheadPace | null = null;
/** the texts and the atlas pixels painted out of sight this frame */
let aheadPaints = 0;
let aheadPainted = 0;
/** What's made out of sight held to `pace` from now on (null: to what shows is): a screen's next page made ahead of its
 *  click costs the frames it's made in next to nothing, and one waited for comes in fewer (`ui/guide/turning.ts`). */
export function paceAhead(pace: AheadPace | null): void {
  ahead = pace;
}
/** The pace what's made out of sight is held to now, null for what shows' own. */
export const aheadPace = (): AheadPace | null => ahead;

/** Whether a text of `pixels` atlas pixels on a panel of scale `scaled` may be painted this frame (counted), else it
 *  waits for the next. `drawn` is false for panels kept painted out of sight (`paintedUnshown`), which stay under the
 *  normal budget even during `refittedFrames` so closed menus never pile onto a visible resize frame. */
export function mayPaint(scaled?: string, pixels = 0, drawn = true): boolean {
  if (wholeNow || (scaled !== undefined && wholeScalesNow.has(scaled))) {
    paintsLeft = Math.max(0, paintsLeft - 1);
    pixelsPainted += pixels;
    return true;
  }
  if (!drawn && ahead) {
    const late = aheadPaints >= ahead.least && perfClock.now() - paintsBegan > ahead.ms;
    if (late || aheadPaints >= ahead.most || (aheadPaints > 0 && aheadPainted + pixels > ahead.px)) {
      paintsWaiting = true;
      return false;
    }
    aheadPaints++;
    aheadPainted += pixels;
    return true;
  }
  // (in the frames after the scales are fitted, a visible text with nothing painted, one broken again at its new width,
  // is painted at once: it has no picture to draw stretched meanwhile, and held to the frame's paints it was a hole in
  // the HUD for a frame after leaving full screen, `lab resize --hud`, #1236)
  if (refittedFrames > 0 && drawn) {
    paintsLeft = Math.max(0, paintsLeft - 1);
    pixelsPainted += pixels;
    return true;
  }
  const done = PAINTS_A_FRAME - paintsLeft;
  // (`least` painted a frame whatever the time, so a page still fills on a slow device; pixel cap allows at least 1
  // paint so a large heading/banner never starves while stopping 700k+ px bursts from stalling `sendPainted`)
  const late = done >= PAINTS.least && perfClock.now() - paintsBegan > PAINTS.ms;
  const heavy = done >= 1 && pixelsPainted + pixels > PAINTS.px;
  if (!paintsLeft || late || heavy) {
    paintsWaiting = true;
    return false;
  }
  paintsLeft--;
  pixelsPainted += pixels;
  return true;
}

/** Whether a hidden panel's text invalidated only by a window resize (`pixels` atlas pixels) may paint this frame:
 *  shares the gentle restale budget (no guaranteed `PAINTS.least` burst, deferred during atomic `paintWhole` swaps and
 *  while the window is still moving) so closed tabs/screens never spike the first settled frame after a resize. */
export function mayQuietPaint(pixels = 0): boolean {
  if (wholeNow || wholeScalesNow.size > 0) {
    paintsWaiting = true;
    return false;
  }
  const painted = PAINTS_A_FRAME - paintsLeft;
  const heavy = painted >= 1 && pixelsPainted + pixels > PAINTS.px;
  if (sizeMoving() || !restalesLeft || !paintsLeft || heavy || perfClock.now() - paintsBegan > PAINTS.ms) {
    paintsWaiting = true;
    return false;
  }
  restalesLeft--;
  paintsLeft--;
  pixelsPainted += pixels;
  return true;
}

/** Whether a text painted at another ratio (`pixels` atlas pixels), drawn stretched meanwhile, may be painted again at
 *  this frame's (counted apart, within the frame's time and pixel budget), else it waits for the next. Frames asked
 *  to paint a set atomically (`paintWhole`) defer stale sharpens to the next frame so they never stack onto the swap. */
export function mayRestale(pixels = 0): boolean {
  // (not all of them in a frame painted whole: the bar's new pieces come half a second after a full screen, while the
  // texts wait to be painted sharp, and all 250 of the pause menu's were painted in that one frame)
  if ((wholeNow || wholeScalesNow.size > 0) && PAINT_PLANT.sharpenWhole) {
    sharpened++;
    return true;
  }
  if (!mayQuietPaint(pixels)) return false;
  sharpened++;
  return true;
}

/** A text painted found no slot of a full atlas (painted after the next frame's repack): it counts as waiting. A guide
 *  page changed in place repainted its words into a full atlas, and the lab read it made a frame before they were
 *  drawn (`lab guidewalk`'s blank texts). */
export function paintMissed(): void {
  paintsWaiting = true;
}

/** Whether some text shown is still to be painted (the lab's, before it pictures the screen). */
export const labelsWaiting = (): boolean => paintsWaiting;

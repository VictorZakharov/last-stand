// The study's tracker kept clear of the screen's corners (#964; from Kenneth's play on a phone: the tracker ran under
// the touch row's Bag and Map). Its place is the top's middle, as its sheet sets it; from there it's narrowed and
// slid to stay left of the minimap's column (and right of the partners' frames), then dropped under any of the
// corners' controls it would lie over. The village's touch row always counts, wherever the tracker stands: Use
// comes and goes at its left as he walks, and its words change its width, so the tracker never moves for it (from
// Victor: no layout shift). Its place is read by its sheet each frame (`trackPlaced`), drawn by the engine.
import { shownBox } from '../../kit/press';
import { safeInsets } from '../../kit/safeArea';
import { shownIf } from '../../kit/shownOnPage';
import { uiScales } from '../../scale';
import { dataKept } from '../../domCache';

/** the gap it keeps from what stands round it (css px) */
const GAP = 8;
/** its width as its sheet sets it: `min(ui(560px), 92vw)` */
const WIDE_PX = 560;
const WIDE_SHARE = 0.92;
/** the corners' controls it's dropped under where it would lie over one */
const CONTROLS = ['#btn-view', '#btn-scores', '#btn-full', '#btn-pause'];
/** the village's touch row, counted wherever the tracker stands (its width changes with Use) */
const ROW = '#touch-village';
/** what stands down the screen's left side, the tracker kept right of it */
const LEFT_SIDE = ['#party'];
/** what stands down the screen's right side, the tracker kept left of it: the minimap's column, each where the
 *  engine draws it (its column's own panel is seen indoors with nothing in it, and slid the tracker off the middle) */
const RIGHT_SIDE = ['#minimap-wrap', '#training'];
/** the most times it's dropped under one control and checked against the rest */
const DROPS = 4;

/** a planted fault (`lab ui --states studyTrackTouch --canary`): the tracker left at its sheet's place */
export const trackPlant = { atSheet: false };

/** A box on the screen (css px). */
interface Box { left: number; top: number; right: number; bottom: number }

/** where it stands now (css px), read by its sheet (`studySheet.ts`): null at its sheet's own place */
let placed: { left: number; top: number; width: number } | null = null;

/** Where the tracker stands (css px), or null at its sheet's place. */
export const trackPlaced = (): { left: number; top: number; width: number } | null => placed;

/** Its top at its sheet's place: the safe area's and a gap (css px). */
const sheetTopOf = (): number => safeInsets().top + 10 * uiScales.ui;

/** `selector`'s box where it shows, else null. */
function shownAt(selector: string): Box | null {
  const element = document.querySelector(selector);
  if (!shownIf(element)) return null;
  const box = shownBox(element!);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

/** How far across it may stand: right of the left side's frames, left of the minimap's column. */
function room(): { from: number; to: number } {
  let from = GAP;
  let to = innerWidth - GAP;
  for (const selector of LEFT_SIDE) {
    const box = shownAt(selector);
    if (box) from = Math.max(from, box.right + GAP);
  }
  for (const selector of RIGHT_SIDE) {
    const box = shownAt(selector);
    if (box) to = Math.min(to, box.left - GAP);
  }
  return { from, to };
}

/** Its top once dropped under every control it would lie over, standing from `left` to `right` from `top`, `tall`. */
function droppedTop(left: number, right: number, top: number, tall: number): number {
  const controls = CONTROLS.map(shownAt).filter((box): box is Box => !!box);
  const row = shownAt(ROW);
  // (the row as wide as Use could make it: from its right edge to the screen's left; its sides copied one by one, as
  // a DOMRect's are getters, which a spread leaves out)
  if (row) controls.push({ left: 0, top: row.top, right: row.right, bottom: row.bottom });
  const across = (c: Box): boolean => c.left < right + GAP && left - GAP < c.right;
  let at = top;
  for (let drop = 0; drop < DROPS; drop++) {
    const over = controls.filter((c) => across(c) && c.top < at + tall && at < c.bottom);
    if (!over.length) break;
    at = Math.max(...over.map((c) => c.bottom + GAP));
  }
  return at;
}

/** The tracker placed (called each frame while it shows). */
export function placeTrack(track: HTMLElement): void {
  if (trackPlant.atSheet) {
    keep(track, null);
    return;
  }
  const box = shownBox(track);
  const sheetTop = sheetTopOf();
  const { from, to } = room();
  const wide = Math.max(0, Math.min(WIDE_PX * uiScales.ui, WIDE_SHARE * innerWidth, to - from));
  const middle = (innerWidth - wide) / 2;
  const left = Math.min(Math.max(middle, from), to - wide);
  const top = droppedTop(left, left + wide, sheetTop, box.height);
  keep(track, { left: Math.round(left), top: Math.round(top), width: Math.round(wide) });
}

/** Back at its sheet's place (hidden: a harness shows it by hand there). */
export function unplaceTrack(track: HTMLElement): void {
  keep(track, null);
}

/** Its place kept, and said on the element as it changes (`data-at`): its sheet follows a change of the page's,
 *  and read only, a new place waited for the next one. */
function keep(track: HTMLElement, at: { left: number; top: number; width: number } | null): void {
  const said = at ? `${at.left},${at.top},${at.width}` : '';
  if (said === (dataKept(track, 'at', true) ?? '')) return;
  placed = at;
  track.dataset.at = said;
}

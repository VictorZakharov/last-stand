// Scales the whole UI from a reference layout to the screen, as a share of it: a 4K screen shows the same UI at 100%
// as at 300% (css px follow the OS's scaling, which says nothing of how big the screen is or how far away). Only
// small screens keep a floor in css px, so phones and small windows stay readable.
import { perfClock } from '../core/perfClock';

const REF_W = 1500, REF_H = 780;

/** The scales as last fitted (css px per px of the reference layout): `ui` the lobby's and the modals', `hud` the run's
 *  HUD's and the world's labels', `touch` the touch controls' (sized for a finger, so in css px). */
/** the scales: the lobby's and the modals' (`ui`), the run's HUD's, the touch controls', the save slots' panes
 *  (`panes`: the lobby's, times 0.8 on an upright tablet, whose three panes the lobby's one-panel scale overfilled),
 *  and the bottom bar's on a desktop (`bar`: the HUD's, less where its keys and both orbs don't fit their row,
 *  `barFitIs`) */
export const uiScales = { ui: 1, hud: 1, touch: 1, panes: 1, bar: 1 };
/** how much smaller than the HUD the bottom bar is drawn (1: as the HUD) */
let barFit = 1;

const round = (v: number): number => Math.round(v * 1000) / 1000;

/** The scales a window `w` by `h` css px is fitted with (`uiScales`, for the window as it is): asked of another
 *  size ahead of it, the whole screen's, by what is made for a scale (the bottom bar's pieces). */
export function scalesFor(w: number, h: number): typeof uiScales {
  // short screens (phones held sideways) get their own one-panel lobby layout, sized to the height
  const upright = h > w && w <= 1000;   // upright tablet: one lobby panel at a time, spanning the width
  // (no ceiling: capped at 1.35, a 4K screen at 100% showed the UI at half its size at 300%)
  const fit = Math.max(0.6, Math.min(w / REF_W, h / REF_H));
  const s = h <= 520 ? Math.max(0.6, Math.min(1, h / 520, w / 1150)) : upright ? Math.max(0.6, Math.min(1.25, w / 720)) : fit;
  // (rounded as the stylesheet has them, so what the world's labels read and the page's boxes agree)
  return {
    ui: round(s),
    // the in-run HUD spreads across the screen's width, so an upright tablet keeps the fitted scale
    hud: round(upright ? fit : s),
    // (the bottom bar's as the HUD's: what a narrow row takes off it is the window's as it is, `barFitIs`)
    bar: round(upright ? fit : s),
    panes: round(upright ? s * 0.8 : s),
    // touch controls size with the screen's short side (a phone held sideways is ~390 px)
    touch: round(Math.min(1.2, Math.max(0.72, Math.min(w, h) / 480))),
  };
}

/** The scales fitted to the window as it is; the page's stylesheet told them too unless `styled` is false (a drag's
 *  sizes: `resized`). */
function apply(styled = true) {
  const w = window.innerWidth, h = window.innerHeight;
  if (w < 1 || h < 1) return;   // mid-move between monitors: keep the last real size
  Object.assign(uiScales, scalesFor(w, h));
  uiScales.bar = round(uiScales.hud * barFit);
  if (styled) styleScales();
}

/** what the page's stylesheet was last told, `--ui`, `--hud` and `--touch` on `<html>` */
const styledAt = { ui: '', hud: '', touch: '' };

/** The scales told to the page's stylesheet, each written only as it changed. Every element sized by one is styled
 *  again as it's written, the whole page under `<html>`: written at every size of a drag, the page was styled again
 *  in every frame of it, 4 to 6 ms of a dragged frame in the installed Chrome (`npm run stalls -- --scenario drag`).
 *  The page draws next to nothing itself (the kit draws the UI from its own sheets, at `uiScales`), so a drag's sizes
 *  leave it as it was till the size stands (`markStood`). */
function styleScales(): void {
  const root = document.documentElement.style;
  for (const key of ['ui', 'hud', 'touch'] as const) {
    const value = String(uiScales[key]);
    if (styledAt[key] === value) continue;
    styledAt[key] = value;
    if (sizeMoving()) STYLED_MOVING.count++;
    root.setProperty(`--${key}`, value);
  }
}

/** A lab canary's (`lab resize --drag --canary`): the page's stylesheet told the scales at every size of a drag, as
 *  before the drag left it as it was (#1236). */
export const STYLED_PLANT = { everySize: false };
/** how many of the scales were told the page's stylesheet while the window's size moved (the lab's, `lab resize
 *  --drag`: none, each written once the size stands) */
export const STYLED_MOVING = { count: 0 };

/** The bottom bar drawn `fit` of the HUD's scale (1: as the HUD): said by the bar each frame (ui/bottomBar.ts),
 *  for a row too narrow for its keys and both orbs (from the owner, of the orbs left out there: "just make the
 *  skills bar smaller"). */
export function barFitIs(fit: number): void {
  if (fit === barFit) return;
  barFit = fit;
  uiScales.bar = round(uiScales.hud * fit);
}

/** How many times the scales were fitted, a change of the window's size each (the lab's: `lab resize --drag`). */
export const SCALE_FITS = { fitted: 0 };

/** when the window's size last changed (`perfClock`, ms) */
let resizedAt = -Infinity;
/** How long the window's size stands before texts drawn stretched at a scale before are painted sharp again (ms). */
export const SHARPENED = { afterMs: 150 };

/** Whether the window's size is moving (changed within `SHARPENED.afterMs`): a text painted at a scale before is
 *  drawn stretched meanwhile, laid out at the window's own, and painted sharp again once it stands. Painted again a
 *  few a frame through a drag, each new scale's texts were 2.4 MB a frame sent the GPU, a third of the lent 3060's
 *  frame (#1236). */
export const sizeMoving = (): boolean => perfClock.now() - resizedAt < SHARPENED.afterMs;

/** What `<html>` has while the size moves: what's unseen is left unstyled meanwhile (`styles/_lobby.scss`). An
 *  attribute no sheet of the kit's reads (`UNDRAWN` in ui/kit/sheetReads.ts), not a class: `<html>`'s classes are
 *  part of what every node is matched by, so putting one on and taking it off matched every screen anew, twice. */
const MOVING_MARK = 'data-kit-resizing';
/** the class it was, which the lab's canary plants */
const MOVING_CLASS = 'size-moving';
/** A lab canary's (`lab resize --hud --canary`): the size's mark a class, which the kit's sheets match by. */
export const MARK_PLANT = { asClass: false };
/** the wait for the size to stand, while it moves */
let standing: ReturnType<typeof setTimeout> | null = null;

/** `<html>` marked while the size moves, written once a drag. */
function markMoving(): void {
  const root = document.documentElement;
  if (!root.hasAttribute(MOVING_MARK)) root.setAttribute(MOVING_MARK, '');
  if (MARK_PLANT.asClass) root.classList.add(MOVING_CLASS);
  if (standing === null) standing = setTimeout(markStood, SHARPENED.afterMs);
}

/** The mark taken off once the size stands, waited for again while it still moves. */
function markStood(): void {
  standing = null;
  const left = SHARPENED.afterMs - (perfClock.now() - resizedAt);
  if (left > 0) {
    standing = setTimeout(markStood, left);
    return;
  }
  document.documentElement.removeAttribute(MOVING_MARK);
  if (MARK_PLANT.asClass) document.documentElement.classList.remove(MOVING_CLASS);
  styleScales();
}

/**
 * The window changed size: the scales fitted to it at once, every size, a window dragged by its edge too, so every
 * frame of the drag is laid out for the window it's drawn in (from play, VictorZakharov/last-stand#1236: "doing live
 * browser resize drops fps to <20", "should be butter smooth", and of a drag fitted only once its size stood:
 * "having a live resize rather than a debounced, gives a AAA game feeling"). What a new scale costs is kept small
 * where it's paid: a text painted at another scale is drawn stretched till the size stands, then painted again, a
 * few a frame (`sizeMoving`, `mayRestale` in ui/kit/kitCounts.ts, `restartAtlas` in ui/overlay/layer.ts), the
 * bottom bar's pieces of another scale stretched till its own are made (`pieceAt` in barPieceStore.ts), and the
 * scene's targets kept while the size moves (engine/heldScene.ts; docs/agents/ui-resize.md).
 */
function resized(): void {
  resizedAt = perfClock.now();
  markMoving();
  if (SCALE_PLANT.lateMs > 0) {
    lateFit(SCALE_PLANT.lateMs);
    return;
  }
  apply(STYLED_PLANT.everySize);
  SCALE_FITS.fitted++;
}

/** The lab's canary (`lab resize --drag --hand --canary`): the scales fitted only once the window's size has stood
 *  `lateMs`, as the drag's wait had them before the fit went live. */
export const SCALE_PLANT = { lateMs: 0 };
let late: ReturnType<typeof setTimeout> | null = null;

/** The scales fitted once the size has stood `ms` (the canary's). */
function lateFit(ms: number): void {
  if (late !== null) clearTimeout(late);
  late = setTimeout(() => {
    late = null;
    apply();
    SCALE_FITS.fitted++;
  }, ms);
}

export function initUIScale() {
  apply();
  window.addEventListener('resize', resized);
}

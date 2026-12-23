// The bottom bar's sculpted pieces as kept by the page (`barPieces.ts` makes them, in a worker; `barSculptArt.ts`
// paints them): a set for each scale of the HUD it's been drawn at, three kept, so a window that goes full screen and
// back, or is maximized and restored, draws each time with pieces made for its pixels, from the first frame. The set
// for the whole screen is made ahead while the game plays in a window (`drawnAt`'s `ahead`). With one set alone,
// every change of the window's size drew the old size's pieces stretched for the half second the new ones took,
// then swapped them: a redraw the player saw each time (from play: "full screen toggle definitely needs to be more
// smooth"; `lab barshow`).
// A set is shown whole, in one frame, once every piece asked for at its scale has come: shown as each came, the bar
// stood in pieces (from play: "when it first appears, it shows in pieces, rather than whole").
import { sculptPiece, type Piece, type PieceName } from './barPieces.ts';
import { waitsFor } from './kit/svgArt';
import { sizeMoving } from './scale';

/** How opaque each pixel is down the two columns a moulding's run is cut from (`runColumn`). */
export interface RunEdges { first: Uint8Array; last: Uint8Array }

/** A piece as made: for which pixels a px of the HUD, which making of any piece it is (a picture's key), and its
 *  run columns' opacity, kept from its pixels as it came: read back off its canvas as a run was painted
 *  (`getImageData`, some twenty reads), they were 19 to 37 ms of the frame a new set's bar was first painted in. */
export interface Made { ratio: number; canvas: HTMLCanvasElement; serial: number; edges: RunEdges }

/** how far into a mirrored piece its run's column is read (px of the HUD: past the reach of a thrown shadow) */
const RAIL_CLEAR = 8;

/** The column of a piece `w` pixels wide, made at `ratio`, that a moulding's run is cut from: its last, or for a
 *  mirrored piece (`last` false) one clear of its first, which are short of the shadows thrown from past its edge. */
export function runColumn(w: number, ratio: number, last: boolean): number {
  return last ? w - 1 : Math.min(w - 1, Math.ceil(RAIL_CLEAR * ratio));
}

/** The opacity of each row of `piece`'s `column`. */
function opacityDown(piece: Piece, column: number): Uint8Array {
  const down = new Uint8Array(piece.h);
  for (let row = 0; row < piece.h; row++) down[row] = piece.pixels[(row * piece.w + column) * 4 + 3];
  return down;
}

/** `piece`, made at `ratio`, as it's kept. */
function madeOf(piece: Piece, ratio: number): Made {
  const edges = {
    first: opacityDown(piece, runColumn(piece.w, ratio, false)),
    last: opacityDown(piece, runColumn(piece.w, ratio, true)),
  };
  return { ratio, canvas: canvasOf(piece.pixels, piece.w, piece.h), serial: ++serial, edges };
}

/** A piece asked for at some pixels a px of the HUD. */
interface Job { name: PieceName; ratio: number }

/** how long a new scale must stand before its pieces are made (ms: a window's edge being dragged) */
const SETTLE_MS = 200;
/** how many scales' sets are kept at the most: a window's, its full screen's, and one size more the window has
 *  had (maximized and restored; a full screen that isn't the size foreseen). Each is the bar's pieces over again
 *  (some 0.7 MB at 1920 by 1080, 2.6 MB at 4K: `docs/agents/ui-bar.md`); a window never resized keeps two */
const SETS_KEPT = 3;
/** how long the loading screen waits for the bar's pieces at the most (ms): past it a slow device's bar shows a
 *  little after its lobby, whole all the same, sooner than its load is any longer */
const READY_MOST_MS = 1500;

/** The lab's canaries: each piece shown as it comes, one set kept with none made ahead, and pieces made while the
 *  window's size moves, all as before (`lab resize --hud --canary`, `lab barshow --canary`, `lab resize --drag
 *  --canary`). */
export const SCULPT_PLANT = { piecemeal: false, oneSet: false, whileMoving: false };
/** how many pieces were handed to the maker while the window's size moved, before their scale had stood its
 *  moment (the lab's, `lab resize --drag`): a scale that stood `SETTLE_MS` has its set made, the height alone still
 *  moving or not */
export const SCULPTED_MOVING = { count: 0 };
/** How the loading screen's wait went (the lab's, `lab resize --hud`): whether it was waited at all, whether
 *  a set of pieces was made and none was still to come as the wait ended, and whether it ended at its most. */
export const BAR_BOOT = { waited: false, whole: false, gaveUp: false };

/** the sets kept, by their scale's key, the one used last the last */
const kept = new Map<string, Map<PieceName, Made>>();
/** the pieces come from their maker and not yet shown, by their scale's key: each scale's next set */
const coming = new Map<string, Map<PieceName, Made>>();
/** the pieces asked for and not yet being made, and those being made now, by `jobKey` */
const wanted = new Map<string, Job>();
const making = new Map<string, Job>();
/** the pixels a px of the HUD the bar is drawn at now, those of the set made ahead (0: none), and those a picture
 *  was last painted at (the bar's own scale, should it ever differ from the one it said it's drawn at) */
let shownAt = 0;
let aheadAt = 0;
let paintedAt = 0;
/** how many sets have been shown at the scale drawn (the lab's: a change of the screen is one at the most) */
let sets = 0;
let serial = 0;
/** what waits for the scale drawn's pieces (the loading screen's wait), and for every piece (the lab's) */
const waiting: (() => void)[] = [];
let settled: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** whether the wait set asks at once: a piece wanted has none of any scale yet */
let timerFresh = false;
let worker: Worker | null | undefined;

/** A scale's key: its pixels a px of the HUD to a ten thousandth (two readings of one scale agree to less). */
const keyOf = (ratio: number): string => ratio.toFixed(4);
const jobKey = (job: Job): string => `${job.name}@${keyOf(job.ratio)}`;
/** Whether two scales are one. */
export const sameScale = (one: number, other: number): boolean => keyOf(one) === keyOf(other);

/** `pixels` as a canvas `w` by `h`. */
function canvasOf(pixels: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // (kept in memory, not on the GPU: it is only ever copied into the atlas's rows, which are in memory too, and a
  // copy out of a canvas on the GPU goes through the GPU's process, behind whatever it is compiling)
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context) {
    const image = context.createImageData(w, h);
    image.data.set(pixels);
    context.putImageData(image, 0, 0);
  }
  return canvas;
}

/** Whether a piece is still asked for or being made at `ratio`. */
function busyAt(ratio: number): boolean {
  const busy = (job: Job): boolean => sameScale(job.ratio, ratio);
  return [...wanted.values()].some(busy) || [...making.values()].some(busy);
}

/** Whether the scale `key` is one in use: the scale drawn's, the one made ahead, a paint's own. */
function inUse(key: string): boolean {
  const said = [shownAt, aheadAt, paintedAt].filter((ratio) => ratio > 0);
  return said.some((ratio) => keyOf(ratio) === key);
}

/** The set of the scale drawn counts as the last used, and the sets past `SETS_KEPT` are let go, the one used
 *  longest ago first, never one in use; so are the pieces come for a scale the screen has left, and those wanted
 *  at one: let go by `ask` alone, which waits while the size moves, a drag's every scale stayed wanted, 11 more
 *  pieces a frame, each `want` walking them all. */
function tidy(): void {
  for (const [old, job] of [...wanted]) {
    if (!inUse(keyOf(job.ratio))) wanted.delete(old);
  }
  const key = keyOf(shownAt);
  const set = kept.get(key);
  if (set) {
    kept.delete(key);
    kept.set(key, set);
  }
  const most = SCULPT_PLANT.oneSet ? 1 : SETS_KEPT;
  for (const old of [...kept.keys()]) {
    if (kept.size <= most) break;
    if (!inUse(old)) kept.delete(old);
  }
  for (const old of [...coming.keys()]) {
    if (!inUse(old)) coming.delete(old);
  }
}

/** The pieces come at `ratio` since its last set are shown: kept, and painted by their panels in the frame after. */
function showSet(ratio: number): void {
  const key = keyOf(ratio);
  const next = coming.get(key);
  if (!next) return;
  coming.delete(key);
  const set = kept.get(key) ?? new Map<PieceName, Made>();
  for (const [name, piece] of next) set.set(name, piece);
  kept.set(key, set);
  tidy();
  if (sameScale(ratio, shownAt)) sets++;
}

/** Whether a piece made at `ratio` is still of use (`inUse`). */
const ofUse = (ratio: number): boolean => inUse(keyOf(ratio));

/** A piece come from its maker: kept for its scale's next set, unless the screen has moved on to other pixels
 *  since. A scale's set is shown once nothing more is asked for at it. */
function take(job: Job, piece: Piece): void {
  making.delete(jobKey(job));
  if (ofUse(job.ratio)) {
    const key = keyOf(job.ratio);
    const next = coming.get(key) ?? new Map<PieceName, Made>();
    next.set(job.name, madeOf(piece, job.ratio));
    coming.set(key, next);
  }
  ask(false);
  if (!busyAt(job.ratio) || SCULPT_PLANT.piecemeal) showSet(job.ratio);
  if (!busyAt(shownAt)) {
    for (const resolve of waiting.splice(0)) resolve();
  }
  allCome();
}

/** The pieces still to come, as the lab names them when its wait for them runs out (`stillLoading` in
 *  kit/svgArt.ts): those wanted and those being made, by name and scale, and whether a wait to ask is set. */
function piecesComing(): string {
  const named = (jobs: Map<string, Job>): string => [...jobs.keys()].join(', ') || 'none';
  return `the bottom bar's sculpted pieces: wanted ${named(wanted)}; being made ${named(making)}; `
    + `${timer === null ? 'no' : 'a'} wait to ask set; the size ${sizeMoving() ? 'moving' : 'standing'}`;
}

/** Whoever waits for every piece asked for goes on, once none is wanted or being made any more. */
function allCome(): void {
  if (wanted.size || making.size) return;
  settled?.();
  settled = null;
}

/** The worker that makes the pieces, or none where there can't be one (they're made here then, one a task). */
function maker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./barSculpt.worker.ts', import.meta.url), { type: 'module', name: 'bar-sculpt' });
    worker.onmessage = (e: MessageEvent<Piece & Job>) => {
      take({ name: e.data.name, ratio: e.data.ratio }, e.data);
    };
    worker.onerror = () => {
      worker = null;
      for (const [key, job] of making) wanted.set(key, job);
      making.clear();
      ask(true);
    };
  } catch {
    worker = null;
  }
  return worker;
}

/** `job` handed to the maker. */
function send(key: string, job: Job): void {
  wanted.delete(key);
  making.set(key, job);
  const by = maker();
  if (by) by.postMessage(job);
  else setTimeout(() => take(job, sculptPiece(job.name, job.ratio)), 0);
}

/** The pieces wanted are asked for: every one of the scale drawn at once where it has `stood` its moment (`want`'s
 *  wait), else one at a time, the scale drawn's first (the maker takes them in turn: a set made ahead never holds
 *  up the pieces the screen is waiting for by more than one piece). Those wanted at a scale of no use any more are
 *  let go. Asked for whole as each piece came, a window's drag handed the maker a set for every scale it passed,
 *  and the last size's waited behind them past the second after it stood (`lab resize --drag --hand`, #1236). */
function ask(stood: boolean): void {
  for (const [key, job] of [...wanted]) {
    if (!ofUse(job.ratio)) wanted.delete(key);
    else if (stood && sameScale(job.ratio, shownAt)) send(key, job);
  }
  if (making.size) return;
  const next = [...wanted].find(([, job]) => sameScale(job.ratio, shownAt)) ?? [...wanted][0];
  // (every piece wanted let go, none being made: no piece will come to say so. A scale the bar left before it had
  // stood its moment, a narrow row's and back, left the lab waiting for its pieces for good)
  if (!next) {
    allCome();
    return;
  }
  // (none while the window's size moves: `want`'s wait asks for them once it stands. Sent one after another as
  // each came, a window dragged hard by its edge had the maker sculpt the scale of the moment the whole drag long,
  // 8 to 20 ms of a core a frame, and each piece painted again on the page as it came, for scales gone a frame
  // later: #1236, "FPS drops to 30 if I resize aggressively"; `npm run stalls -- --scenario drag`)
  const moving = !stood && sizeMoving();
  if (moving && !SCULPT_PLANT.whileMoving) {
    // (asked again once the scale has stood its moment, as `want`'s wait asks: left to `want` alone, a piece that
    // came while the size moved, at a scale already wanted, stranded the rest for good, none being made and no
    // wait set, and whoever waited for every piece waited for ever: in the lab, whose clock stands still between
    // its frames, `sizeMoving` stayed as it was for the whole of `lab.screen`'s wait, VictorZakharov/last-stand#1268)
    if (timer === null) askOnceStood(SETTLE_MS);
    return;
  }
  if (moving) SCULPTED_MOVING.count++;
  send(next[0], next[1]);
}

/** A picture of `name` is being painted at `ratio` pixels a px of the HUD: the piece is wanted at it. */
export function wantPainted(name: PieceName, ratio: number): void {
  paintedAt = ratio;
  want(name, ratio);
}

/** `name` is wanted at `ratio` pixels a px of the HUD: asked for at once where there's none of it yet, once the
 *  scale has stood a moment otherwise. */
export function want(name: PieceName, ratio: number): void {
  if (!(ratio > 0)) return;
  const job = { name, ratio };
  const key = jobKey(job);
  const scale = keyOf(ratio);
  if (kept.get(scale)?.has(name) || coming.get(scale)?.has(name) || wanted.has(key) || making.has(key)) return;
  if (!settled) waitsFor(new Promise<void>((resolve) => (settled = resolve)), piecesComing);
  wanted.set(key, job);
  // (a piece of no scale at all is asked for at once, and so is the rest with it; told by the one wanted now and
  // the wait it found: told by every piece wanted, each frame of a drag walked them all, `pieceAt` and `keyOf` some
  // 0.6 ms of it)
  timerFresh = timerFresh || !pieceAt(name, ratio);
  // (the canary's: the maker kept busy the drag long, whether or not a scale stood in it to start its chain)
  if (SCULPT_PLANT.whileMoving) ask(false);
  askOnceStood(timerFresh ? 0 : SETTLE_MS);
}

/** The pieces wanted asked for once `ms` have gone with no new piece wanted: the scale has stood its moment. */
function askOnceStood(ms: number): void {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    timerFresh = false;
    ask(true);
  }, ms);
}

/** The bar is drawn at `ratio` pixels a px of the HUD from now on, and the set for `ahead` (the whole screen's,
 *  while the game is in a window; 0 for none) is made ahead of its need: only by a worker, as on the page each
 *  piece's making would hold a frame up for a set that may never be shown. Returns the scale made ahead (0: none). */
export function drawnAt(ratio: number, ahead: number): number {
  if (!(ratio > 0)) return 0;
  const none = SCULPT_PLANT.oneSet || !(ahead > 0) || sameScale(ahead, ratio) || maker() === null;
  if (sameScale(ratio, shownAt) && sameScale(aheadAt, none ? 0 : ahead)) return aheadAt;
  shownAt = ratio;
  aheadAt = none ? 0 : ahead;
  tidy();
  return aheadAt;
}

/** The piece `name` to draw at `ratio` pixels a px of the HUD: the one made for it, or till that's made the one of
 *  another scale used last (drawn stretched). */
export function pieceAt(name: PieceName, ratio = shownAt): Made | undefined {
  const own = kept.get(keyOf(ratio))?.get(name);
  if (own) return own;
  const others = [...kept.values()].reverse();
  for (const set of others) {
    const other = set.get(name);
    if (other) return other;
  }
  return undefined;
}

/** How many sets of pieces have been shown at the scale drawn, whether one is being made for it, and whether
 *  the set made ahead is still to come (the lab's). */
export function sculptedSets(): { sets: number; making: boolean; aheadComing: boolean } {
  return { sets, making: busyAt(shownAt), aheadComing: aheadAt > 0 && !kept.has(keyOf(aheadAt)) };
}

/** Once every piece asked for at the scale drawn is made (`prepareBarPieces`, as the game loads), or
 *  `READY_MOST_MS` have gone: the loading screen waits for it, so the bar is whole the first time it shows. */
export async function barPiecesReady(): Promise<void> {
  if (busyAt(shownAt)) {
    await new Promise<void>((resolve) => {
      waiting.push(resolve);
      setTimeout(() => {
        BAR_BOOT.gaveUp = busyAt(shownAt);
        resolve();
      }, READY_MOST_MS);
    });
  }
  BAR_BOOT.waited = true;
  BAR_BOOT.whole = sets > 0 && !busyAt(shownAt);
}

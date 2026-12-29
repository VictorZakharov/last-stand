// The village's name blown away while a window covers the village (`lab crest`): how to play, which the notice board
// opens. The name is hidden under one, but its sand is drawn on a canvas of its own over the whole page, and showed by
// itself over the window: a new browser's first visit always had it while the castle's card was a window, opening
// 2.5 s in as the name goes at 2. The blow is held part way with the window open, opened before it began or as it
// went, and the screen round the name pictured as it is, with the sand's canvas taken away, which must change nothing,
// and with it made to show, which must change something, or there was no sand to hide.
import { crestNow, updateCrestBlow } from '../../../src/ui/crestBlow';
import { closeDialogs } from '../../../src/ui/dialogs';
import { WIND_WATCH } from '../../../src/ui/logoWind';
import { showHelp } from '../../../src/ui/menus';
import { lettersOf, type HeldBlow } from './crestDrawn';
import { tileOf } from './decorShots';
import type { Clip, Lab } from './lab';
import { standQuiet } from './quietStand';
import { changedShare, decoded } from './rustPixels';

/** When the window is opened: before the name begins to go, or as its sand flies. */
export interface Cover {
  name: string;
  /** the frames of the blow drawn before the window opens (none: before it begins) */
  after: number;
}
/** The two moments a window is opened at. */
export const COVERS: Cover[] = [
  { name: 'under a window opened before it goes', after: 0 },
  { name: 'under a window opened as it goes', after: 8 },
];

/** the frames of the blow drawn by the moment it's held at: a quarter of a second in, its sand well off the letters
 *  (drawn twice before its first frame: as it's made and as it starts) */
const HELD_FRAMES = 17;
/** the frames a blow may take to begin and be drawn that far, and to end */
const MOST_FRAMES = 60 * 8;
/** how far round the letters is pictured (shares of their box): where the sand flies */
const ROUND = { x: 0.6, y: 1.2 };
/** the least share of those pixels the sand must change where it shows (a letter or two and their grains: 1.0 to 1.2%),
 *  and the most where it doesn't (0.03 to 0.04%, the scene's own from one picture to the next) */
const SAND_LEAST = 0.005;
const HIDDEN_MOST = 0.002;

/** The place round the name's letters (css px), within the window. */
function roundSand(): Clip {
  const box = lettersOf().getBoundingClientRect();
  const x = Math.max(0, box.left - box.width * ROUND.x);
  const y = Math.max(0, box.top - box.height * ROUND.y);
  const right = Math.min(innerWidth, box.right + box.width * ROUND.x);
  const bottom = Math.min(innerHeight, box.bottom + box.height * ROUND.y);
  return { x, y, width: right - x, height: bottom - y };
}

/** The window opened over the village, the letters hidden under it. */
async function openWindow(lab: Lab): Promise<void> {
  showHelp();
  await lab.step(1);
  await window.__labClock.realFrame();
  if (lettersOf().checkVisibility({ visibilityProperty: true })) {
    throw new Error('lab: crest: the window opened and the name shows under it still');
  }
}

/** Frames run until `done`, the browser let go between them; throws where it never comes. */
async function stepUntil(lab: Lab, done: () => boolean, what: string): Promise<void> {
  for (let frame = 0; !done(); frame++) {
    if (frame >= MOST_FRAMES) throw new Error(`lab: crest: ${what} (${JSON.stringify(crestNow())})`);
    await lab.step(1);
    await window.__labClock.realFrame();
  }
}

/** The name blown away by the wind under a window, `cover` when it's opened: none of its sand may show. With `canary`
 *  the sand's canvas is made to show, as it did. */
export async function crestCovered(lab: Lab, cover: Cover, canary: boolean): Promise<HeldBlow> {
  const counting = WIND_WATCH.drawn;
  let drawn = 0;
  let sand: HTMLCanvasElement | null = null;
  WIND_WATCH.drawn = (canvas) => {
    counting?.(canvas);
    sand = canvas;
    drawn++;
  };
  try {
    await standQuiet(lab);
    updateCrestBlow(0, false);
    if (cover.after) await stepUntil(lab, () => drawn >= cover.after, 'its sand never flew');
    await openWindow(lab);
    await stepUntil(lab, () => drawn >= HELD_FRAMES, 'its sand never flew under the window');
    return await coveredNow(lab, cover, sand!, canary);
  } finally {
    WIND_WATCH.drawn = counting;
    closeDialogs();
    await stepUntil(lab, () => crestNow().state === 'gone', 'it never finished under the window');
  }
}

/** The moment held (no frame is run till it's read), the screen pictured with the `sand`'s canvas as it is, away and
 *  made to show. */
async function coveredNow(lab: Lab, cover: Cover, sand: HTMLCanvasElement, canary: boolean): Promise<HeldBlow> {
  // (its fade ended: a picture brings an animation to its end, the sand gone)
  for (const fade of sand.getAnimations()) fade.cancel();
  const place = roundSand();
  const pictured = async (): Promise<ImageData> => decoded(await lab.screenNow(cover.name, [], place));
  const { visibility } = sand.style;
  if (canary) sand.style.visibility = 'visible';
  const shown = await pictured();
  sand.style.display = 'none';
  const without = await pictured();
  sand.style.display = '';
  sand.style.visibility = 'visible';
  const bare = await pictured();
  sand.style.visibility = visibility;
  const share = changedShare(shown.data, without.data);
  const sands = changedShare(bare.data, without.data);
  const percent = (part: number): string => `${(part * 100).toFixed(2)}%`;
  const lines = [`  ${cover.name}: its sand shows in ${percent(share)} of the pixels round it`
    + ` (${percent(sands)} were its canvas to show)`];
  const problems: string[] = [];
  if (sands < SAND_LEAST) problems.push(`the name ${cover.name} had no sand to hide: ${percent(sands)}`);
  if (share > HIDDEN_MOST) problems.push(`the name's sand shows by itself ${cover.name} (${percent(share)})`);
  const tiles = [tileOf(shown, 'as it shows'), tileOf(bare, 'its canvas made to show')];
  return { lines, problems, moment: { label: cover.name, tiles, notes: [] } };
}

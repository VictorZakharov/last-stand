// `lab ui`'s `mapOpening` and `castleMapOpening` states: how soon the large map is out after M, and how it comes to
// lie flat. From the owner: "when map finishes opening, it flickers once", "it takes 1-2sec to start opening from
// tab, it should be instant". Out: the first frame after the press that shows the folded sheet, by the frames and by
// the browser's own clock, at each moment a player may press it: with nothing painted for where he stands (the ward
// and a floor of the keep just come to), and in the village at a size its sheet was never drawn at. Flat: every frame
// from the unfolding's last tenth on is read off the canvas and held between how it was and how it ends, a part of
// the sheet that goes darker or lighter than both a flicker, and so is the light of the whole sheet, or of the world
// round it, going by a step (the flat sheet's backdrop once darkened both in three frames, and the sheet came light
// again). The kit paints a few of the flat sheet's pictures a frame, so a sheet handed over before all are painted
// shows holes. Their canary takes the flat sheet away for a few frames once the real one is gone, and keeps the page
// from the press for longer than a player takes for at once.
import { G } from '../../../src/state';
import { heldHour, holdHour } from '../../../src/game/clock';
import { crestNow } from '../../../src/ui/crestBlow';
import { setVillageMap } from '../../../src/ui/villageMap';
import { drawnFor } from '../../../src/ui/kit/press';
import { forgetPlaceSheet, PLACE_SHEET } from '../../../src/ui/placeSheets';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { boxOf, type Lab, type Pictured } from './lab';
import { readOpaque } from './pixels';
import { mapPainted } from './mapPainted';
import { castleStands, goToCastleStand, leaveCastle } from './minimapCastleStands';
import type { Found } from './uiKit';

/** the frames the map is given to fold away, and to unfold and stand still */
const FOLD_FRAMES = 70;
const SETTLED_FRAMES = 108;
/** the most from the press to the folded sheet's first frame: in frames, in ms (13 and, the first time, 44 on the
 *  owner's PC left alone), and, where that's more, in the frames a loaded PC draws just before the press */
const OUT_MOST = { frames: 2, ms: 160, usual: 4 };
/** the frames timed for how long one takes there, and what the canary keeps the page past the most allowed (ms) */
const USUAL_FRAMES = 7;
const KEPT_MS = 90;
/** the hours the village's is read at too: the light on the real sheet, and so its step to the flat one, is the
 *  hour's */
const HOURS = [0, 13];
/** given up on; and a sheet's painting, which the game itself waits 30 s for (`LONGEST_MS` in `ui/sheetAside.ts`) */
const NEVER_MS = 8000;
const PAINTED_MS = 40_000;
/** the frame of the unfolding its flat lie is read from: the last leaf turned flat, the flat sheet not in yet (read a
 *  frame later, the dark of its backdrop over the real sheet was taken for how light that one lies) */
const FLAT_FROM = 56;
/** the frames the canary takes the flat sheet away for: the real one lies under it till about the hundredth */
const TAKEN = { from: 102, to: 105 };
/** the frames pictured, side by side: the last leaf's turn, the settling, and the flat sheet alone */
const STRIP = { from: 51, to: 66, across: 4, wide: 420 };
/** the reads' size, one mean a cell */
const CELLS = { across: 48, down: 39 };
/** how far past both its ends a cell may go (a share of how light it is, as an eye sees it, and the least, of 255), and
 *  the most of the sheet's cells that may in any frame */
const PAST_SHARE = 0.09;
const PAST = 10;
const FLICKER_MOST = 0.01;
/** the most the sheet's mean light may go by from a frame to the next, a share of it */
const STEP_MOST = 0.055;
/** how far a name's pointer reaches past it (css px) */
const POINTER_REACH = 6;
/** how far off the sheet the world round it is read from (css px) */
const ROUND_CLEAR = 6;

/** the canary's problems, and what each plants */
export const MAP_OPENING_CANARIES = [
  { name: 'late: planted', what: 'the page kept from the press' },
  { name: 'flicker: planted', what: 'the flat sheet taken away for a few frames' },
];

const lines: string[] = [];
const problems: string[] = [];
const pictures: Pictured[] = [];

/** The sheet's box as drawn now, a mean light a cell. */
function readSheet(): Float32Array {
  const box = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const image = readOpaque({ left: box.left, top: box.top, width: box.width, height: box.height });
  const sums = new Float32Array(CELLS.across * CELLS.down);
  const counts = new Float32Array(sums.length);
  for (let y = 0; y < image.height; y += 2) {
    const row = Math.floor((y / image.height) * CELLS.down) * CELLS.across;
    for (let x = 0; x < image.width; x += 2) {
      const at = (y * image.width + x) * 4;
      const cell = row + Math.floor((x / image.width) * CELLS.across);
      sums[cell] += (image.data[at] + image.data[at + 1] + image.data[at + 2]) / 3;
      counts[cell]++;
    }
  }
  return sums.map((sum, cell) => sum / counts[cell]);
}

/** The mean light of the world either side of the sheet, as drawn now. */
function readRound(): number {
  const box = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const { left, right } = { left: box.left - ROUND_CLEAR, right: box.left + box.width + ROUND_CLEAR };
  let sum = 0, count = 0;
  for (const [from, to] of [[0, left], [right, innerWidth]]) {
    if (to - from < 1) continue;
    const { data } = readOpaque({ left: from, top: 0, width: to - from, height: innerHeight });
    for (let at = 0; at < data.length; at += 16) {
      sum += data[at] + data[at + 1] + data[at + 2];
      count += 3;
    }
  }
  return count ? sum / count : 0;
}

/** The window as drawn now, small, in its place on `strip`. */
function keepFrame(strip: CanvasRenderingContext2D, frame: number): void {
  const whole = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  const canvas = document.createElement('canvas');
  canvas.width = whole.width;
  canvas.height = whole.height;
  canvas.getContext('2d')!.putImageData(whole, 0, 0);
  const nth = frame - STRIP.from;
  const [wide, tall] = [STRIP.wide, Math.round((STRIP.wide * innerHeight) / innerWidth)];
  const [x, y] = [(nth % STRIP.across) * wide, Math.floor(nth / STRIP.across) * tall];
  strip.drawImage(canvas, x, y, wide, tall);
  strip.fillStyle = '#fff';
  strip.font = '16px sans-serif';
  strip.fillText(String(frame), x + 6, y + 18);
}

/** A canvas for the strip's frames. */
function newStrip(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = STRIP.wide * STRIP.across;
  const rows = Math.ceil((STRIP.to - STRIP.from + 1) / STRIP.across);
  canvas.height = Math.round((STRIP.wide * innerHeight) / innerWidth) * rows;
  return canvas.getContext('2d')!;
}

/** How long a frame takes here now, by the browser's clock: the middle one of a few. */
async function usualFrame(lab: Lab): Promise<number> {
  const { realNow, realFrame } = window.__labClock;
  const took: number[] = [];
  for (let frame = 0; frame < USUAL_FRAMES; frame++) {
    const from = realNow();
    await lab.step(1);
    await realFrame();
    took.push(realNow() - from);
  }
  return took.sort((one, other) => one - other)[Math.floor(USUAL_FRAMES / 2)];
}

/** M pressed, and the frames run till the folded sheet shows: how many, and the browser's ms. */
async function pressed(lab: Lab, kept = 0): Promise<{ frames: number; ms: number }> {
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  while (realNow() - from < kept) { /* (the canary's) */ }
  await lab.press('KeyM');
  let frames = 0;
  while (!leavesShown().length) {
    if (realNow() - from > NEVER_MS) return { frames, ms: Infinity };
    await lab.step(1);
    frames++;
    if (!leavesShown().length) await realFrame();
  }
  return { frames, ms: realNow() - from };
}

/** The cells of the sheet a name, his mark or a button lies over: they fade in over it, which is no flicker of its
 *  own. */
function coveredCells(): Set<number> {
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const covered = new Set<number>();
  const cellOf = (at: number, from: number, size: number, count: number): number => (
    Math.max(0, Math.min(count - 1, Math.floor(((at - from) / size) * count)))
  );
  for (const over of document.querySelectorAll('#vmap :is(.vm-name, .vm-you, .vm-tools, .vm-key)')) {
    const box = boxOf(over);
    if (box.width < 1 || box.left > sheet.left + sheet.width || box.left + box.width < sheet.left) continue;
    const [left, right] = [box.left - POINTER_REACH, box.left + box.width + POINTER_REACH]
      .map((x) => cellOf(x, sheet.left, sheet.width, CELLS.across));
    const [top, foot] = [box.top - POINTER_REACH, box.top + box.height + POINTER_REACH]
      .map((y) => cellOf(y, sheet.top, sheet.height, CELLS.down));
    for (let row = top; row <= foot; row++) {
      for (let column = left; column <= right; column++) covered.add(row * CELLS.across + column);
    }
  }
  return covered;
}

/** How the sheet's cells go from how they were at `FLAT_FROM` to how they end: the worst frame's share past both. */
function flickerOf(reads: Float32Array[], covered: Set<number>): { share: number; frame: number } {
  const [first, last] = [reads[0], reads[reads.length - 1]];
  let worst = { share: 0, frame: 0 };
  reads.forEach((read, nth) => {
    let past = 0;
    read.forEach((light, cell) => {
      if (covered.has(cell)) return;
      const [low, high] = [Math.min(first[cell], last[cell]), Math.max(first[cell], last[cell])];
      const under = low - Math.max(PAST, low * PAST_SHARE);
      const over = high + Math.max(PAST, high * PAST_SHARE);
      if (light < under || light > over) past++;
    });
    const share = past / (read.length - covered.size);
    if (share > worst.share) worst = { share, frame: FLAT_FROM + nth };
  });
  return worst;
}

/** How a mean light goes from frame to frame: its largest step, a share of it, and all of them in words. */
function stepsOf(means: number[]): { step: number; says: string } {
  const step = Math.max(...means.slice(1).map((mean, nth) => Math.abs(mean / means[nth] - 1)));
  const all = means.map((mean) => mean.toFixed(0)).join(' ');
  return { step, says: `by ${(step * 100).toFixed(1)}% a frame at most (${all})` };
}

/** The map opened where he stands: how soon it's out, and each frame of its coming to lie flat. */
async function opening(lab: Lab, name: string, plant = false): Promise<void> {
  const usual = await usualFrame(lab);
  const most = Math.max(OUT_MOST.ms, usual * OUT_MOST.usual);
  const out = await pressed(lab, plant ? most + KEPT_MS : 0);
  if (!Number.isFinite(out.ms)) {
    problems.push(`mapOpening: late: ${name}, never out in ${NEVER_MS / 1000} s`);
    setVillageMap(false);
    await lab.step(FOLD_FRAMES);
    return;
  }
  await lab.step(STRIP.from - 2);
  const strip = newStrip();
  const reads: Float32Array[] = [];
  const round: number[] = [];
  // (what's not painted yet stays so: its picture coming in is no flicker)
  PLACE_SHEET.held = true;
  // (read as each is drawn: on WebGL2 the lab lets the browser go every 30th, and its canvas is black after)
  await lab.step(SETTLED_FRAMES - STRIP.from, undefined, (nth) => {
    const frame = STRIP.from + nth;
    if (frame >= FLAT_FROM) {
      reads.push(readSheet());
      round.push(readRound());
    }
    if (plant && frame === TAKEN.from) drawnFor(document.querySelector('#vmap .vm-paper')!)!.show(false);
    if (plant && frame === TAKEN.to) drawnFor(document.querySelector('#vmap .vm-paper')!)!.show(true);
    if (frame <= STRIP.to) keepFrame(strip, frame);
  });
  PLACE_SHEET.held = false;
  const { canvas } = strip;
  const { width, height } = canvas;
  const tile = { view: 'screen' as const, png: canvas.toDataURL('image/png'), width, height };
  pictures.push({ label: `${name}, coming to lie flat`, tiles: [tile], notes: [] });
  const covered = coveredCells();
  const flicker = flickerOf(reads, covered);
  const bare = reads[0].length - covered.size;
  const light = stepsOf(reads.map((read) => read.reduce((sum, cell) => sum + cell, 0) / read.length));
  const world = stepsOf(round);
  lines.push(`  ${name}: out ${out.frames} frames and ${out.ms.toFixed(0)} ms after M, where a frame takes `
    + `${usual.toFixed(0)}; lying flat, `
    + `${(flicker.share * 100).toFixed(2)}% of its ${bare} bare cells past both ends at frame `
    + `${flicker.frame}, its light ${light.says}, `
    + `the world round it ${world.says}`);
  if (out.frames > OUT_MOST.frames || out.ms > most) {
    problems.push(`mapOpening: late: ${name}, out ${out.frames} frames and ${out.ms.toFixed(0)} ms after M, `
      + `${most.toFixed(0)} at the most`);
  }
  if (flicker.share > FLICKER_MOST) {
    problems.push(`mapOpening: flicker: ${name}, ${(flicker.share * 100).toFixed(1)}% of the sheet at frame `
      + `${flicker.frame}`);
  }
  if (light.step > STEP_MOST) {
    problems.push(`mapOpening: flicker: ${name}, its light by ${(light.step * 100).toFixed(1)}% in a frame`);
  }
  if (world.step > STEP_MOST) {
    problems.push(`mapOpening: flicker: ${name}, the world round it by ${(world.step * 100).toFixed(1)}% in a frame`);
  }
  await lab.press('KeyM');
  await lab.step(FOLD_FRAMES);
}

/** The map of where he is painted (the dev server hands its worker's modules over one by one, for some seconds). */
async function painted(lab: Lab): Promise<void> {
  if (!await mapPainted(lab, PAINTED_MS)) problems.push(`mapOpening: never painted in ${PAINTED_MS / 1000} s`);
}

/** The village's name gone from over the scene, as it is by the time a player has walked anywhere. */
async function nameGone(lab: Lab): Promise<void> {
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  while (crestNow().state !== 'gone' && realNow() - from < NEVER_MS) {
    await lab.step(1);
    await realFrame();
  }
  if (crestNow().state !== 'gone') problems.push(`mapOpening: the village's name never gone in ${NEVER_MS / 1000} s`);
}

/** Ready to read: motion as a player has it. */
async function begun(lab: Lab): Promise<void> {
  lines.length = problems.length = pictures.length = 0;
  await lab.reduceMotion(false);
  G.player.walkTo = null;
}

/** The village's openings: the first, one with every painting let go, and again. */
export async function readVillageOpenings(lab: Lab): Promise<void> {
  await begun(lab);
  await nameGone(lab);
  await opening(lab, 'the village, first');
  forgetPlaceSheet();
  await opening(lab, 'the village, nothing painted');
  await painted(lab);
  await opening(lab, 'the village, again');
  const held = heldHour();
  for (const hour of HOURS) {
    holdHour(hour);
    await lab.step(FOLD_FRAMES);
    await opening(lab, `the village at ${hour}:00`);
    forgetPlaceSheet();
    await opening(lab, `the village at ${hour}:00, nothing painted`);
    await painted(lab);
  }
  holdHour(held);
}

/** Highwarden's, as he has just come to each part of it and again. */
export async function readCastleOpenings(lab: Lab): Promise<void> {
  await begun(lab);
  const keep = ['hall', 'galleries'].map((part) => `Highwarden, the keep's ${part}`);
  const names = ['Highwarden, its ward by the arch', ...keep];
  for (const name of names) {
    await goToCastleStand(lab, castleStands().find((stand) => stand.name === name)!);
    await nameGone(lab);
    forgetPlaceSheet();
    await opening(lab, `${name}, just come`);
    await painted(lab);
    await opening(lab, `${name}, again`);
  }
}

/** What the reads found, the canary's plants' too. */
export async function openingsFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) await opening(lab, 'planted', true);
  return { lines, problems };
}
/** Each opening's frames as it comes to lie flat. */
export const openingPictures = async (): Promise<Pictured[]> => pictures;

/** Out of the castle, motion reduced again. */
export async function closeOpenings(lab: Lab): Promise<void> {
  leaveCastle();
  await lab.step(2);
  await lab.reduceMotion(true);
}

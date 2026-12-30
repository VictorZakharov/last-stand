// The large map as a player sees it come: every frame from when it lies flat, held against the same part of it drawn
// once all of it is there, for `uiMapZoom.ts`. From the owner: "it should redraw without me seeing blur first",
// "like, finer details". It's drawn from its shapes each frame, so what could be soft is what isn't there yet:
// - its place is on it as it lies flat, drawn while the map is put away and he stands there;
// - opened for the first time and brought closer at once by a quick hand, no part of any frame is softer than it ends;
// - nor as it's opened again, which comes as close as it was put away by itself;
// - and as it comes to rest it's sharper than the same part seen lying whole and stretched as large: soft from end to
//   end, every frame would be as sharp as the last.
// The game's frames are kept to the browser's own time here, as its place is drawn in a worker. The canary has it drawn
// once the map lies flat, bare parchment till then.
import { qualityLevel } from '../../../src/core/quality';
import { QUALITY } from '../../../src/data/quality';
import { labelsWaiting } from '../../../src/ui/kit/kitCounts';
import { shapesOf, SHAPES } from '../../../src/engine/shapePictures';
import { forgetPlaceSheet, isBare, PLACE_SHEET, PLACE_SHEET_WORK } from '../../../src/ui/placeSheets';
import { setVillageMap } from '../../../src/ui/villageMap';
import { forgetMapZoom, mapView, MAP_ZOOM } from '../../../src/ui/villageMapGestures';
import { WHOLE, type MapView } from '../../../src/ui/villageMapZoom';
import { boxOf, type Lab, type PagePoint } from './lab';
import { keepImage, type Finds } from './mapFinds';
import { readOpaque, type Area } from './pixels';

/** how long its place's drawing is waited for while he stands there (ms) */
const AHEAD_MS = 40_000;
/** a frame's length (ms); the frames the map may take to lie flat, and to fold away */
const FRAME_MS = 1000 / 60, FLAT_WITHIN = 140, FOLD_FRAMES = 90;
/** a quick hand's turns of the wheel: how many, px each, and the frames from one to the next */
const QUICK = { turns: 8, by: -120, frames: 2 };
/** the frames read as it comes to rest */
const REST_FRAMES = 45;
/** the frames in a row with nothing left to paint that say all of it is there, and the most waited for them */
const STILL_FRAMES = 4, STILL_WITHIN = 240;
/** the part of the sheet's place read (a share of its sides, about its middle), and the cells it's read in */
const READ_SHARE = 0.7;
const CELLS = { across: 6, down: 4 };
/** the least step from a pixel to the next (of 255) a cell has to be read by: bare parchment has less */
const DRAWN_LEAST = 1.5;
/** the least of its sharpness any frame may have, and any cell of it: and where a share of it alone is painted a frame
 *  while it moves (`mapPace`, Low and Very low; `mapPaced.ts` has it as its shapes draw it once it rests): by this
 *  quickest of hands the village reads 77% at its softest and Highwarden's finer rooms 67% */
const LEAST = { frame: 0.95, cell: 0.85 }, LEAST_PACED = { frame: 0.62, cell: 0.5 };
/** the least sharper it ends than the sheet lying whole seen as large, and the closest that says anything */
const FINER_LEAST = 1.2, CLOSER_LEAST = 1.5;
/** the frames its place is kept back once the map lies flat, the canary's */
const LATE_FRAMES = 12;
/** how many of the frames are kept to be pictured, the softest of them beside itself with all of it there */
const PICTURED = 12;

/** How sharp each cell of what's read is, for how light it is, and all of it. */
export interface Sharp { cells: number[]; whole: number }
/** A frame seen: what of the map was before him, how sharp it was, and whether it was bare parchment; the first few
 *  pictured. */
interface Seen { view: MapView; sharp: Sharp; image: ImageData | null; bare: boolean }

/** The same with all of it there. */
type Whole = Omit<Seen, 'view' | 'bare'>;

const root = (): HTMLElement => document.getElementById('vmap')!;
/** Whether what's drawn of it now is bare parchment, its place not on it yet. */
const bareNow = (): boolean => isBare(root().querySelector<HTMLElement>('.vm-paper')!.dataset.sheet);

/** The part of the window read: the middle of where the sheet lies whole. */
export function readArea(): Area {
  const { left, top, width, height } = boxOf(root().querySelector('.vm-frame')!);
  const off = (1 - READ_SHARE) / 2;
  return { left: left + width * off, top: top + height * off, width: width * READ_SHARE, height: height * READ_SHARE };
}

/** How sharp `image`, a frame's, is. */
export function sharpIn({ data, width, height }: ImageData): Sharp {
  const steps = new Float64Array(CELLS.across * CELLS.down);
  const lights = new Float64Array(CELLS.across * CELLS.down);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * CELLS.down) / height) * CELLS.across;
    for (let x = 1; x < width; x++) {
      const at = (y * width + x) * 4 + 1;
      const cell = row + Math.floor((x * CELLS.across) / width);
      steps[cell] += Math.abs(data[at] - data[at - 4]);
      lights[cell] += data[at];
    }
  }
  const sum = (of: Float64Array): number => of.reduce((all, each) => all + each, 0);
  // (as steps of 255 on paper as light as a page: the sheet's light comes up by a twentieth as it lies flat)
  const cells = [...steps].map((step, cell) => (step * 255) / lights[cell]);
  return { cells, whole: (sum(steps) * 255) / sum(lights) };
}

/** Frames stepped no faster than the browser's own time goes by, `each` after every one. */
export async function atItsPace(lab: Lab, frames: number, each: () => boolean | void = () => {}): Promise<void> {
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  for (let frame = 1; frame <= frames; frame++) {
    await lab.step(1);
    if (each()) return;
    do await realFrame(); while (realNow() - from < frame * FRAME_MS);
  }
}

/** Its place's drawing waited for with the map put away: how long it took (ms), or null where it never came. */
async function drawnAhead(lab: Lab): Promise<number | null> {
  const { realNow, realFrame } = window.__labClock;
  const from = realNow();
  do {
    await lab.step(1);
    await realFrame();
  } while (!PLACE_SHEET_WORK.idle && realNow() - from < AHEAD_MS);
  return PLACE_SHEET_WORK.idle ? Math.round(realNow() - from) : null;
}

/** The map opened, to the frame it lies flat in. */
async function opened(lab: Lab): Promise<void> {
  setVillageMap(true);
  await atItsPace(lab, FLAT_WITHIN, () => root().classList.contains('flat'));
}

/** The names and his mark taken off the map, which come in over the paint read here as it lies flat; gives back what
 *  puts them on again. */
export function unnamed(): () => void {
  const over = [...root().querySelectorAll('.vm-names, .vm-you')].map((part) => ({ part, after: part.nextSibling }));
  const { parentNode } = over[0].part;
  over.forEach(({ part }) => part.remove());
  return () => over.reverse().forEach(({ part, after }) => parentNode!.insertBefore(part, after));
}

/** The map put away again. */
async function putAway(lab: Lab): Promise<void> {
  setVillageMap(false);
  await atItsPace(lab, FOLD_FRAMES, () => root().classList.contains('hidden'));
}

/** What's before him, every frame of the next `frames`, added to `seen`. */
async function seenOver(lab: Lab, seen: Seen[], frames: number, area: Area): Promise<void> {
  await atItsPace(lab, frames, () => {
    const image = readOpaque(area);
    const kept = seen.length < PICTURED ? image : null;
    seen.push({ view: { ...mapView() }, sharp: sharpIn(image), image: kept, bare: bareNow() });
  });
}

/** Brought closer by a quick hand about `at` as soon as it lies flat, every frame read; `late` called on the way. */
async function quicklyCloser(lab: Lab, at: PagePoint, area: Area, late: () => void): Promise<Seen[]> {
  const seen: Seen[] = [];
  for (let turn = 0; turn < QUICK.turns; turn++) {
    await lab.wheel(at, QUICK.by * devicePixelRatio);
    await seenOver(lab, seen, QUICK.frames, area);
  }
  await seenOver(lab, seen, LATE_FRAMES, area);
  late();
  await seenOver(lab, seen, REST_FRAMES - LATE_FRAMES, area);
  return seen;
}

/** Each of the views `seen` drawn again with all of it there. */
async function wholly(lab: Lab, seen: Seen[], area: Area): Promise<Whole[]> {
  const found = new Map<string, Whole>();
  for (const { view } of seen) {
    const key = [view.zoom, view.x, view.y].join(' ');
    if (found.has(key)) continue;
    MAP_ZOOM.held = view;
    let still = 0;
    for (let frame = 0; frame < STILL_WITHIN && still < STILL_FRAMES; frame++) {
      await lab.step(1);
      still = labelsWaiting() || bareNow() ? 0 : still + 1;
    }
    const image = readOpaque(area);
    found.set(key, { sharp: sharpIn(image), image: found.size < PICTURED ? image : null });
  }
  MAP_ZOOM.held = null;
  return seen.map(({ view }) => found.get([view.zoom, view.x, view.y].join(' '))!);
}

/** What the frames `seen` come to against the same `whole`, said and judged. */
function judge(finds: Finds, when: string, seen: Seen[], whole: Whole[]): void {
  const { lines, problems } = finds;
  const shares = seen.map(({ view, sharp }, nth) => {
    const full = whole[nth].sharp;
    const cells = sharp.cells.flatMap((cell, at) => (full.cells[at] < DRAWN_LEAST ? [] : [cell / full.cells[at]]));
    return { nth, zoom: view.zoom, frame: sharp.whole / full.whole, cell: Math.min(1, ...cells) };
  });
  const least = QUALITY[qualityLevel()].mapPace > 0 ? LEAST_PACED : LEAST;
  const soft = shares.filter(({ frame, cell }) => frame < least.frame || cell < least.cell);
  const softest = Math.min(...shares.map(({ frame }) => frame));
  const softestCell = Math.min(...shares.map(({ cell }) => cell));
  const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;
  lines.push(`  ${when}: ${seen.length} frames to ${seen.at(-1)!.view.zoom.toFixed(2)} times closer, the softest `
    + `${percent(softest)} as sharp as with all of it there, a part of one ${percent(softestCell)}; `
    + `${soft.length} soft`);
  lines.push(`  ${when}: bare parchment in ${seen.filter(({ bare }) => bare).length} of them`);
  const [shown] = shares.slice(0, PICTURED).sort((one, other) => one.cell - other.cell);
  keepImage(finds, `${when}, frame ${shown.nth}`, seen[shown.nth].image);
  keepImage(finds, `${when}, frame ${shown.nth} with all of it there`, whole[shown.nth].image);
  if (!soft.length) return;
  const said = soft.slice(0, 6).map(({ nth, zoom, frame, cell }) =>
    `${nth} (${zoom.toFixed(2)} times: ${percent(frame)}, a part ${percent(cell)})`).join(', ');
  problems.push(`mapZoom: ${when}: seen soft first, ${soft.length} of ${seen.length} frames: ${said}`);
}

/** The map as it has come to rest `when`, against the same part seen lying whole and stretched as large. */
async function readRest(lab: Lab, finds: Finds, when: string, area: Area): Promise<void> {
  const image = readOpaque(area);
  const rest = { ...mapView() }, { zoom, x, y } = rest;
  if (zoom < CLOSER_LEAST) finds.problems.push(`mapZoom: ${when}: at rest ${zoom.toFixed(2)} times closer alone`);
  const frame = boxOf(root().querySelector('.vm-frame')!);
  // (the part of it read lies here with the sheet whole)
  const small: Area = {
    left: frame.left + (area.left - frame.left - x * frame.width) / zoom,
    top: frame.top + (area.top - frame.top - y * frame.height) / zoom,
    width: area.width / zoom, height: area.height / zoom,
  };
  MAP_ZOOM.held = WHOLE;
  await lab.step(STILL_FRAMES);
  const whole = stretched(readOpaque(small), image.width, image.height);
  // (as close as it was again: it's opened next as close as it's put away)
  MAP_ZOOM.held = rest;
  await lab.step(1);
  MAP_ZOOM.held = null;
  const finer = sharpIn(image).whole / sharpIn(whole).whole;
  keepImage(finds, `${when}, at rest`, image);
  finds.lines.push(`  ${when}: at rest ${finer.toFixed(2)} times as sharp as the sheet lying whole stretched as large`);
  if (finer < FINER_LEAST) finds.problems.push(`mapZoom: ${when}: at rest no finer than the whole sheet`);
}

/** `image` drawn `width` by `height`, smoothed as a picture stretched on the screen is. */
function stretched(image: ImageData, width: number, height: number): ImageData {
  const from = new OffscreenCanvas(image.width, image.height);
  from.getContext('2d')!.putImageData(image, 0, 0);
  const context = new OffscreenCanvas(width, height).getContext('2d')!;
  context.drawImage(from, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

/** The map where he stands opened and brought closer at once about `spot` of its place (shares of it), put away and
 *  opened again, no frame of either soft. `plant`, the canary's: its place drawn once it lies flat. */
export async function readNoBlur(lab: Lab, finds: Finds, name: string, spot: PagePoint, plant = false): Promise<void> {
  await putAway(lab);
  forgetMapZoom();
  // (afresh: it was drawn long since for the readings before)
  forgetPlaceSheet();
  PLACE_SHEET.held = plant;
  const took = plant ? null : await drawnAhead(lab);
  if (!plant) {
    finds.lines.push(`  ${name}: drawn before it's opened: ${took === null ? 'no' : `in ${took} ms`}; put away, `
      + `${shapesOf(SHAPES.map) ? 'held' : 'nothing held'} on the GPU`);
    if (took === null) finds.problems.push(`mapZoom: ${name}: never drawn ahead`);
  }
  const named = unnamed();
  await opened(lab);
  const area = readArea();
  const { left, top, width, height } = boxOf(root().querySelector('.vm-frame')!);
  const at = { x: Math.round(left + width * spot.x), y: Math.round(top + height * spot.y) };
  const first = await quicklyCloser(lab, at, area, () => { PLACE_SHEET.held = false; });
  // (kept back, it isn't on the sheet yet: held to bare parchment, bare parchment was as sharp)
  if (plant) await drawnAhead(lab);
  const closer = `${name}, first brought closer`;
  judge(finds, closer, first, await wholly(lab, first, area));
  await readRest(lab, finds, closer, area);
  await putAway(lab);
  await opened(lab);
  const again: Seen[] = [];
  await seenOver(lab, again, REST_FRAMES, area);
  const reopened = `${name}, opened again`;
  judge(finds, reopened, again, await wholly(lab, again, area));
  await readRest(lab, finds, reopened, area);
  await putAway(lab);
  named();
  forgetMapZoom();
}

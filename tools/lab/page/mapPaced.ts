// The large map brought closer as the two lowest levels draw it, for `uiMapZoom.ts`: drawn whole from its shapes every
// frame of that cost a weak laptop's GPU some 60 ms of each and a phone's 18, so there a share of what's seen is
// painted a frame, at the size it has by then, and the rest shown as it was painted, a little stretched
// (`mapPace` in `src/data/quality.ts`). Every frame of it paints no more than its share, shows nearly all of what's
// seen so, and is nearly as sharp as its shapes draw it; and within a few frames of coming to rest it's as they draw
// it, to the pixel. The canary has it painted by no share, as the higher levels do.
//
// At the higher levels a device it's too much for is known by its frames (`src/ui/villageMapPace.ts`), and paints a
// share too: played here by the clock, its frames long only as it comes closer. The canary's frames stay as they were.
import { keepShapes, setShapesPace, shapesKept, shapesPace, slowShapes } from '../../../src/engine/shapePictures';
import { QUALITY } from '../../../src/data/quality';
import { qualityLevel } from '../../../src/core/quality';
import { mapView, MAP_ZOOM } from '../../../src/ui/villageMapGestures';
import type { MapView } from '../../../src/ui/villageMapZoom';
import type { Lab } from './lab';
import { keepImage, type Finds } from './mapFinds';
import { FEW, shareApart } from './mapKept';
import { readArea, sharpIn, unnamed } from './mapSharp';
import { readOpaque } from './pixels';

/** how much closer it comes a frame, for how many: a quick turn of the wheel's */
const CLOSER = 1.02, FRAMES = 26;
/** the most of what's seen a frame may paint against its share, and the least that must be shown so in any, a share of
 *  what there's room for once it lies still (an upright tablet's labels leave room for half) */
const PAINTED_MOST = 1.15, KEPT_LEAST = 0.75;
/** the least as sharp as its shapes draw it that the last of them may be: 82 to 92% on a phone's, a tablet's and
 *  a laptop's screens, 78 to 80% in a window of 1280x720, whose pixels are the largest beside the map's lines */
const SHARP_LEAST = 0.75;
/** the frames it has to be at its own size once it rests, how far apart a channel may be then (of 255), and the frames
 *  it's given to lie still first */
const RESTS_WITHIN = 12, APART = 2, STILL_FRAMES = 16;
/** a slow device's frame while it comes closer (ms), and how many of them */
const SLOW_MS = 45, SLOW_FRAMES = 5;

/** `view` so many times closer about the middle of the window. */
const closerBy = ({ zoom, x, y }: MapView, by: number): MapView =>
  ({ zoom: zoom * by, x: 0.5 - (0.5 - x) * by, y: 0.5 - (0.5 - y) * by });

/** What a frame of its coming closer painted at most, and showed as painted at least (shares of what's seen). */
async function broughtCloser(lab: Lab, from: MapView): Promise<{ painted: number; kept: number }> {
  let painted = 0, kept = 1;
  let { drawn } = shapesKept();
  for (let frame = 1; frame <= FRAMES; frame++) {
    MAP_ZOOM.held = closerBy(from, CLOSER ** frame);
    await lab.step(1);
    const now = shapesKept();
    painted = Math.max(painted, (now.drawn - drawn) / Math.max(1, now.wanted));
    kept = Math.min(kept, now.shown / Math.max(1, now.wanted));
    drawn = now.drawn;
  }
  return { painted, kept };
}

/** The frames till nothing more of it is painted, at rest. */
async function framesToRest(lab: Lab): Promise<number> {
  for (let frame = 0; frame <= RESTS_WITHIN; frame++) {
    const { drawn } = shapesKept();
    await lab.step(1);
    if (shapesKept().drawn === drawn) return frame;
  }
  return Infinity;
}

/** The map open now on a device whose frames take `SLOW_MS` as it comes closer: painted a share a frame by then. */
export async function readSlowed(
  lab: Lab, { lines, problems }: Finds, name: string, plant: boolean,
): Promise<void> {
  const clock = window.__labClock, usual = clock.frame, view = { ...mapView() };
  const from = closerBy(view, 1 / CLOSER ** SLOW_FRAMES);
  setShapesPace(0);
  MAP_ZOOM.held = from;
  await lab.step(STILL_FRAMES);
  const before = shapesPace();
  if (!plant) clock.frame = SLOW_MS;
  for (let frame = 1; frame <= SLOW_FRAMES; frame++) {
    MAP_ZOOM.held = closerBy(from, CLOSER ** frame);
    await lab.step(1);
  }
  clock.frame = usual;
  const after = shapesPace();
  // (the game's own pace takes a few frames to come down from the long ones)
  await lab.step(STILL_FRAMES);
  slowShapes(false);
  setShapesPace(QUALITY[qualityLevel()].mapPace);
  MAP_ZOOM.held = null;
  await lab.step(1);
  const says = (share: number): string => share ? `${(share * 100).toFixed(0)}% of it` : 'all of it';
  const painted = `${says(before)} painted a frame, then ${says(after)}`;
  lines.push(`  ${name}, on a device whose frames take ${SLOW_MS} ms as it comes closer: ${painted}`);
  if (before || !after) problems.push(`mapZoom: ${name}: slowed, ${painted}`);
}

/** The map open now brought closer to where it is, a share of it painted a frame. */
export async function readPaced(lab: Lab, finds: Finds, name: string, plant: boolean): Promise<void> {
  const { lines, problems } = finds;
  const put = unnamed(), view = { ...mapView() }, share = QUALITY.low.mapPace;
  const from = closerBy(view, 1 / CLOSER ** FRAMES);
  setShapesPace(plant ? 0 : share);
  MAP_ZOOM.held = from;
  await lab.step(STILL_FRAMES);
  const { painted, kept } = await broughtCloser(lab, from);
  const area = readArea(), stretched = readOpaque(area);
  const frames = await framesToRest(lab), still = shapesKept();
  const room = still.shown / Math.max(1, still.wanted);
  const rested = readOpaque(area);
  keepShapes(false);
  await lab.step(1);
  const live = readOpaque(area);
  keepShapes(true);
  setShapesPace(QUALITY[qualityLevel()].mapPace);
  MAP_ZOOM.held = view;
  await lab.step(1);
  MAP_ZOOM.held = null;
  put();
  const sharp = sharpIn(stretched).whole / sharpIn(live).whole, apart = shareApart(rested, live, APART);
  const percent = (of: number): string => `${(of * 100).toFixed(0)}%`;
  lines.push(`  ${name}, brought closer as the lowest levels draw it: ${percent(painted)} of it painted a frame at `
    + `most, ${percent(kept)} shown so at the least, where there's room for ${percent(room)}, `
    + `${percent(sharp)} as sharp as its shapes draw it; `
    + `${frames} frames after it rests ${(apart * 100).toFixed(2)}% of its pixels not as they do`);
  keepImage(finds, `${name}, still coming closer as the lowest levels draw it`, stretched);
  keepImage(finds, `${name}, the same from its shapes`, live);
  const wrong = (what: string): void => { problems.push(`mapZoom: ${name}: paced, ${what}`); };
  if (painted > share * PAINTED_MOST) wrong(`${percent(painted)} of it is painted in a frame`);
  if (kept < room * KEPT_LEAST) wrong(`${percent(1 - kept)} of it is drawn from its shapes in a frame`);
  if (sharp < SHARP_LEAST) wrong(`${percent(sharp)} as sharp as its shapes draw it`);
  if (frames > RESTS_WITHIN || apart > FEW) wrong('it doesn\'t come to rest as its shapes draw it');
}

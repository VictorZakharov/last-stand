// What the engine keeps of the large map as it lies still, for `uiMapZoom.ts`: drawn from its shapes every frame it
// cost a phone's GPU some 12 ms of each and a weak laptop's 45, so what stands still is drawn once, in tiles, where the
// labels' atlas has no label (`shapesKept` in `src/engine/shapePictures.ts`), in no memory of its own. At its closest:
// - as it lies still most of it is shown so (all of it, where the atlas has the room), and no tile is drawn again;
// - dragged, a frame draws what comes in at the edge alone;
// - either way every pixel is as its shapes draw it.
// The canary keeps nothing, and reads the picture a pixel aside.
import { keepShapes, shapesKept } from '../../../src/engine/shapePictures';
import { mapView, MAP_ZOOM } from '../../../src/ui/villageMapGestures';
import type { Lab } from './lab';
import { keepImage, type Finds } from './mapFinds';
import { readArea, unnamed } from './mapSharp';
import { readOpaque, type Area } from './pixels';

/** the frames it's given to come to rest, and those it's read for as it lies */
const REST_FRAMES = 6, STILL_FRAMES = 20;
/** the least of what's seen of it that must be kept (a share): all of it is on a laptop's screen, and a 4K one's atlas
 *  has room for half (1071 tiles of 2074) */
const KEPT_LEAST = 0.4;
/** how far it's dragged a frame (shares of the window: no whole pixels), and for how many frames */
const DRAG = { x: 0.0137, y: -0.0091, frames: 12 };
/** the most of its tiles a frame of that may draw (a share) */
const DRAWN_MOST = 0.25;
/** how far apart a channel may be (of 255): what's kept is in whole levels, and dragged, the layout stands it within a
 *  64th of the page's px, a twentieth of a phone's own pixels */
const APART = { still: 2, dragged: 13 };
/** the most of its pixels that may lie further apart all the same (a share): an Apple M1 rounds a few at a hard edge
 *  its own way in either drawing, 3 of 1.2 million by 5 levels */
export const FEW = 1e-5;

/** The share of the pixels of two pictures as large that lie further apart than `most`. */
export function shareApart(one: ImageData, other: ImageData, most: number): number {
  let count = 0;
  for (let at = 0; at < one.data.length; at += 4) {
    const far = [0, 1, 2].some((part) => Math.abs(one.data[at + part] - other.data[at + part]) > most);
    if (far) count++;
  }
  return count / (one.width * one.height);
}

/** The furthest a channel of two pictures as large lies apart, and the pixel it's in. */
function furthestApart(one: ImageData, other: ImageData): { furthest: number; at: [x: number, y: number] } {
  let furthest = 0, index = 0;
  for (let at = 0; at < one.data.length; at++) {
    const apart = Math.abs(one.data[at] - other.data[at]);
    if (apart > furthest) [furthest, index] = [apart, at >> 2];
  }
  return { furthest, at: [index % one.width, Math.floor(index / one.width)] };
}

/** What of a picture lies further from another than it may: the share of its pixels, how many, the furthest and where,
 *  and the two. */
interface Apart {
  share: number;
  count: number;
  furthest: number;
  at: [x: number, y: number];
  kept: ImageData;
  live: ImageData;
}

/** This frame's map, as it's kept, against the same drawn from its shapes; `aside` css px further on, the canary's. */
async function apartFromLive(lab: Lab, area: Area, most: number, aside = 0): Promise<Apart> {
  const kept = readOpaque(area);
  keepShapes(false);
  await lab.step(1);
  const live = readOpaque({ ...area, left: area.left + aside });
  keepShapes(true);
  await lab.step(1);
  const share = shareApart(kept, live, most);
  return { share, count: Math.round(share * live.width * live.height), ...furthestApart(kept, live), kept, live };
}

/** What's kept of the map open and brought closer now, still and dragged. */
export async function readKept(lab: Lab, finds: Finds, name: string, plant: boolean): Promise<void> {
  const { lines, problems } = finds;
  const put = unnamed();
  await lab.step(REST_FRAMES);
  const area = readArea();
  const stillApart = await apartFromLive(lab, area, APART.still, plant ? 1 : 0);
  keepShapes(!plant);
  await lab.step(REST_FRAMES);
  const from = shapesKept();
  await lab.step(STILL_FRAMES);
  const still = shapesKept();
  keepShapes(true);
  await lab.step(REST_FRAMES);
  const view = { ...mapView() };
  let { drawn } = shapesKept(), most = 0;
  for (let frame = 1; frame <= DRAG.frames; frame++) {
    MAP_ZOOM.held = { ...view, x: view.x + DRAG.x * frame, y: view.y + DRAG.y * frame };
    await lab.step(1);
    const now = shapesKept();
    most = Math.max(most, now.drawn - drawn);
    drawn = now.drawn;
  }
  const draggedApart = await apartFromLive(lab, area, APART.dragged);
  const dragged = shapesKept();
  MAP_ZOOM.held = view;
  await lab.step(1);
  MAP_ZOOM.held = null;
  put();
  const share = (of: { shown: number; wanted: number }): number => of.shown / Math.max(1, of.wanted);
  const percent = (of: number): string => `${(of * 100).toFixed(2)}%`;
  lines.push(`  ${name}: lying still ${still.shown} of its ${still.wanted} tiles are kept, ${still.drawn - from.drawn} `
    + `drawn again in ${STILL_FRAMES} frames; dragged ${dragged.shown} of ${dragged.wanted}, ${most} drawn a frame at `
    + `most; ${percent(stillApart.share)} and ${percent(draggedApart.share)} of its pixels not as its shapes draw `
    + 'them');
  const said = ({ count, furthest, at }: Apart): string =>
    `${count} pixels, by ${furthest} levels at the most, at ${at.join(', ')}`;
  if (share(still) < KEPT_LEAST) problems.push(`mapZoom: ${name}: lying still it's drawn from its shapes every frame`);
  if (still.drawn > from.drawn) problems.push(`mapZoom: ${name}: lying still it's drawn again`);
  if (share(dragged) < KEPT_LEAST) problems.push(`mapZoom: ${name}: dragged it's drawn from its shapes every frame`);
  if (most > dragged.wanted * DRAWN_MOST) problems.push(`mapZoom: ${name}: dragged ${most} tiles are drawn in a frame`);
  if (stillApart.share > FEW || draggedApart.share > FEW) {
    problems.push(`mapZoom: ${name}: what's kept isn't as its shapes draw it: still ${said(stillApart)}; `
      + `dragged ${said(draggedApart)}`);
    const worse = stillApart.share > draggedApart.share ? stillApart : draggedApart;
    keepImage(finds, `${name}, as it's kept`, worse.kept);
    keepImage(finds, `${name}, as its shapes draw it`, worse.live);
  }
}

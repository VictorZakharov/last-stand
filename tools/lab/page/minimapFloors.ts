// `lab minimap --floors`: whether the minimap shows the floor he's on in every place of Highwarden (from the owner:
// "lets have minimap for our castle"), what it's titled there and what it costs.
// - Each stand (`minimapCastleStands.ts`): the map as drawn, read off the frame, held to the same with the floor he
//   stands on asked for by its number, and, in a place of more floors, to each other one, which must look another.
// - Two climbs, the hall's great stair and a turret up to the walls, each walked by an order up and down: at each
//   end the floor he has come to is shown, and the map has changed over the way in steps, never at a stroke.
// - A floor a worker paints, painted again on the page as where none can: the same map.
// - The painting's longest slice of a frame by the browser's clock, and what laying the map turned costs.
// `--canary` keeps the lowest floor shown wherever he is (`PLACE_MAP.stuck`): every stand upstairs must catch it.
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { perfClock } from '../../../src/core/perfClock';
import { UPPER } from '../../../src/data/castleKeep';
import { byWall, inFrame, SPIRALS, TURRET, WALLS } from '../../../src/data/castlePlan';
import { goTo } from '../../../src/game/village';
import { paintMap } from '../../../src/ui/minimapBackdrop';
import {
  forgetPlaceMaps, PLACE_MAP, PLACE_MAP_WORK, placeFrame, placeMapHere,
} from '../../../src/ui/placeMinimap';
import { villageMinimapScale } from '../../../src/ui/villageMinimap';
import type { PlaceMap } from '../../../src/world/placeMap';
import { asFrame } from './clipFrame';
import { changedPixels } from './changedPixels';
import { castleStands, goToCastleStand, paintedWhole, type CastleStand } from './minimapCastleStands';
import { closeUp } from './minimapPictures';
import { readOpaque } from './pixels';

/** the frames the map is given to be drawn again once a floor is asked for */
const REDRAWN = 4;
/** the share of the map's middle that may differ from the same floor's asked for, and must from another's */
const SAME_MOST = 0.004;
const OTHER_LEAST = 0.08;
/** how much of the map's box is read: inside its bezel and its zoom's buttons */
const READ_SHARE = 0.56;
/** the longest a slice of the painting may hold a frame (ms): its 3 ms, and the part of it that was under way */
const SLICE_MOST = 14;
/** the longest a climb may take (s), how near its end he's there, along it and in height (m: a cart may stand where
 *  the plan has it end), and the frames he then stands */
const CLIMB_MOST = 24;
const THERE = 1.4;
const THERE_HIGH = 0.4;
const STANDS = 40;
/** a film's frame every this many of the lab's 60 a second, and how tall it is */
const FILM_EACH = 4;
const FILM_TALL = 480;
/** the map laid this many times for its cost, turned a little each time, on a picture this many px across */
const LAID = 24;
const LAID_PX = 520;

/** What the floors' check reads. */
export interface FloorsRead { lines: string[]; problems: string[]; moments: Pictured[] }

const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** The middle of the minimap as last drawn. */
function mapPixels(): ImageData {
  const clip = closeUp();
  if (!clip) throw new Error('lab: minimap: no minimap drawn');
  const side = Math.min(clip.width, clip.height) * READ_SHARE;
  const left = clip.x + (clip.width - side) / 2;
  const top = clip.y + (clip.height - side) / 2;
  return readOpaque({ left, top, width: side, height: side });
}

/** The map as drawn with floor `only` asked for (null: whatever floor the game shows). */
async function mapOf(lab: Lab, only: number | null): Promise<ImageData> {
  PLACE_MAP.only = only;
  try {
    await lab.step(REDRAWN);
    return mapPixels();
  } finally {
    PLACE_MAP.only = null;
  }
}

/** The share of two maps' pixels that differ. */
const apart = (one: ImageData, other: ImageData): number => changedPixels(one, other) / (one.width * one.height);

/** The faults of the floor and the title shown at `stand`. */
async function standRead(lab: Lab, stand: CastleStand, read: FloorsRead): Promise<void> {
  const map = placeMapHere();
  if (!map) {
    read.problems.push(`${stand.name}: no map of its own`);
    return;
  }
  const shown = await mapOf(lab, null);
  const own = apart(shown, await mapOf(lab, stand.nth));
  const floors = map.floors.length;
  let other: number | null = null;
  for (let nth = 0; nth < floors; nth++) {
    if (nth !== stand.nth) other = Math.min(other ?? 1, apart(shown, await mapOf(lab, nth)));
  }
  const title = document.querySelector('.mm-title')?.textContent ?? '';
  const beside = other === null ? 'its only floor' : `${percent(other)} from the nearest other`;
  read.lines.push(`${stand.name}: "${title}", floor ${stand.nth + 1} of ${floors}, ${percent(own)} from it, ${beside}`);
  if (own > SAME_MOST) read.problems.push(`${stand.name}: another floor shown than floor ${stand.nth + 1}`);
  else if (other !== null && other < OTHER_LEAST) read.problems.push(`${stand.name}: its floors look alike`);
  if (title !== stand.title) read.problems.push(`${stand.name}: titled "${title}", not "${stand.title}"`);
}

/** The map where he stands painted on the page, where a worker painted it: held to the worker's. */
async function paintedOnPage(lab: Lab, stand: CastleStand, read: FloorsRead): Promise<void> {
  const byWorker = await mapOf(lab, null);
  PLACE_MAP.aside = false;
  try {
    forgetPlaceMaps();
    const { ms } = await paintedWhole(lab);
    const differ = apart(byWorker, await mapOf(lab, null));
    read.lines.push(`  on the page, no worker to paint it: ${percent(differ)} from the worker's, `
      + `whole after ${ms.toFixed(0)} ms`);
    if (differ > SAME_MOST) read.problems.push(`${stand.name}: the page paints another map than the worker`);
  } finally {
    PLACE_MAP.aside = true;
  }
}

/** What laying `map` turned on the minimap costs (ms, the browser's clock), or the village's plan (null): the mean of
 *  `LAID`. */
function layCost(map: PlaceMap | null): number {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LAID_PX;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const { scale, x, z } = map ? placeFrame(map, 200) : { scale: villageMinimapScale(200), x: 0, z: 0 };
  const { pos } = G.player;
  const from = window.__labClock.realNow();
  for (let nth = 0; nth < LAID; nth++) {
    const view = { zoom: 100 / scale / 12, dx: pos.x - x, dz: pos.z - z };
    paintMap(false, null, map, nth * 0.17, LAID_PX * 0.8, LAID_PX, scale, view)(context);
  }
  context.getImageData(0, 0, 1, 1);
  return (window.__labClock.realNow() - from) / LAID;
}

/** A climb: where it starts and ends, each with how high its floor is (m) and which floor of the map it is. */
interface Climb { name: string; stand: CastleStand; to: readonly [number, number]; toFloor: number; toNth: number }

/** The climbs, up and down: the hall's great stair to a gallery, and a turret to the walls' walk. */
function climbs(): Climb[] {
  const base = castleStands();
  const hall = base.find(({ room, nth }) => room === 'castleKeep' && nth === 0)!;
  const ward = base.find(({ room }) => room === 'castle')!;
  const { at, nth, along } = SPIRALS[0];
  const [footX, footZ] = inFrame(at, 1.6, TURRET.r + 3);
  const walk = byWall(nth, along + 3.6);
  const both = (name: string, foot: CastleStand, head: CastleStand): Climb[] => [
    { name: `${name}, up`, stand: foot, to: [head.x, head.z], toFloor: head.floor, toNth: 1 },
    { name: `${name}, down`, stand: head, to: [foot.x, foot.z], toFloor: foot.floor, toNth: 0 },
  ];
  return [
    ...both('the great stair', { ...hall, x: 0, z: -4.5 }, { ...hall, x: -4.9, z: -3, floor: UPPER.top, nth: 1 }),
    ...both('a turret', { ...ward, x: footX, z: footZ }, { ...ward, x: walk.x, z: walk.z, floor: WALLS.walk, nth: 1 }),
  ];
}

/** A climb walked, the map read at both ends (`film`: it and what's round it pictured as he goes). */
async function climbRead(lab: Lab, climb: Climb, film: boolean, read: FloorsRead): Promise<void> {
  await goToCastleStand(lab, climb.stand);
  const [toX, toZ] = climb.to;
  goTo(toX, toZ, climb.toFloor);
  const steps = new Set<number>();
  let frames = 0;
  let there = false;
  for (; frames < CLIMB_MOST * 60 && !there; frames++) {
    if (film && frames % FILM_EACH === 0) {
      const clip = closeUp();
      const name = climb.name.replaceAll(/[^a-z]+/g, '_');
      if (clip) read.moments.push(await asFrame(await lab.screenNow(`${name}-${frames}`, [], clip), FILM_TALL));
    }
    await lab.step(1);
    const { x, y, z } = G.player.obj.position;
    steps.add(Math.round(placeMapHere()!.floorAt(x, y, z) * 12));
    there = Math.hypot(x - toX, z - toZ) < THERE && Math.abs(y - climb.toFloor) < THERE_HIGH;
  }
  if (!there) {
    const { x, y, z } = G.player.obj.position;
    read.problems.push(`${climb.name}: he never got there, at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
    return;
  }
  // (stopped here: walking on, he'd be elsewhere for each of the two maps)
  G.player.walkTo = null;
  await lab.step(STANDS);
  const own = apart(await mapOf(lab, null), await mapOf(lab, climb.toNth));
  read.lines.push(`${climb.name}: ${(frames / 60).toFixed(1)} s, the next floor come in over ${steps.size - 1} steps, `
    + `${percent(own)} from the floor he came to`);
  if (own > SAME_MOST) read.problems.push(`${climb.name}: another floor shown than the one he came to`);
  if (steps.size < 6) read.problems.push(`${climb.name}: the floors changed at a stroke, in ${steps.size - 1} steps`);
}

/** Every stand and climb, those whose name holds `only`; `canary`: the lowest floor kept shown. */
export async function minimapFloors(lab: Lab, only: string, canary: boolean, film: boolean): Promise<FloorsRead> {
  const read: FloorsRead = { lines: [], problems: [], moments: [] };
  const clock = perfClock.now;
  // (the painting's slices are timed by it: the page's own stands still within a frame)
  perfClock.now = window.__labClock.realNow;
  PLACE_MAP.stuck = canary;
  PLACE_MAP_WORK.longest = 0;
  try {
    lab.drawing = true;
    const painted = new Set<string>();
    for (const stand of castleStands().filter(({ name }) => !film && name.includes(only))) {
      await goToCastleStand(lab, stand);
      // (gone into again at another hour, a place is painted again)
      const { frames, ms } = await paintedWhole(lab);
      const before = read.problems.length;
      await standRead(lab, stand, read);
      if (canary && stand.nth > 0 && read.problems.length === before) {
        read.problems.push(`${stand.name}: the canary (the lowest floor kept shown) went unseen`);
      }
      if (!painted.has(stand.room)) {
        layCost(placeMapHere());
        const laid = layCost(placeMapHere()).toFixed(2);
        read.lines.push(`  laid in ${laid} ms; whole ${frames} frames and ${ms.toFixed(0)} ms after he stood there`);
        if (placeMapHere()?.floors.some(({ aside }) => aside)) {
          if (!PLACE_MAP_WORK.aside) read.problems.push(`${stand.name}: no floor painted by the worker`);
          await paintedOnPage(lab, stand, read);
        }
      }
      painted.add(stand.room);
    }
    for (const climb of climbs().filter(({ name }) => name.includes(only))) await climbRead(lab, climb, film, read);
  } finally {
    perfClock.now = clock;
    PLACE_MAP.stuck = false;
  }
  layCost(null);
  read.lines.push(`the village's plan, for the same: laid in ${layCost(null).toFixed(2)} ms`);
  const { longest, slowest } = PLACE_MAP_WORK;
  const { painted, aside, pictures } = PLACE_MAP_WORK;
  read.lines.push(`painted ${painted} floors, ${aside} of them by a worker, ${pictures} pictures from above, `
    + `the longest slice ${longest.toFixed(1)} ms (${slowest})`);
  if (longest > SLICE_MOST) {
    read.problems.push(`the painting held a frame ${longest.toFixed(1)} ms, over ${SLICE_MOST}: ${slowest}`);
  }
  return read;
}

// The minimap of a place that describes its own map (`Room.map`, world/placeMap.ts: Highwarden's four). It draws whatever
// place he's in and names none. Each floor is painted once, north up, in slices of a few ms a frame as he comes in, and kept
// at three sizes; the minimap lays the one that fits its zoom, turned with the camera (minimapBackdrop.ts), the floor above
// faded in over it by his height on the stair, and the night over that as the village's has it. Its ways out are marked over
// it (placeWays.ts). A floor may have the engine's own picture of it laid in (roomShot.ts' camera from straight above): it's
// painted plain first and again once the picture is taken, the first kept till the second is whole.
//
// The place before is kept too while he goes between places that have maps, so a stair taken back paints nothing.
import { perfClock } from '../core/perfClock';
import { tunable } from '../core/tuning';
import { frameApart } from '../core/renderer';
import { canvasOf, readCtx2d } from '../core/textures';
import { daisBudget } from '../game/behind';
import { roomHanded, roomReady } from '../game/roomsAhead';
import { isCoop } from '../net/role';
import { partnersInHouses } from '../net/session';
import { G } from '../state';
import type { RoomId } from '../data/houses';
import type { Vec3 } from '../engine/api/index.ts';
import type { FloorPicture, MapFloor, MapWay, PlaceMap } from '../world/placeMap';
import { floorAlone } from './floorShot';
import { cameraOver } from './roomShot';
import { squareRead } from './squareRead';
import { LIGHTS, MOONLIT } from './villageMinimapNight';

/** the most px a metre a floor is painted at, and the most px across: at the closest zoom the round shows some 21 */
const FINEST = 16;
const WIDEST = 1840;
/** how long a frame gives the painting at most (ms; less of a busy one: he walks in as the place is still finishing), and how often what's painted so far is shown the first time (slices) */
const SLICE_MS = 3;
const SHOWN_EVERY = 10;
/** how far the place's reach stays in from the round's edge (px of its 200) */
const MARGIN = 6;
/** in how many steps the floor above fades in, and the night comes (each a picture of the map painted once) */
const FADE_STEPS = 12;
const NIGHT_STEPS = 16;
/** how much of the floor below is left with him on a floor seen over it */
const VEIL = 'rgba(12,16,24,.62)';
/** ... laid from a picture of its own, this many px a metre: 0.8 MB over the ward */
const VEIL_METRE = 4;
/** how far past what's walked a floor is painted (shares of its reach): at least as far as the round shows with the whole place
 *  on it, or the picture's edge stands in it as a line */
const PAINTED = 1.08;
const reachOf = ({ round }: PlaceMap): number => round.r * PAINTED;

/** a harness's (`lab minimap --floors`): `only` the floor shown whatever floor he's on, to hold what's shown to; `stuck`
 *  its canary, the lowest shown wherever he is; `aside` off: no worker paints a floor, as where none can */
export const PLACE_MAP = { only: null as number | null, stuck: false, aside: true };
/** what it costs by its parts (`lab castle --tune placeMap.on=0`): `on` 0 no map of a place's own, `paints` 0 its floors left unpainted */
const PARTS = tunable('placeMap', { on: 1, paints: 1 });
/** what a harness reads: floors painted, those of them off the page, pictures taken, slices, the longest slice (ms) and which it was (the floor, its slice) */
export const PLACE_MAP_WORK = { painted: 0, aside: 0, pictures: 0, slices: 0, longest: 0, slowest: '' };

/** One floor's map as painted. */
interface Painted {
  /** whole, half and a quarter the size: the last two once it's done */
  sizes: (HTMLCanvasElement | ImageBitmap)[];
  /** being painted off the page; null once that couldn't be */
  aside: Promise<void> | null | undefined;
  /** the painting under way, and what it's on */
  steps: Generator<void, void, undefined> | null;
  on: HTMLCanvasElement | null;
  slices: number;
  picture: CanvasImageSource | null;
  /** whether the engine's picture is in what's being painted, and whether what's painted is all it will be */
  pictured: boolean;
  done: boolean;
}
interface Kept { map: PlaceMap; metre: number; side: number; floors: Painted[]; veils: (HTMLCanvasElement | null)[] }

/** the place shown, and the one before it */
let here: Kept | null = null;
let before: Kept | null = null;
let revision = 0;
type Ask = NonNullable<typeof frameApart.take>;
/** the picture asked for: waiting for a frame to draw it, or drawn and being read back */
let pending: Ask | null = null;
let reading = false;

/** The map of the place he's in, where it has one of its own. */
export function placeMapHere(): PlaceMap | null {
  const room = G.mode === 'run' || !PARTS.on ? null : G.arena?.room;
  return (room && G.arena.rooms[room]?.map) || null;
}

/** What the map is titled where he stands (none: by the place's own name). */
export function placeTitle(map: PlaceMap): string | null {
  const at = G.player?.obj?.position;
  return (at && map.nameAt?.(at.x, at.y, at.z)) ?? null;
}

const fresh = (): Painted => ({ sizes: [], aside: undefined, steps: null, on: null, slices: 0, picture: null, pictured: false, done: false });
function keptOf(map: PlaceMap): Kept {
  if (here?.map === map) return here;
  const back = before?.map === map ? before : null;
  before = here;
  const across = reachOf(map) * 2, metre = Math.min(FINEST, WIDEST / across);
  here = back ?? { map, metre, side: Math.ceil(across * metre), floors: map.floors.map(fresh), veils: map.floors.map((floor) => (floor.stands ? veilOf(map, floor.stands()) : null)) };
  revision++;
  return here;
}
/** What dims all of a place but `parts` of it. */
function veilOf(map: PlaceMap, parts: readonly Path2D[]): HTMLCanvasElement {
  const { round: { x, z } } = map, r = reachOf(map);
  const side = Math.ceil(r * 2 * VEIL_METRE), canvas = canvasOf(side, side), c = readCtx2d(canvas);
  c.fillStyle = VEIL;
  c.fillRect(0, 0, side, side);
  c.scale(VEIL_METRE, VEIL_METRE);
  c.translate(r - x, r - z);
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (const part of parts) c.fill(part);
  return canvas;
}
/** He's in no place of the kind: what was painted is let go. */
export function forgetPlaceMaps(): void {
  if (here) revision++;
  here = before = null;
}

/** The floor he's on, a share of the way to the next on a stair, in steps. */
function floorNow(map: PlaceMap): number {
  if (PLACE_MAP.only !== null) return PLACE_MAP.only;
  if (PLACE_MAP.stuck) return 0;
  const feet = G.player?.obj?.position;
  const at = feet ? Math.min(map.floors.length - 1, Math.max(0, map.floorAt(feet.x, feet.y, feet.z))) : 0;
  return Math.round(at * FADE_STEPS) / FADE_STEPS;
}
const nightNow = (map: PlaceMap): number => Math.round((map.night?.() ?? 0) * NIGHT_STEPS) / NIGHT_STEPS;

/** The place as a round `width` px across shows it whole: its middle, and px a metre. */
export const placeFrame = ({ round }: PlaceMap, width: number): { x: number; z: number; scale: number } =>
  ({ x: round.x, z: round.z, scale: (width / 2 - MARGIN) / round.r });

/** What the map shows, for its backdrop's key: what's been painted, the floor and the hour. */
export const placeKey = (map: PlaceMap): string => `${revision}|${floorNow(map)}|${nightNow(map)}`;

/** A frame's share of the painting: the floor he's on first, then the rest. */
export function stepPlaceMap(map: PlaceMap): void {
  const kept = keptOf(map);
  if (!PARTS.paints) return;
  const on = Math.round(floorNow(map));
  const order = kept.floors.map((_, nth) => nth).sort((one, other) => Math.abs(one - on) - Math.abs(other - on));
  askPicture(kept, order);
  for (const nth of order) if (paintOn(kept, nth)) return;
}

/** Whether every floor of `map` is painted as it will stay, its picture from above in it: what a harness waits for. */
export const placeMapWhole = (map: PlaceMap): boolean =>
  keptOf(map).floors.every(({ done }, nth) => done || !map.floors[nth].paint);

/** Floor `nth` as it's painted, for the place's large map (placeSheets.ts); `whole` once it's as it will stay. Null till there's some of it. */
export function floorPicture(map: PlaceMap, nth: number): (FloorPicture & { whole: boolean }) | null {
  const { sizes, done } = keptOf(map).floors[nth];
  return sizes.length === 3 ? { floor: nth, picture: sizes[0], reach: reachOf(map), whole: done } : null;
}

/** What's been drawn on `c` drawn now: a canvas keeps it as a list till it's read, and a floor painted in slices of 3 ms then
 *  took a frame of a second as it was first laid. */
const drawnNow = (c: CanvasRenderingContext2D): void => { c.getImageData(0, 0, 1, 1); };
/** Floor `nth` painted on for a slice; false where there's nothing to paint of it. */
function paintOn(kept: Kept, nth: number): boolean {
  const { map, metre, side } = kept;
  const [floor, painted] = [map.floors[nth], kept.floors[nth]];
  if (!floor.paint) return false;
  if (!painted.steps) {
    const pictured = !!painted.picture;
    if (painted.done || (painted.sizes.length === 3 && !pictured)) return false;
    if (floor.aside && PLACE_MAP.aside && painted.aside === undefined) painted.aside = paintAside(kept, nth, floor.aside);
    if (painted.aside) return false;
    painted.on = canvasOf(side, side);
    const c = readCtx2d(painted.on);
    c.scale(metre, metre);
    const reach = reachOf(map);
    c.translate(reach - map.round.x, reach - map.round.z);
    painted.steps = atEachSize(painted, floor.paint(c, { metre, reach, pictured, lay: (shape) => layPicture(c, map, painted.picture, shape) }));
    painted.slices = 0;
    painted.pictured = pictured;
  }
  const from = perfClock.now(), on = readCtx2d(painted.on!), share = daisBudget(SLICE_MS);
  let ended = false;
  while (!ended && perfClock.now() - from < share) {
    ended = !!painted.steps.next().done;
    drawnNow(on);
  }
  painted.slices++;
  PLACE_MAP_WORK.slices++;
  const took = perfClock.now() - from;
  if (took > PLACE_MAP_WORK.longest) Object.assign(PLACE_MAP_WORK, { longest: took, slowest: `${G.arena.room}'s floor ${nth}, slice ${painted.slices}${ended ? ', its last' : ''}` });
  if (ended) {
    painted.steps = painted.on = null;
    painted.done = floor.cut === undefined || painted.pictured;
    // (in the painting now: let go)
    if (painted.done) painted.picture = null;
    PLACE_MAP_WORK.painted++;
    revision++;
  } else if (painted.sizes.length < 3 && painted.slices % SHOWN_EVERY === 0) {
    painted.sizes = [painted.on!];
    revision++;
  }
  return true;
}
/** Floor `nth` painted off the page, and kept as it comes. */
async function paintAside(kept: Kept, nth: number, aside: NonNullable<MapFloor['aside']>): Promise<void> {
  const { map, metre, side } = kept, painted = kept.floors[nth];
  const pictures = await aside({ metre, reach: reachOf(map), side });
  painted.aside = null;
  if (!pictures) return;
  painted.sizes = [...pictures];
  painted.done = true;
  PLACE_MAP_WORK.painted++;
  PLACE_MAP_WORK.aside++;
  revision++;
}
/** A floor's painting, and then its smaller sizes made of it, a step each. */
function* atEachSize(painted: Painted, paint: Generator<void, void, undefined>): Generator<void, void, undefined> {
  yield* paint;
  const whole = painted.on!, half = halved(whole);
  yield;
  painted.sizes = [whole, half, halved(half)];
}
function halved(from: HTMLCanvasElement): HTMLCanvasElement {
  const side = Math.ceil(from.width / 2), to = canvasOf(side, side), c = readCtx2d(to);
  // (at just half, each px is the mean of the four under it as it is)
  c.imageSmoothingQuality = 'low';
  c.drawImage(from, 0, 0, side, side);
  drawnNow(c);
  return to;
}
/** The engine's picture laid inside `shape`. */
function layPicture(c: CanvasRenderingContext2D, map: PlaceMap, picture: CanvasImageSource | null, shape: Path2D): void {
  if (!picture) return;
  const { round: { x, z } } = map, r = reachOf(map);
  c.save();
  c.clip(shape);
  c.imageSmoothingQuality = 'high';
  c.drawImage(picture, x - r, z - r, r * 2, r * 2);
  c.restore();
}

/** Asks the next frame for the first floor of `order` still without its picture, once the place is on the card. */
function askPicture(kept: Kept, order: readonly number[]): void {
  const { map } = kept;
  if (pending && frameApart.take !== pending && frameApart.coming !== pending) pending = null;
  if (pending || reading || frameApart.take) return;
  const wants = (floor: MapFloor, { done, picture }: Painted): boolean => floor.cut !== undefined && !done && !picture;
  const nth = order.find((one) => wants(map.floors[one], kept.floors[one]));
  const room = G.arena.room;
  // (before it's all on the card, the picture's one frame would send the rest of it)
  if (nth === undefined || !room || !(roomReady(room) || roomHanded(room))) return;
  const { x, z } = map.round;
  const floor = kept.floors[nth];
  const asked: Ask = {
    camera: cameraOver(x, z, reachOf(map), map.floors[nth].cut!, map.floors[nth].high),
    around: (draw) => floorAlone(map, nth, draw),
    sceneAlone: true, whole: true,
    drawn(engine) {
      pending = null;
      reading = true;
      void squareRead(engine, kept.side, kept.metre).then((picture) => {
        reading = false;
        floor.picture = picture;
        // (it can't be read here: the floor stays as it's painted without)
        if (!picture) floor.done = true;
        PLACE_MAP_WORK.pictures++;
      });
    },
  };
  pending = asked;
  frameApart.take = asked;
}

/** The place drawn on the minimap round its middle, `c` turned with the camera and zoomed, the round `width` of its px
 *  across at the whole place. */
export function drawPlaceOnMinimap(c: CanvasRenderingContext2D, map: PlaceMap, width: number): void {
  const kept = keptOf(map);
  const { round: { x, z, r } } = map;
  const { scale } = placeFrame(map, width);
  c.save();
  c.scale(scale, scale);
  c.translate(-x, -z);
  c.fillStyle = map.outside;
  c.fillRect(x - r * 2, z - r * 2, r * 4, r * 4);
  const [at, night] = [floorNow(map), nightNow(map)];
  const [low, share] = [Math.floor(at), at % 1];
  layFloor(c, kept, low);
  if (share > 0) {
    c.globalAlpha = share;
    layFloor(c, kept, low + 1, true);
    c.globalAlpha = 1;
  }
  if (night > 0) byNight(c, map, night);
  c.restore();
}

/** Floor `nth` laid down: its own picture, or what's under it dimmed (`over`: that's laid already). */
function layFloor(c: CanvasRenderingContext2D, kept: Kept, nth: number, over = false): void {
  const { map, metre } = kept, { floors, round: { x, z } } = map, r = reachOf(map);
  if (!floors[nth].paint) {
    let under = nth - 1;
    while (!floors[under].paint) under--;
    if (!over) layFloor(c, kept, under);
    if (kept.veils[nth]) c.drawImage(kept.veils[nth], x - r, z - r, r * 2, r * 2);
    return;
  }
  const { sizes } = kept.floors[nth];
  if (!sizes.length) return;
  const { a, b } = c.getTransform(), wanted = Math.hypot(a, b);
  const size = sizes[Math.min(sizes.length - 1, Math.max(0, Math.floor(Math.log2((metre * 1.15) / wanted))))];
  c.imageSmoothingQuality = 'medium';
  c.drawImage(size, x - r, z - r, r * 2, r * 2);
}

/** one light's pool, painted once for each kind and laid for every one there is */
const pools: Partial<Record<keyof typeof LIGHTS, HTMLCanvasElement>> = {};
const POOL_PX = 128;
function poolOf(kind: keyof typeof LIGHTS): HTMLCanvasElement {
  const made = pools[kind];
  if (made) return made;
  const canvas = canvasOf(POOL_PX, POOL_PX), c = readCtx2d(canvas), half = POOL_PX / 2;
  const { colour: [red, green, blue], strength, flame, reach } = LIGHTS[kind];
  const glow = c.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, share] of [[0, 1], [0.35, 0.45], [1, 0]]) glow.addColorStop(at, `rgba(${red},${green},${blue},${strength * share})`);
  c.fillStyle = glow;
  c.fillRect(0, 0, POOL_PX, POOL_PX);
  if (flame) {
    // (its flame, soft at its edge)
    const lit = c.createRadialGradient(half, half, 0, half, half, ((flame * 1.5) / reach) * half);
    for (const [at, share] of [[0, 1], [0.6, 0.95], [1, 0]]) lit.addColorStop(at, `rgba(255,240,206,${share})`);
    c.fillStyle = lit;
    c.fillRect(0, 0, POOL_PX, POOL_PX);
  }
  return (pools[kind] = canvas);
}
/** The map dimmed as far as the night has come, its lamps and fires lit. */
function byNight(c: CanvasRenderingContext2D, { round: { x, z, r }, lights = [] }: PlaceMap, night: number): void {
  c.save();
  c.globalAlpha = night;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = MOONLIT;
  c.fillRect(x - r * 2, z - r * 2, r * 4, r * 4);
  c.globalCompositeOperation = 'lighter';
  for (const { at: [left, top], reach, fire } of lights) c.drawImage(poolOf(fire ? 'fire' : 'lamp'), left - reach, top - reach, reach * 2, reach * 2);
  c.restore();
}

/** The ways out of the floor that's shown. */
export const waysShown = (map: PlaceMap): readonly MapWay[] => map.floors[Math.round(floorNow(map))].ways;
const NONE: ReadonlySet<MapWay> = new Set();
/** Those of them partners in other places went by: the way that goes to where each is. */
export function partnerWays(map: PlaceMap): ReadonlySet<MapWay> {
  if (!isCoop()) return NONE;
  const ways = waysShown(map);
  const inPlaces = partnersInHouses();
  const by = new Set<MapWay>();
  for (const player of G.players) {
    if (player.local || !player.away) continue;
    const room: RoomId | 'else' = inPlaces.find((one) => one.player === player)?.room ?? 'else';
    const way = ways.find(({ to }) => to?.includes(room)) ?? ways.find(({ to }) => to?.includes('else'));
    if (way) by.add(way);
  }
  return by;
}
/** Whether someone whose feet are at (x, y, z) is on another floor than the one shown. */
export const onOtherFloor = (map: PlaceMap, { x, y, z }: Vec3): boolean => Math.abs(map.floorAt(x, y, z) - floorNow(map)) > 0.5;

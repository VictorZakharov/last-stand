// The village the lobby stands in (world/village.ts builds it, game/village.ts makes its objects work): where each of
// its places is, and what each object the hero uses does. x is east, z south (the top view looks north, -z, up the
// screen); heights are over the village's ground. It's laid out as a hamlet grows, not on a grid: its palisade wanders
// round it, its roads wind, its cottages stand each its own way, and its two ways out are places of their own, the
// crypt's sunken entrance north-east and a grove of the Thornwood south-west, each with its portal before it.
import type { BetaFeature } from '../core/betaFeatures';
import type { BiomeId } from './biomes';
import type { RoomId } from './houses';
import { grown } from './villageGrown';

export { grown, GROWN } from './villageGrown';

/** What an object does when the hero uses it (game/village.ts `use`). */
// (each kind's owner registers what it does, game/villageUses.ts; a new kind adds itself here by `declare module`
// from its own module, so no shared list grows)
export interface VillageUses {
  portal: true; stash: true; heroes: true; coop: true; chronicle: true; help: true; pvp: true;
  enter: true; leave: true; records: true; guide: true; talk: true; merchant: true;
}
export type VillageUse = keyof VillageUses;

/** A spot a door leads to, and the way he faces there; `up`: on its place's upper floor, `high` m over the lower. */
export interface Landing { x: number; z: number; facing: number; up?: true; high?: number }

/** An object of the village the hero walks to and uses: where it stands (its middle, x and z), how near he must be
 *  to use it (m, from that middle), where he stands to use it (x, z), the height its name hangs at (m), its name and
 *  what using it says. */
export interface VillageObject {
  id: string;
  use: VillageUse;
  /** the portal's battleground (`use: 'portal'`) */
  biome?: BiomeId;
  /** the room it stands in (data/houses.ts: its `at` and `stand` in the room's frame), or none: the village's */
  room?: RoomId;
  /** the room its door leads into (`use: 'enter'`) */
  into?: RoomId;
  /** where he comes into it by this door, where it has more than one (that room's frame) */
  comes?: Landing;
  at: [number, number];
  reach: number;
  stand: [number, number];
  /** where its name and E hint sit over its floor (m): on the thing itself, clear of what it's for (a chest's hoard and
   *  lock, a board's notices, a lectern's book) */
  label: number;
  /** how high a click or a tap on it counts over its floor (m) */
  tall: number;
  /** the height of the floor it stands on (m): its place's lower one where it's left out, so anything upstairs gives its
   *  own (the Homestead's loft, world/homeLoft.ts) */
  floor?: number;
  name: string;
  verb: string;
  /** The action already names what is used. Keep the place name for the map. */
  verbOnly?: boolean;
  /** whether it's away now, not there to use or name (a curio sold off Odo's stand: game/decorShop.ts) */
  away?: () => boolean;
  /** the beta feature it's part of (core/betaFeatures.ts): it stands there while that's off, but used it says how to
   *  switch it on (`asleep`, game/villageUses.ts) */
  beta?: BetaFeature;
  /** how wide a click, a tap or the aim on it counts from its middle (m); none: a share of its `reach` */
  wide?: number;
  /** E uses it only while it's aimed at (the pointer, the crosshair, on touch the way he faces): what stands beside it is
   *  E's the rest of the time (a watchtower's archer by the ladder down) */
  aimed?: true;
  /** left off the maps: what's reached only from another object (a watchtower's archer, up its ladder) */
  unmapped?: true;
}

/** a point of the village's floor (x, z) */
export type Spot = [number, number];

/** A place laid out at (x, z) as it stands grown, with its other fields as they were. */
function grownAt<T extends { x: number; z: number }>(laid: T): T {
  const [x, z] = grown([laid.x, laid.z]);
  return { ...laid, x, z };
}

/** The terrace the hall of heroes stands on: its middle across (x), its front edge (z), its back (z), its half width
 *  (x), how high it is; the stair up its middle (half width, and where its foot is, z) */
export const TERRACE = { x: -1.5, front: -11, back: -22, half: 10.5, high: 1.6, stairHalf: 2.4, stairFoot: -7.8 };
/** the steps of a stair: how high each rises (m), the same for every stair (a man's step) */
export const STEP_RISE = 0.16;

/** The hall of heroes on the terrace, a long hall walked into (the selection screen's room is world/heroHall.ts): its
 *  back wall's inner face (z: past the terrace's back, on a footing of its own), its front wall's face with the door
 *  (z), the door's half width and height, and its walls' outer half width (m); the dais across its far end (its front's
 *  z, height) and the plinths on it the other heroes stand on (each one's x from the hall's middle, z, half side,
 *  height over the dais); its columns in two rows (x either side, z of each pair); and its inside's half width and
 *  front (m, the walls' inner faces). From play: "I will be able to enter it and see the other 2 heroes, before I
 *  interact with it to choose anything, it should be a real building", and "hall of heroes need to be longer, like an
 *  actual hall, so you walk in, and see heroes in the distance, and can marvel at its architecture". */
export const HALL = {
  /** how high its walls stand over the terrace */
  wallHigh: 6.47,
  /** the portico's beam over its columns: its middle (z), how deep it is, and how high its foot stands */
  beamZ: -13.4, beamDeep: 1, beamFoot: 5.92,
  wall: -33.0, door: -14.7, doorHalf: 1.1, doorHigh: 3.4, half: 6.2,
  daisZ: -28.6, daisHigh: 0.32,
  plinths: [-3.3, 0, 3.3], plinthZ: -30.6, plinthHalf: 0.7, plinthHigh: 0.3,
  columnX: 3.7, columnZ: [-17.8, -21.2, -24.6, -28.0],
  inHalf: 5.6, inFront: -15.3,
};

/** Whether (x, z) is inside the hall of heroes (between its walls' inner faces). */
export const inHall = (x: number, z: number): boolean =>
  Math.abs(x - TERRACE.x) < HALL.inHalf && z > HALL.wall && z < HALL.inFront;


/** The training yard: a fenced field (its middle, half sides, turned `turn` rad about y), its gate's half width and
 *  where it opens along its north side (x in its own frame: toward the square, so its road comes straight in). Skills
 *  are cast here alone. From play, "lets make training yard 50% larger on each axis": 13 by 10 m before, grown back
 *  and east from its gate side, which the square holds where it was, the gate and its road with it. */
export const YARD = { x: 9.69, z: 17.33, halfX: 9.75, halfZ: 7.5, gate: 1.6, gateAt: -4.9, turn: -0.3 };

/** A point of the yard's own frame (x across it, z from its gate side to the back) in the village's. */
export function yardToWorld(x: number, z: number): Spot {
  const c = Math.cos(YARD.turn), s = Math.sin(YARD.turn);
  return [YARD.x + x * c + z * s, YARD.z - x * s + z * c];
}

/** A point of the village's in the yard's own frame (`yardToWorld` undone). */
export function worldToYard(x: number, z: number): Spot {
  const dx = x - YARD.x, dz = z - YARD.z, c = Math.cos(YARD.turn), s = Math.sin(YARD.turn);
  return [dx * c - dz * s, dx * s + dz * c];
}

/** how far into the yard the hero must stand to cast (m in from its fence) */
const YARD_IN = 0.2;
/** Whether a point is in the training yard, far enough in from its fence to cast (and where foes are shades). */
export function inYard(x: number, z: number): boolean {
  const [across, along] = worldToYard(x, z);
  return Math.abs(across) < YARD.halfX - YARD_IN && Math.abs(along) < YARD.halfZ - YARD_IN;
}

/** How far past the fence a flight may go before it is gone (m): it fades within this of the fence, never popping. */
export const YARD_FADE = 0.5;
/** How far a point stands inside the yard's fence (m, negative outside): the least of its distances to its sides. */
export function yardClearance(x: number, z: number): number {
  const [across, along] = worldToYard(x, z);
  return Math.min(YARD.halfX - Math.abs(across), YARD.halfZ - Math.abs(along));
}
/** A point kept inside the yard's fence, `margin` m in from it (the yard's own frame clamped, then laid back). */
export function yardClamp(x: number, z: number, margin = 0): Spot {
  const [across, along] = worldToYard(x, z);
  const cx = Math.max(-YARD.halfX + margin, Math.min(YARD.halfX - margin, across));
  const cz = Math.max(-YARD.halfZ + margin, Math.min(YARD.halfZ - margin, along));
  return yardToWorld(cx, cz);
}

/** The weapons rack before the yard's fence, east of its gate, its back to the fence and its swords toward the square
 *  (rad about y: 0 faces +z): where a party sets up a duel (from play: "Item you come up to to interact (open menu), is
 *  a weapons rack"). */
export const RACK = (() => {
  const [x, z] = yardToWorld(YARD.gateAt + 4, -YARD.halfZ - 1.0);
  return { x, z, facing: YARD.turn + Math.PI, half: 1.2 };
})();

/** where the yard's dummies stand */
export const YARD_DUMMIES: readonly Spot[] = [yardToWorld(-4.5, 2.55), yardToWorld(0, 4.35), yardToWorld(4.5, 2.55)];
/** the way they face (rad about y): square to the yard, toward its gate side, where a hero comes in and stands to
 *  strike them (#754: turned to the village's middle, as a foe faces the arena's, they stood diagonally across it) */
export const YARD_DUMMY_FACING = YARD.turn + Math.PI;

/** The palisade's line round the village, a closed curve through these points (clockwise from the east), and where
 *  its two ways out open in it (the middles of the gaps) and how wide (m). */
export const PALISADE_LINE: readonly Spot[] = ([
  [29.5, -3], [28.5, 7], [27.5, 15.5], [24, 25.5], [14, 31.5], [2, 32], [-7, 28], // (out over the farm's own land past the river, in the west)
  [-13.08, 24.62], [-20.99, 20.38], [-24.18, 13.4], [-27.46, 8.9],
  [-32.26, 5.92], [-37.22, 3.01], [-40.81, -3.74], [-41.69, -13.4], [-39.79, -23.02], [-34.21, -28.7],
  [-24.77, -29.27], [-16.74, -27.08], [-10.4, -25.3], [-9.5, -33.1], [-1.4, -34.8],
  // (round the hall's back it stands where it did as the village grew: the ruins fill the ground up to it)
  [6.8, -33.1], [8.6, -25.8], [16.5, -23.5],
  // Give Pippin House and the path beside the forge room inside the north wall.
  [22, -24], [26, -21], [27, -10],
] as const).map(grown);
export const GAP_HALF = 4.2;

/** A way out of the village: the gap in the palisade it opens from, the way it leads out (a unit vector), and where
 *  its portal stands along it (m out from the gap) facing back into the village. */
export interface Entrance { gap: Spot; out: Spot; portalOut: number }
const unit = (x: number, z: number): Spot => [x / Math.hypot(x, z), z / Math.hypot(x, z)];
export const ENTRANCES: Record<BiomeId, Entrance> = {
  // down into the crypt: a walled court, the portal at its far end before the crypt's sunken door
  crypt: { gap: grown([24.5, -14]), out: unit(0.85, -0.53), portalOut: 5.2 },
  // into the Thornwood: a path into a grove, the portal between two of its roots
  forest: { gap: grown([-24.3, 13.2]), out: unit(-0.85, 0.53), portalOut: 6.5 },
};

/** How far inside its gap a hero back through a way's portal comes out (m): at 3.3 m out of the portal, under its
 *  arch and between the gap's walls, the view from behind him looked down on the crypt's gate, the top half of the
 *  frame its dark stone, him in a hole cut through it (from play, "this is what I saw when lower end player returned
 *  to sanctuary"; `npm run lab -- village --only portalReturn`). */
export const EXIT_IN = 3.8;

/** Where a hero back through a way's portal comes out: inside its gap, facing into the village. */
export function exitPlace(id: BiomeId): { x: number; z: number; facing: number } {
  const e = ENTRANCES[id];
  return { x: e.gap[0] - e.out[0] * EXIT_IN, z: e.gap[1] - e.out[1] * EXIT_IN, facing: portalPlace(id).facing };
}

/** Where a way out's portal stands, and the way it faces (rad about y: 0 faces +z): back along its way. */
export function portalPlace(id: BiomeId): { x: number; z: number; facing: number } {
  const e = ENTRANCES[id];
  return {
    x: e.gap[0] + e.out[0] * e.portalOut, z: e.gap[1] + e.out[1] * e.portalOut,
    facing: Math.atan2(-e.out[0], -e.out[1]),
  };
}

/** The roads, cobbled, each a winding line from the square (its points) and its width (m): to each way out, to the
 *  hall's stair, to the yard's gate. */
export const ROADS: readonly { points: readonly Spot[]; width: number }[] = [
  { points: ([[5.2, -0.8], [10.5, -2.4], [16, -5.6], [21, -10.6], [24.7, -14.1], [27.5, -15.8]] as const).map(grown), width: 3.2 },
  { points: ([[-5.2, 0.9], [-10.5, 2.4], [-15.5, 5.1], [-20.5, 9.6], [-24.4, 13.3], [-27.5, 15.2]] as const).map(grown), width: 3.0 },
  // (straight out of the square up the stair's middle and on under it, as wide as the stair and a hair more, each curb
  // ending square against its cheek: narrower, the curbs ran on in front of the steps' ends, "curb would never
  // transition into stairs"; coming in aslant, one curb struck its cheek on a skew and the other lay along its foot)
  { points: [[-1.5, -4.6], [-1.5, -6.2], [-1.5, -8.6]], width: 4.9 },
  // (the yard's: out of its gate 1.5 m along its way, then round on a 3 m arc to the square; turned 60 degrees in its
  // last 1.6 m, its inner edge folded back and its curb doubled over into slivers, "lets fix curb near training area")
  { points: [[5.23, 3.52], [5.91, 3.98], [6.58, 4.43], [7.13, 5.01], [7.51, 5.71], [7.7, 6.49],
    yardToWorld(YARD.gateAt, -YARD.halfZ - 1.5), yardToWorld(YARD.gateAt, -YARD.halfZ)], width: 2.6 },
];

/** The cottages: each one's middle, the way its door faces (rad about y: 0 faces +z) and its size (1 a cottage, under
 *  it a shed), and its footpath's way to a road from its door (worn into the grass), if it has one; `loft`, how much
 *  taller its walls stand for a loft inside (m, before its size); `wingOf`, the cottage it's built onto the back of, a
 *  wing of it with no door of its own (the player's living room behind the house of records, data/houses/home.ts);
 *  `open`, no house at all but a roof on posts, seen into and walked under (the blacksmith's forge, data/forge.ts). */
export interface Cottage {
  x: number; z: number; facing: number; size: number; path?: readonly Spot[]; loft?: number; wingOf?: number; open?: boolean;
}

/** a cottage's depth before its size (m: world/villagePlan.ts `COTTAGE.d`, which checks the two agree) */
export const COTTAGE_DEEP = 4.6;

/** A wing of `size` built onto the back of cottage `c` (`index` of it), facing as it does, their walls meeting. */
function wingBehind(c: Cottage, index: number, size: number, loft: number): Cottage {
  const back = (COTTAGE_DEEP / 2) * (c.size + size);
  return { x: c.x - Math.sin(c.facing) * back, z: c.z - Math.cos(c.facing) * back, facing: c.facing, size, loft, wingOf: index };
}

/** the house of records' cottage: the player's house, its living room in a wing behind it (data/houses/home.ts) */
const RECORDS_COTTAGE: Cottage = grownCottage({ x: -14.7, z: -2.7, facing: 0.22, size: 1, path: [[-13.9, 0.9], [-13.1, 2.2], [-12.6, 3.0]] });
/** the living room's wing: a little smaller than the house it's built onto, its walls a loft's taller (m) */
const LIVING_WING = { size: 0.9, loft: 1.2 };
/** A cottage laid out as `laid` says, its middle and its path grown (`GROWN`). */
function grownCottage(laid: Cottage): Cottage {
  return { ...grownAt(laid), path: laid.path?.map(grown) };
}

const plots: Cottage[] = [
  RECORDS_COTTAGE,
  ...([
  // (each a street from the next, `GROWN`; from review: "layout too cramped", with the library, the shop and the
  // campfire within a few steps of each other south-west of the square. The library has that corner to itself now, the
  // campfire the west green, the shop stands beside the tavern, and the cottage it took the ground of is the farm's)
  // (the farmer's, on the open grass between the river and the hall with the washing line before it, a step over the
  // footbridge from the animals and the garden. It stood by the mill, the barn and the west tower, a house too many
  // there; from Kenneth: "get rid of house in orange box, too much there already", "add house in this area")
  { x: -20.79, z: -21.64, facing: 0.3, size: 0.85, path: [[-21.44, -18.37], [-22.36, -15.58], [-22.91, -12.7],
    // Turn south before joining the road, clear of the Homestead’s west wall and flower bed.
    [-19.4, -5.6], [-18.9, 0.4], [-16.6, 2.3]] },
  // Honeycomb Cottage, Fenn and Ena's home and the only dwelling on the mill bank.
  { x: -37.51, z: -9, facing: 1.2, size: 0.7 },
  // (Odo's shop, a lane between it and the tavern: world/merchantHouse.ts)
  { x: 24.0, z: 2.2, facing: Math.PI + 0.16, size: 0.9, path: [[23.3, -1.0], [20.6, -3.4], [17.4, -4.7]] },
  // (the library, its door toward the square: world/libraryHouse.ts)
  { x: -10.8, z: 18.3, facing: Math.PI - 0.53, size: 1, loft: 0.3, path: [[-9.5, 15.4], [-6.9, 11.5], [-4.3, 6.8]] },
  // (the tavern, a storey over its ground floor: world/tavernHouse.ts)
  { x: 16.4, z: 2.1, facing: Math.PI - 0.1, size: 1, loft: 1.25, path: [[16.2, -0.7], [15.6, -3.2], [15.3, -4.4]] },
  // Kiln End, at the little forest's edge, its path round behind the training yard.
  { x: 8.9, z: 26.8, facing: Math.PI + 0.1, size: 0.8, path: [[8.7, 24.4], [3.4, 24.0], [-2.6, 21.6], [-3.9, 14.3]] },
  // Pippin House, north of the tavern.
  { x: 20.65, z: -18.1, facing: -0.35, size: 0.9, path: [[19.55, -15.4], [18.6, -12.3], [17.6, -7.6]] },
  ] as Cottage[]).map(grownCottage),
  // (index 8: the living room's wing behind the house of records)
  wingBehind(RECORDS_COTTAGE, 0, LIVING_WING.size, LIVING_WING.loft),
  // Madder House faces the village end of the plank bridge, in the same world metres as FARM_WAYS.
  { x: -28.2, z: -5.6, facing: 3.05, size: 0.76 },
];

// Reuse the vacant shell here on the original map. On the river map the residents
// have a separate plot. Never shift a room's index to accommodate an outdoor workshop.
const forgePlot = grownCottage({ x: 14.6, z: -17.4, facing: -0.35, size: 0.9,
  path: [[13.6, -14.6], [15.8, -11.4], [17.6, -7.6]], open: true });
const vacant = plots.findIndex(c => c.x === forgePlot.x && c.z === forgePlot.z);
if (vacant < 0) plots.push(forgePlot);
else plots[vacant] = forgePlot;
export const COTTAGES: readonly Cottage[] = plots;

/** the campfire's middle */
export const CAMPFIRE: Spot = grown([-21.8, 1.6]);
/** the campfire's seat logs: where round it (rad), how far out, their radii, length, their middles' height and the
 *  seat's along them. Bedded into the ground (#756, from play: "Adjust Campfire Logs to Sit More Naturally in the
 *  Ground Instead of Appearing to Float": radii 0.26 to 0.28 on a middle 0.26 up met the ground along one line):
 *  2 cm thicker and 2 cm lower, the thick end 6 cm into the ground and the seat's top where it was, 0.49 m (sunk
 *  alone to 0.46 m, the ranger's bow sat 5.5 cm off in his hand as he rose, `lab sit --seats bench`; under
 *  `SEAT.low`, 0.45, it's a step). 2.5 m out (#931, from play: the hero couldn't walk between a log and the fire):
 *  at 2.2 the gap between a log's circles and the fire's (1.0 m) was 0.86 m, under a hero's 0.9 (`HERO_RADIUS`) */
export const CAMPFIRE_LOGS = { at: [0.4, 2.3, 4.2], out: 2.5, r: [0.28, 0.3], long: 1.7, y: 0.24, sit: 0.12 };
/** the hall's portico: its columns (x either side of the terrace's middle, their row's z) and their shafts' radius */
export const PORTICO = { x: [3.3, 5.6], z: -13.4, radius: 0.36 };

/** A place a game may open at: where he stands, the way he and the camera face (rad about y: 0 faces +z). */
export interface StartSpot { name: string; at: Spot; facing: number }
/** Where a game opens, one at random (from play, "lets also choose a more scenic startup location, current one is
 *  boring, maybe several (3-5), and pick at random"): each with something to look at beyond him. */
export const START_SPOTS: readonly StartSpot[] = [
  { name: 'before the fountain, the hall beyond it', at: [-1.6, 6.0], facing: Math.PI },
  { name: 'by the campfire, the Thornwood\'s gate past it', at: [CAMPFIRE[0] + 1.4, CAMPFIRE[1] - 3.4], facing: 0 },
  { name: 'at the training yard, its dummies before him', at: yardToWorld(YARD.gateAt, -YARD.halfZ - 1.6), facing: 0 },
];
/** the notice board's middle, and the way it faces (rad, about y: 0 faces +z): beside the Thornwood's road, facing it */
export const NOTICE = grownAt({ x: -8.6, z: -1.6, facing: 0.25 });
/** how far either side of the door's middle the chest and the lectern stand, and their z: each in the corner of the
 *  door's frame and the portico's nearest column, its back to the wall's plinth course */
const PORCH_CORNER = { x: 2.1, z: -13.95 };
/** the chest at the hall's entrance, right of the door, facing the stair (rad about y: 0 faces +z) */
export const CHEST = { x: TERRACE.x + PORCH_CORNER.x, z: PORCH_CORNER.z, facing: 0 };
/** the chronicle's lectern left of the door, across it from the chest and facing the stair too. On a platform of its
 *  own east of the square it stood in the way: "lets remove this from here, and move the object near hall of heroes,
 *  to the left of chest/stash". */
export const CHRONICLE = { x: TERRACE.x - PORCH_CORNER.x, z: PORCH_CORNER.z, facing: 0 };

/** how near a portal he comes before its fight is readied behind the village (m, game/fightAhead.ts): some 4 s of a run
 *  from it, and past the square's middle on the way there */
export const PORTAL_NEAR = 30;
/** how near a portal he's taken to be going in (m): nothing the fight won't draw is compiled from there
 *  (game/biomeReady.ts), and no house's door is as near */
export const PORTAL_AT = 12;

/** The portals' objects: each before its way out's portal, used from in front of it. */
function portalObject(id: BiomeId, name: string, verb: string): VillageObject {
  const p = portalPlace(id), front = [Math.sin(p.facing), Math.cos(p.facing)];
  return {
    id, use: 'portal', biome: id, at: [p.x, p.z], reach: 4.2, stand: [p.x + front[0] * 3.2, p.z + front[1] * 3.2],
    label: 2.6, tall: 5.6, name, verb,
  };
}

/** each place's object, a file each in data/places/ (`place`, made once the plan above is): a new place is a file
 *  there and touches no list */
const PLACES = import.meta.glob<() => VillageObject | VillageObject[]>('./places/*.ts', { eager: true, import: 'place' });

/** Every object the hero uses, the portals first, then the places in their files' order (the one used is the nearest
 *  in reach, game/village.ts `nearest`, so the order says nothing). */
export const VILLAGE_OBJECTS: readonly VillageObject[] = [
  portalObject('crypt', 'Portal to the Crypt', 'Enter the Crypt'),
  portalObject('forest', 'Portal to the Thornwood', 'Enter the Thornwood'),
  ...Object.values(PLACES).flatMap((place) => place()),
];

/** The hours of the village's day: its light from the hour of the player's clock (a co-op guest's, the host's).
 *  `dawn` and `dusk` are when the sun is on the horizon. */
export const DAY = { dawn: 6.5, dusk: 19.5 };

/** Hours when the village plays the Thornwood lobby music. */
export const FOREST_HOURS = { from: 7.5, to: 18.5 };
/** The battleground the village is given to at `hour` (`FOREST_HOURS`). */
export const biomeOfHour = (hour: number): BiomeId =>
  hour >= FOREST_HOURS.from && hour < FOREST_HOURS.to ? 'forest' : 'crypt';

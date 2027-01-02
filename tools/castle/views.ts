// The castle studio's cameras (tools/castle): each a place it stands, what it looks at (m, the ward's frame) and its
// field of view. `top` ones stand where the game's top view does, so the south wall is cut away as it is in play.
import { CAMERA } from '../../src/data/balance';
import { ANVIL_AT, ARRIVE, FALCON_AT, PLACES, STABLE_DEEP, WATER_STOP, WAY_BACK } from '../../src/data/castle';
import { byFountain, GARDEN } from '../../src/data/castleGarden';
import { KEEP_PLACES, UPPER } from '../../src/data/castleKeep';
import { HATCH } from '../../src/data/castleRoof';
import {
  byWall, COURT, FRONT, GATE, groundAt, KEEP, KEEP_FLOOR, KEEP_ROOF, POSTERN_AT, SPIRALS, WALLS, within,
  type Frame, type Spot,
} from '../../src/data/castlePlan';
import { LANDING } from '../../src/world/castle/sweepLine';

/** A studio camera in the coordinates of its room. */
export interface View { from: [number, number, number]; to: [number, number, number]; fov: number; top?: boolean;
  /** seen with the hero on the upper floor */
  up?: boolean;
  /** how high he stands on the great stair, between the floors (m) */
  stands?: number;
  /** where he stands in the keep, seen over his shoulder: the wall between is gone. Without it he's where the eye is */
  him?: [number, number] }

/** The game's top view of (x, z) at `zoom`, him on a floor `floor` up, `up` stairs or not. */
export function top(x: number, z: number, zoom: number, floor = 0, up = floor > 0): View {
  const distance = CAMERA.distance * zoom;
  const pitch = CAMERA.pitch;
  return {
    from: [x, floor + Math.sin(pitch) * distance, z + Math.cos(pitch) * distance],
    to: [x, floor + 0.9, z],
    fov: CAMERA.fov,
    top: true,
    up,
    stands: floor,
  };
}

/** A view of `at` from `off` it, at a face's height. */
const near = ([x, z]: readonly [number, number], off: [number, number, number], look = 1.1, fov = 40): View => ({
  from: [x + off[0], off[1], z + off[2]], to: [x, look, z], fov,
});

/** The game's top view of the ward, him at (x, z) on the ground there, or on the walls. */
const over = (x: number, z: number, zoom: number, floor = groundAt(x, z)): View => top(x, z, zoom, floor, floor > 3);
/** On the lower turn of the east turret's stair, across from its door. */
const CLIMB = within(SPIRALS[1].at, -1.1, -0.9);
/** The same with the camera turned right round, looking south. */
function turnedOver(x: number, z: number, zoom: number): View {
  const view = over(x, z, zoom);
  return { ...view, from: [view.from[0], view.from[1], 2 * z - view.from[2]] };
}
/** A view of what's stood in `frame`, from `off` it (its left, up, out), its heights from the ground there. */
function at(frame: Frame, off: [number, number, number], look = 1.1, fov = 40): View {
  const spot = within(frame, off[0], off[2]);
  const ground = groundAt(frame.x, frame.z);
  return { from: [spot.x, ground + off[1], spot.z], to: [frame.x, ground + look, frame.z], fov };
}
/** A view by a face's height, `eye` over the ground at each end. */
const seen = (from: Spot, to: Spot, eye = 1.7, look = 1.7, fov = 62): View => ({
  from: [from[0], groundAt(...from) + eye, from[1]], to: [to[0], groundAt(...to) + look, to[1]], fov,
});
/** A view from the keep's roof, over the shoulder of who stands at `left` and `out` of its middle. */
function roofView([left, out]: readonly [number, number], to: [number, number, number], fov = 66): View {
  return { from: [KEEP.x + left, KEEP_ROOF + 1.9, KEEP.z + out], to, fov, stands: KEEP_ROOF, up: true };
}
/** A view from the walk by the `nth` stretch, `along` it, to a spot. */
function walk(nth: number, along: number, to: [number, number, number], fov = 66): View {
  const { x, z } = byWall(nth, along, 0.2);
  return { from: [x, WALLS.walk + 1.7, z], to, fov, stands: WALLS.walk, up: true };
}

/** A view upstairs, its heights from that floor. */
const above = (from: [number, number, number], to: [number, number, number], fov = 62): View => ({
  from: [from[0], from[1] + UPPER.top, from[2]], to: [to[0], to[1] + UPPER.top, to[2]], fov, up: true,
});

/** Named views of Highwarden for pictures and films. */
export const VIEWS: Record<string, View> = {
  // sorted
  anvil: at(ANVIL_AT, [1.08, 1.68, 1.04], 1.22, 53),
  anvilface: at(ANVIL_AT, [-0.89, 1.28, 0.46], 0.94, 39),
  anvilwalk: at(within(PLACES.smithy, 0.19, 4.18), [-3.1, 2.06, 1.5], 1.03, 48),
  arch: at({ ...WAY_BACK, turn: WAY_BACK.facing }, [2.4, 2.2, 7], 1.7, 52),
  archer: { from: [GATE.x + GATE.drum.apart - 2, WALLS.top + 1.75, GATE.drum.z + 2.5],
    to: [GATE.x + GATE.drum.apart, WALLS.top + 1.1, GATE.drum.z + 1.1], fov: 49, up: true, stands: WALLS.top },
  arrive: seen([ARRIVE.x + 1, ARRIVE.z + 1.4], [-3, -8], 2.6, 4.4, 70),
  barracks: at(PLACES.barracks, [4, 2.4, 9], 1.8, 58),
  bird: { from: [58, 62, 52], to: [2, 0, -14], fov: 48 },
  birdback: { from: [-62, 58, -82], to: [0, 0, -18], fov: 48 },
  birdhigh: { from: [2, 118, -14], to: [2, 0, -15], fov: 48 },
  brush: at(within(PLACES.stable, 1.4, STABLE_DEEP + 2.5), [-0.81, 1.47, 1.54], 1.24, 42),
  butterflies: near(byFountain(5.6, 5.8), [-2.3, COURT + 1.0, -2.1], COURT + 0.75, 52),
  catchtray: { from: [-20.30, 2.81, -33.45], to: [-19.48, 2.24, -33.08], fov: 74 },
  chestnut: at(within(PLACES.stable, 1.4, STABLE_DEEP + 0.36), [1.37, 1.77, 0.37], 1.54, 39),
  chestnutbelt: at(within(PLACES.stable, 1.4, STABLE_DEEP + 0.44), [1.62, 1.41, -0.31], 1.3, 43),
  chestnutfeed: at(within(PLACES.stable, 1.22, STABLE_DEEP + 0.39), [-1.28, 1.79, 0.37], 1.32, 45),
  court: seen([12, -5], [-14, -13], 2.6, 2.6, 66),
  draught: { from: [-19.3, 2.68, -30.15], to: [-21.03, 2.03, -28.15], fov: 51 },
  flatbed: { from: [-21.6, 3.68, -24.04], to: [-20.85, 2.15, -26.2], fov: 45 },
  cuff: at({ x: -2.45, z: FRONT.edge - 0.75, turn: 0 }, [0.64, 0.46, 0.69], 1.06, 48),
  fire: at(PLACES.fire, [3.4, 2.4, 4.2]),
  fountain: near(byFountain(0, 0), [4.6, COURT + 2.5, 4.2], COURT + 1.3, 50),
  garden: {
    from: [GARDEN.x0 + 3.4, COURT + 3.0, GARDEN.z + 0.9], to: [GARDEN.x1, COURT + 0.6, GARDEN.z - 0.6], fov: 66,
  },
  gardenback: {
    from: [GARDEN.x1 - 1.2, COURT + 3.6, GARDEN.z + 4.6], to: [GARDEN.x0, COURT + 3.4, GARDEN.z - 3], fov: 66,
  },
  gardener: near(byFountain(1.3, 9.4), [2.5, COURT + 1.7, -0.9], COURT + 1.1, 46),
  gardenover: { from: [GARDEN.x + 5, 26, GARDEN.z + 27], to: [GARDEN.x - 5, COURT, GARDEN.z - 3], fov: 52 },
  gate: seen([2.4, 11], [7, 24], 2.2, 3.2, 62),
  gatebar: { from: [-23, 4.04, -28], to: [-19.52, 2.24, -31.4], fov: 45 },
  grey: at(within(PLACES.stable, -1.4, STABLE_DEEP + 0.36), [1.37, 1.77, 0.37], 1.54, 39),
  greybelt: at(within(PLACES.stable, -1.4, STABLE_DEEP + 0.44), [1.62, 1.41, -0.31], 1.3, 43),
  harness: { from: [-22.26, 3.16, -27.16], to: [-21.21, 2.24, -27.96], fov: 36 },
  harnessover: { from: [-21.7, 3.51, -27.63], to: [-21.22, 2.22, -27.9], fov: 39 },
  ink: at(within(PLACES.table, 0.49, 0.16), [0.59, 1.72, -0.48], 1.01, 39),
  keyhook: at({ x: -2, z: -8.4, turn: Math.PI / 2 + 0.4 }, [0.7, 1.56, 1.42], 1.27, 39),
  gatekeys: at({ x: 8.6, z: 13.4, turn: Math.PI + 0.4 }, [-0.88, 1.57, 1.68], 1.28, 42),
  token: at({ x: 9.6, z: 18.2, turn: -Math.PI / 2 - 0.5 }, [-0.65, 1.55, 1.75], 1.28, 42),
  returns: at(within(PLACES.table, 0.51, 0.19), [-0.033, 1.95, 0.125], 0.95, 19),
  inner: seen([-4, 12.6], [-5, 1.2], 2.2, 2.6, 62),
  keep: seen([0.6, 4], [0, -16], 2.2, 7.6, 70),
  keepback: { from: [14, 9, -58], to: [-2, 7, -40], fov: 66 },
  keepdoor: seen([3.4, -8], [0, -16], 1.9, 3.4, 62),
  keepeast: { from: [30, 8, -8], to: [14, 7, -30], fov: 66 },
  kitchen: at(PLACES.cauldron, [-4.2, 3, 4.4]),
  stew: at(PLACES.cauldron, [-0.18, 1.77, 2.04], 1.15, 40),
  marshal: seen([24.4, -14], [21.6, -34], 2.4, 2, 66),
  messline: at(within(PLACES.cauldron, 0.6, 2.8, -Math.PI / 2), [-2.45, 1.66, 1.7], 1.16, 41),
  washcall: seen([-25.66, -23.48], [-25.41, -21.05], 1.93, 1.04, 53),
  mews: at(PLACES.mews, [-3.4, 2.2, 4]),
  mewsblock: at(FALCON_AT, [-0.55, 1.48, 1.24], 1.26, 39),
  needle: at(within(PLACES.mews, -4, 5.6, -0.6), [0.89, 1.64, 1.48], 1.37, 38),
  needlewide: at(within(PLACES.mews, -4.8, 6.3, -0.88), [1.24, 2.16, 3.82], 1.5, 49),
  offering: at(within(PLACES.mews, -5.6, 7, -Math.PI / 2 + 0.5), [-0.58, 1.58, 1.6], 1.285, 40),
  whistle: at(within(PLACES.mews, -4, 5.6, -0.6), [-0.62, 1.68, 1.03], 1.493, 36),
  orders: at(within(PLACES.table, 0.34, 0.23), [1.13, 1.65, -1.1], 1.16, 43),
  over: { from: [22, 34, 40], to: [0, 0, -4], fov: 50 },
  pad: at(within(PLACES.stable, 3.2, STABLE_DEEP + 2.2, Math.PI), [-0.72, 1.63, 1.17], 1.22, 40),
  pailrim: at(within(PLACES.well, 1.44, 0.585), [0.75, 1.45, 0.92], 1, 44),
  pails: at(within(PLACES.well, 1.36, 0), [1.03, 1.83, 2.83], 1.04, 42),
  passroad: at(within(PLACES.table, -0.185, 0.11), [-0.72, 1.93, -1.15], 1.08, 46),
  postern: at(POSTERN_AT, [-3.4, 2.6, 9], 2.6, 56),
  posternout: at(within(POSTERN_AT, 0, 0, Math.PI), [3.4, 2.6, 10], 2.8, 58),
  ramp: seen([-9, 8.6], [-22, 0.4], 2.4, 1.4, 58),
  relief: at({ x: 0, z: FRONT.edge - 0.75, turn: 0 }, [0, 2.1, 5.6], 1.15, 43),
  roses: near(byFountain(5.9, 0), [-3.6, COURT + 1.8, 1.6], COURT + 1.5, 55),
  rosework: near(byFountain(4.95, 1.6), [-0.35, COURT + 1.63, -2.18], COURT + 1.12, 52),
  rosetop: near(byFountain(4.95, 1.6), [0.08, COURT + 3.13, -0.15], COURT + 0.64, 53),
  rotunda: near(byFountain(14.6, 0), [-5.6, COURT + 2.1, 3], COURT + 1.9, 50),
  rounds: at({ x: -5.8, z: -8.8, turn: 0 }, [0.86, 1.6, 2.34], 1.23, 40),
  sand: at(PLACES.sand, [6.2, 3.4, 3.2]),
  signal: at({ x: -2.75, z: FRONT.edge - 0.75, turn: 0 }, [1.24, 1.56, 1.62], 1.42, 33),
  smithy: at(PLACES.smithy, [-3, 2.4, 6.4], 1.5, 58),
  spiral: seen([12.6, 9.6], [SPIRALS[0].at.x, SPIRALS[0].at.z], 2.2, 3, 60),
  stable: at(PLACES.stable, [5, 2.4, 8], 1.5, 58),
  staffstairs: {
    from: [3.2, COURT + 2.65, FRONT.edge + 6.55],
    to: [0, COURT + 1.4, FRONT.edge + 1.65], fov: 42,
  },
  stalls: at(PLACES.provisions, [2, 2.2, 6], 1.4, 58),
  steps: seen([-10, 9], [-5, 2], 1.9, 2.2, 60),
  table: at(PLACES.table, [3.6, 2.6, 3.6]),
  top: over(-4, 9, 1),
  topbarracks: over(-12, 21.4, 1),
  topclimb: over(CLIMB.x, CLIMB.z, 1),
  topcourt: over(-3, -5, 1),
  topfar: over(0, 6, 1.15),
  topgarden: over(GARDEN.x, GARDEN.z + 1, 1),
  topgardennear: over(GARDEN.x + 4, GARDEN.z + 7, 0.5),
  topgate: over(6.6, 17, 1),
  topkeep: over(4, -12, 1),
  topkeepback: over(3, -47.6, 1),
  topkeepfront: turnedOver(0, FRONT.edge - 0.8, 1),
  topkitchen: over(-25, -20, 1),
  topnear: over(-9, 9, 0.6),
  topnorth: over(6, -48.6, 1),
  roofbeacon: roofView([-9.5, -9.2], [6, KEEP_ROOF + 1.2, KEEP.z - 11]),
  roofbench: roofView([-16.8, -1.0], [-13.4, KEEP_ROOF + 0.6, KEEP.z + 5.4]),
  roofeast: roofView([14.2, 10.6], [16.6, KEEP_ROOF + 1.4, KEEP.z - 14]),
  roofgable: roofView([10.6, 12.4], [-6, KEEP_ROOF + 1.6, KEEP.z + 13.2]),
  roofhatch: roofView([-5.2, -8.4], [-8.2, KEEP_ROOF + 0.3, KEEP.z - 12.4]),
  roofdown: {
    from: [KEEP.x + HATCH.x + 0.12, KEEP_ROOF + 1.75, KEEP.z + HATCH.z - HATCH.deep - 0.9],
    to: [KEEP.x + HATCH.x, KEEP_ROOF - 0.9, KEEP.z + HATCH.z + 0.35],
    fov: 66,
    up: true,
    stands: KEEP_ROOF,
  },
  rooftop: { from: [0, 46, -8], to: [0, KEEP_ROOF, KEEP.z], fov: 60, up: true, stands: KEEP_ROOF },
  roofward: roofView([8.2, 11.4], [6, 4, KEEP.z + 44]),
  roofturret: {
    from: [KEEP.x + 15.4, KEEP_ROOF + 3.7, KEEP.z - 11.6],
    to: [KEEP.x + 19.6, KEEP_ROOF + 2.6, KEEP.z - 16.4],
    fov: 70,
    up: true,
    stands: KEEP_ROOF + 1.8,
  },
  roofwest: roofView([-15.4, -9.4], [-16.6, KEEP_ROOF + 1.4, KEEP.z + 13]),
  toproof: over(KEEP.x - 5, KEEP.z - 10.2, 1, KEEP_ROOF),
  toproofeast: over(KEEP.x + 15, KEEP.z - 6, 1, KEEP_ROOF),
  toproofgable: over(KEEP.x + 1, KEEP.z + 12.6, 1, KEEP_ROOF),
  topwalkeast: over(byWall(5, 11, 0.2).x, byWall(5, 11, 0.2).z, 1, WALLS.walk),
  topwalknorth: over(byWall(8, 11, 0.2).x, byWall(8, 11, 0.2).z, 1, WALLS.walk),
  topwalksouth: over(byWall(3, 12, 0.2).x, byWall(3, 12, 0.2).z, 1, WALLS.walk),
  topwalkwest: over(byWall(2, 12, 0.2).x, byWall(2, 12, 0.2).z, 1, WALLS.walk),
  topwest: over(-24, 6, 1),
  walkeast: walk(5, 9, [31, 5, -34]),
  walknorth: walk(8, 6, [-20, 6, -52]),
  walksouth: walk(3, 9, [22, 4, 14]),
  walkwest: walk(2, 20, [0, KEEP_FLOOR + 3, KEEP.z]),
  wash: at({ x: WATER_STOP.at[0], z: WATER_STOP.at[1], turn: WATER_STOP.facing }, [0.53, 1.6, 2.9], 0.89, 46),
  washside: at({ x: WATER_STOP.at[0], z: WATER_STOP.at[1], turn: WATER_STOP.facing }, [2.38, 1.44, 1.65], 0.87, 48),
  watch: at({ x: -2.75, z: FRONT.edge - 0.75, turn: 0 }, [1.41, 1.39, 2.06], 1.07, 49),
  well: at(PLACES.well, [3.4, 2.4, 3.4]),
  wetsteps: { from: [-21.84, 3.47, -8.11], to: [-23.41, 1.37, -10.01], fov: 49 },
  weighboard: { from: [-20.788, 2.874, -32.508], to: [-21.46, 2.17, -32.86], fov: 25 },
  weighing: { from: [-20.93, 2.95, -32.02], to: [-21.66, 2.36, -33.1], fov: 46 },
  weighpan: { from: [-20.46, 2.62, -33.48], to: [-19.85, 2.02, -33.03], fov: 40 },
  west: seen([-4, 14], [-24, 8], 3.6, 1.6, 62),
  yard: seen([5.4, 19], [-6, 0], 2.4, 5, 70),
  yokerack: { from: [-23.96, 2.82, -10.81], to: [-26.1, 2.37, -12.35], fov: 48 },
};

/** The keep's inside. */
export const KEEP_VIEWS: Record<string, View> = {
  // sorted
  armoury: { from: [-7.2, 2.6, -4.8], to: [-13.6, 1.0, -9.6], fov: 66 },
  armouryback: { from: [-15.2, 2.6, -11], to: [-9.4, 0.9, -5], fov: 66 },
  blade: { from: [-12.02, 1.92, -5.02], to: [-11.41, 1.25, -6.22], fov: 47 },
  bladeedge: { from: [-11.04, 1.25, -5.33], to: [-11.48, 1.12, -6.1], fov: 45 },
  bramink: { from: [-12.84, 1.79, -5.66], to: [-12.22, 1.06, -5.99], fov: 41 },
  bramorders: { from: [-13.48, 2.13, -4.7], to: [-11.84, 1.24, -6.12], fov: 45 },
  brazier: { from: [-14.46, 1.92, -7.44], to: [-13.14, 1.19, -9.06], fov: 55 },
  bakery: { from: [-9.2, 2.3, 1.2], to: [-9.2, 0.9, -3.4], fov: 74 },
  bakeryoven: { from: [-10.6, 1.9, 1.2], to: [-7.2, 1.0, -1.8], fov: 62 },
  benchway: { from: [-13.36, 3.44, 8.65], to: [-12.82, 0.89, 5.4], fov: 53 },
  bridge: above([0, 2.4, 4.6], [0, -1.2, -9], 66),
  bridgecup: above([-3.03, 1.83, 4.06], [-4.46, 1.25, 3.28], 42),
  bridgerail: above([-4.56, 1.57, 1.91], [-4.25, 1.21, 3.16], 43),
  beds: above([-7.3, 2.6, 2.2], [-13.6, 0.4, 1.0], 74),
  bedsback: above([-15.3, 2.4, 1.35], [-8.4, 0.5, 1.2], 74),
  castellan: above([7.3, 2.6, 4.9], [13.4, 0.6, -0.4], 72),
  castellanback: above([15.2, 2.6, -2.3], [9.6, 0.6, 3.2], 72),
  chapel: above([7.1, 2.5, -4.6], [15.0, 1.0, -8.2], 70),
  chapelback: above([15.2, 2.6, -4.2], [8.6, 0.6, -9.4], 72),
  // (over his shoulder with a wall between: it's gone, innerCut.ts)
  throughbakery: { from: [-12.6, 2.1, -1.2], to: [-8.6, 1.3, -1.0], fov: 55, him: [-8.8, -1.0] },
  througharmoury: { from: [-9.2, 2.1, -2.6], to: [-9, 1.3, -6.6], fov: 55, him: [-9, -6.4] },
  throughhall: { from: [-8.2, 2.1, 5.4], to: [-4.2, 1.3, 5.2], fov: 55, him: [-4.4, 5.2] },
  coals: { from: [-12.07, 2.09, -9.92], to: [-13.87, 1.15, -8.99], fov: 54 },
  council: { from: [7.3, 2.6, -4.8], to: [12.6, 0.7, -9.6], fov: 66 },
  councilback: { from: [15.2, 2.6, -11.2], to: [9.6, 0.8, -6], fov: 66 },
  door: { from: [0, 2.6, -6.6], to: [0, 3.4, 11], fov: 64 },
  dough: { from: [-12.05, 1.68, 6.89], to: [-11.2, 1.15, 5.76], fov: 39 },
  doughedge: { from: [-10.05, 1.19, 5.97], to: [-11.2, 1.039, 5.9], fov: 34 },
  doughhooks: { from: [-10.31, 0.98, 5.24], to: [-11.2, 0.87, 5.6], fov: 46 },
  eastcup: { from: [1.58, 1.65, 2.68], to: [2.42, 1.18, 3.42], fov: 44 },
  eastplate: { from: [3.51, 1.71, 2.63], to: [2.61, 1.08, 3.4], fov: 41 },
  flight: { from: [2.4, 2.4, -1.6], to: [-0.8, 1.7, -9.6], fov: 62 },
  firebowl: { from: [0.3, 4.6, -6.9], to: [2, 3.7, -9.7], fov: 40 },
  firstfloor: { from: [0, 37.5, 9], to: [0, UPPER.top, 0.4], fov: 50, up: true },
  gallery: above([4.9, 2.1, 2.6], [4.4, 0.4, -9]),
  // (the whole floor, as a plan)
  groundfloor: { from: [0, 33, 9], to: [0, 0, 0.4], fov: 50 },
  guardroom: { from: [8.2, 2.3, -3.55], to: [9.3, 0.9, 0.8], fov: 74 },
  guardroomback: { from: [7.4, 2.2, 1.2], to: [10.2, 0.9, -2.8], fov: 70 },
  guests: above([7.3, 2.6, 11.2], [13.2, 0.6, 7.4], 72),
  guestsback: above([15.3, 2.5, 9.0], [8.6, 0.6, 8.6], 74),
  hall: { from: [0, 2.6, 11], to: [0, 1.9, -8], fov: 58 },
  halleast: { from: [1.2, 2.4, -1.4], to: [6, 1.5, -1.4], fov: 74 },
  hearth: near(KEEP_PLACES.hearth, [5.6, 1.9, 4.2]),
  hound: near(KEEP_PLACES.hound, [-1.2, 1.1, 2.6], 0.3),
  hooks: { from: [-10.15, 2.06, -9.7], to: [-11.96, 1.24, -8.35], fov: 49 },
  hookwall: { from: [-10.83, 2.64, -6.71], to: [-13.2, 1.55, -10.03], fov: 58 },
  jug: { from: [-9.24, 1.59, 4.09], to: [-8.28, 1.22, 3.71], fov: 43 },
  kettle: { from: [-13.94, 1.93, 7.72], to: [-14.6, 1.15, 6], fov: 49 },
  kettlerim: { from: [-14.8, 1.58, 6.98], to: [-15.01, 1.02, 6], fov: 46 },
  kitchen: { from: [-7.4, 2.6, 10.6], to: [-13.4, 1, 4.6], fov: 62 },
  kitchenback: { from: [-15.2, 2.6, 2.8], to: [-9.6, 1, 8.4], fov: 66 },
  kitchencall: { from: [-11.48, 1.61, 4.8], to: [-13.35, 1.23, 5.29], fov: 40 },
  kitchenlift: { from: [-13.1, 1.25, 3.22], to: [-15.5, 0.93, 3.59], fov: 51 },
  kitchenrun: { from: [-13.3, 2.68, 6.58], to: [-13.05, .94, 3.59], fov: 60 },
  kitchenshift: { from: [-14.67, 1.69, 8.26], to: [-14.95, 0.94, 10.88], fov: 58 },
  landing: { from: [-1.2, 4.1, -9.9], to: [5, 3.9, -9.4], fov: 70, stands: LANDING },
  ledger: { from: [12.24, 1.82, 5.99], to: [11.44, 1.1, 6.89], fov: 42 },
  riders: { from: [11.517, 1.95, 6.815], to: [11.55, 0.95, 6.69], fov: 19 },
  ledgeredge: { from: [12.41, 1.119, 6.58], to: [11.47, 0.978, 6.7], fov: 34 },
  linen: above([-8.43, 1.79, 12.24], [-9.2, 1.08, 11.08], 38),
  linenkeys: above([-6.08, 1.54, 9.55], [-7.4, 1.27, 10.3], 39),
  linenedge: above([-10.27, 1.25, 11.55], [-9.2, 0.98, 11.25], 35),
  linenpassage: above([-7.0, 2.4, 10.0], [-14, 0.9, 10.9], 74),
  linenpassageback: above([-14.2, 2.4, 10.2], [-7.4, 0.9, 10.8], 74),
  musicians: above([0, 2.6, 3.6], [0, 0.6, 10.4], 74),
  musiciansback: above([5.4, 2.4, 11.2], [-3, 0.8, 7.2], 74),
  muniments: { from: [7.4, 2.6, 11], to: [13.4, 1, 4.4], fov: 62 },
  pages: above([-7.1, 2.4, 7.6], [-14.2, 0.6, 7.3], 74),
  pagesback: above([-15.6, 2.3, 7.4], [-8.4, 0.6, 7.4], 74),
  pantry: { from: [-12.6, 2.3, 1.2], to: [-14.2, 0.9, -3.2], fov: 74 },
  pantryback: { from: [-15.4, 2.2, -2.2], to: [-12.4, 0.9, 1.0], fov: 74 },
  pour: { from: [-3.36, 1.265, 3.15], to: [-2.71, 1.04, 3.30], fov: 34 },
  railwatch: above([-0.48, 1.63, 3.37], [1.7, 1.14, 4], 48),
  rearm: { from: [-6.89, 1.63, -10.4], to: [-8.5, 1.16, -11.36], fov: 51 },
  ridersroom: above([-7.1, 2.6, -3.8], [-13.4, 0.5, -9], 72),
  ridersroomback: above([-14.6, 2.6, -9.6], [-8.6, 0.4, -4.6], 72),
  seat: { from: [1.5, 3.5, -5.4], to: [0, 2.5, -10.4], fov: 45 },
  sorting: { from: [12.76, 4.04, 10.92], to: [13.06, 0.78, 7.83], fov: 59 },
  spine: { from: [14.87, 1.96, 7.16], to: [15.44, 1.49, 8.18], fov: 49 },
  stairfoot: { from: [0, 1.7, -3], to: [0, 3, -11], fov: 74 },
  stairs: { from: [0, 3.2, 3.4], to: [0, 2.9, -10], fov: 62 },
  stockcheck: { from: [-7.58, 1.89, -10.1], to: [-9.83, 1.29, -11.04], fov: 49 },
  tableround: { from: [0, 1.42, 8.55], to: [0, 0.98, 3.84], fov: 47 },
  top: top(0, 2, 0.72),
  topeast: top(9, 0, 0.6),
  topnear: top(0, -4, 0.4),
  topstair: { ...top(0, -9, 0.72), stands: LANDING },
  topup: top(0, 0, 0.72, UPPER.top),
  topupeast: top(10, 0, 0.6, UPPER.top),
  topupwest: top(-10, 0, 0.6, UPPER.top),
  topwest: top(-9, 0, 0.6),
  treasury: { from: [11.9, 2.3, 1.2], to: [14.4, 0.8, -2.8], fov: 72 },
  treasuryback: { from: [15.4, 2.3, -3.2], to: [12.6, 0.8, 0.6], fov: 72 },
  trencher: { from: [2.77, 1.87, 2.92], to: [2.73, 0.89, 3.26], fov: 36 },
  westcloth: { from: [-1.39, 1.71, 2.63], to: [-2.29, 1.08, 3.4], fov: 41 },
  westcup: { from: [-3.32, 1.65, 2.68], to: [-2.48, 1.18, 3.42], fov: 44 },
  westwalk: above([-0.28, 2.8, -0.2], [-4.72, 0.91, -0.5], 73),
  windowpen: { from: [8.62, 1.9, 10.67], to: [9.4, 1.37, 9.68], fov: 48 },
  windowright: { from: [10.27, 1.86, 10.52], to: [9.21, 1.32, 9.76], fov: 53 },
};

// The ward's ground by what's on it: the cobbled ways and aprons, the recruits' sand, where a wall, a stair or a roof stands
// on it, and how green it is (groundwork.ts, earthworks.ts and wardGrass.ts lay it).
import { valueNoise3 } from '../../core/patterns';
import { CASTLE_FOLK, CASTLE_HANDS, PLACES, SAND_R, WAY_BACK, type WardSpot } from '../../data/castle';
import {
  alongLine, earthAt, FRONT, FRONT_FOOT, fromWalls, GATE, inFrame, KEEP, RAMP, STEPS, STEPS_FOOT, terraceAt, TERRACE_WALL, type Frame,
} from '../../data/castlePlan';
import { apron, onPaving, way, type Paved } from './paving';
import { within } from './plots';

const spotOf = ({ x, z }: Frame): WardSpot => [x, z];

/** The cobbles: from the gate to the court's steps, up from them by the fire to the keep's door, the fire's and the well's
 *  aprons, the way round by the well to the kitchens, the one to the garden's gate, and those to the sand and the arch. */
export const COBBLED: readonly Paved[] = [
  way(1.6, 0.14, [[7, 22.6], [6.2, 17], [1.4, 10.6], [-3.6, 6.2], [-5, STEPS_FOOT - 0.1]]),
  way(1.7, 0.14, [[-5, STEPS.head + 0.02], [-3.4, -3.4], [-0.6, -6.6], [0, FRONT_FOOT + 0.05]]),
  apron(4.1, 0.22, 5, ...spotOf(PLACES.fire)),
  apron(2.6, 0.2, 9, ...spotOf(PLACES.well)),
  way(1.2, 0.12, [[-2.6, -7.4], [-9, -7.0], [-18, -7.6], [-22.6, -10.4], [-22.4, -17], [-20.6, -20.8]]),
  way(1.05, 0.12, [[2.6, -7.4], [12, -7.8], [21.4, -9.8], [25.4, -15], [28, -19.2], [32.6, -20]]),
  way(0.95, 0.12, [[WAY_BACK.x, WAY_BACK.z], [12.6, 17.2], [6.6, 15.8]]),
  way(0.8, 0.12, [[-3.4, 5.8], [-6, 7.2], [-8.4, 8.4]]),
];
/** how high each of them lies over the earth, no two in one plane (m) */
export const LAID = [0.012, 0.0135, 0.02, 0.018, 0.0085, 0.0065, 0.005, 0.004];
export const SAND = apron(SAND_R + 0.5, 0.12, 3, ...spotOf(PLACES.sand));

/** A box on the ground in a frame of its own: x and z from and to (m). */
// Sampled for every candidate tuft. The seven frames stay fixed throughout the build.
const plot = ({ x, z, turn }: Frame, x0: number, x1: number, z0: number, z1: number) =>
  ({ x, z, cos: Math.cos(turn), sin: Math.sin(turn), x0, x1, z0, z1 });
/** what's roofed over or matted, where nothing grows: the smithy, the stable, the barracks, the stores' lean-to, the mews, the
 *  kitchen's table and the castellan's */
const COVERED = [
  plot(PLACES.smithy, -5.2, 5.2, 0, 6.4), plot(PLACES.stable, -7.4, 7.4, 0, 6.6), plot(PLACES.barracks, -5.8, 5.8, 0, 5), plot(PLACES.stores, -3, 3, 0, 3),
  plot(PLACES.mews, -2.6, 2.6, 0, 3), plot(PLACES.cauldron, -2.4, 2.4, -2.2, 2.8), plot(PLACES.table, -2, 2, -1.6, 1.6),
];
export function isCovered(x: number, z: number, past = 0): boolean {
  for (const p of COVERED) {
    const dx = x - p.x, dz = z - p.z;
    const left = dx * p.cos - dz * p.sin;
    if (left <= p.x0 - past || left >= p.x1 + past) continue;
    const out = dx * p.sin + dz * p.cos;
    if (out > p.z0 - past && out < p.z1 + past) return true;
  }
  return false;
}

/** Whether a wall, a stair or a building stands on the ground at a spot, so nothing's laid on it. */
export function isBuilt(x: number, z: number, past = 0.1): boolean {
  if (fromWalls(x, z) < past - 0.1) return true;
  if (Math.abs(x - KEEP.x) < KEEP.half + 0.5 + past && Math.abs(z - KEEP.z) < KEEP.deep + 0.5 + past) return true;
  if (KEEP_CORNERS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < KEEP.turret.r + 0.4 + past)) return true;
  if (Math.abs(x - KEEP.x) < FRONT.half + 0.5 + past && z > FRONT.wall && z < FRONT_FOOT + past) return true;
  if (Math.abs(z - terraceAt(x)) < TERRACE_WALL.thick / 2 + 0.12 + past) return true;
  if (Math.abs(x - STEPS.x) < STEPS.half + 0.6 + past && z > STEPS.head - past && z < STEPS_FOOT + past) return true;
  if (Math.abs(x - GATE.x) < GATE.half && z > GATE.z - GATE.deep - past) return true;
  return onRamp(x, z, past + 0.35);
}
const KEEP_CORNERS = [-1, 1].flatMap((a) => [-1, 1].map((b): WardSpot => [KEEP.x + a * KEEP.turret.x, KEEP.z + b * KEEP.turret.z]));
const RAMP_BOX = { x: [-29, -7], z: [-4, 7] };
/** Whether a spot is on the carts' ramp. */
export const onRamp = (x: number, z: number, past = 0): boolean => x > RAMP_BOX.x[0] && x < RAMP_BOX.x[1] && z > RAMP_BOX.z[0] && z < RAMP_BOX.z[1] && alongLine(RAMP.line, x, z).off < RAMP.half + past && z > terraceAt(x) - 0.4;

/** Whether a spot is paved or sanded over. */
export const isPaved = (x: number, z: number): boolean => within(SAND.outline, x, z) || COBBLED.some((paved) => onPaving(paved, x, z));

/** a leg of a way walked, from a spot to another */
export type Leg = readonly [WardSpot, WardSpot];
/** the cook's table, from end to end: nothing green under it nor where he stands to it */
const TABLE: Leg = [inFrame(PLACES.cauldron, -1.2, 2), inFrame(PLACES.cauldron, 1.2, 2)];
/** where it's black: the forge and its coal, the watch-fire's ring, the kitchen's fire (x, z, how far) */
export const SOOTY: readonly (readonly [number, number, number])[] = [
  [...inFrame(PLACES.smithy, -2.4, 1.8), 2.4], [...inFrame(PLACES.smithy, 0.6, 3.4), 2.6], [PLACES.fire.x, PLACES.fire.z, 5.2],
  [PLACES.cauldron.x, PLACES.cauldron.z, 1.6], [PLACES.oven.x, PLACES.oven.z, 1.5],
];

/** The legs of every round walked in the ward, from a stop to the next, and the ways everyone takes. */
export const LEGS: readonly Leg[] = [
  ...[...CASTLE_FOLK, ...CASTLE_HANDS.filter((hand) => !hand.up)].flatMap(({ round }) => round.flatMap(({ at }, k): Leg[] => {
    const next = round[(k + 1) % round.length].at;
    return round.length > 1 && Math.hypot(next[0] - at[0], next[1] - at[1]) > 1 ? [[at, next]] : [];
  })),
  [[-7.6, 5.4], inFrame(PLACES.smithy, 0.4, 7)], [[2.6, 12.6], [12, 9]], [[12, 9], inFrame(PLACES.stable, 0, 7)], [[1, 14], [-8, 16]],
  [[-8, 16], inFrame(PLACES.barracks, 0, 5.6)], [[-22, -18], [-24.6, -30]], [[-24.6, -30], [-20, -46]], [[-20, -46], [-6, -49.6]], [[16, -47], [24, -37]],
  [[24, -37], [26, -24]], [[-25, -4], [-24, -8]],
];

/** The walks never move. Skip a leg when its enclosing box is already farther than the nearest walk. */
const WALKS = LEGS.map((leg) => {
  const [[x, z], [u, v]] = leg;
  return { leg, left: Math.min(x, u), right: Math.max(x, u), top: Math.min(z, v), bottom: Math.max(z, v) };
});
export function walkDistance(x: number, z: number): number {
  let nearest = Infinity;
  for (const walk of WALKS) {
    if (x < walk.left - nearest || x > walk.right + nearest || z < walk.top - nearest || z > walk.bottom + nearest) continue;
    nearest = Math.min(nearest, legAway(x, z, walk.leg));
  }
  return nearest;
}

/** How far (x, z) is from the leg between two spots (m). */
export function legAway(x: number, z: number, [[ax, az], [bx, bz]]: Leg): number {
  const [dx, dz] = [bx - ax, bz - az];
  const share = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * share, z - az - dz * share);
}
export const eased = (share: number): number => { const at = Math.min(1, Math.max(0, share)); return at * at * (3 - 2 * at); };

/** How green the ward's floor is at a spot, 0 to 1: turf in ragged islands, away from where its folk walk and work. More of
 *  it behind the keep, where few come. */
export function turfAt(x: number, z: number, distance?: number): number {
  if (isCovered(x, z, 0.5)) return 0;
  const away = distance ?? walkDistance(x, z);
  const hot = SOOTY.reduce((least, [sx, sz, r]) => Math.min(least, Math.hypot(x - sx, z - sz) - r), Infinity);
  const patch = valueNoise3(x * 0.3, 9.2, z * 0.3, 11) * 0.7 + valueNoise3(x * 1.1, 4.4, z * 1.1, 12) * 0.3;
  const behind = 0.14 * eased((-26 - z) / 12);
  return eased((patch - 0.42 + behind) * 5) * eased((away - 0.75) / 0.9) * eased(hot / 1.2 + 0.4) * eased((legAway(x, z, TABLE) - 0.5) / 0.6);
}
/** the ground's height for what's laid on it */
export const floorOf = earthAt;

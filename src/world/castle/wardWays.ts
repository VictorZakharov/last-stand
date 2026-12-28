// The ward's ground by what's on it: the cobbled ways and aprons, the recruits' sand, where a wall, a stair or a roof stands
// on it, and how green it is (groundwork.ts, earthworks.ts and wardGrass.ts lay it).
import { valueNoise3 } from '../../core/patterns';
import { ARCH, ARCH_FLAGS, CASTLE_FOLK, CASTLE_HANDS, PLACES, SAND_R, type WardSpot } from '../../data/castle';
import {
  alongLine, BACK, BACK_FOOT, earthAt, FRONT, FRONT_FOOT, fromWalls, GATE, inFrame, KEEP, POSTERN, RAMP, RAMP_GATE, STEPS, STEPS_FOOT, terraceAt, TERRACE_WALL, WAYS_UP, type Frame,
} from '../../data/castlePlan';
import { DELIVERY, SHED } from './freightRoute';
import { apron, onPaving, way, type Paved } from './paving';
import { within } from './plots';

const spotOf = ({ x, z }: Frame): WardSpot => [x, z];

/** the ground before the foot of each way up to the walls */
const FEET: readonly WardSpot[] = WAYS_UP.map(([[x, z]]) => [x, z]);

/** The cobbles: from the gate to the court's steps, up from them by the fire to the keep's door, the fire's and the well's
 *  aprons, the way round by the well to the kitchens, the one to the garden's gate, those to the sand and the arch, and the
 *  carts' up to their ramp and on from it. */
export const COBBLED: readonly Paved[] = [
  way(1.6, 0.14, [[7, 22.6], [6.2, 17], [1.4, 10.6], [-3.9, 6.9], [-5, 5.2], [-5, 3.9], [-5, STEPS_FOOT - 0.1]], { to: STEPS.half + 0.05 }),
  way(1.7, 0.14, [[-5, STEPS.head - 0.6], [-5, STEPS.head - 1.7], [-5, STEPS.head - 2.7], [-3.6, -4.9], [-0.6, -6.9], [0, FRONT_FOOT + 0.05]], { from: STEPS.half + 0.05 }),
  apron(4.1, 0.22, 5, ...spotOf(PLACES.fire)),
  apron(2.6, 0.2, 9, ...spotOf(PLACES.well)),
  way(1.2, 0.12, [[-2.6, -7.4], [-9, -7.0], [-18, -7.6], [-22.6, -10.4], [-22.2, -15.4], [-21, -18.6]]),
  way(1.05, 0.12, [[2.6, -7.4], [12, -7.8], [21.4, -9.8], [25.4, -15], [27.9, -19.4], [30.2, -20.17]], { to: POSTERN.way }),
  // (straight out from the flags before the arch, then round to the gate's)
  way(0.95, 0.12, [inFrame(ARCH, 0, ARCH_FLAGS.out - 0.05), inFrame(ARCH, 0, 3.1), [15.7, 14.95], [14.1, 14.5], [11.4, 14.65], [6.6, 15.6]], { from: 1.35 }),
  way(0.8, 0.12, [[-6.4, 4.9], [-7.1, 6.5], [-8.2, 8.2]]),
  // (round to the kitchen's steps, between its porch and the cook's table; from the ramp's foot to the way, and on from its head)
  way(0.72, 0.1, [[-21.3, -17.9], [-20.8, -20.4], [-20.7, -23.4], [-20.2, -24.8], [-19.2, -25.3]], { from: 1.15 }),
  way(1.3, 0.12, [[RAMP.line[0][0] - 0.5, RAMP.line[0][1] + 0.05], [-7.6, 3.9], [-4.6, 5.6]], { from: RAMP.half + 0.25 }),
  way(1.3, 0.12, [[-24.15, -1.0], [-24, -4.2], [-22.2, -8.6]], { from: RAMP_GATE.half }),
  // (where two meet at the foot of the steps, and at the ramp's head; and what's stepped off onto: the kitchen's steps', the
  // timber steps' and the turrets')
  apron(2.2, 0.12, 2, -6.7, 4.9),
  apron(1.95, 0.08, 6, RAMP_GATE.x, RAMP_GATE.z - 0.7),
  apron(1.3, 0.12, 4, BACK.wall - BACK.out / 2 - 0.1, BACK_FOOT - 0.75),
  ...FEET.map(([x, z], k) => apron(1.15, 0.12, k + 3, x, z)),
  way(0.6, 0.08, [[23, -11.4], [27, -9.1], [30.5, -8.7]]),
  way(0.6, 0.08, [[-22.4, -13.6], [-25, -15.4], [-27.4, -17]]),
  way(0.6, 0.08, [[3.4, 13], [0.2, 15.4], [-2.6, 16.9]]),
  // (under the garden gate's flags: nothing grows up through them)
  way(POSTERN.way, 0, [[30, -20.18], [33.4, -20]]),
];
/** how high each of them lies over the earth, no two in one plane (m) */
export const LAID = [0.012, 0.0135, 0.02, 0.018, 0.0085, 0.0065, 0.0082, 0.0022, 0.0105, 0.004, 0.0065, 0.0078, 0.0045, 0.0125, 0.0095, 0.0095, 0.0095,
  0.0095, 0.0035, 0.0055, 0.0035, 0.002];
export const SAND = apron(SAND_R + 0.5, 0.12, 3, ...spotOf(PLACES.sand));

/** A box on the ground in a frame of its own: x and z from and to (m). */
// Sampled for every candidate tuft. Their frames stay fixed throughout the build.
const plot = ({ x, z, turn }: Frame, x0: number, x1: number, z0: number, z1: number) =>
  ({ x, z, cos: Math.cos(turn), sin: Math.sin(turn), x0, x1, z0, z1 });
/** what's roofed over or matted, where nothing grows: the smithy, the stable, the barracks, the stores' lean-to, the mews, the
 *  kitchen's table and the castellan's, and the flags under the arch */
const COVERED = [
  plot(SHED, -SHED.half - 0.12, SHED.half + 0.12, -SHED.depth - 0.07, 0.2),
  plot(PLACES.smithy, -5.2, 5.2, 0, 6.4), plot(PLACES.stable, -7.4, 7.4, 0, 6.6), plot(PLACES.barracks, -5.8, 5.8, 0, 5), plot(PLACES.stores, -3, 3, 0, 3),
  plot(PLACES.mews, -2.6, 2.6, 0, 3), plot(PLACES.cauldron, -2.4, 2.4, -2.2, 2.8), plot(PLACES.table, -2, 2, -1.6, 1.6),
  plot(ARCH, -ARCH_FLAGS.half - 0.3, ARCH_FLAGS.half + 0.3, -ARCH_FLAGS.back - 0.3, ARCH_FLAGS.out + 0.1),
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
  if (x < BACK.wall + past && x > BACK.wall - BACK.out - past && z < BACK.z + BACK.half + past && z > BACK_FOOT - past) return true;
  if (Math.abs(x - GATE.x) < GATE.half && z > GATE.z - GATE.deep - past) return true;
  return onRamp(x, z, past + 0.35);
}
const KEEP_CORNERS = [-1, 1].flatMap((a) => [-1, 1].map((b): WardSpot => [KEEP.x + a * KEEP.turret.x, KEEP.z + b * KEEP.turret.z]));
const RAMP_BOX = { x: [-29, -7], z: [-4, 7] };
/** Whether a spot is on the carts' ramp. */
export const onRamp = (x: number, z: number, past = 0): boolean => x > RAMP_BOX.x[0] && x < RAMP_BOX.x[1] && z > RAMP_BOX.z[0] && z < RAMP_BOX.z[1] && alongLine(RAMP.line, x, z).off < RAMP.half + past && z > terraceAt(x) - 0.4;

export const isSanded = (x: number, z: number): boolean => within(SAND.outline, x, z);
/** Whether a spot is paved or sanded over. */
export const isPaved = (x: number, z: number): boolean => isSanded(x, z) || COBBLED.some((paved) => onPaving(paved, x, z));
/** Whether one paving, or the sand, covers every one of `spots`: two that only near each other leave the ground between bare. */
export function pavedByOne(spots: readonly { x: number; z: number }[]): boolean {
  return spots.every(({ x, z }) => isSanded(x, z)) || COBBLED.some((paved) => spots.every(({ x, z }) => onPaving(paved, x, z)));
}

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
  // Two tracks continue off the paving to the kitchen. The boots of the
  // drover and the pair lifting the chest keep their edges clear too.
  ...[-1, 1].map((side): Leg => {
    const x = DELIVERY.x + side * DELIVERY.track;
    return [[x, -24.2], [x, DELIVERY.z - 0.95]];
  }),
  ...[...CASTLE_FOLK, ...CASTLE_HANDS.filter((hand) => !hand.up)].flatMap(({ round }) => round.flatMap(({ at }, k): Leg[] => {
    const next = round[(k + 1) % round.length].at;
    return round.length > 1 && Math.hypot(next[0] - at[0], next[1] - at[1]) > 1 ? [[at, next]] : [];
  })),
  [[-7.6, 5.4], inFrame(PLACES.smithy, 0.4, 7)], [[2.6, 12.6], [12, 9]], [[12, 9], inFrame(PLACES.stable, 0, 7)], [[1, 14], [-8, 16]],
  [[-8, 16], inFrame(PLACES.barracks, 0, 5.6)], [[-22, -18], [-24.6, -30]], [[-24.6, -30], [-20, -46]], [[-20, -46], [-6, -49.6]], [[16, -47], [24, -37]],
  [[24, -37], [26, -24]], [[-25, -4], [-24, -8]],
  // The drover leads the donkey out of the shed onto the smith's path.
  [[SHED.x, SHED.z], [-6.52, 7.6]], [[-6.52, 7.6], [-7.2, 5.24]],
  [[-21.45, -15.55], [-22.3, -17.57]], [[-22.3, -17.57], [-23.94, -17.46]],
  [[-23.94, -17.46], [-24.64, -15.76]], [[-24.64, -15.76], [-22.56, -12.08]],
];

/** The walks never move. Skip a leg when its enclosing box is already farther than the nearest walk. */
const WALKS = LEGS.map((leg) => {
  const [[x, z], [u, v]] = leg;
  return { leg, left: Math.min(x, u), right: Math.max(x, u), top: Math.min(z, v), bottom: Math.max(z, v) };
});
// Wear fades by 1.45 m even with the roughest edge. Turf reaches full thickness at 1.65 m.
// Both samplers can skip distant paths from the first query, even out behind the keep.
export function walkDistance(x: number, z: number): number {
  let nearest = 2;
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
  if (away <= 0.75) return 0;
  const hot = SOOTY.reduce((least, [sx, sz, r]) => Math.min(least, Math.hypot(x - sx, z - sz) - r), Infinity);
  const patch = valueNoise3(x * 0.3, 9.2, z * 0.3, 11) * 0.7 + valueNoise3(x * 1.1, 4.4, z * 1.1, 12) * 0.3;
  const behind = 0.14 * eased((-26 - z) / 12);
  return eased((patch - 0.42 + behind) * 5) * eased((away - 0.75) / 0.9) * eased(hot / 1.2 + 0.4) * eased((legAway(x, z, TABLE) - 0.5) / 0.6);
}
/** the ground's height for what's laid on it */
export const floorOf = earthAt;

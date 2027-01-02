// A common clock for the flatbed, the gate and the scale. These are marks
// on the paving. A load stays in one frame from the last roller to the hoist.
import { COURT } from '../../data/castlePlan.ts';
import { clamp, smooth } from '../../util.ts';
import { COOK, GOODS, ISSUE, manifest, RECEIPT, ROUND, type Goods } from './dayBook.ts';
import { DELIVERY } from './freightRoute.ts';

export const BAY = { x: -19.86, z: -33.26, bar: -31.65, floor: 0.66 };
/** Opening in the court and the two strokes of the receiving lift (m). */
export const PIT = { side: 0.61, back: 0.69, front: 0.61, drop: 2.88, tunnel: 1.58 };
const NORTH = Math.PI, EAST = NORTH / 2;
const { x: dock, z: nose } = DELIVERY;
const aisle = -19.47;
const rear = nose + 1.982;
const turn = -25.07;
export const easeIn = (at: number, start: number, end: number) => smooth(clamp((at - start) / (end - start), 0, 1));
const change = (a: number, b: number, t: number) => a + (b - a) * t;

/** Ramped start and stop with a steady walking speed through the middle. */
function stride(t: number, start: number, end: number) {
  const duration = end - start;
  const u = clamp(t - start, 0, duration);
  const a = Math.min(0.48, duration * 0.4);
  const near = Math.min(u, duration - u) / a;
  const eased = near < 1 ? a * near ** 3 * (1 - near * 0.5) : Math.min(u, duration - u) - a / 2;
  return u < duration / 2 ? eased / (duration - a) : 1 - eased / (duration - a);
}

/** Two narrow, inclined roller ways. A stop at the tail keeps the next load
 * in place until it is lifted. The basket rides behind the sack. */
export function atTail(load: Goods, t: number) {
  const start = load === 'basket' ? 1.145 : 1.55;
  const roll = load === 'chest' ? 1 : stride(t, load === 'basket' ? 121 : 62, load === 'basket' ? 124 : 64);
  const along = change(start, 1.982, roll);
  const height = load === 'chest' ? 0.655 : 0.683 + (1.982 - along) * 0.06;
  const side = load === 'chest' ? 0 : load === 'barrel' ? 0.196 : -0.196;
  return { x: side, y: height, z: along, roll: load === 'barrel' ? -(along - start) / 0.16 : 0 };
}

export function startOf(load: Goods) {
  return RECEIPT[load].weigh - 26;
}

export function loadAt(t: number): Goods {
  return GOODS[clamp(Math.floor((t - startOf('chest')) / 60), 0, 3)];
}

/** While at the bench, park the handle on the near side between spells.
 * Leave both hands free for the kitchen call and the next delivery. */
export function millingAt(time: number, i: number) {
  const cycle = i ? 29 : 26;
  // BayQueue can skip up to 18 s after the cart leaves. Keep the handles
  // parked through that break and start the next spells at kitchen issue.
  const elapsed = time < DELIVERY.arrives ? time - (i ? 1 : 3) : time - ISSUE - (i ? 2 : 6);
  if (elapsed < 0) return;
  const phase = elapsed % cycle;
  const start = time - phase;
  if (phase >= 17 || start + 17 > ROUND + DELIVERY.begins || (start < COOK && start + 17 > COOK)) return;
  const grip = easeIn(phase, 0, 1.52) * easeIn(phase, 17, 15.52);
  const angle = Math.PI * 12 * easeIn(phase, 1.61, 15.45);
  return { grip, angle };
}

/** Place the two men on opposite ends before lifting. The one going
 * backwards leads through the narrow lane. Turn again on the apron so the
 * men pass either side of the scale, never over the weighing platform. */
export function carryAt(load: Goods, u: number, returning = false) {
  const chest = load === 'chest';
  const deck = atTail(load, u + startOf(load));
  const grip = easeIn(u, 0, 1.1) * easeIn(u, 25.35, 24.25);
  const lift = easeIn(u, 1.16, 2.52) * easeIn(u, 24.15, 22.75);
  const off = stride(u, 2.6, 4.4);
  const across = chest ? stride(u, 4.49, 7.1) : returning ? stride(u, 4.49, 7.65) : stride(u, 5.2, 8.18);
  // Once past the wheel, walk diagonally into the opening. The old path
  // finished the walk and then moved the whole load sideways for 2 s.
  const along = stride(u, chest ? 7.14 : returning ? 8.35 : 7.73, chest || returning ? 14.95 : 17.1);
  const round = chest ? easeIn(u, 14.98, 17.15) : easeIn(along, 0.2, 1);
  const enter = stride(u, 18.45, 22.6);
  // Walk beyond the foot of the kitchen stair before turning in line.
  // The rear bearer's boot swings almost a metre farther south than the box.
  const clear = chest ? -0.23 * across * easeIn(u, 10.8, 8.62) : 0;
  // A solo bearer steps back from the tail and pivots on his boots.
  // Turn the load about his waist instead of orbiting a stationary sack.
  const arm = chest || returning ? 0 : 0.399;
  const heading = laneAngle(along);
  const yaw = chest ? EAST * (easeIn(u, 6.43, 8.98) - round)
    : NORTH + heading - EAST * (easeIn(u, 4.24, 5.91) - easeIn(u, 6.96, 8.66));
  const x = change(dock + deck.x, aisle, across) + clear + (BAY.x - aisle) * round + arm * Math.sin(yaw);
  const corner = chest ? turn : turn - 0.13 - arm * 0.42;
  const z = change(rear, corner, off) + (-30.27 - corner) * along
    + (BAY.z + 30.27 + (chest ? 0 : 0.38)) * enter + arm * (1 + Math.cos(yaw));
  return { load, x, z, yaw, lift, grip, blocked: u >= 17.15 && u < 18.45, walk: 0, floor: COURT, roll: deck.roll };
}

// Tangent of the eased lateral movement along the last four metres.
function laneAngle(along: number) {
  const f = clamp((along - 0.2) / 0.8, 0, 1);
  return Math.atan2((aisle - BAY.x) * 6 * f * (1 - f), 0.8 * 4.9);
}

/** Allow for the second man coming back from the catch pan, or for a
 * rejected shipment making a second, loaded pass. */
export function closingAt(rejected: boolean, load: Goods) {
  if (load === 'sack') return { start: 35.4, end: 36.8 };
  return rejected ? { start: 39, end: 41 } : { start: 31.3, end: 32.7 };
}

/** A broken seal stays with its shipment. The bearer brings it back out
 * through the same gate onto the empty cart instead of sending it below. */
export function unloading(index: number, t: number) {
  const load = loadAt(t);
  const u = t - startOf(load);
  const { split, rejected } = manifest(index, load);
  const returning = rejected && u > 30;
  const phase = returning ? 55.35 - u : u;
  const action = carryAt(load, phase, returning);
  // Back out through the narrow gate, turn on the apron and face down
  // the lane. Complete the turn to face the rollers before setting down.
  if (returning) {
    action.yaw = NORTH * easeIn(phase, 14.95, 17.15)
      + laneAngle(stride(phase, 8.35, 14.95))
      - EAST * (easeIn(phase, 8.43, 7.08) + easeIn(phase, 5.46, 4.26));
    action.blocked = false;
  }
  const { start: lower, end: seated } = closingAt(rejected, load);
  const gate = Math.min(easeIn(u, 16.85, 18.25), easeIn(u, seated, lower));
  const crank = easeIn(u, 13.8, 16.69) * easeIn(u, seated + 3.1, seated + 0.14);
  // Land before turning east. The pallet clears the well before the
  // same load appears through the larder hatch (u=43.5).
  const down = rejected ? 0 : easeIn(u, 34, 39.6);
  const slide = rejected ? 0 : PIT.tunnel * easeIn(u, 39.8, 42.8) * easeIn(u, 47.8, 45);
  const up = easeIn(u, 48, 58);
  const weighing = easeIn(phase, 23.85, 24.22);
  const scale = weighing * easeIn(u, 34, 31);
  const surface = phase < 12 ? atTail(load, t).y : BAY.floor - 0.012 * scale;
  // Break the seam after the exit hold. A visitor can keep the bearers
  // waiting with the sack at rest, but never stop a falling grain.
  const spillAge = u - 25.64;
  const damage = split ? easeIn(spillAge, 0, 0.51) * easeIn(spillAge, 3.53, 2.98) : 0;
  // The first grains fall about a tenth of a metre before the pile rises.
  const caught = split ? easeIn(spillAge, 0.145, 3.55) : 0;
  // Check the stitching on every sack. The second man sets the catch pan
  // before the inspection and holds it still until the last grains settle.
  const catchGrip = load === 'sack' ? easeIn(u, 23.09, 24.32) * easeIn(u, 30.5, 29.38) : 0;
  const panX = 0.105 * (load === 'sack' ? easeIn(u, 25.4, 24.4) : 1);
  const brokenSeal = manifest(index, 'basket').rejected;
  return { action, u, phase, gate, crank, surface, rejected, returning, split, damage, scale, down, up, brokenSeal,
    caught, spillAge, catchGrip, panX, slide };
}

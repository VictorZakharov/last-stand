// The axle follows one road in both directions. Its tangent positions
// the shafts and gives each tyre its own travel through the bends.
import { COURT, GATE, RAMP, type Spot } from '../../data/castlePlan.ts';
import { clamp, smooth } from '../../util.ts';
import { PASS_ROAD, SILL } from './wayIn.ts';

export const DELIVERY = {
  begins: -54, inspection: -21, admitted: -10, arrives: 51, leaves: 330, gone: 425,
  x: -20.85, z: -27.8, track: 0.565,
};
const DRAW = 1.6;
export const TUB = { x: DELIVERY.x + 0.47, z: DELIVERY.z - 0.76, high: 0.38, water: 0.339, radius: 0.201 };
const { begins, inspection, admitted, arrives, leaves, gone, x, z } = DELIVERY;
const [below, elbow, bend, top] = RAMP.line;
const lower: Spot[] = [SILL, [7, 28], [7, 22], [6.65, 17.5], [3.2, 12.5], [0, 9.5],
  [-4.9, 6.95], [-8.28, 4.48], below, [-15.4, 2.675], elbow, bend, top, [-23.9, -4.4], [-22.25, -8.1]];
const bay: Spot = [x, z + DRAW];
const approach: Spot[] = [...lower, [-21.58, -11], [-21.72, -15.7], [-21.58, -18.5],
  [x, -21.1], [x, -24.4], bay];
// Turn around the outside of the cook's fire. A straight lead-in with
// zero curvature keeps the shafts level as the first hoof lifts.
export const TURNING: Spot[] = [bay, [x, -26.78], [x, -27.14], [-21.34, -28.24], [-22.62, -29.57],
  [-24.65, -29.85], [-27.35, -29.76], [-29.25, -28.36], [-29.38, -25.8],
  [-29.2, -21.2], [-28.2, -18.4], [-25.8, -17], [-23.18, -15.2], [-22.05, -12.6]];
const exit: Spot[] = [...TURNING, ...lower.slice().reverse(), ...PASS_ROAD.slice(0, -1).reverse()];

function route(points: Spot[], facing: number) {
  const beyond = (end: Spot, inner: Spot): Spot => [2 * end[0] - inner[0], 2 * end[1] - inner[1]];
  const n = points.length;
  const path = [beyond(points[0], points[1]), ...points, beyond(points[n - 1], points[n - 2])];
  const line: { x: number; z: number; d: number; yaw: number; cost: number; drag: number }[] = [];
  let distance = 0;
  // Uniform cubic spline. A continuous rate of steering matters most when the
  // driver is standing well ahead of the axle on the outside of the bend.
  for (let i = 1; i < path.length - 2; i++) {
    const a = path[i - 1], b = path[i], c = path[i + 1], d = path[i + 2];
    const steps = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.045);
    for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
      const u = j / steps, v = 1 - u;
      const at = (k: 0 | 1) => (a[k] * v ** 3 + b[k] * (4 - 6 * u ** 2 + 3 * u ** 3)
        + c[k] * (4 - 6 * v ** 2 + 3 * v ** 3) + d[k] * u ** 3) / 6;
      const slope = (k: 0 | 1) => (b[k] - a[k]) * v ** 2 + (c[k] - b[k]) * (1 + 2 * u * v) + (d[k] - c[k]) * u ** 2;
      const x = at(0), z = at(1), way = Math.atan2(slope(0), slope(1));
      const previous = line[line.length - 1];
      if (previous) distance += Math.hypot(x - previous.x, z - previous.z);
      facing += Math.atan2(Math.sin(way - facing), Math.cos(way - facing));
      line.push({ x, z, d: distance, yaw: facing, cost: 0, drag: 1 });
    }
  }
  // Slow down through the gate and turns. The drover has to cover the
  // outside arc while checking on the axle behind him.
  const last = line.length - 1;
  for (let k = 0; k <= last; k++) {
    const a = line[Math.max(0, k - 21)], b = line[Math.min(last, k + 21)];
    const p = line[k], previous = line[k - 1];
    const c = line[Math.max(0, k - 5)], d = line[Math.min(last, k + 5)];
    const change = line[Math.min(k + 1, last)], prior = line[Math.max(0, k - 1)];
    const turn = Math.max(Math.abs(b.yaw - a.yaw) / (b.d - a.d), Math.abs(d.yaw - c.yaw) / (d.d - c.d),
      Math.abs(change.yaw - prior.yaw) / (change.d - prior.d));
    const narrow = Math.min(8 - Math.abs(p.z - 26), 2.4 - Math.abs(p.x - GATE.x));
    p.drag = Math.hypot(1, 1.9 * turn) + 0.08 * smooth(clamp(narrow / 2, 0, 1));
    if (k) p.cost = previous.cost + (p.d - previous.d) * (p.drag + previous.drag) / 2;
  }
  function steering(i: number) {
    const start = line[Math.max(0, i - 7)], end = line[Math.min(last, i + 7)];
    return (end.yaw - start.yaw) / (end.d - start.d);
  }
  return {
    cost: line[last].cost, length: distance,
    at(travel: number) {
      let lo = 0, hi = line.length - 1;
      while (hi > lo + 1) {
        const k = (hi + lo) >> 1;
        if (line[k].cost > travel) hi = k;
        else lo = k;
      }
      const a = line[lo], b = line[hi], u = clamp((travel - a.cost) / (b.cost - a.cost), 0, 1);
      const yaw = a.yaw + (b.yaw - a.yaw) * u;
      const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
      // The drover's shoulders follow the tangent ahead of the axle. A
      // per-segment curvature snapped the hand across the first outward
      // bend whenever a frame stepped over two sample boundaries.
      const before = steering(lo), after = steering(hi);
      const curve = before + u * (after - before);
      const d = a.d + (b.d - a.d) * u, drag = a.drag + (b.drag - a.drag) * u;
      return { d, drag, x: x + DRAW * Math.sin(yaw), z: z + DRAW * Math.cos(yaw), yaw, curve, ax: x, az: z };
    },
  };
}

const pass = route(PASS_ROAD, Math.PI);
const inwards = route(approach, Math.PI);
const outwards = route(exit, Math.PI);

/** The first and last seconds ease in and out. Integrating that speed gives
 * distance, without creeping during the long wait at the kitchen. */
function progress(t: number, duration: number, metres: number) {
  const rate = metres / (duration - 1);
  const u = clamp(Math.min(t, duration - t), 0, 1);
  const eased = u ** 3 * (1 - 0.5 * u);
  const travelled = t < 1 ? eased : t > duration - 1 ? duration - 1 - eased : t - 0.5;
  return { distance: rate * travelled, speed: u ? rate * smooth(u) : 0 };
}

/** Every leg has positive wheel travel, including the turn at the kitchen. */
export function freightAt(time: number) {
  const outside = time < admitted, returning = time > leaves;
  const way = outside ? pass : returning ? outwards : inwards;
  const from = outside ? begins : returning ? leaves : admitted;
  const until = outside ? inspection : returning ? gone : arrives;
  const run = progress(time - from, until - from, way.cost);
  const { d, drag, ...here } = way.at(run.distance);
  const distance = d + (outside ? 0 : pass.length) + (returning ? inwards.length : 0);
  return { ...here, speed: run.speed / drag, distance };
}

const riseFactor = (Math.hypot(RAMP.level, COURT) - RAMP.level) / COURT;

/** Signed travel at the tyre. Count the ramp's extra length once going
 * up and again coming down. */
export function wheelTravel(distance: number, yaw: number, side: number, height: number, t: number): number {
  const climbed = t < leaves ? height : 2 * COURT - height;
  return distance - side * DELIVERY.track * (yaw - Math.PI) + climbed * riseFactor;
}

const ease = (n: number) => smooth(clamp(n, 0, 1));

/** Wait for the merchant's explanation before giving the sign. On
 * departure read the axle, including delays at the water crossing. */
export function openGate(t: number) {
  if (t < leaves) return ease((t - admitted + 3.25) / 2.85) * ease((-t - 0.3) / 2.5);
  const { az } = freightAt(t);
  return ease((az - 19) / 5) * ease((36 - az) / 3);
}

/** Keep an admitted player clear of the spikes and leave a way back
 * into the ward. Standing inside cannot lift a closed portcullis. */
export function gateHeight(t: number, height: number, dt: number, occupied: boolean) {
  const scheduled = openGate(t) * 2.64;
  if (occupied && height > 2.02) return Math.max(scheduled, height);
  return dt > 0 ? Math.max(scheduled, height - dt * 1.7) : scheduled;
}

/** Face the clerk during each exchange and stay turned to read the receipt. */
export function droverAt(t: number, p = freightAt(t)) {
  const stop = ease((t - arrives + 0.4) / 1.8) * ease((leaves - t) / 1.8);
  const paper = ease((t - 52.34) / 1.66) * ease((62 - t) / 2) + ease((t - 305) / 2) * ease((317 - t) / 2);
  // After checking the keeper, take a short step off the shaft. There
  // must be room to turn either elbow past the pin and the hanging lead.
  // Come back to the original mark before the clerk hands over the bill.
  const rest = ease((t - 70) / 0.68) * ease((303 - t) / 0.68);
  const side = 0.56 + stop * 0.158 + rest * 0.16, forward = 0.58 - stop * 0.235;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const x = p.x + side * c + forward * s, z = p.z - side * s + forward * c;
  const turn = Math.atan2(2.18 * p.curve, 1 - p.curve * side);
  const explain = ease((t - inspection + 0.32) / 1.4) * ease((admitted - t) / 1.52);
  const yaw = p.yaw - 1.57 * stop - 1.372 * paper + turn - 0.83 * explain;
  return { x, z, yaw, stop, paper, explain, rest };
}

let laneSamples: Spot[] | undefined;

/** Keep the pecking grounds outside the occupied lane, even when the team
 * is out of sight. A hop or a return from the walls outlasts a frame. */
export function clearOfTeam(x: number, z: number): boolean {
  if (x > 10 || z > 36 || z < -33) return true;
  if (!laneSamples) {
    laneSamples = [];
    for (const [from, to] of [[admitted, arrives], [leaves, gone]]) {
      for (let t = from; t <= to; t += 0.5) {
        const p = freightAt(t), man = droverAt(t, p);
        laneSamples.push([p.ax, p.az], [p.x, p.z], [man.x, man.z]);
      }
    }
  }
  for (const [a, b] of laneSamples) {
    if ((x - a) ** 2 + (z - b) ** 2 < 1.41 ** 2) return false;
  }
  return true;
}

// A schedule can be joined at any instant. Lay out where the *axle* goes,
// then read the tongue's position and each wheel's travel directly from that
// curve. Reversing follows exactly the same wheel tracks past the turret.
import { COURT, fromFrame, inFrame, RAMP, type Spot } from '../../data/castlePlan.ts';
import { clamp, smooth } from '../../util.ts';

/** Seconds after the loaded donkey sets off from the lower ward. */
export const DELIVERY = { arrives: 51, leaves: 330, backed: 353, gone: 402, x: -20.85, z: -27.8, track: 0.565 };
const DRAW = 1.6;
const LANE = -21.45;
const TURN = -15.55;
const { arrives, leaves, backed, gone, x, z } = DELIVERY;
const [below, elbow, bend, top] = RAMP.line;
/** The shutter is at z=0. Stop nearer the shutter when driving back in
 * so the team fits inside in either direction, clear of the rear wall. */
export const SHED = { x: -5.21, z: 9.54, turn: Math.atan2(-0.8, -0.6), depth: 4.93, half: 1.045 };
const bay = (z: number) => inFrame(SHED, 0, z);
const lower: Spot[] = [bay(-1), bay(0.45), [-6.56, 7.88], [-7.13, 5.35], [-8.54, 4.02],
  below, [-15.4, 2.675], elbow, bend, top, [-23.9, -4.4]];
const approach: Spot[] = [bay(-3.86), ...lower, [-22.25, -8.1], [LANE, -11], [LANE, -13.5]];
const reverse: Spot[] = [[LANE, TURN], [LANE, -18.55], [x, -21.1], [x, -24.4], [x, z + DRAW]];
const exit: Spot[] = [[LANE, TURN], [LANE, -16.9], [-22.35, -17.85], [-23.7, -17.85],
  [-24.8, -16.8], [-24.8, -15.4], [-23.7, -13.6], [-22.3, -11.7], [-22.25, -8.1], ...lower.slice().reverse(), bay(-1.62)];

function route(points: Spot[], facing: number) {
  const beyond = (end: Spot, inner: Spot): Spot => [2 * end[0] - inner[0], 2 * end[1] - inner[1]];
  const n = points.length;
  const path = [beyond(points[0], points[1]), ...points, beyond(points[n - 1], points[n - 2])];
  const line: { x: number; z: number; d: number; yaw: number }[] = [];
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
      line.push({ x, z, d: distance, yaw: facing });
    }
  }
  return {
    length: distance,
    at(travel: number) {
      let lo = 0, hi = line.length - 1;
      while (hi > lo + 1) {
        const k = (hi + lo) >> 1;
        if (line[k].d > travel) hi = k;
        else lo = k;
      }
      const a = line[lo], b = line[hi], u = clamp((travel - a.d) / (b.d - a.d), 0, 1);
      const yaw = a.yaw + (b.yaw - a.yaw) * u;
      const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
      const start = line[Math.max(0, lo - 5)], end = line[Math.min(line.length - 1, hi + 5)];
      const curve = (end.yaw - start.yaw) / (end.d - start.d);
      return { x: x + DRAW * Math.sin(yaw), z: z + DRAW * Math.cos(yaw), yaw, curve, ax: x, az: z };
    },
  };
}

const inwards = route([...approach, ...reverse], Math.PI * 1.5);
const outwards = route(exit, Math.PI);
const backs = route(reverse, Math.PI).length;
const startTurn = inwards.length - backs;

/** The first and last seconds ease in and out. Integrating that speed gives
 * distance, without creeping during the long wait at the kitchen. */
function progress(t: number, duration: number, metres: number) {
  const rate = metres / (duration - 1);
  const u = clamp(Math.min(t, duration - t), 0, 1);
  const eased = u ** 3 * (1 - 0.5 * u);
  const travelled = t < 1 ? eased : t > duration - 1 ? duration - 1 - eased : t - 0.5;
  return { distance: rate * travelled, speed: u ? rate * smooth(u) : 0 };
}

/** Current animal position, axle, heading and signed distance rolled. */
export function freightAt(time: number) {
  const returning = time >= backed, backwards = !returning && time >= leaves;
  const run = returning ? progress(time - backed, gone - backed, outwards.length)
    : backwards ? progress(time - leaves, backed - leaves, -backs)
      : progress(time, arrives, inwards.length);
  const distance = run.distance + (returning ? startTurn : backwards ? inwards.length : 0);
  const here = returning ? outwards.at(run.distance) : inwards.at(distance);
  return { ...here, speed: run.speed, distance };
}

const riseFactor = (Math.hypot(RAMP.level, COURT) - RAMP.level) / COURT;

/** Signed travel at the tyre. Count the ramp's extra length once going
 * up and again coming down. Reversing happens entirely on level ground. */
export function wheelTravel(distance: number, yaw: number, side: number, height: number, t: number): number {
  const climbed = t < backed ? height : 2 * COURT - height;
  return distance - side * DELIVERY.track * (yaw - Math.PI) + climbed * riseFactor;
}

const ease = (n: number) => smooth(clamp(n, 0, 1));

/** Roll the canvas clear before either the nose or a wheel crosses the sill. */
export function openShed(t: number) {
  return t < arrives ? ease(t / 1.14) * ease((8.1 - t) / 1.8)
    : ease((t - gone + 9) / 1.8) * ease((gone - t) / 1.09);
}

/** The near cheek on the walk. Turn in to the shoulder while waiting,
 * then walk facing back along the shafts to ask the animal to back up. */
export function droverAt(t: number, p = freightAt(t)) {
  const stop = ease((t - arrives + 0.4) / 1.8) * ease((leaves - t) / 1.8);
  const reverse = ease((t - leaves + 1.85) / 1.85) * ease((backed - t + 0.6) / 1.6);
  const side = 0.56 + stop * 0.158, forward = 0.58 - stop * 0.235 + reverse * 0.35;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const x = p.x + side * c + forward * s, z = p.z - side * s + forward * c;
  const turn = Math.atan2(2.18 * p.curve, 1 - p.curve * side);
  const yaw = p.yaw - 1.57 * stop - 2.69 * reverse + turn * (1 - reverse);
  return { x, z, yaw, stop, reverse };
}

let laneSamples: Spot[] | undefined;

/** Keep the pecking grounds outside the occupied lane, even when the team
 * is out of sight. A hop or a return from the walls outlasts a frame. */
export function clearOfTeam(x: number, z: number): boolean {
  if (x > 1 || z > 16 || z < -32) return true;
  const [across, out] = fromFrame(SHED, x, z);
  if (Math.abs(across) < SHED.half + 1 && out < 0.9 && out > -SHED.depth - 0.9) return false;
  if (!laneSamples) {
    laneSamples = [];
    for (const [from, to] of [[0, arrives], [backed, gone]]) {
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

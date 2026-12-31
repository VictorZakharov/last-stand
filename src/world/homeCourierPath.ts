// Odo's back yard to the Homestead. Marks are in the village or the joined
// house scene. Distances follow the ground, so a bend never speeds the walk.
import { HOME_DELIVERY } from '../data/houses/records.ts';
import { courierDropMark, courierMark, type CourierMark } from './homeCourierMarks.ts';

type Point = readonly [x: number, z: number];
type Sample = CourierMark & { metres: number };
const point = (p: CourierMark): Point => [p.x, p.z];
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Solve the clamped cubic through the yard and along the lane. A kink in
// curvature here throws the man at the end of the lead sideways on the turn.
function directions(points: Point[]) {
  const n = points.length, x: number[] = [], z: number[] = [], carry: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i], before = points[i - 1] ?? p, after = points[i + 1] ?? p;
    const a = gap(p, before), b = gap(p, after);
    // Keep straight thresholds exactly on centre for the cross-room overlap.
    const cross = (after[0] - p[0]) * (p[1] - before[1]) - (after[1] - p[1]) * (p[0] - before[0]);
    if (Math.abs(cross) < 1e-8) {
      x.push((after[0] - before[0]) / (a + b));
      z.push((after[1] - before[1]) / (a + b));
      carry.push(0);
      continue;
    }
    const divisor = 2 * (a + b) - b * carry[i - 1];
    const rate = (axis: 0 | 1) => 3 * ((p[axis] - before[axis]) * b / a + (after[axis] - p[axis]) * a / b);
    x.push((rate(0) - b * x[i - 1]) / divisor);
    z.push((rate(1) - b * z[i - 1]) / divisor);
    carry.push(a / divisor);
  }
  for (let i = n - 2; i > 0; i--) {
    x[i] -= carry[i] * x[i + 1];
    z[i] -= carry[i] * z[i + 1];
  }
  return x.map((dx, i) => [dx, z[i]]);
}

// Keep the distance at each station for the exact handoff at the halter.
function path(...points: Point[]) {
  const tangents = directions(points);
  const samples: Sample[] = [], knots = [0];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1], [x1, z1] = points[i];
    const [ax, az] = tangents[i - 1], [bx, bz] = tangents[i];
    const span = gap(points[i - 1], points[i]), steps = Math.max(8, Math.ceil(span / 0.04));
    for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
      const t = j / steps, u = 1 - t, w = t * t * (3 - 2 * t);
      const a = span * t * u * u, b = -span * t * t * u;
      const x = x0 + (x1 - x0) * w + ax * a + bx * b;
      const z = z0 + (z1 - z0) * w + az * a + bz * b;
      const da = span * u * (1 - 3 * t), db = span * t * (3 * t - 2), dw = 6 * u * t;
      const yaw = Math.atan2((x1 - x0) * dw + ax * da + bx * db, (z1 - z0) * dw + az * da + bz * db);
      const prev = samples[samples.length - 1];
      if (prev) length += Math.hypot(x - prev.x, z - prev.z);
      samples.push({ x, y: 0, z, yaw: prev ? prev.yaw + turn(prev.yaw, yaw) : yaw, metres: length });
    }
    knots.push(length);
  }
  function at(metres: number): CourierMark {
    const d = Math.min(length, Math.max(0, metres));
    let i = 0, j = samples.length - 1;
    while (i + 1 < j) {
      const mid = (i + j) >> 1;
      if (samples[mid].metres <= d) i = mid;
      else j = mid;
    }
    const a = samples[i], b = samples[j], t = (d - a.metres) / (b.metres - a.metres);
    return { x: a.x + (b.x - a.x) * t, y: 0, z: a.z + (b.z - a.z) * t, yaw: a.yaw + (b.yaw - a.yaw) * t };
  }
  return { length, knots, at };
}

// Measured along the Homestead's sill and out from it. Let the whole load
// clear one opening before hiding it behind the other side of the door.
const overlap = 1.15;
function porch(across: number, out: number): Point {
  const c = Math.cos(0.22), s = Math.sin(0.22);
  return [-15.873243 + across * c + out * s, -0.622748 + out * c - across * s];
}

const yard: Point = [-19.42, 25.31];
const stop = porch(-2.84, 2.06);
const outbound = path(yard, [-21.47, 22.47], [-20.58, 19.86], [-17.83, 17.99], [-14.18, 16.82],
  [-12.66, 13.38], [-12.76, 10.2], [-14.15, 7.32], porch(1.1, 4.82), porch(0, 2.66),
  porch(-1.35, 2.06), stop);
// Continue past the doorstep and turn on the open green, away from the fire.
const returning = path(stop, porch(-4.28, 2.06), [-21.32, 3.83], [-20.92, 6.19], [-18, 7.44],
  [-15.08, 9.02], [-13.18, 12.41], [-14.2, 16.32], [-17.84, 18.04],
  [-20.67, 19.86], [-21.47, 22.47], yard);
const donkey = outbound.at(outbound.length);
const pack = courierMark(donkey, 'lift');
const toPack = path(point(courierMark(donkey, 'lead')), point(courierMark(donkey, 'tether')), point(pack));
const walk = [point(pack), porch(-1.45, 2.97), porch(-0.36, 2.37), porch(0, 1.42), porch(0, 0.8), porch(0, -overlap)];

// The doorstep's two stone treads and sill. Ease the body over each nose
// instead of lifting him by a whole riser in a single frame.
function step(out: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (start - out) / (start - end)));
  return t * t * (3 - 2 * t);
}
function steps(reverse: boolean) {
  const route = path(...(reverse ? [...walk].reverse() : walk));
  return { length: route.length, at(metres: number) {
    const p = route.at(metres);
    const out = (reverse ? metres : route.length - metres) - overlap;
    p.y = 0.25 * step(out, 0.75, 0.42) + 0.245 * step(out, 0.47, 0.2) + 0.215 * step(out, 0.285, 0.055);
    return p;
  } };
}
const toDoor = steps(false), fromDoor = steps(true);

const drop = { x: HOME_DELIVERY.x, y: 0, z: 7.8 + HOME_DELIVERY.z, yaw: -Math.PI / 2 };
const stand = point(courierDropMark(drop));
const innerSill: Point = [0, 11.4 + overlap];
const inside = path(innerSill, [0, 10.25], [0, 10.01], [0.12, 9.55], [0.01, 8.93], [-0.24, 8.78], stand);
// Back a pace clear of the delivered stack before turning to leave.
const fromDrop = path(stand, [0.12, 8.78], [0.36, 9.1], [0, 9.96], [0, 10.25], innerSill);

export const homeCourierPath = {
  outbound, returning, toPack, tetherDistance: toPack.knots[1], pack, toDoor, fromDoor, drop, inside, fromDrop,
};

// A stance rolls about one fixed point on a tread. The next two contacts
// define the recovery, with the foot moving up before it moves forward.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { clamp, lerp, smooth } from '../../util';
import type { onFlight } from '../stairFlight';
import { clampAnkle } from './anatomy';
import { reachArm, type Joints } from './rig';
import type { FootShape, LegIK } from './ik';
import type { LegEase } from './legEase';

const right = new Vec3(1, 0, 0);
const ease = (x: number) => smooth(clamp(x, 0, 1));
interface Mark { z: number; y: number; lip: boolean; toeIn: boolean }
interface Stride {
  s: number; z: number; y: number; climb: number; descend: number; dir: number; run: number;
  mark: (n: number) => Mark;
  riseAt?: (along: number) => number;
}

export type StairPass = NonNullable<ReturnType<typeof onFlight>>;

/** Apply after groundFeet. Check both ends of each sole again after smoothing the landing. */
export function stairContacts(j: Joints, legs: LegIK, ease: LegEase, dt: number, pass?: StairPass) {
  if (!pass || pass.weight < 1) legs.stairSupport();
  if (pass) takeStairs(j, legs.measureFeet(), pass);
  const steps = j.root.userData.stairFlight;
  if (steps) {
    legs.clearSole(0, 0);
    legs.clearSole(1, 0);
  }
  ease.update(j, dt, false, undefined, true);
  if (steps) {
    legs.clearRiser(0, steps);
    legs.clearRiser(1, steps);
  }
}

/** Use the actual tread heights, with level ground before and after the flight. */
export function takeStairs(j: Joints, soles: FootShape[], pass: StairPass) {
  const { f, dir, s, z, y, down, weight } = pass;
  const mark = (n: number) => {
    const step = n * (down ? 1 : 2);
    const index = clamp(down ? f.count - step : step, 0, f.count);
    return { z: step * f.run, y: f.low + index * f.rise,
      lip: down && step >= 0 && step < f.count, toeIn: down && step > 0 && step <= f.count };
  };
  const blend = weight < 1;
  const body = blend ? j.body.position.clone() : undefined;
  const joints = blend ? [j.spine, j.chest, j.neck, j.head, j.thighL, j.thighR, j.kneeL, j.kneeR, j.ankleL, j.ankleR] : [];
  const before = joints.map(node => node.quaternion.clone());
  const riseAt = (along: number) => f.low + clamp(along / f.run, 0, f.count) * f.rise;
  runFlight(j, soles, { s, z, y, dir, mark, run: f.run, climb: down ? 0 : 1, descend: down ? 1 : 0, riseAt });
  if (body) {
    j.body.position.lerp(body, 1 - weight);
    joints.forEach((node, i) => node.quaternion.slerp(before[i], 1 - weight));
  }
}

/** Lift the heel around a stationary toe, then carry that toe over the lip.
 * The heel comes under him early going up. Going down, reach over the edge
 * before unfolding the knee, and accept weight on the front of the sole. */
function sole({ s, mark, run, dir, z, riseAt }: Stride, origin: Vec3, side: number, shape: FootShape, scale: number) {
  const n = 2 * Math.floor((s - side) / 2) + side;
  const a = mark(n), b = mark(n + 2), age = s - n;
  const up = b.y > a.y, down = b.y < a.y;
  // On the high stone steps finish the push a little sooner, before the
  // trailing leg at full extension can pull the pelvis down behind it.
  const support = up ? 0.74 - 0.1 * ease((run - 0.32) / 0.04) : down ? 0.7 : 0.69;
  const t = clamp((age - support) / (2 - support), 0, 1);
  const progress = ease(t + (down ? 0.18 : -0.1) * Math.sin(Math.PI * t));
  const travel = b.z - a.z;
  const peak = up ? 0.91 : down ? 0.7 : 1.08;
  const release = peak * ease((age - 0.28) / (support + 0.21 - 0.28));
  const pitch = (a.toeIn ? 0.23 : 0.1) * (1 - ease(age / 0.3)) + release * (1 - ease((t - 0.2) / (down ? 0.76 : 0.61)))
    + (b.toeIn ? 0.23 : 0.1) * ease((t - 0.77) / 0.23);
  const arc = Math.sin(Math.PI * t);
  // Gain each riser with the travel of the toe. Lifting almost the entire
  // height of four risers at mid-swing folded the shin against the thigh.
  const lead = progress + 0.26 * ease(t / 0.17) * ease((1 - t) / 0.2);
  const high = up ? (riseAt ? riseAt(a.z + travel * lead) : lerp(a.y, b.y, lead))
    : lerp(a.y, b.y, ease(t - (a.toeIn ? 0.20 : 0.32) * arc));
  // The way down has a riser at the heel. Put the heel just past it,
  // allowing the toe to project beyond the lip. Roll over the lip itself.
  const lip = lerp(+a.lip, +b.lip, progress);
  const ball = run - 0.072 - shape.heel * scale;
  const pivot = new Vec3(0, -shape.sole * scale, lerp(shape.toe * scale, ball, lip));
  // On the last landing there is no drop beyond the ball. Let the whole
  // sole touch down and push off from the toe over the level ground.
  const at = (m: Mark) => m.lip ? run / 2 : m.toeIn ? run / 2 + shape.toe * scale - ball : Math.min(0.105, run * 0.32);
  const ahead = a.z + travel * progress + lerp(at(a), at(b), progress);
  const point = new Vec3(origin.x + dir * (side ? -0.11 : 0.11),
    high + (up ? 0.035 : down ? 0.066 : 0.088) * arc ** 2, origin.z + dir * (ahead - z));
  const rotation = new Quat().setFromAxisAngle(right, pitch);
  if (dir < 0) rotation.premultiply(new Quat(0, 1, 0, 0));
  const target = point.clone().sub(pivot.clone().applyQuaternion(rotation));
  return { target, point, rotation, pivot, t };
}

/** Solve in the hips' frame after posing the torso and the carried load. */
export function runFlight(j: Joints, soles: FootShape[], clock: Stride) {
  const { s, y, dir, climb, descend } = clock;
  const origin = j.root.getWorldPosition(new Vec3());
  const scale = j.root.getWorldScale(new Vec3()).y;
  const press = Math.cos(2 * Math.PI * (s - 0.22));
  const reach = (j.P.thighL + j.P.shinL) * scale;
  const steps = soles.map((shape, i) => sole(clock, origin, i, shape, scale));
  const hips = j.hips.getWorldPosition(new Vec3());
  const neck = j.neck.getWorldPosition(new Vec3()).sub(hips);
  const pitch = (13 + 9 * climb - 4 * descend) * Math.PI / 180;
  const correction = pitch - Math.atan2(dir * neck.z, neck.y);
  j.spine.rotation.x += correction * 0.79;
  j.chest.rotation.x += correction * 0.49;
  j.neck.rotation.x -= correction * 0.86;
  j.head.rotation.x += 0.16 * descend - correction * 0.21;
  const h = y + reach * (1.005 + 0.027 * descend) + 0.02 - 0.026 * press;
  j.body.position.y += (h - hips.y) / scale;
  j.body.position.z += dir * (origin.z - hips.z) / scale;
  j.body.position.x += (0.024 * Math.cos((s - 0.25) * Math.PI) + dir * (origin.x - hips.x)) / scale;
  const sides = ['L', 'R'] as const;
  for (const [i, side] of sides.entries()) {
    const foot = steps[i];
    const d = j[`thigh${side}`].getWorldPosition(new Vec3()).sub(foot.target);
    const dy = Math.sqrt(Math.max(0, (0.989 * reach) ** 2 - d.x ** 2 - d.z ** 2));
    const extra = Math.max(0, d.y - dy);
    const lift = extra * ease(foot.t * 6) * ease((1 - foot.t) * 6);
    foot.target.y += lift;
    foot.point.y += lift;
    j.body.position.y -= (extra - lift) / scale;
  }
  const inverse = j.hips.getWorldQuaternion(new Quat()).invert();
  for (const [i, side] of sides.entries()) {
    const { target, rotation, pivot, point } = steps[i];
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    const pole = new Vec3(dir * (i ? -0.08 : 0.08), 0, dir).applyQuaternion(inverse);
    for (let pass = 0; pass < 3; pass++) {
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(target), pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(rotation));
      if (!clampAnkle(ankle.quaternion, i === 0, true)) break;
      ankle.getWorldQuaternion(rotation);
      target.copy(point).sub(pivot.clone().applyQuaternion(rotation));
    }
  }
}

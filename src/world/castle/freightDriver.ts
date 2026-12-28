// The drover keeps the lead in one fist even when the donkey stops. His
// other hand tests the leather keeper from the terret to the near shaft.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { cylinder, sphere } from '../../engine/api/shapes/index.ts';
import type { Donkey } from '../../entities/models/donkey';
import { fistAxisLocal, fistReach, hold, poseHand } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { groundHeight } from '../ground';
import type { Body } from './folk';
import { droverAt, type freightAt } from './freightRoute';
import { add } from './kit';
import type { CastleMats } from './mats';

const ease = (n: number) => smooth(clamp(n, 0, 1));
const UP = new Vec3(0, 1, 0);
const LEAD = 0.011, KEEPER = 0.013;
const V = () => new Vec3();

function segment(root: Node, m: CastleMats, r: number, leather = true) {
  const part = add(root, cylinder(r, r, 1, 7), leather ? m.leather : m.sack);
  const along = V();
  return {
    part,
    join(a: Vec3, b: Vec3) {
      part.position.copy(a).lerp(b, 0.5);
      part.scale.y = along.subVectors(b, a).length() + 0.002;
      part.quaternion.setFromUnitVectors(UP, along.normalize());
    },
  };
}

function rein(root: Node, m: CastleMats, donkey: Donkey, body: Body) {
  const spans = Array.from({ length: 8 }, () => segment(root, m, LEAD, false));
  const grip = segment(root, m, LEAD, false), end = segment(root, m, LEAD, false);
  grip.part.name = 'drover grip';
  spans[0].part.name = 'halter lead';
  const knot = add(root, sphere(0.018, 8, 5), m.sack);
  knot.name = 'halter knot';
  const finish = add(root, sphere(0.015, 8, 5), m.sack);
  const hand = body.hands.L;
  const axis = V(), wrist = V(), palm = V(), front = V(), back = V(), from = V(), to = V();
  return (t: number, stop: number, reverse: number) => {
    // Pick the axis across the forearm, not across the world. The rope can
    // follow his wrist around the corner without forcing it sideways.
    const { j } = body;
    j.elbowL.getWorldPosition(wrist).sub(j.handL.getWorldPosition(palm)).normalize();
    axis.set(-0.92 + 0.8 * stop + 1.04 * reverse, 0.37 + 0.55 * (stop + reverse), 0.12)
      .transformDirection(body.root.matrixWorld);
    axis.addScaledVector(wrist, -axis.dot(wrist)).normalize();
    hold(hand, axis, LEAD / body.root.scale.x, wrist);
    hand.vis.localToWorld(fistAxisLocal(hand, LEAD / body.root.scale.x, palm));
    root.worldToLocal(palm);
    front.copy(palm).addScaledVector(axis, 0.058);
    back.copy(palm).addScaledVector(axis, -0.058);
    grip.join(back, front);
    const head = donkey.bone('head');
    root.worldToLocal(head.localToWorld(knot.position.copy(donkey.lead)));
    from.copy(knot.position);
    const sag = clamp(0.23 - 0.2 * from.distanceTo(front), 0.035, 0.17);
    spans.forEach((span, k) => {
      const u = (k + 1) / spans.length;
      to.copy(knot.position).lerp(front, u);
      to.y -= 4 * u * (1 - u) * sag;
      span.join(from, to);
      from.copy(to);
    });
    finish.position.copy(back);
    finish.position.y -= 0.264;
    finish.position.x += Math.sin(4.7 * t) * (0.03 - 0.025 * stop);
    end.join(back, finish.position);
  };
}

function keeper(root: Node, m: CastleMats, donkey: Donkey, body: Body) {
  const top = segment(root, m, 0.009), bar = segment(root, m, KEEPER), low = segment(root, m, 0.009);
  bar.part.name = 'rolled keeper';
  const { j } = body, hand = body.hands.R;
  const axis = V(), up = V(), target = V(), off = V(), wrist = V(), a = V(), b = V(), at = V();
  const pole = new Vec3(-0.32, -1, -0.35);
  const digits = [...hand.f, hand.thumb].flatMap(f => f.j.map(bone => ({ bone, loose: new Quat() })));
  const idle = new Quat(), lower = new Quat(), upper = new Quat();
  const radius = KEEPER / body.root.scale.x;
  return (phase: number) => {
    const pose = (p: Vec3) => root.worldToLocal(donkey.bone('body').localToWorld(p));
    const live = Math.min(phase, 4.8 - phase);
    const reach = ease(live / 0.95), close = ease((live - 0.94) / 0.3);
    const pull = ease((live - 1.32) / 0.65) * (0.86 - 0.14 * Math.cos(phase * 7));
    const x = 0.332 + 0.041 * pull;
    pose(a.set(x, 0.14 + 0.029 * pull, 0.044));
    pose(b.set(x, 0.14 + 0.029 * pull, 0.196));
    bar.join(a, b);
    top.join(pose(at.copy(donkey.hook)), a);
    low.join(b, pose(at.set(0.312, -0.084, 0.12)));
    if (!reach) {
      poseHand(hand, 0.36, 0.085);
      return;
    }
    upper.copy(j.shoulderR.quaternion);
    lower.copy(j.elbowR.quaternion);
    bar.part.getWorldPosition(target);
    axis.set(0, 1, 0).transformDirection(bar.part.matrixWorld);
    up.set(0, 0.3, -1).transformDirection(body.root.matrixWorld);
    const rise = Math.sin(reach * Math.PI);
    target.y += 0.123 * rise;
    for (let k = 0; k < 3; k++) {
      fistReach(hand, axis, up, radius, off);
      j.chest.worldToLocal(wrist.copy(target).sub(off));
      reachArm(j.shoulderR, j.elbowR, j.P.upperL, j.P.foreL, wrist, pole, 1, 0.025);
      if (k < 2) j.elbowR.getWorldPosition(up).sub(j.handR.getWorldPosition(off)).normalize();
    }
    j.shoulderR.quaternion.slerp(upper, 1 - reach);
    j.elbowR.quaternion.slerp(lower, 1 - reach);
    if (close < 1) {
      poseHand(hand, 0.36 - 0.25 * reach, 0.085);
      for (const digit of digits) digit.loose.copy(digit.bone.quaternion);
    }
    hold(hand, axis, radius, up);
    hand.vis.quaternion.slerp(idle, 1 - reach);
    if (close < 1) for (const digit of digits) digit.bone.quaternion.slerp(digit.loose, 1 - close);
  };
}

/** One check when the donkey has drunk and another before setting out. */
export function freightDriver(root: Node, m: CastleMats, donkey: Donkey, body: Body) {
  const lead = rein(root, m, donkey, body), check = keeper(root, m, donkey, body);
  const left = V(), right = V(), eye = V();
  const velocity = { x: 0, z: 0 };
  const driver = body.root;
  driver.name = 'provisions drover';
  root.add(driver);
  return (t: number, dt: number, p: ReturnType<typeof freightAt>, fresh: boolean) => {
    const { x, z, yaw, stop, reverse } = droverAt(t, p);
    if (fresh) body.gait.place();
    const last = driver.position;
    velocity.x = fresh || !dt ? 0 : (x - last.x) / dt;
    velocity.z = fresh || !dt ? 0 : (z - last.z) / dt;
    driver.position.set(x, groundHeight(x, z), z);
    driver.rotation.y = yaw;
    const phase = t - (t < 200 ? 64 : 319);
    const busy = ease(Math.min(phase, 4.8 - phase) / 1.15);
    const inspect = stop > 0.5 && (busy > 0 || Math.sin(t * 0.42) > -0.32);
    const speed = Math.hypot(velocity.x, velocity.z);
    const look = inspect ? donkey.bone('head').getWorldPosition(eye) : null;
    if (busy) donkey.bone('body').localToWorld(eye.set(0.31, 0.12, 0.12));
    left.set(-0.02 + 0.202 * stop + 0.27 * reverse, 1.056 + 0.045 * stop, 0.3 - 0.065 * reverse);
    right.set(-0.264, 0.916 + Math.sin(t * 2.1) * 0.009, 0.019 + 0.045 * Math.sin(t * 4.6) * speed);
    body.pose(dt, t, { speed, goal: speed ? velocity : null, left, right, look, gripped: true,
      lean: 0.044 + busy * 0.094, turn: -0.078 * (1 - stop), glance: 0.085 * Math.sin(t * 0.7) });
    lead(t, stop, reverse);
    check(phase);
  };
}

// The drover keeps the lead in one fist even when the donkey stops. His
// other hand tests the leather keeper from the terret to the near shaft.
import { Node, Quat, Vec3, type Material, type SkinnedMesh } from '../../engine/api/index.ts';
import { cylinder, sphere } from '../../engine/api/shapes/index.ts';
import { jointAt, type Donkey } from '../../entities/models/donkey';
import { fistAxisLocal, fistReach, hold, poseHand } from '../../entities/models/hands';
import { closeOnStick } from '../../entities/models/stickGrip';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { groundHeight } from '../ground';
import type { Body } from './folk';
import { droverAt, type freightAt } from './freightRoute';
import { CART_TUGS as TUGS, keeperArc, keeperEnd, saddlePoint } from './freightStrap';
import { add } from './kit';
import { CASTLE_BOOT } from './limbwear';
import { beat, WATCHMAN } from './passWatch';
import type { CastleMats } from './mats';

const ease = (n: number) => smooth(clamp(n, 0, 1));
const UP = new Vec3(0, 1, 0);
export const LEAD_LENGTH = 1.29;
export const LEAD_RADIUS = 0.011;
const KEEPER = 0.013;
const V = () => new Vec3();

function segment(root: Node, material: Material, r: number) {
  const part = add(root, cylinder(r, r, 1, 7), material);
  const along = V();
  return {
    part,
    join(a: Vec3, b: Vec3, overlap = 0.002) {
      part.position.copy(a).lerp(b, 0.5);
      part.scale.y = along.subVectors(b, a).length() + overlap;
      part.quaternion.setFromUnitVectors(UP, along.normalize());
    },
  };
}

// The drover lets a little more through his fist when the donkey lowers
// its head. Find a hanging arc of that length, using the same eight links
// as the visible rope. The remainder dangles on his side of the fist.
function leadSag(from: Vec3, to: Vec3, links: number) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const span = Math.hypot(dx, dy, dz);
  const more = span - 0.625;
  const length = 0.665 + (more + Math.hypot(more, 0.07)) / 2;
  const horizontal = (dx * dx + dz * dz) / (links * links);
  // Let the first span fall clear of the chin ring before the line climbs
  // to his fist. Leave a hand's width behind his grip even on a tight turn.
  const fall = 0.95 * Math.hypot(dx, dz);
  const drop = (dy + fall) / (4 * (1 - 1 / links));
  let lo = 0, hi = Math.max(length / 2, drop);
  for (let i = 0; i < 11; i++) {
    const sag = (lo + hi) / 2;
    let arc = 0;
    for (let k = 0; k < links; k++) {
      const rise = (dy - 4 * sag * (1 - (2 * k + 1) / links)) / links;
      arc += Math.sqrt(horizontal + rise * rise);
    }
    if (arc < length || (sag < drop && arc < 1.01)) lo = sag;
    else hi = sag;
  }
  return (lo + hi) / 2;
}

/** The village and castle use the same lead through the fist, with a stopper on the slack end. */
export function droverLead(root: Node, material: Material, donkey: Donkey, body: Body, side: 'L' | 'R') {
  const spans = Array.from({ length: 8 }, () => segment(root, material, LEAD_RADIUS));
  const grip = segment(root, material, LEAD_RADIUS), end = segment(root, material, LEAD_RADIUS);
  grip.part.name = 'drover grip';
  for (const { part } of spans) part.name = 'halter lead';
  end.part.name = 'lead end';
  const knot = add(root, sphere(0.018, 8, 5), material);
  knot.name = 'halter knot';
  const finish = add(root, sphere(0.015, 8, 5), material);
  finish.name = 'lead stopper';
  const hand = body.hands[side];
  const { j } = body, elbow = side === 'R' ? j.elbowR : j.elbowL, joint = side === 'R' ? j.handR : j.handL;
  const axis = V(), wrist = V(), palm = V(), front = V(), back = V(), from = V(), to = V();
  return (t: number, stop: number, paper: number) => {
    // Pick the axis across the forearm, not across the world. The rope can
    // follow his wrist around the corner without forcing it sideways.
    elbow.getWorldPosition(wrist).sub(joint.getWorldPosition(palm)).normalize();
    if (side === 'R') axis.set(-0.84, 0.52, -0.16);
    else axis.set(-0.92 + 0.8 * stop + 0.46 * paper, 0.37 + 0.55 * stop, 0.12);
    axis.transformDirection(body.root.matrixWorld);
    axis.addScaledVector(wrist, -axis.dot(wrist)).normalize();
    hold(hand, axis, LEAD_RADIUS / body.root.scale.x, wrist);
    if (side === 'R') closeOnStick(hand, LEAD_RADIUS / body.root.scale.x, 0);
    hand.vis.localToWorld(fistAxisLocal(hand, LEAD_RADIUS / body.root.scale.x, palm));
    root.worldToLocal(palm);
    front.copy(palm).addScaledVector(axis, 0.058);
    back.copy(palm).addScaledVector(axis, -0.058);
    grip.join(back, front);
    const head = donkey.bone('head');
    root.worldToLocal(head.localToWorld(knot.position.copy(donkey.lead)));
    from.copy(knot.position);
    const sag = leadSag(from, front, spans.length);
    let slack = LEAD_LENGTH - 0.116;
    spans.forEach((span, k) => {
      const u = (k + 1) / spans.length;
      to.copy(knot.position).lerp(front, u);
      to.y -= 4 * u * (1 - u) * sag;
      slack -= from.distanceTo(to);
      span.join(from, to);
      from.copy(to);
    });
    const swing = Math.sin(4.7 * t) * (0.1 - 0.085 * stop);
    finish.position.set(Math.sin(swing), -Math.cos(swing), 0).multiplyScalar(slack).add(back);
    end.join(back, finish.position);
  };
}

// Both straps take their length from a full pull. The top bows back
// behind his knuckles and the bottom drapes ahead of the shaft.
function strap(root: Node, m: CastleMats, donkey: Donkey, front: boolean) {
  const origin = new Vec3(...jointAt('body'));
  const bind = front ? new Vec3(TUGS.x, TUGS.y + 0.032, TUGS.z) : donkey.hook.clone().add(origin);
  const mesh = donkey.root.getObjectByName(front ? 'donkey leather' : 'donkey steel') as SkinnedMesh;
  const anchor = saddlePoint(mesh, bind);
  const full = keeperEnd(V(), front, 1).add(origin);
  // His last few millimetres go into taking up the shoulder's movement.
  const shape = keeperArc(bind.distanceTo(full) + 0.006);
  const links = Array.from({ length: 4 }, () => segment(root, m.leather, 0.009));
  for (const { part } of links) part.name = front ? 'keeper to tug' : 'keeper to ring';
  const way = V(), tip = V();
  return (bar: Vec3) => {
    if (front) way.set(0.85, 0, 0.8);
    else way.set(0, -0.2, -1);
    way.transformDirection(donkey.bone('body').matrixWorld);
    const points = shape(bar, root.worldToLocal(anchor(tip)), way);
    for (let i = 0; i < links.length; i++) links[i].join(points[i], points[i + 1], 0.005);
  };
}

function keeper(root: Node, m: CastleMats, donkey: Donkey, body: Body) {
  const top = strap(root, m, donkey, false), low = strap(root, m, donkey, true);
  const bar = segment(root, m.leather, KEEPER);
  bar.part.name = 'rolled keeper';
  const { j } = body, hand = body.hands.R;
  const axis = V(), up = V(), target = V(), off = V(), wrist = V(), a = V(), b = V();
  const pole = new Vec3(-0.32, -1, -0.35);
  const digits = [...hand.f, hand.thumb].flatMap(f => f.j.map(bone => ({ bone, loose: new Quat() })));
  const idle = new Quat(), lower = new Quat(), upper = new Quat();
  const radius = KEEPER / body.root.scale.x;
  return (phase: number) => {
    const pose = (p: Vec3) => root.worldToLocal(donkey.bone('body').localToWorld(p));
    const live = Math.min(phase, 4.8 - phase);
    const reach = ease(live / 0.95), close = ease((live - 0.94) / 0.3);
    const pull = ease((live - 1.32) / 0.65) * (0.86 - 0.14 * Math.cos(phase * 7));
    pose(keeperEnd(a, false, pull));
    pose(keeperEnd(b, true, pull));
    bar.join(a, b);
    top(a);
    low(b);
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
  const lead = droverLead(root, m.sack, donkey, body, 'L'), check = keeper(root, m, donkey, body);
  const left = V(), right = V(), eye = V(), sole = V();
  const boots = [body.j.ankleL, body.j.ankleR];
  const ends = [-CASTLE_BOOT.heel, CASTLE_BOOT.toe];
  const velocity = { x: 0, z: 0 };
  const driver = body.root;
  driver.name = 'provisions drover';
  root.add(driver);
  return (t: number, dt: number, p: ReturnType<typeof freightAt>, fresh: boolean) => {
    const { x, z, yaw, stop, paper, explain } = droverAt(t, p);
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
    const point = beat(t, -18.6, -15.5, 0.82);
    const reply = beat(t, -15.45, -13.85);
    const checkBack = beat(t, -9.3, -6.4) + beat(t, 15.6, 18.8) + beat(t, 27, 30)
      + beat(t, 43.7, 46.1) + beat(t, 332.9, 335.4) + beat(t, 356, 359.8) + beat(t, 387, 390);
    const admire = beat(t, 2.1, 5.6) + beat(t, 10, 13.2) + beat(t, 31.6, 34.5)
      + beat(t, 368.2, 371.6) + beat(t, 377.7, 381.3);
    let look = paper ? eye.set(-22.17, driver.position.y + 1.58, -27.18) : inspect ? donkey.bone('head').getWorldPosition(eye) : null;
    if (explain) look = eye.set(WATCHMAN.x, 1.62 - 0.46 * point, WATCHMAN.z + 2.6 * point);
    if (busy) donkey.bone('body').localToWorld(eye.set(0.31, 0.12, 0.12));
    // Keep the free end ahead of the swinging knee. Take the line towards
    // the donkey on the outside of a turn so it clears the drover's coat.
    const forward = 1 - stop;
    const turn = ease(p.curve * 1.35);
    left.set(-0.02 + 0.202 * stop + 0.123 * paper - 0.181 * turn,
      1.056 + 0.045 * stop + 0.135 * forward, 0.3 - 0.223 * paper + 0.108 * forward - 0.07 * turn);
    const satchel = ease((58 - t) / 3) + ease((t - 309) / 3);
    right.set(-0.264 - 0.076 * satchel, 0.916 + Math.sin(t * 2.1) * 0.009, 0.019 + 0.045 * Math.sin(t * 4.6) * speed);
    const drink = beat(t, 52, 61, 1.65) + beat(t, 157, 166, 1.65);
    // Pay out the lead from the palm as the muzzle reaches to the far side.
    left.x += 0.19 * explain + 0.123 * drink * paper;
    left.z += 0.12 * drink * (1 - paper);
    left.z -= 0.17 * explain;
    right.x -= point * 0.28 - reply * 0.11;
    right.y += point * 0.36 + reply * 0.27;
    right.z += point * 0.09 + reply * 0.36;
    body.pose(dt, t, { speed, goal: speed ? velocity : null, left, right, look, gripped: true,
      lean: 0.044 + busy * 0.094, turn: -0.078 * (1 - stop) - 0.38 * checkBack + 0.16 * admire - 0.19 * point,
      nod: 0.14 * checkBack - 0.2 * admire + 0.09 * beat(t, -13.6, -12.7, 0.4),
      glance: 0.052 * Math.sin(t * 0.7) - 0.96 * checkBack + 0.58 * admire });
    // When the next foot lands downhill the eased leg can still be
    // settling as his other heel rises. Let his weight follow it down.
    // The last heel still settles after the cart stops at the gate.
    let floor = Infinity;
    for (const ankle of boots) {
      for (const end of ends) {
        ankle.localToWorld(sole.set(0, -CASTLE_BOOT.sole, end));
        floor = Math.min(floor, sole.y - groundHeight(sole.x, sole.z));
      }
    }
    body.j.body.position.y -= (Math.max(0, floor - 0.007) + Math.min(0, floor)) / driver.scale.y;
    lead(t, stop, paper);
    check(phase);
    if (point || reply) {
      const hand = body.hands.R;
      poseHand(hand, 0.36 - 0.22 * reply + 0.08 * point, 0.085);
      for (const bone of hand.f[0].j) bone.rotation.x *= 1 - point;
    }
  };
}

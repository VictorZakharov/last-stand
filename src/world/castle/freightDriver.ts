// The merchant belays the lead before using both hands for the waybill.
import { timedPose } from '../../audio/heroMouth';
import { Node, Quat, Vec3, type SkinnedMesh } from '../../engine/api/index.ts';
import { cylinder, sphere, torus } from '../../engine/api/shapes/index.ts';
import { jointAt, type Donkey } from '../../entities/models/donkey';
import { FACES, faceY, mouthY } from './folkFace';
import { beginFaceSpeech } from './folkSpeech';
import { fistAxisLocal, fistReach, hold, poseHand } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { wholeGeometryOf } from '../../entities/models/wholeGeometry';
import { clamp, smooth } from '../../util';
import { groundHeight } from '../ground';
import type { EscortThanks } from './bayQueue';
import type { Body, Doing } from './folk';
import { hitchAt, hitchPin, leadGuard } from './freightHitch';
import { roadGaze } from './freightLook';
import { droverAt, type freightAt } from './freightRoute';
import { CART_TUGS as TUGS, keeperArc, keeperEnd, saddlePoint } from './freightStrap';
import { add } from './kit';
import { CASTLE_BOOT } from './limbwear';
import { beat, WATCHMAN } from './passWatch';
import type { CastleMats } from './mats';

const ease = (n: number) => smooth(clamp(n, 0, 1));
const UP = new Vec3(0, 1, 0);
export const LEAD_LENGTH = 1.32;
const LEAD = 0.011, KEEPER = 0.013;
const V = () => new Vec3();

function segment(root: Node, m: CastleMats, r: number, leather = true) {
  const part = add(root, cylinder(r, r, 1, 7), leather ? m.leather : m.sack);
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
function leadSag(from: Vec3, to: Vec3, links: number, tied: number) {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const span = Math.hypot(dx, dy, dz);
  const more = span - 0.625;
  const loose = 0.665 + (more + Math.hypot(more, 0.07)) / 2;
  const length = loose + (Math.max(1.028, span + 0.004) - loose) * tied;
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

function rein(root: Node, m: CastleMats, donkey: Donkey, body: Body, bed: Node) {
  const spans = Array.from({ length: 8 }, () => segment(root, m, LEAD, false));
  const grip = segment(root, m, LEAD, false), end = segment(root, m, LEAD, false);
  grip.part.name = 'drover grip';
  for (const { part } of spans) part.name = 'halter lead';
  end.part.name = 'lead end';
  const knot = add(root, sphere(0.018, 8, 5), m.sack);
  knot.name = 'halter knot';
  const finish = add(root, sphere(0.015, 8, 5), m.sack);
  finish.name = 'lead stopper';
  const hand = body.hands.L;
  const axis = V(), wrist = V(), palm = V(), front = V(), back = V(), from = V(), to = V();
  const pin = hitchPin(bed, m);
  const guard = leadGuard(root, body.root);
  const loop = add(root, torus(0.046, 0.009, 7, 20).rotateX(Math.PI / 2), m.sack);
  loop.name = 'hitch loop';
  const splice = add(root, sphere(0.016, 9, 6), m.leather);
  const target = V(), up = V(), off = V(), angle = V(), pole = new Vec3(0.55, -1, -0.45);
  const upper = new Quat(), lower = new Quat(), idle = new Quat();
  const digits = [...hand.f, hand.thumb].flatMap(f => f.j.map(bone => ({ bone, loose: new Quat() })));
  const radius = LEAD / body.root.scale.x;
  return (t: number, stop: number, paper: number, pose: ReturnType<typeof hitchAt>) => {
    const { reach, seat, tug, release } = pose;
    pin(target);
    // Pick the axis across the forearm, not across the world. The rope can
    // follow his wrist around the corner without forcing it sideways.
    const { j } = body;
    j.elbowL.getWorldPosition(wrist).sub(j.handL.getWorldPosition(palm)).normalize();
    axis.set(-0.92 + 0.8 * stop + 0.46 * paper, 0.37 + 0.55 * stop, 0.12)
      .transformDirection(body.root.matrixWorld);
    axis.addScaledVector(wrist, -axis.dot(wrist)).normalize();
    if (reach < 1) {
      hold(hand, axis, radius, wrist);
      hand.vis.localToWorld(fistAxisLocal(hand, radius, palm));
    }
    if (reach) {
      // Pass over the knob first, then pull the standing part towards his hip.
      axis.lerp(angle.set(0.03 + 0.22 * tug, 1, -0.19 * tug).normalize(), reach).normalize();
      target.x -= 0.046 + 0.014 * seat + 0.006 * tug;
      target.y += 0.134 * (1 - seat);
      target.addScaledVector(axis, -0.058);
      if (reach === 1) palm.copy(target);
      else palm.lerp(target, reach);
      if (release < 1) {
        upper.copy(j.shoulderL.quaternion);
        lower.copy(j.elbowL.quaternion);
        up.copy(wrist);
        for (let i = 0; i < 4; i++) {
          fistReach(hand, axis, up, radius, off);
          j.chest.worldToLocal(wrist.copy(palm).sub(off));
          reachArm(j.shoulderL, j.elbowL, j.P.upperL, j.P.foreL, wrist, pole, 1, 0.025);
          j.elbowL.getWorldPosition(up).sub(j.handL.getWorldPosition(off)).normalize();
        }
        j.shoulderL.quaternion.slerp(upper, release);
        j.elbowL.quaternion.slerp(lower, release);
        if (release) {
          poseHand(hand, 0.16 + 0.19 * release, 0.085);
          for (const digit of digits) digit.loose.copy(digit.bone.quaternion);
        }
        hold(hand, axis, radius, up);
        hand.vis.quaternion.slerp(idle, release);
        for (const digit of digits) digit.bone.quaternion.slerp(digit.loose, ease(release * 3));
        if (seat < 1) hand.vis.localToWorld(fistAxisLocal(hand, radius, palm));
      } else {
        hand.vis.quaternion.identity();
        poseHand(hand, 0.35, 0.085);
      }
    }
    root.worldToLocal(palm);
    front.copy(palm).addScaledVector(axis, 0.058);
    back.copy(palm).addScaledVector(axis, -0.058);
    grip.join(back, front);
    splice.position.copy(front);
    loop.rotation.z = (1 - reach) * 1.32;
    loop.position.set(0.046, 0, 0).applyQuaternion(loop.quaternion).add(front);
    const head = donkey.bone('head');
    root.worldToLocal(head.localToWorld(knot.position.copy(donkey.lead)));
    from.copy(knot.position);
    const sag = leadSag(from, front, spans.length, reach);
    const carrying = guard.ready(1 - release, stop);
    let slack = LEAD_LENGTH - 0.116;
    spans.forEach((span, k) => {
      const u = (k + 1) / spans.length;
      to.copy(knot.position).lerp(front, u);
      to.y -= 4 * u * (1 - u) * sag;
      if (carrying && u < 1) guard.guide(to);
      slack -= from.distanceTo(to);
      span.join(from, to);
      from.copy(to);
    });
    const swing = Math.sin(4.7 * t) * (0.1 - 0.085 * stop) * (1 - reach) + 0.14 * reach * (1 - seat);
    finish.position.set(Math.sin(swing), -Math.cos(swing), 0).multiplyScalar(slack).add(back);
    if (carrying) guard.tail(back, finish.position, slack);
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
  const links = Array.from({ length: 4 }, () => segment(root, m, 0.009));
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
  const bar = segment(root, m, KEEPER);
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

// "Thank you, my friend." He takes a breath before explaining the discount.
// The same painted seam and vowel poses as the heroes' emotes. The break
// between the takes stays silent, even on a skip or a repeated frame.
const words = timedPose([0.32, 0.07,
  '0x 12s 20A 32s 41u 54m 62i 71f 83E 97s 110x 161x 169O 181s 193o 201a 218s 232u 245m 258E 274s ' +
  '285i 301u 317f 329i 341f 353I 365m 381e 400s 417E 432s 448O 461f 477m 490A 509u 527O 541s 552x']);
const shouts = {
  bandits: timedPose([0.55, 0, '0m 8A 27s 33i 43s 61x']),
  archers: timedPose([0.55, 0, '0x 9A 26s 34e 54s 69x']),
  please: timedPose([0.42, 0, '0x 7m 14I 32s 43E 53s 65m 72O 86f 94u 108s 119x']),
  hold: timedPose([0.48, 0, '0x 9i 17u 25O 39s 47O 59s 68m 75u 81s 93A 110e 124x']),
  lost: timedPose([0.54, 0, '0x 6s 15O 37u 51x 244x 251u 258E 264f 272A 287s 298E 306f 313i 321s 337x']),
};

// The question to Odo, introduction, warning, request and the call to the
// donkey. Rest through Odo's answers. Times follow the dispatch recordings.
const request = timedPose([0.35, 0.13,
  '0x 355x 360s 367O 379s 387i 394s 401e 407f 415E 424s 435u 447s 453O 464m 472i 483a 492m 504A 516u 529x 559x 566O 582u 608x ' +
  '655x 665a 673m 682O 691u 700e 726x 801x 808s 817o 829s 841E 852s 864a 875m 887A 900u 912f 923a 933i 943O 960e 981x ' +
  '1036x 1044m 1053A 1063i 1073s 1087u 1097s 1111A 1123s 1133u 1142a 1154e 1169s 1179a 1193s 1207m 1219i 1230O 1241s 1253o 1265m 1275I 1293e 1317x ' +
  '1373x 1381u 1391i 1400u 1408s 1420I 1431a 1442s 1455A 1469f 1480i 1491u 1501s 1513A 1531s 1544e 1569x ' +
  '1983x 1992a 2000m 2012o 2028E 2056x 2115x 2123i 2134s 2147i 2158A 2173u 2190x']);

function thankSpeaker(body: Body) {
  let speech: ReturnType<typeof beginFaceSpeech> | undefined;
  function stop() {
    speech?.stop();
    speech = undefined;
  }
  return (cue?: EscortThanks) => {
    if (!cue || !body.head) {
      if (speech) stop();
      return;
    }
    if (!speech) {
      const shape = FACES.rowan;
      speech = beginFaceSpeech(body.head, (x, y, z) => {
        const h = faceY(y, shape, x, z);
        return 114 - (114 - h) / shape.long - mouthY(Math.abs(x) / (shape.mouthW ?? 1));
      }, wholeGeometryOf);
      speech.interior.name = 'Rowan speaking';
      cue.stop = stop;
    }
    const s = cue.elapsed, pose = (cue.alarm ? shouts[cue.alarm] : cue.opening ? request : words)(s, 0.61);
    if (cue.alarm) {
      const grief = cue.alarm === 'lost' ? beat(s, 0.57, 3.65, 0.53) : 0;
      speech.pose(14 * pose.open, pose.round, beat(s, 0.53, 0.76, 0.1),
        0.43 * beat(s, 0, 1.2, 0.23) - 0.24 * grief, 0);
      return;
    }
    const blink = (cue.opening ? [2.1, 6.1, 9.76, 13.4, 18.2, 20.97] : [2.04, 3.76])
      .reduce((v, at) => v + beat(s, at, at + 0.19, 0.085), 0);
    const smile = cue.opening ? 0.25 * beat(s, 2.6, 8.53) + 0.21 * beat(s, 16.45, 22.4) : 0.31 * beat(s, 0, 5.83);
    const brow = cue.opening ? 0.22 * beat(s, 13.61, 16.03) : 0.12 * beat(s, 0.38, 2.32);
    speech.pose(12 * pose.open, pose.round, blink, pose.brow + brow, 0.32 * pose.smile + smile);
  };
}

/** One check when the donkey has drunk and another before setting out. */
export function freightDriver(root: Node, m: CastleMats, donkey: Donkey, body: Body, bed: Node,
  conversation?: (dt: number, doing: Doing) => void) {
  const lead = rein(root, m, donkey, body, bed), check = keeper(root, m, donkey, body);
  const left = V(), right = V(), eye = V(), sole = V();
  const boots = [body.j.ankleL, body.j.ankleR];
  const ends = [-CASTLE_BOOT.heel, CASTLE_BOOT.toe];
  const velocity = { x: 0, z: 0 };
  const driver = body.root;
  driver.name = 'provisions drover';
  root.add(driver);
  const gaze = roadGaze();
  const speak = thankSpeaker(body);
  let thanking = false;
  return (t: number, dt: number, p: ReturnType<typeof freightAt>, fresh: boolean,
    roadTime?: number, waitFor?: { x: number; z: number } | null, thanks?: EscortThanks) => {
    const elapsed = roadTime ?? t;
    const { x, z, yaw, stop, paper, explain, rest } = droverAt(t, p);
    // Follow the moving halter during "Easy now", even over the town sill.
    const listener = thanks?.toLead
      ? root.worldToLocal(donkey.bone('head').localToWorld(sole.copy(donkey.lead)))
      : thanks?.hero ?? waitFor;
    const glance = roadTime === undefined && waitFor === undefined && !thanks && !thanking ? null
      : gaze(elapsed, dt, fresh, x, z, yaw, listener);
    const road = roadTime !== undefined || glance?.hold ? glance : null;
    thanking = !!thanks || (thanking && !!road?.hold);
    speak(thanks);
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
    right.set(-0.264 - 0.076 * satchel, 0.916 + Math.sin(elapsed * 2.1) * 0.009, 0.019 + 0.045 * Math.sin(elapsed * 4.6) * speed);
    const hitch = hitchAt(t);
    if (hitch.reach && hitch.release < 1) look = eye.set(-21.19, driver.position.y + 1.03, -28.245);
    // Follow the writing from the moment the clerk presents it. Keep
    // looking down until the receipt starts back towards the belt.
    if (t > 305.6 && t < 314.6) look = eye.set(-21.8, driver.position.y + 1.095, -27.66);
    left.x += 0.19 * explain;
    left.z -= 0.17 * explain;
    if (hitch.release) left.lerp(sole.set(0.276, 0.922, 0.071), hitch.release);
    // With both hands free, let the thumbs fall outside the coat
    // as his weight moves from one leg to the other.
    left.x += 0.03 * rest;
    right.x -= 0.05 * rest;
    right.x -= point * 0.28 - reply * 0.11;
    right.y += point * 0.36 + reply * 0.27;
    right.z += point * 0.09 + reply * 0.36;
    if (road) {
      const angle = yaw + road.angle;
      const target = sole.set(x + 6 * Math.sin(angle), driver.position.y + 1.62, z + 6 * Math.cos(angle));
      if (roadTime === undefined) {
        if (!look) look = eye.set(x + 6 * Math.sin(yaw), driver.position.y + 1.62, z + 6 * Math.cos(yaw));
        look.lerp(target, road.hold);
      } else {
        // At dispatch the road is drawn beside the village. The cue and
        // axle are road-local, but the neck aims from a world-space head.
        look = root.localToWorld(eye.copy(target));
      }
      // Let the line come back with his shoulder. The hand remains in
      // front of the chest and the outside elbow follows the turn.
      left.z -= 0.12 * Math.max(0, road.turn);
      right.z += 0.10 * road.turn;
    }
    // A smaller version of the gate reply: offer the free hand low,
    // clear of the standing part of the line, then let it settle.
    const s = thanks?.elapsed ?? 0;
    const alarm = thanks?.alarm;
    const flinch = alarm ? beat(s, 0, 1.26, 0.28) : 0;
    const offer = alarm ? 0.66 * flinch : thanks?.opening ? 0.74 * beat(s, 4.04, 6.05, 0.66) + beat(s, 13.65, 15.9, 0.71)
      : beat(s, 2.75, 4.58, 0.71);
    const nod = alarm ? -0.098 * flinch + (alarm === 'lost' ? 0.34 * beat(s, 0.56, 4.7, 1.03) : 0)
      : thanks?.opening ? 0.12 * beat(s, 6.51, 7.39, 0.42) + 0.09 * beat(s, 12.11, 13.36)
      + 0.12 * beat(s, 18.68, 19.55, 0.4) + 0.32 * beat(s, 20.1, 22.37, 0.7)
      : 0.14 * beat(s, 0.02, 1.02, 0.43) + 0.091 * beat(s, 3.16, 4.29, 0.48);
    right.x += 0.056 * offer;
    right.y += 0.175 * offer;
    right.z += 0.19 * offer;
    const doing: Doing = { speed, goal: speed ? velocity : null, left, right, look, gripped: true,
      lean: 0.044 + busy * 0.094 - 0.035 * (road?.hold ?? 0) + 0.035 * offer, roll: road ? -0.045 * road.hold * road.turn : 0,
      turn: road?.turn ?? (-0.078 * (1 - stop) - 0.38 * checkBack + 0.16 * admire - 0.19 * point),
      nod: nod + (road?.nod ?? (0.14 * checkBack - 0.2 * admire + 0.09 * beat(t, -13.6, -12.7, 0.4))),
      glance: road?.glance ?? (0.052 * Math.sin(elapsed * 0.7) - 0.96 * checkBack + 0.58 * admire) };
    conversation?.(dt, doing);
    body.pose(dt, elapsed, doing);
    // When the next foot lands downhill the eased leg can still be
    // settling as his other heel rises. Let his weight follow it down.
    if (speed > 0) {
      let floor = Infinity;
      for (const ankle of boots) {
        for (const end of ends) {
          ankle.localToWorld(sole.set(0, -CASTLE_BOOT.sole, end));
          floor = Math.min(floor, sole.y - groundHeight(sole.x, sole.z));
        }
      }
      body.j.body.position.y -= (Math.max(0, floor - 0.007) + Math.min(0, floor)) / driver.scale.y;
    }
    lead(elapsed, stop, paper, hitch);
    check(phase);
    if (point || reply || offer) {
      const hand = body.hands.R;
      poseHand(hand, 0.36 - 0.22 * (reply + offer) + 0.08 * point, 0.085);
      for (const bone of hand.f[0].j) bone.rotation.x *= 1 - point;
    }
  };
}

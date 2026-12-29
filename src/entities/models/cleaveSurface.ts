// Two passes in the Warrior rig. Let the elbow take up reach before
// fitting the arm. Check the *fitted* prop again after wrist limits.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import type { CleaveBeat } from '../../combat/cleaveMotion';
import { closest, level, partsOf, type CutBody } from '../../combat/cleaveProfile';
import { clamp, smooth } from '../../util';
import { clampWrist, GRIPPED_FLEXION, shoulderExcess } from './anatomy';
import { armLoad, payloadOf, Yield, type ArmLoad } from './armLoad';
import { nearestLink, type Link } from './cleaveBody';
import type { Joints } from './rig';
import type { CutGrip } from './cleavePose';

const wrist = new Vec3(), tip = new Vec3(), direction = new Vec3();
const point = new Vec3(), normal = new Vec3(), socket = new Vec3(), axis = new Vec3();
const a = new Vec3(), b = new Vec3(), aim = new Vec3();
const axes = [new Vec3(1, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, 1)];
const gradient = new Vec3(), base = new Quat(), delta = new Quat();
const local = new Quat(), rotation = new Quat(), trial = new Quat();

/** Shorten the reach gradually over the approach. The authored
 *  lateral motion still controls where the point leaves the body. */
export function drawIn(j: Joints, hand: CutGrip, name: string, bodies: CutBody[]) {
  const axe = name === 'Axe';
  if (!bodies.length || (!axe && name !== 'Sword')) return;
  const length = axe ? 0.61 : 1.12;
  const chest = j.chest;
  chest.localToWorld(wrist.copy(hand.at));
  chest.localToWorld(tip.copy(hand.at).addScaledVector(hand.dir, length));
  j.root.getWorldPosition(socket);
  aim.set(0, 0, 0);
  let draw = 0, total = 0;
  for (const foe of bodies) {
    direction.set(foe.x - socket.x, 0, foe.z - socket.z).normalize();
    const dx = tip.x - foe.x, dz = tip.z - foe.z;
    const depth = dx * direction.x + dz * direction.z;
    const across = Math.hypot(dx * direction.z - dz * direction.x, tip.y - level(foe, tip.y));
    const width = foe.r + 0.025 - 0.047 * smooth(clamp((foe.r - 0.4) / 0.15, 0, 1));
    if (depth < -width || across > width + 0.54) continue;
    const weight = 1 - smooth(clamp((across - width * 0.55) / (0.45 * width + 0.54), 0, 1));
    // At close range a shorter prop needs room for the elbow to
    // fold. Do not shorten the opening reach across a gap.
    const room = axe ? smooth(clamp((1.12 + foe.r - Math.hypot(foe.x - socket.x, foe.z - socket.z)) / 0.52, 0, 1)) : 1;
    const pull = Math.min(0.43, depth + width) * weight * room;
    // In a crowd two constraints can trade places in a single step.
    // Blend their offsets instead of jumping to the new deepest one.
    draw = Math.max(draw, pull);
    total += pull * pull;
    aim.addScaledVector(direction, pull * pull);
  }
  if (!draw) return;
  chest.worldToLocal(wrist.addScaledVector(aim, -draw / total));
  wrist.z = Math.max(Math.min(0.15, hand.at.z), wrist.z);
  hand.at.copy(wrist);
}

// The collision normal can point beyond the reachable shoulder arc.
// Slide the correction along the limit, leaving the wrist and grip intact.
function project(q: Quat, left: boolean, limit: number) {
  for (let j = 0; j < 4; j++) {
    const over = shoulderExcess(q, left) - limit;
    if (over <= 0.01) return;
    const slope = (axis: Vec3) => {
      const sample = (k: number) => shoulderExcess(trial.copy(rotation.setFromAxisAngle(axis, k)).multiply(q), left);
      return (sample(0.001) - sample(-0.001)) / 0.002;
    };
    gradient.set(slope(axes[0]), slope(axes[1]), slope(axes[2]));
    const rate = gradient.length();
    if (rate < 0.1) break;
    q.premultiply(rotation.setFromAxisAngle(gradient.normalize(), -Math.min(0.2, (over + 0.15) / rate)));
  }
}

// Use both degrees of freedom. Near a straight reach the surface
// normal can pass through the shoulder. Turning the whole arm then
// does almost nothing, while a small movement at the elbow clears it.
const bendAxis = new Vec3(), fore = new Vec3(), force = new Vec3();
const bend = new Vec3(-1, 0, 0);
let flex = 0, change = 0, turn = 0;
function lever(shoulder: Node, elbow: Node) {
  elbow.getWorldPosition(hinge);
  bendAxis.copy(bend).applyQuaternion(shoulder.getWorldQuaternion(rotation));
  fore.set(0, -1, 0).applyQuaternion(elbow.quaternion);
  flex = Math.atan2(fore.z, -fore.y);
}

function correction(distance: number, supported: boolean) {
  direction.subVectors(point, socket);
  axis.crossVectors(direction, normal);
  fore.subVectors(point, hinge);
  const moment = force.crossVectors(fore, normal).dot(bendAxis);
  const rate = axis.lengthSq();
  // Project on the hinge, then give the shoulder the residual.
  const wanted = moment * distance / (rate + moment * moment + 0.001);
  const max = supported ? 0.06 : 0.1;
  change = clamp(wanted, Math.min(0, Math.max(-max, 0.07 - flex)), Math.max(0, Math.min(max, 2.56 - flex)));
  turn = Math.min(supported ? 0.068 : 0.11, Math.max(0, distance - change * moment) / Math.max(0.08, Math.sqrt(rate)));
  aim.copy(axis).normalize().applyQuaternion(local);
}
function apply(shoulder: Node, elbow: Node, left: boolean, limit: number) {
  if (aim.lengthSq() > 0.5) shoulder.quaternion.premultiply(rotation.setFromAxisAngle(aim, turn)).normalize();
  elbow.quaternion.premultiply(rotation.setFromAxisAngle(bend, change)).normalize();
  project(shoulder.quaternion, left, limit);
}

const identity = new Quat();
const sharedGrip = (name: string) => name === 'Maul' || name === 'Greataxe' || name === 'Greatsword';
// Keep the muscle state on the shoulder, across cuts and handoffs.
// Read the actual fitted chain. The next pose starts with that load.
interface Arm {
  lift: Yield;
  bend: Yield;
  load: ArmLoad;
  time: number;
  name: string;
}
const arms = new WeakMap<Node, Arm>();
const hinge = new Vec3(), weight = new Vec3(), up = new Vec3();

// With the contact point fixed, take the load through the stance.
// Lowering the upper hand alone would rotate a long handle out of the
// supporting fist. Move the pelvis before the legs fit their plants.
export function braceLoad(j: Joints, time: number, pair: boolean) {
  const held = (node: Node) => {
    const arm = arms.get(node);
    return arm && time >= arm.time && time - arm.time < 0.08 ? arm.lift.angle : 0;
  };
  j.body.position.y -= 0.026 * (held(j.shoulderR) + (pair ? held(j.shoulderL) : 0));
}

export function weigh(j: Joints, hand: CutGrip, name: string, time: number, left = false) {
  const arm = arms.get(left ? j.shoulderL : j.shoulderR);
  if (!arm || arm.name !== name || time - arm.time > 0.08 || time < arm.time) return;
  // Gravity is vertical in the world, even when the ribs are rolled.
  j.chest.getWorldQuaternion(local).invert();
  up.set(0, 1, 0).applyQuaternion(local);
  const lift = arm.lift.angle;
  hand.at.addScaledVector(up, -0.16 * lift);
  hand.at.z -= Math.max(0, hand.at.z - 0.21) * 0.24 * lift;
  hand.dir.addScaledVector(up, -0.44 * arm.bend.angle).normalize();
}

function weighPose(j: Joints, mesh: Node, left: boolean, time: number, dt: number) {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const supported = sharedGrip(mesh.name);
  const spec = payloadOf(mesh.name);
  shoulder.getWorldPosition(socket);
  (left ? j.elbowL : j.elbowR).getWorldPosition(hinge);
  (left ? j.handL : j.handR).getWorldPosition(wrist);
  mesh.localToWorld(weight.set(0, spec.balance, 0));
  const load = armLoad(mesh.name, supported, socket, hinge, wrist, weight);
  let arm = arms.get(shoulder);
  if (!arm || arm.name !== mesh.name || time - arm.time > 0.08 || time < arm.time) {
    arm = { name: mesh.name, time, lift: new Yield(), bend: new Yield(), load };
    arms.set(shoulder, arm);
  }
  arm.time = time;
  arm.load = load;
  arm.lift.advance(Math.max(load.shoulder.torque / 44, load.elbow.torque / 31), dt);
  arm.bend.advance(load.wrist.torque / (supported ? 23 : 13), dt);
  return arm;
}

// Constrain the solved chain, not just the authored wrist. IK can
// switch elbow branches while its input moves only a few centimetres.
// Interpolate rotations in chest space so a body turn still carries
// the whole arm. Never stretch the bones to catch up to a key.
interface Motion {
  pose: Quat; hinge: Quat; hand: Quat;
  palm: Vec3; end: Vec3;
}
const next = new Vec3(), end = new Vec3();
const saveShoulder = new Quat(), saveElbow = new Quat(), saveHand = new Quat();
function endpoints(j: Joints, mesh: Node, left: boolean, palm: Vec3, far: Vec3, turned?: Quat) {
  j.chest.worldToLocal((left ? j.handL : j.handR).getWorldPosition(palm));
  j.chest.worldToLocal(mesh.localToWorld(far.set(0, payloadOf(mesh.name).span, 0)));
  if (turned) {
    palm.applyQuaternion(turned);
    far.applyQuaternion(turned);
  }
}
/** The pose a hand that waits its turn leaves: the last one as he stood, not as his chest did. It stays where it is by
 *  him while his chest winds up under it: measured from the chest like the other's, that was a speed no arm has, and it
 *  was held to the chest and carried round before him, its sword through his thigh. */
const chestNow = new Quat(), chestBack = new Quat(), stoodAs = new Quat();
const stood: Motion = { pose: new Quat(), hinge: new Quat(), hand: new Quat(), palm: new Vec3(), end: new Vec3() };
const chestIn = (j: Joints, out: Quat) =>
  out.copy(j.root.getWorldQuaternion(stoodAs)).invert().multiply(j.chest.getWorldQuaternion(stoodAs));
/** `old`, his chest then turned as `chest`, as it is from where his chest is now (its ends as he stands). */
function asStood(old: Motion, chest: Quat): Motion {
  stood.pose.copy(chestBack).multiply(chest).multiply(old.pose);
  stood.hinge.copy(old.hinge);
  stood.hand.copy(old.hand);
  stood.palm.copy(old.palm).applyQuaternion(chest);
  stood.end.copy(old.end).applyQuaternion(chest);
  return stood;
}
// A deflection can be faster than the driven pose, but it still
// has to move the joints. Reserve half an arm budget for contact.
const deflection = { handSpeed: 12 * 1.5, swingSpeed: 33 * 1.5 };
function limitReach(j: Joints, mesh: Node, left: boolean, dt: number, old: Motion, load: Pick<ArmLoad, 'handSpeed' | 'swingSpeed'>, vis: Quat, supported: boolean, anchor?: CleaveBeat, turned?: Quat) {
  const sh = left ? j.shoulderL : j.shoulderR, el = left ? j.elbowL : j.elbowR, hd = left ? j.handL : j.handR;
  const q = sh.quaternion, r = el.quaternion, h = hd.quaternion;
  saveShoulder.copy(q);
  saveElbow.copy(r);
  saveHand.copy(h);
  let k = 1;
  for (let i = 0; i < 3; i++) {
    endpoints(j, mesh, left, next, end, turned);
    // Loading the hand against gravity costs more than allowing
    // the load to fall. The second arm can also drive the descent.
    const fall = clamp((old.end.y - end.y) / Math.max(0.001, end.distanceTo(old.end)), 0, 1);
    // The short grip follows the contact guide. Ease off as the head
    // meets resistance so the wrist can't race on through a moving arm.
    const drive = anchor?.landed && !anchor.stroke ? 0.1 + 0.9 * smooth(clamp((anchor.beat - 1) / 0.18, 0, 1)) : 1;
    const effort = anchor?.stroke ? 1.32 : supported ? 2.15 + 2.6 * fall
      : anchor ? drive * (2.55 + 0.45 * fall) : 0.81 + 0.13 * fall;
    const scale = Math.max(next.distanceTo(old.palm) / (dt * load.handSpeed * effort),
      end.distanceTo(old.end) / (dt * load.swingSpeed * effort));
    if (scale <= 1.002) break;
    k /= scale;
    q.copy(old.pose).slerp(saveShoulder, k).normalize();
    r.copy(old.hinge).slerp(saveElbow, k).normalize();
    h.copy(old.hand).slerp(saveHand, k).normalize();
    // The drawn fist can turn relative to its socket. Interpolating
    // the sockets alone can leave the visible wrist outside its range.
    if (clampWrist(trial.copy(h).multiply(vis), left, rotation, GRIPPED_FLEXION)) {
      h.copy(rotation).multiply(delta.copy(vis).invert()).normalize();
    }
  }
  return k;
}

const carry = new WeakMap<Node, Motion & { name: string; correction: Quat; time: number; foldedAt: number; chest: Quat }>();

/** Correct residual overlap at the shoulder. This leaves the wrist,
 *  grip and weapon length intact. Do this before fitting
 *  the trailing hand on a two-handed weapon. `waits`: a pair's hand while the other cuts. */
export function skim(j: Joints, mesh: Node, time: number, dt: number, vis: Quat, fixed?: CutBody[], left = false, fold = false, anchor?: CleaveBeat, waits = false) {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const elbow = left ? j.elbowL : j.elbowR;
  if (!partsOf(mesh.name).length) return;
  const q = shoulder.quaternion;
  const limit = (fixed ? shoulderExcess(q, left) : 0) + 0.05;
  const supported = sharedGrip(mesh.name);
  const arm = weighPose(j, mesh, left, time, dt);
  const last = carry.get(shoulder);
  const previous = last?.name === mesh.name ? last : undefined;
  let fraction = 1;
  if (waits) chestBack.copy(chestIn(j, chestNow)).invert();
  if (!fixed && previous && dt > 0 && time > previous.time && time - previous.time < 0.06) {
    const from = waits ? asStood(previous, previous.chest) : previous;
    fraction = limitReach(j, mesh, left, dt, from, arm.load, vis, supported, anchor, waits ? chestNow : undefined);
  }
  if (!fixed) project(q, left, limit);
  base.copy(q).invert();
  // A disappearing or changing target releases the previous deflection
  // over several frames. The authored swing keeps advancing underneath.
  if (!anchor?.stroke && previous && time >= previous.time && time - previous.time < 0.06) {
    const rate = mesh.name === 'Maul' ? 9 : mesh.name === 'Sword' ? 13 : 15;
    delta.copy(previous.correction).rotateTowards(identity, rate * dt).slerp(identity, 1 - fraction);
    if (waits) {
      // (pushed off a leg, he keeps it off that way as he stands, however his chest turns)
      chestBack.multiply(previous.chest);
      delta.premultiply(chestBack).multiply(chestBack.invert());
    }
    q.premultiply(delta);
    // As the fist crosses the torso, the unconstrained elbow can
    // change branches. Continue from the loaded shoulder before
    // projecting again so the edge stays on the same side of a foe.
    // Ease the last elbow correction into the next windup. Dropping
    // it on a cast boundary moved the returning axe in a single tick.
    const tail = mesh.name === 'Axe' ? 1 - smooth(clamp((time - previous.foldedAt) / 0.09, 0, 1)) : 0;
    if ((fold || tail) && dt > 0) {
      const follow = Math.exp(-dt * (mesh.name === 'Axe' ? 27 : 54)) * (fold ? 1 : tail);
      q.slerp(previous.pose, follow);
      elbow.quaternion.slerp(previous.hinge, follow);
    }
    project(q, left, limit);
  }
  // On a rigid surface there are no moving limbs to follow. Use the
  // already fitted elbow and grip, correcting only the shoulder. This
  // preserves the lower hand's anchor and the wrist's contact plane.
  if (fixed) {
    const bodies = fixed, parts = partsOf(mesh.name);
    shoulder.getWorldPosition(socket);
    shoulder.parent!.getWorldQuaternion(local).invert();
    // Only a sword that is still touching at a joint limit needs
    // extra passes. A clear pose leaves on the first iteration.
    const iterations = mesh.name === 'Sword' ? 28 : 16;
    for (let i = 0; i < iterations; i++) {
      mesh.updateWorldMatrix(true, false);
      let depth = 0;
      for (const part of parts) {
        a.set(part.a.x, part.a.y, part.a.z).applyMatrix4(mesh.matrixWorld);
        b.set(part.b.x, part.b.y, part.b.z).applyMatrix4(mesh.matrixWorld);
        for (const body of bodies) {
          point.copy(a).lerp(b, closest(a, b, body));
          normal.set(point.x - body.x, point.y - level(body, point.y), point.z - body.z);
          const radius = body.r + part.radius;
          if (normal.lengthSq() >= radius * radius) continue;
          const d = normal.length();
          if (radius - d <= depth) continue;
          direction.subVectors(point, socket);
          if (d < 1e-6) normal.set(socket.x - body.x, 0, socket.z - body.z).normalize();
          else normal.multiplyScalar(1 / d);
          axis.crossVectors(direction, normal);
          const leverage = axis.length();
          if (leverage < 0.015) continue;
          depth = radius - d;
          aim.copy(axis).multiplyScalar(Math.min(0.21, (depth + 0.003) / leverage) / leverage);
        }
      }
      if (!depth) break;
      const angle = aim.length();
      aim.normalize().applyQuaternion(local);
      q.premultiply(rotation.setFromAxisAngle(aim, angle));
      project(q, left, limit);
    }
    // A near-axial contact can ask for an unreachable displacement.
    // Keep the long handle in reach of the second arm on the way out.
    if (mesh.name === 'Maul') {
      trial.copy(base).invert();
      q.copy(trial.rotateTowards(q, 0.42));
      project(q, left, limit);
    }
  }
  const memory = previous ?? { name: mesh.name, correction: new Quat(), pose: new Quat(), hinge: new Quat(), hand: new Quat(), palm: new Vec3(), end: new Vec3(), time, foldedAt: -Infinity, chest: new Quat() };
  if (fold) memory.foldedAt = time;
  memory.hand.copy((left ? j.handL : j.handR).quaternion);
  memory.hinge.copy(elbow.quaternion);
  memory.pose.copy(q.normalize());
  memory.correction.copy(q).multiply(base).normalize();
  memory.time = time;
  chestIn(j, memory.chest);
  if (!previous) carry.set(shoulder, memory);
  endpoints(j, mesh, left, memory.palm, memory.end);
}

// Keep each actor's previous links even when the order of the
// nearby actors changes. Both ends of every link move during recoil.
interface Frame {
  time: number;
  name: string;
  props: { a: Vec3; b: Vec3 }[];
  links: Map<Joints, Link[]>;
  grip?: Motion;
}
const frames = new WeakMap<Node, Frame>();
const onLink = new Vec3(), start = new Vec3(), stop = new Vec3();
const swept = { a: new Vec3(), b: new Vec3(), name: '', r: 0 };

/** After the other actors move, sweep to the fitted pose. The first
 *  contact owns the side of the surface, even if the far end of the
 *  prop would emerge on the other side in a single simulation step. */
export function finishArm(j: Joints, mesh: Node, left: boolean, links: Map<Joints, Link[]>,
  bodies: CutBody[], dt: number, pre: boolean, paid: boolean, vis?: Quat, singleSword = false) {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const elbow = left ? j.elbowL : j.elbowR;
  const memory = carry.get(shoulder);
  if (!memory) return;
  shoulder.getWorldPosition(socket);
  shoulder.parent!.getWorldQuaternion(local).invert();
  const q = shoulder.quaternion;
  base.copy(q).invert();
  const supported = sharedGrip(mesh.name);
  const side = left ? 'L' : 'R';
  const parts = partsOf(mesh.name);
  const limit = shoulderExcess(q, left) + 0.01;
  const last = frames.get(shoulder);
  const prior = last && last.name === mesh.name && memory.time - last.time < 0.06 && memory.time > last.time ? last : undefined;
  // Fit the path before judging the draw. At 60 Hz two clear
  // endpoints can otherwise straddle the arm the sword is cutting.
  const steps = prior && (!pre || singleSword) ? Math.min(4, Math.max(1, Math.round(dt * 240))) : 1;
  const volumes: Link[] = bodies.map(body => ({
    a: new Vec3(body.x, level(body, -Infinity), body.z), b: new Vec3(body.x, level(body, Infinity), body.z),
    r: body.r, name: 'surface',
  }));
  // Once contact has been judged, a recoiling foe can pull away.
  // Keep the displayed hand close to the pose that paid the hit.
  for (let i = 0; i < (supported ? 14 : 32); i++) {
    let depth = 0;
    lever(shoulder, elbow);
    mesh.updateWorldMatrix(true, false);
    for (let k = 0; k < parts.length; k++) {
      const part = parts[k], old = prior?.props[k];
      a.set(part.a.x, part.a.y, part.a.z).applyMatrix4(mesh.matrixWorld);
      b.set(part.b.x, part.b.y, part.b.z).applyMatrix4(mesh.matrixWorld);
      const test = (link: Link, u: number) => {
        nearestLink(start, stop, link, point, onLink);
        normal.subVectors(point, onLink);
        const r = link.r + part.radius + (link.name === 'surface' ? 0.001 : 0.006);
        if (normal.lengthSq() >= r * r) return;
        const d = normal.length(), need = (r - d) / u;
        if (need <= depth) return;
        if (d > 1e-6) normal.multiplyScalar(1 / d);
        else normal.subVectors(socket, onLink).normalize();
        depth = need;
        correction(need + 0.002, supported);
      };
      for (let s = i < 20 ? 1 : steps; s <= steps; s++) {
        const u = s / steps;
        start.copy(old?.a ?? a).lerp(a, u);
        stop.copy(old?.b ?? b).lerp(b, u);
        for (const [actor, now] of links) {
          const was = prior?.links.get(actor);
          for (let n = 0; n < now.length; n++) {
            const link = now[n];
            if (i >= 22 && !supported) continue;
            if (actor === j && (link.name === 'fore' + side || link.name === 'upper' + side
              || (supported && (link.name === 'foreL' || link.name === 'upperL')))) continue;
            if (s === steps) test(link, 1);
            else if (was) {
              swept.a.copy(was[n].a).lerp(link.a, u);
              swept.b.copy(was[n].b).lerp(link.b, u);
              swept.r = link.r;
              test(swept, u);
            }
          }
        }
        if (s === steps || singleSword) for (const link of volumes) test(link, u);
        if (depth) break;
      }
    }
    if (!depth) break;
    apply(shoulder, elbow, left, limit);
    if (!pre || supported || (singleSword && steps > 1 && i < 22)) {
      const r = elbow.quaternion;
      // Recoil can otherwise pull the blade away on the very
      // frame that paid the hit. Allow about 4 cm on that hand.
      // A moving arm can already overlap the previous pose. The
      // interpolated constraint is then impossible. Bound its total
      // correction and leave the final passes for the body itself.
      const follow = supported ? Math.min(0.42, dt * 25) : singleSword && pre ? Math.min(0.24, dt * 12)
        : Math.min(paid ? 0.012 : 0.14, dt * 7);
      q.rotateTowards(memory.pose, Math.max(0, q.angleTo(memory.pose) - follow));
      r.rotateTowards(memory.hinge, Math.max(0, r.angleTo(memory.hinge) - follow));
      project(q, left, limit);
    }
  }
  // Reapply the motor to the corrected pose. A moving forearm
  // can drive the tip faster than the original swing.
  if ((supported || singleSword) && prior?.grip && vis && dt > 0) {
    const load = supported ? arms.get(shoulder)!.load : deflection;
    const kept = limitReach(j, mesh, left, dt, prior.grip, load, vis, supported);
    if (supported || kept < 1) project(q, left, limit);
    memory.hand.copy((left ? j.handL : j.handR).quaternion);
  }
  // Inverses of rotation quaternions assume unit length. Composing
  // the two corrections across frames otherwise amplifies roundoff.
  memory.correction.premultiply(base.premultiply(q)).normalize();
  memory.pose.copy(q.normalize());
  memory.hinge.copy(elbow.quaternion);
  endpoints(j, mesh, left, memory.palm, memory.end);
  if (pre && !supported) return;
  const props = parts.map(part => ({
    a: new Vec3(part.a.x, part.a.y, part.a.z).applyMatrix4(mesh.matrixWorld),
    b: new Vec3(part.b.x, part.b.y, part.b.z).applyMatrix4(mesh.matrixWorld),
  }));
  const grip = supported || singleSword ? {
    pose: memory.pose.clone(), hinge: memory.hinge.clone(), hand: memory.hand.clone(),
    palm: memory.palm.clone(), end: memory.end.clone(),
  } : undefined;
  frames.set(shoulder, { time: memory.time, name: mesh.name, props, links, grip });
}

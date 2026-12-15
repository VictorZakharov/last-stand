// Two passes in the Warrior rig. Let the elbow take up reach before
// fitting the arm. Check the *fitted* prop again after wrist limits.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { closest, level, partsOf, type CutBody } from '../../combat/cleaveProfile';
import { clamp, smooth } from '../../util';
import { shoulderExcess } from './anatomy';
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
  if (!bodies.length || name !== 'Sword') return;
  const length = 1.12;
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
    const pull = Math.min(0.43, depth + width) * weight;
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

const identity = new Quat();
const carry = new WeakMap<Node, { correction: Quat; pose: Quat; hinge: Quat; time: number; foldedAt: number }>();

/** Correct residual overlap at the shoulder. This leaves the wrist,
 *  grip and weapon length intact. Do this before fitting
 *  the trailing hand on a two-handed weapon. */
export function skim(j: Joints, mesh: Node, bodies: CutBody[], time: number, dt: number, left = false, fold = false) {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const elbow = left ? j.elbowL : j.elbowR;
  const parts = partsOf(mesh.name);
  if (!parts.length) return;
  shoulder.getWorldPosition(socket);
  shoulder.parent!.getWorldQuaternion(local).invert();
  const q = shoulder.quaternion;
  const limit = shoulderExcess(q, left) + 0.05;
  const previous = carry.get(shoulder);
  base.copy(q).invert();
  // A disappearing or changing target releases the previous deflection
  // over several frames. The authored swing keeps advancing underneath.
  if (previous && time >= previous.time && time - previous.time < 0.06) {
    const rate = mesh.name === 'Maul' ? 9 : mesh.name === 'Sword' ? 13 : 15;
    delta.copy(previous.correction).rotateTowards(identity, rate * dt);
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
  const memory = previous ?? { correction: new Quat(), pose: new Quat(), hinge: new Quat(), time, foldedAt: -Infinity };
  if (fold) memory.foldedAt = time;
  memory.hinge.copy(elbow.quaternion);
  memory.pose.copy(q);
  memory.correction.copy(q).multiply(base);
  memory.time = time;
  if (!previous) carry.set(shoulder, memory);
}

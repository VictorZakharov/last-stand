// One continuous phrase for the short one-hander. The body turns first,
// the hand follows and the head catches up in the last part of the arc.
import { maceContact, type CleaveBeat } from '../../combat/cleaveMotion';
import { clamp, smooth } from '../../util';
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { shoulderExcess } from './anatomy';
import type { CutGrip } from './cleavePose';
import type { Joints } from './rig';
import { curve, type Keys } from './motion';

// Time, torso turn, bend, roll, weight forward and down, grip x/y/z, yaw, pitch.
// Strike at 1, 3, 5. Carry low out of the first, high out of the return.
const swing = [
  [0.27, -0.63,-0.03,-0.12,-0.10, 0.03, -0.48, 0.31,0.20,-1.52, 1.18],
  [0.51, -0.82, 0.01,-0.16,-0.10, 0.07, -0.55, 0.36,0.23,-1.73, 1.03],
  [0.76, -0.46, 0.12,-0.06, 0.02, 0.09, -0.51, 0.25,0.43,-1.31, 0.67],
  [1,     0.12, 0.25, 0.16, 0.20, 0.10, -0.17, 0.04,0.61, 0.01, 0.25],
  [1.22,  0.51, 0.31, 0.23, 0.23, 0.12,  0.06,-0.16,0.48, 0.72,-0.08],
  [1.49,  0.70, 0.28, 0.14, 0.16, 0.12,  0.12,-0.24,0.34, 1.04,-0.35],
  [1.74,  0.64, 0.19, 0.04, 0.06, 0.09,  0.08,-0.25,0.32, 0.94,-0.54],
  [2.30,  0.59, 0.12,-0.06,-0.04, 0.07,  0.09,-0.19,0.32, 1.10,-0.34],
  [2.54,  0.70, 0.15,-0.09,-0.06, 0.11,  0.17,-0.16,0.32, 1.43,-0.24],
  [2.79,  0.39, 0.21,-0.04, 0.06, 0.12,  0.11,-0.14,0.47, 1.09, 0.07],
  [3,    -0.04, 0.19, 0.12, 0.19, 0.09, -0.09,-0.04,0.61, 0.18, 0.28],
  [3.23, -0.41, 0.12, 0.19, 0.21, 0.06, -0.34, 0.12,0.53,-0.57, 0.58],
  [3.52, -0.66, 0.04, 0.07, 0.10, 0.03, -0.51, 0.24,0.30,-1.14, 0.88],
  [3.81, -0.61,-0.03,-0.06, 0.01, 0.02, -0.47, 0.33,0.24,-1.22, 1.17],
  [4.39, -0.39,-0.14,-0.15,-0.10, 0.01, -0.33, 0.48,0.19,-0.78, 1.97],
  [4.60, -0.36,-0.18,-0.13,-0.11, 0.03, -0.24, 0.54,0.14,-0.32, 2.37],
  [4.81, -0.21,-0.02,-0.02, 0.01, 0.05, -0.16, 0.52,0.29,-0.11, 1.96],
  [5,     0.09, 0.29, 0.12, 0.22, 0.11, -0.14, 0.18,0.59, 0.07, 0.62],
  [5.24,  0.31, 0.40, 0.15, 0.25, 0.16, -0.09,-0.14,0.48, 0.15,-0.30],
  [5.53,  0.20, 0.34, 0.11, 0.18, 0.14, -0.21,-0.22,0.37,-0.31,-0.41],
  [5.78, -0.03, 0.23, 0.05, 0.10, 0.10, -0.34,-0.16,0.32,-0.71, 0.03],
];
const loop = [...swing.slice(-2).map(([t, ...p]) => [t - 6, ...p]), ...swing,
  ...swing.slice(0, 2).map(([t, ...p]) => [t + 6, ...p])];
const tracks: Keys[] = swing[0].slice(1).map((_, i) => loop.map(row => [row[0], row[i + 1]] as const));
const ease = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));

export function macePose(j: Joints, frame: CleaveBeat, speed: number, grip: CutGrip): void {
  const { move, beat } = frame;
  const down = move.cut === 'overhead', back = !down && move.side < 0;
  const t = (down ? 4 : back ? 2 : 0) + beat;
  const at = (channel: number, lead = 0) => curve(tracks[channel], t + lead);
  const brace = 1 - 0.62 * speed;
  const hip = at(0, 0.13) * 0.33 * brace, chest = at(0, 0.045) * 0.67;
  const foe = frame.surface;
  j.root.getWorldPosition(origin);
  const gap = foe ? Math.hypot(foe.x - origin.x, foe.z - origin.z) - foe.r : Infinity;
  const crowd = 1 - ease(gap, 0.7, 1.5);
  const room = 1 - crowd * ease(beat, 0.5, 0.94) * (1 - ease(beat, 1.55, 2));
  const bend = at(1) * (0.55 + 0.45 * room);
  j.hips.rotation.y += hip;
  j.spine.rotation.y += chest * 0.34;
  j.chest.rotation.y += chest * 0.66;
  j.spine.rotation.x += bend;
  j.chest.rotation.z += at(2);
  j.neck.rotation.y -= 0.74 * (hip + chest);
  j.neck.rotation.x -= 0.6 * bend;
  j.body.position.x += at(0, 0.12) * 0.16 * brace;
  j.body.position.y -= at(4) * brace;
  // The short head needs the shoulder over the front knee at full
  // extension. Unwind the extra reach as the elbow folds back in.
  const lead = foe && !down ? ease(gap, 1.08, 1.55) * ease(beat, 0.58, 1) * (1 - ease(beat, 1.07, 1.64)) : 0;
  j.body.position.z += at(3) * brace * room + 0.11 * lead;
  j.spine.rotation.x += 0.095 * lead;
  j.neck.rotation.x -= 0.06 * lead;

  // In close, meet the near side. On contact the head gives while the
  // shoulder keeps travelling. A miss finishes the whole empty arc.
  const yieldAt = frame.landed ? ease(beat, 1, 1.25) * (1 - ease(beat, 1.25, 1.78)) : 0;
  const side = down ? 0 : move.side;
  grip.set(at(5), at(6) + yieldAt * 0.08, at(7) - 0.08 * yieldAt,
    at(8) - side * 0.34 * yieldAt, at(9) + yieldAt * (down ? 0.83 : 0.19), -at(2));
  const shield = move.style === 'shield';
  j.shoulderL.rotation.x = shield ? -0.83 + 0.21 * chest : -0.47 + 1.18 * chest;
  j.shoulderL.rotation.z = shield ? 0.31 : 0.55 - 0.27 * chest;
  j.elbowL.rotation.x = shield ? -1.05 : -0.86 + 0.4 * chest;
}

const goal = new Vec3(), way = new Vec3(), origin = new Vec3(), socket = new Vec3(), hand = new Vec3();

/** Fit the animated head to the near face before solving the elbow. As the
 *  torso completes its turn the elbow folds, keeping the head outside. */
export function meetMace(j: Joints, frame: CleaveBeat, grip: CutGrip): void {
  const { beat, surface: foe, move } = frame;
  if (!foe || beat < 0.69 || beat >= 1.8) return;
  j.root.getWorldPosition(origin);
  const dx = foe.x - origin.x, dz = foe.z - origin.z, d = Math.hypot(dx, dz);
  if (d < 0.01) return;
  const down = move.cut === 'overhead', side = down ? 0 : move.side;
  // The overhead used to settle on the target while the torso was
  // still descending. Give it room above the crown until the downswing.
  const into = ease(beat, down ? 0.8 : 0.69, 1), out = ease(beat, 1, 1.46);
  // Release the guide as the arm crosses the body. Holding a return
  // on the far side until the hand has passed it flips the wrist.
  const room = ease(d - foe.r, 1.15, 1.55);
  const free = side < 0 ? ease(beat, 1.11, 1.78) : ease(beat, 1.46 - 0.28 * room, 1.8);
  const k = into * (1 - free) * (1 - ease(d - foe.r, 1.68, 2.28));
  if (!k) return;
  maceContact(origin, foe, side, into, out, goal);
  j.chest.worldToLocal(goal);
  // Find a grip on both the reach sphere of the arm and the radius of
  // the head. Bias the elbow down and out, especially in a tight clinch.
  j.chest.worldToLocal(j.shoulderR.getWorldPosition(socket));
  const span = way.subVectors(goal, socket).length();
  if (span < 0.01) return;
  way.divideScalar(span);
  const reach = clamp(span - 0.45, 0.38, j.P.upperL + j.P.foreL);
  const along = clamp((span * span + reach * reach - 0.65 ** 2) / (2 * span), -reach, reach);
  hand.set(down ? -0.48 : 0.09, -0.7, 0.58);
  hand.addScaledVector(way, -hand.dot(way)).normalize();
  hand.multiplyScalar(Math.sqrt(Math.max(0, reach * reach - along * along))).add(socket).addScaledVector(way, along);
  // The return crosses the torso. Preserve the authored elbow path
  // there so the upper arm never has to roll through the breastplate.
  const fold = side < 0 ? 1 - ease(beat, 0.83 + 0.15 * room, 1.12 + 0.15 * room) : 1;
  grip.at.lerp(hand, k * fold);
  grip.dir.lerp(way.subVectors(goal, grip.at).normalize(), k).normalize();
}

const turn = new Quat(), local = new Quat(), trial = new Quat(), axis = new Vec3();
/** Wrist limits and blending can put the fitted head back inside the
 *  rounded body. Swing the whole fitted arm clear without bending the
 *  wrist again. Fade the constraint as the arm leaves for the next cut. */
export function clearMace(j: Joints, frame: CleaveBeat, grip: Node): void {
  const { surface: foe, beat } = frame;
  if (!foe || beat < 0.78 || beat >= 2) return;
  const shoulder = j.shoulderR;
  grip.localToWorld(goal.set(0, 0.65, 0));
  shoulder.getWorldPosition(socket);
  way.subVectors(goal, socket);
  const radius = foe.r + 0.045;
  origin.set(foe.x, Math.min(goal.y, foe.y + foe.height - foe.r), foe.z);
  if (goal.distanceToSquared(origin) >= radius * radius) return;
  axis.crossVectors(way, hand.subVectors(goal, origin));
  if (axis.lengthSq() < 1e-6) return;
  axis.normalize();
  shoulder.parent!.getWorldQuaternion(local).invert();
  const max = shoulderExcess(shoulder.quaternion, false);
  let lo = 0, hi = 0.6;
  for (let n = 0; n < 7; n++) {
    const angle = (lo + hi) / 2;
    hand.copy(way).applyQuaternion(turn.setFromAxisAngle(axis, angle)).add(socket);
    origin.y = Math.min(hand.y, foe.y + foe.height - foe.r);
    trial.setFromAxisAngle(goal.copy(axis).applyQuaternion(local), angle).multiply(shoulder.quaternion);
    if (hand.distanceToSquared(origin) > radius * radius || shoulderExcess(trial, false) > max) hi = angle;
    else lo = angle;
  }
  const weight = ease(beat, 0.78, 1) * (1 - ease(beat, 1.78, 2));
  shoulder.quaternion.premultiply(turn.setFromAxisAngle(axis.applyQuaternion(local), lo * weight));
}

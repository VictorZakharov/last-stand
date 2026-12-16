import type { CleaveBeat } from '../../combat/cleaveMotion';
import type { CutGrip } from './cleavePose';
import { curve, type Keys } from './motion';
import type { Joints } from './rig';
import { Vec3 } from '../../engine/api/index.ts';
import { syncCrowdUnder } from '../../engine/crowd';
import { nearestLink, silhouette } from './cleaveBody';
import { clamp, smooth } from '../../util';

// Fit grip depth to the posed volume before solving the elbow.
// The far side of the actor cannot pull a missed swing back.
export function meetStroke(j: Joints, grip: CutGrip, frame: CleaveBeat) {
  const { partner, beat } = frame;
  if (!partner || beat < 0.8 || beat > 1.35) return;
  syncCrowdUnder(partner.root);
  const forward = new Vec3(0, 0, 1).transformDirection(j.root.matrixWorld);
  const p = new Vec3(), q = new Vec3();
  const tip = grip.at.clone().addScaledVector(grip.dir, 1.12 * j.root.scale.x);
  const links = silhouette(partner);
  let dz = 0;
  for (let i = 0; i < 3; i++) {
    let gap = Infinity, dot = 0;
    for (const link of links) {
      nearestLink(grip.at, tip, link, p, q);
      const d = p.distanceTo(q) - link.r - 0.022;
      if (d >= gap) continue;
      gap = d;
      dot = q.sub(p).normalize().dot(forward);
    }
    // Separation only. Move both ends together and never tow the
    // hand after a receding target, even on the first contact.
    if (dot < 0.5 || gap >= 0.01 || dz <= -0.14) break;
    const delta = Math.max((gap - 0.01) / dot, -0.14 - dz);
    dz += delta;
    grip.at.addScaledVector(forward, delta);
    tip.addScaledVector(forward, delta);
  }
}

// A single sword and a free hand. Carry the low exit of the first cut
// into the return and take the return up over the shoulder. Keys span
// the joins so there's no trip back to the idle guard between clicks.
// beat, torso yaw, bend, roll, sink, advance, grip x/y/z, yaw, pitch, free upper arm.
const phrase = [
  [0.00, -0.28, 0.03,-0.03,0.03,-0.04, -0.48, 0.01,0.25,-1.27, 0.56,-0.19],
  [0.39, -0.77, 0.00,-0.17,0.10,-0.10, -0.62, 0.23,0.21,-1.65, 0.65,-0.34],
  [0.61, -0.56, 0.09,-0.06,0.12,-0.03, -0.62, 0.29,0.33,-1.41, 0.65,-0.29],
  [0.83, -0.09, 0.16, 0.11,0.09, 0.09, -0.46, 0.16,0.51,-0.76, 0.51,-0.08],
  [1.00,  0.26, 0.20, 0.20,0.08, 0.15, -0.17, 0.04,0.57,-0.09, 0.30, 0.09],
  [1.21,  0.56, 0.24, 0.24,0.13, 0.12,  0.03,-0.10,0.52, 0.59, 0.03, 0.38],
  [1.51,  0.77, 0.28, 0.19,0.16, 0.04,  0.11,-0.20,0.37, 1.13,-0.21, 0.45],
  [1.85,  0.75, 0.23, 0.09,0.14,-0.03,  0.10,-0.24,0.29, 1.33,-0.39, 0.34],
  [2.28,  0.63, 0.16,-0.04,0.11,-0.09,  0.08,-0.20,0.33, 1.41,-0.28, 0.10],
  [2.58,  0.52, 0.19,-0.12,0.14,-0.05,  0.13,-0.18,0.40, 1.36,-0.04,-0.05],
  [2.82,  0.29, 0.19,-0.08,0.11, 0.06,  0.05,-0.13,0.52, 0.81, 0.13,-0.29],
  [3.00, -0.08, 0.15, 0.04,0.08, 0.14, -0.12,-0.07,0.63, 0.13, 0.26,-0.51],
  [3.28, -0.54, 0.08, 0.14,0.04, 0.08, -0.38, 0.10,0.51,-0.78, 0.49,-0.80],
  [3.65, -0.73,-0.02, 0.04,0.02, 0.00, -0.55, 0.24,0.32,-1.32, 0.73,-1.01],
  [4.04, -0.65,-0.08,-0.14,0.04,-0.07, -0.49, 0.33,0.19,-1.15, 1.06,-1.10],
  [4.47, -0.52,-0.17,-0.24,0.10,-0.13, -0.38, 0.53,0.09,-0.59, 1.92,-1.18],
  [4.68, -0.36,-0.09,-0.18,0.06,-0.04, -0.35, 0.57,0.18,-0.32, 1.79,-0.94],
  [4.86, -0.08, 0.10,-0.05,0.05, 0.11, -0.31, 0.39,0.48,-0.27, 1.09,-0.44],
  [5.00,  0.19, 0.27, 0.13,0.11, 0.21, -0.18, 0.15,0.60,-0.08, 0.50, 0.04],
  [5.18,  0.46, 0.37, 0.25,0.20, 0.15, -0.03,-0.12,0.53, 0.31, 0.02, 0.41],
  [5.48,  0.68, 0.31, 0.19,0.19, 0.04,  0.09,-0.24,0.38, 0.99,-0.40, 0.47],
  [5.77,  0.43, 0.20, 0.08,0.13,-0.01, -0.08,-0.19,0.34, 0.65,-0.43, 0.13],
  [5.97,  0.07, 0.15, 0.01,0.08,-0.04, -0.27,-0.14,0.34,-0.24,-0.15,-0.21],
  [6.20, -0.33, 0.07,-0.05,0.05,-0.05, -0.44, 0.07,0.34,-1.11, 0.46,-0.75],
];
const tracks: Keys[] = phrase[0].slice(1).map((_, i) => phrase.map(k => [k[0], k[i + 1]] as const));

export function swordPose(j: Joints, frame: CleaveBeat, speed: number, grip: CutGrip) {
  const { move, beat } = frame;
  const s = frame.stroke;
  if (s) {
    const plant = 1 - 0.62 * speed;
    // Let the loaded hip start back under the shoulder before the
    // release. The other arm opens as the hand passes the centre.
    const hip = (s.turn * 0.34 + 0.15 * Math.sin(Math.PI * (beat - 0.36))) * plant;
    j.hips.rotation.y += hip;
    j.spine.rotation.y += s.turn * 0.25;
    j.chest.rotation.y += s.turn * 0.41;
    j.spine.rotation.x += s.fold;
    j.chest.rotation.z += s.bank;
    j.neck.rotation.x -= s.fold * 0.64;
    j.neck.rotation.y -= (hip + s.turn * 0.66) * 0.78;
    j.body.position.x += s.shift * plant;
    j.body.position.y -= s.sink * plant;
    const close = smooth(clamp((beat - 0.52) / 0.45, 0, 1)) * smooth(clamp((1.74 - beat) / 0.54, 0, 1));
    j.body.position.z += (s.lead - 0.115 * close) * plant;
    j.shoulderL.rotation.x = s.arm;
    j.shoulderL.rotation.z = 0.56 + 0.23 * s.turn;
    // Fold the free arm beside the ribs. Reaching straight out in
    // front of the rising hand gave the windup a second, empty jab.
    j.elbowL.rotation.x = -0.90 + 0.80 * s.arm;
    grip.pole.set(-0.75, -1, -0.32);
    return;
  }
  const down = move.cut === 'overhead';
  const t = beat + (down ? 4 : move.side < 0 ? 2 : 0);
  const at = (n: number, lead = 0) => curve(tracks[n], t + lead);
  const step = 1 - 0.62 * speed;
  const hip = at(0, 0.16) * 0.33 * step, chest = at(0, 0.06) * 0.67;
  j.hips.rotation.y += hip;
  j.spine.rotation.y += chest * 0.38;
  j.chest.rotation.y += chest * 0.62;
  // When a charge crowds the lead shoulder, take the weight back
  // before contact. Fold with the cut instead of snapping the wrist
  // out from between the two bodies once it is already trapped.
  const crowded = (frame.close ?? 0) * Math.sin(beat * Math.PI / 2) ** 2;
  j.body.position.z -= 0.08 * crowded;
  j.spine.rotation.x += at(1) - 0.17 * crowded;
  j.chest.rotation.z += at(2);
  j.neck.rotation.x -= (at(1) - 0.17 * crowded) * 0.64;
  j.neck.rotation.y -= (hip + chest) * 0.78;
  j.body.position.x += 0.15 * at(0, 0.11) * step;
  j.body.position.y -= at(3) * step;
  j.body.position.z += at(4) * step * (move.cut === 'retreat' ? -0.5 : 1);
  grip.set(at(5), at(6), at(7), at(8), at(9), -at(2));
  j.shoulderL.rotation.x = at(10);
  j.shoulderL.rotation.z = 0.53 + 0.18 * at(0);
  j.elbowL.rotation.x = -0.82 + 0.36 * at(10);
}

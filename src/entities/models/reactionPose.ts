import type { AnimState } from '../../types';
import type { Joints } from './rig';

// Additive layer shared by the Brute and Husk. The body moves between
// the planted feet before the leg solve. Only the unweighted boot lifts
// out of the solve, bending both joints so the toe keeps its pitch.
export const balancePose = `
  body.py -= 0.068 * hitBrace + 0.148 * hitLoad
  body.px -= 0.084 * twist
  body.pz -= 0.07 * hitBack
  hips.ry -= 0.18 * twist
  spine.rx += 0.19 * hitBrace - 0.32 * hitBack
  spine.rz += 0.16 * twist
  neck.rx += 0.22 * (recoil - hitTrail) - 0.14 * hitBrace
  shoulderL.rx -= 0.42 * hitBrace
  shoulderR.rx -= 0.42 * hitBrace
  elbowL.rx -= 0.46 * hitBrace
  elbowR.rx -= 0.46 * hitBrace`;

export function balance(j: Joints, st: AnimState): void {
  const brace = st.brace ?? 0, back = st.back ?? 0, twist = st.twist ?? 0;
  j.body.position.y -= 0.068 * brace + 0.148 * (st.load ?? 0);
  j.body.position.x -= 0.084 * twist;
  j.body.position.z -= 0.07 * back;
  j.hips.rotation.y -= 0.18 * twist;
  j.spine.rotation.x += 0.19 * brace - 0.32 * back;
  j.spine.rotation.z += 0.16 * twist;
  j.neck.rotation.x += 0.22 * ((st.recoil ?? 0) - (st.trail ?? 0)) - 0.14 * brace;
  j.shoulderL.rotation.x -= 0.42 * brace;
  j.shoulderR.rotation.x -= 0.42 * brace;
  j.elbowL.rotation.x -= 0.46 * brace;
  j.elbowR.rotation.x -= 0.46 * brace;
}

export const catchPose = `
  if (catchStep > 0) {
    thighR.rx -= 0.46 * catchStep
    kneeR.rx += 1.05 * catchStep
    ankleR.rx -= 0.59 * catchStep
  }
  if (catchStep < 0) {
    thighL.rx += 0.46 * catchStep
    kneeL.rx -= 1.05 * catchStep
    ankleL.rx += 0.59 * catchStep
  }`;

export function catchFoot(j: Joints, step = 0): void {
  if (!step) return;
  const k = Math.abs(step);
  (step > 0 ? j.thighR : j.thighL).rotation.x -= 0.46 * k;
  (step > 0 ? j.kneeR : j.kneeL).rotation.x += 1.05 * k;
  (step > 0 ? j.ankleR : j.ankleL).rotation.x -= 0.59 * k;
}

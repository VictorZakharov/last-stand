// The leg IK's blend as it was, for a canary: a leg part the solver's shown as the pose alone has it, so it jumps to
// the planted leg in the frame its share comes to one, and off it in the frame it falls from there (tools/lab `sit`).
// Stood in front of every body's solver at once, as a sit's set-up builds the hero afresh.
import type { LegIK } from '../../../src/entities/models/ik';
import type { Node } from './sceneApi.ts';
import type { Lab } from './lab';
import { LEG_JOINTS, LegWeights, legOf } from './legShares';

/** a leg this much the solver's was shown as it solved it */
const WHOLE = 0.999;

/** Puts the old blend back in every leg solver, until the function given back is called. */
export function legsLetGo(lab: Lab): () => void {
  const solver = Object.getPrototypeOf(lab.model.root.userData.legs) as LegIK;
  const update = solver.update;
  const weights = new WeakMap<LegIK, LegWeights>();
  solver.update = function letGo(this: LegIK, ...given): void {
    const joints = lab.joints;
    const his = lab.model.root.userData.legs === this;
    if (!his) return update.apply(this, given);
    const posed = LEG_JOINTS.map((joint) => joints[joint].quaternion.clone());
    const followed = weights.get(this) ?? new LegWeights(this);
    weights.set(this, followed);
    followed.follow(lab.model.root as Node, given);
    update.apply(this, given);
    LEG_JOINTS.forEach((joint, at) => {
      if (followed.share[legOf(joint)] < WHOLE) joints[joint].quaternion.copy(posed[at]);
    });
    for (const thigh of [joints.thighL, joints.thighR]) thigh.updateMatrixWorld(true);
  };
  return () => {
    solver.update = update;
  };
}

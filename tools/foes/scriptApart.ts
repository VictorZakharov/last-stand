// Compare the compiled fall against its independent keyframe evaluator. Running the
// standalone model and its program on the same inputs would test the interpreter against itself.
import type { AnimState, Model } from '../../src/types';
import { jointsByName } from '../../src/entities/models/pose';
import { fallPose } from '../../src/entities/models/fallPose';

/** how far a joint may be from the other's (m, rad): the script's keys are rounded to five places */
const ALIKE = 0.002;

/** Report the largest joint difference from the independent fall when it exceeds the tolerance. */
export function scriptApart(model: Model, state: AnimState): string | undefined {
  if (!model.pose || !model.joints || state.felled === undefined) return undefined;
  const j = model.joints;
  // Compare the entire skeleton. Cloth and chains follow it after the fall in the
  // full program. The keyframe evaluator has no cloth, so compare those on the pose tape.
  const joints = Object.entries(jointsByName(j));
  const positions = () => joints.flatMap(([, { position: p, rotation: r }]) => [p.x, p.y, p.z, r.x, r.y, r.z]);
  model.animate({ ...state, felled: -1 });
  if (model.pose.legs) fallPose(j, state.felled, state.felledWay ?? 1);
  else {
    // The airborne rig drops straight down and tips in the direction of the blow.
    const down = Math.min(1, state.felled / 0.4) * Math.max(0, Math.min(1, 2.3 - state.felled));
    const drop = down * down * (3 - 2 * down);
    j.body.position.y -= 0.2 * drop;
    j.body.rotation.x = j.body.rotation.x * (1 - drop) - Math.min(1, state.felledWay ?? 1) * 1.35 * drop;
    j.shoulderL.rotation.z += 0.9 * drop;
    j.shoulderR.rotation.z -= 0.9 * drop;
  }
  const byHand = positions();
  model.animate(state);
  const byScript = positions();
  const apart = byHand.map((value, k) =>
    Number.isFinite(value - byScript[k]) ? Math.abs(value - byScript[k]) : Infinity);
  const worst = apart.reduce((most, value, k) => (value > apart[most] ? k : most), 0);
  if (apart[worst] <= ALIKE) return undefined;
  const joint = joints[Math.floor(worst / 6)][0];
  const channel = ['px', 'py', 'pz', 'rx', 'ry', 'rz'][worst % 6];
  return `${joint}.${channel} is ${byScript[worst].toFixed(3)} in script and ${byHand[worst].toFixed(3)} by hand, `
    + `${state.felled?.toFixed(2)} s into its fall`;
}

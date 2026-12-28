// A foe's fall is said twice from the same keys (src/entities/models/fallPose.ts): by hand for a body posed on the page
// and as pose script for the engine's crowd, which is what the game mostly draws. Both are run on one state here and
// their joints compared.
import type { AnimState, Model } from '../../src/types';
import { POSE_INPUTS, writePoseInputs } from '../../src/entities/models/pose/inputs';

/** how far a joint may be from the other's (m, rad): the script's keys are rounded to five places */
const ALIKE = 0.002;

/** Every posed joint's place and angles. */
const jointsOf = (model: Model): number[] => model.pose!.nodes.flatMap(({ position, rotation }) =>
  [position.x, position.y, position.z, rotation.x, rotation.y, rotation.z]);

/** How the script's pose of `state` differs from the hand-written one's, or nothing (a model with no script: nothing).
 * */
export function scriptApart(model: Model, state: AnimState): string | undefined {
  if (!model.pose) return undefined;
  model.animate(state);
  const byHand = jointsOf(model);
  const inputs = new Float64Array(POSE_INPUTS.length);
  writePoseInputs(state, inputs);
  model.pose.script.run(inputs, model.pose.outputs);
  const byScript = jointsOf(model);
  const apart = byHand.map((value, k) => Math.abs(value - byScript[k]));
  const worst = apart.reduce((most, value, k) => (value > apart[most] ? k : most), 0);
  if (apart[worst] <= ALIKE) return undefined;
  const joint = model.pose.compiled.nodes[Math.floor(worst / 6)];
  const channel = ['px', 'py', 'pz', 'rx', 'ry', 'rz'][worst % 6];
  return `${joint}.${channel} is ${byScript[worst].toFixed(3)} in script and ${byHand[worst].toFixed(3)} by hand, `
    + `${state.felled?.toFixed(2)} s into its fall`;
}

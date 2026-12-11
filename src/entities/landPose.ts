// A hero landing hard out of the Waking Stone (the Trial's way back, game/trialRise.ts; round 19: "a strong landing
// pose"): a three-point landing laid over whatever the model posed this frame, as the float is (floatPose.ts): the left
// foot planted before him with its knee high, the right knee down under him, its shin along the floor behind, the body leant over them, the right fist to
// the floor and the left arm out behind for balance, the head up. His hips drop with it (`LAND.drop`), so his feet and
// his knee stay on the floor.
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** how far his hips drop at the full landing (m, for legs of a man's length) */
export const LAND = { drop: 0.38 };

/** each joint's pose landed (rad, from the rig at rest: a thigh's `-x` takes it forward, as the legs' IK pitches it
 *  (`rig.ts`), a knee's `+x` bends it, its shin going back; a shoulder's `+z` takes the left arm out, the right's
 *  `-z`) */
const LANDED: Partial<Record<keyof Joints, { x: number; z?: number }>> = {
  spine: { x: 0.55 },
  chest: { x: 0.25 },
  neck: { x: -0.3 },
  head: { x: -0.32 },
  shoulderR: { x: 0.85, z: -0.12 },
  elbowR: { x: -0.15 },
  handR: { x: 0.1 },
  shoulderL: { x: -0.65, z: 0.75 },
  elbowL: { x: -0.35 },
  handL: { x: 0.2 },
  thighL: { x: -1.3 },
  kneeL: { x: 1.6 },
  ankleL: { x: -0.25 },
  thighR: { x: 0.1 },
  kneeR: { x: 1.5 },
  ankleR: { x: 0.3 },
};

/** Blends `j` toward the landing at `weight` (0 to 1). */
export function landLimbs(j: Joints, weight: number): void {
  if (weight <= 0) return;
  for (const name of Object.keys(LANDED) as (keyof Joints)[]) {
    const bend = LANDED[name]!, r = (j[name] as Node).rotation;
    r.x += (bend.x - r.x) * weight;
    r.y -= r.y * weight;
    r.z += ((bend.z ?? 0) - r.z) * weight;
  }
}

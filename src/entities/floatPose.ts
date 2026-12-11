// A hero floating weightless (the Trial's rise, game/trialRise.ts; Kenneth's round 17, from his references: "a slow
// drift with lag in the limbs"): laid over whatever the model posed this frame, the back arched, the head thrown back,
// the arms hanging loose toward the ground and the legs trailing bent, each swaying slowly, the further from the body
// the later (the lag); what he carries (his weapons, a shield, a quiver) put away while he floats, back as he lands.

import { poseHand, type Hand } from './models/hands';
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** how slowly he sways (rad/s), and how much later each joint out from the spine follows (rad) */
const SWAY = { rate: 0.9, lag: 0.35 };

/** each joint's pose floating (rad, from the rig at rest): its lean and how far it sways */
interface Bend { x?: number; z?: number; sway: number; lag: number }

/** his pose floating, as the references hold it (`+x` leans a joint forward, a knee's bends it; a shoulder's `+z`
 *  takes the left arm out, the right's `-z`): his body lain back, the arms hang behind it toward the ground */
const FLOAT: Partial<Record<keyof Joints, Bend>> = {
  spine: { x: -0.32, sway: 0.04, lag: 0 },
  chest: { x: -0.4, sway: 0.05, lag: 1 },
  neck: { x: -0.3, sway: 0.06, lag: 2 },
  head: { x: -0.32, sway: 0.07, lag: 3 },
  shoulderL: { x: 0.95, z: 0.22, sway: 0.14, lag: 2 },
  shoulderR: { x: 0.8, z: -0.28, sway: 0.14, lag: 2.6 },
  elbowL: { x: -0.25, sway: 0.12, lag: 3.5 },
  elbowR: { x: -0.15, sway: 0.12, lag: 4.1 },
  handL: { x: 0.2, sway: 0.16, lag: 5 },
  handR: { x: 0.15, sway: 0.16, lag: 5.6 },
  thighL: { x: 0.42, sway: 0.08, lag: 1.5 },
  thighR: { x: 0.14, sway: 0.08, lag: 2.4 },
  kneeL: { x: 0.95, sway: 0.12, lag: 3 },
  kneeR: { x: 0.5, sway: 0.12, lag: 3.9 },
  ankleL: { x: 0.4, sway: 0.1, lag: 4.5 },
  ankleR: { x: 0.3, sway: 0.1, lag: 5.4 },
};

/** Blends `j` toward the floating pose at `weight` (0 to 1) at time `t` (s). */
export function floatLimbs(j: Joints, weight: number, t: number): void {
  if (weight <= 0) return;
  for (const name of Object.keys(FLOAT) as (keyof Joints)[]) {
    const bend = FLOAT[name]!, node = j[name] as Node;
    const sway = Math.sin(t * SWAY.rate - bend.lag * SWAY.lag) * bend.sway;
    // (blended toward it, not added: the pose under it, a stagger's raised staff arm, would show through)
    const r = node.rotation;
    r.x += ((bend.x ?? 0) + sway - r.x) * weight;
    r.y -= r.y * weight;
    r.z += ((bend.z ?? 0) + (bend.z ? sway * 0.5 * Math.sign(bend.z) : 0) - r.z) * weight;
  }
}

/** how far he floats (0 to 1) before what he carries is put away, and after which it's back as he comes down */
const PUT_AWAY = 0.25;

/** his hands floating, open and loose (`poseHand`'s curl and spread), each its curl swaying a little */
const OPEN_HANDS = { curl: 0.45, spread: 0.12, sway: 0.05 };

/** Opens `hands` loose once what they held is put away (`weight` past `PUT_AWAY`): the warrior's stayed closed round
 *  his hidden sword and shield, a fist round nothing. The right's curl may be a cutscene pose's (`curlR`: flat under
 *  a key held on the palm). */
export function openHands(hands: { L: Hand; R: Hand } | undefined, weight: number, t: number, curlR = OPEN_HANDS.curl): void {
  if (!hands || weight < PUT_AWAY) return;
  poseHand(hands.L, OPEN_HANDS.curl + Math.sin(t * SWAY.rate) * OPEN_HANDS.sway, OPEN_HANDS.spread);
  poseHand(hands.R, curlR + Math.sin(t * SWAY.rate + 1.7) * OPEN_HANDS.sway * (curlR / OPEN_HANDS.curl), OPEN_HANDS.spread);
}

/** Whether a cutscene puts what he carries away for its whole length (`Player.inScene`), as round 23 asks
 *  (Kenneth: weapons kept stowed the whole scene, no flicker); off, it's put away by the pose's and the float's
 *  weight alone, as before: the canary's, which showed his staff for the scene's first and last moments. */
export const SCENE_STOW = { whole: true };

/** What a floating hero carries (his weapons, a shield, a quiver: `Model.carried`), put away while he floats (from
 *  Kenneth: "When floating, remove staff/equipement"), each brought back as it was before the model poses again. */
export class PutAway {
  private readonly hidden: Node[] = [];

  /** Brings back each thing put away (before the model poses again, and as a float ends however it ends). */
  bringBack(): void {
    for (const node of this.hidden) node.visible = true;
    this.hidden.length = 0;
  }

  /** Puts away what of `carried` is shown, while he floats past `PUT_AWAY` (`weight`). */
  hide(carried: readonly Node[], weight: number): void {
    if (weight < PUT_AWAY) return;
    for (const node of carried) {
      if (!node.visible) continue;
      node.visible = false;
      this.hidden.push(node);
    }
  }
}

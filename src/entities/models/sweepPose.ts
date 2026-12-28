// His body and arms in a Power Strike from the side (combat/powerSweep.ts): the weapon level at arm's length, his trunk
// turning with it from the hips.
import { Vec3 } from '../../engine/api/index.ts';
import type { Held } from '../../combat/swordHew.ts';
import { SWEEP, type PowerSweep } from '../../combat/powerSweep.ts';
import { tunable } from '../../core/tuning.ts';
import { clamp, lerp, smooth } from '../../util.ts';
import type { Joints } from './rig.ts';
import { heldBetween } from './swordReadyPose.ts';

const POSE = tunable('sweepPose', {
  /** his fist: how far from his chest's middle, to its own side and up (m), and its share of the weapon's way round */
  out: 0.47, aside: -0.05, up: -0.03, leads: 0.78,
  /** a backhand's fist is this far on past the weapon as it crosses before him (rad): his shoulder is on that side */
  ahead: 0.45,
  /** the weapon's rise or fall from level */
  tilt: -0.02,
  /** the share of its way round his chest turns as he sets off and as he ends, and with a backhand, his hips' share of that
   *  and how far he sinks (m). (A forehand ends across him, where his arm can go no further: his back takes it there) */
  from: 0.5, chest: 0.75, back: 0.55, hips: 0.5, sinks: 0.07,
});

/** `held` with the weapon where the sweep has it. A pair's left is asked for as the right's, then mirrored. */
export function sweptHeld(held: Held, { round, share }: PowerSweep, rightward: boolean): Held {
  const before = Math.cos(Math.min(1, Math.abs(round) / SWEEP.ends) * Math.PI / 2);
  const hand = round * POSE.leads - (rightward ? POSE.ahead * before : 0), palm = rightward ? -1 : 1;
  const swept: Held = {
    at: new Vec3(Math.sin(hand) * POSE.out + POSE.aside, POSE.up, Math.cos(hand) * POSE.out),
    blade: new Vec3(Math.sin(round), POSE.tilt, Math.cos(round)).normalize(),
    elbow: rightward ? new Vec3(-0.65, -0.72, -0.1).normalize() : new Vec3(-0.25, -0.8, -0.5).normalize(),
    palm: new Vec3(0, palm, 0),
  };
  return share >= 1 ? swept : heldBetween(held, swept, share);
}

/** His trunk turned with it, his hips as far as his feet are `planted`, his eyes on ahead. */
export function sweptBody(j: Joints, { round, share }: PowerSweep, planted: number, goes: number, backhand: boolean): void {
  const come = clamp((goes * round / SWEEP.ends + 1) / 2, 0, 1), turned = round * (backhand ? POSE.back : lerp(POSE.from, POSE.chest, smooth(come)));
  // (what his hips can't turn as he steps in, his back does: left out, the weapon stopped 30 degrees short of the arrow)
  const hips = turned * POSE.hips * planted, above = turned - hips;
  const turn = (joint: Joints['hips'], to: number): void => { joint.rotation.y = lerp(joint.rotation.y, to, share); };
  turn(j.hips, hips);
  turn(j.spine, above * 0.4);
  turn(j.chest, above * 0.6);
  turn(j.neck, -(above + hips) * 0.45);
  turn(j.head, -(above + hips) * 0.45);
  j.body.position.y = lerp(j.body.position.y, -POSE.sinks, share * planted);
}

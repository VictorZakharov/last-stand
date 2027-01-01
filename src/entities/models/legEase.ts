// A leg that would jump goes there over a few frames. A lunge's back foot stands on its toes, and as its step began the
// ankle was put down flat under it: the shin turned 25 degrees in a frame, in every recovery of the Sword's.
import { Quat } from '../../engine/api';
import { smooth } from '../../util';
import type { Joints } from './rig';

/** a turn of a joint this much past the last frame's is a jump (rad), and how long it takes to go (s) */
const JUMPS = 0.12;
export const OVER = 0.075;
const NEITHER = [false, false] as const;
const LEGS = [['thighL', 'kneeL', 'ankleL'], ['thighR', 'kneeR', 'ankleR']] as const;

/** its joints as drawn and as solved last, how far each turned as solved, and what of a jump is still to go */
interface Leg { last: Quat[]; solved: Quat[]; turned: number[]; off: Quat[]; left: number }

export class LegEase {
  private readonly legs: Leg[] = LEGS.map(() => ({
    last: [new Quat(), new Quat(), new Quat()], solved: [new Quat(), new Quat(), new Quat()], turned: [0, 0, 0], off: [new Quat(), new Quat(), new Quat()], left: 0,
  }));
  private kept = false;
  private landing = 0;
  private readonly rest = new Quat();
  private readonly turn = new Quat();

  constructor(private readonly swingRate = 0) {}

  /** The legs as solved this frame, a jump of theirs eased if `eases` (one on its way goes on), but never of a leg whose
   *  boot is `down` or will be before the ease is over (his left, his right): eased, the boot he stood on was dragged
   *  10 cm as the other stepped, and both of them 11 cm as his hips were thrown into the next cut. */
  update(j: Joints, dt: number, eases: boolean, down: readonly boolean[] = NEITHER, stairs = false): void {
    // Limit joint speed through both contacts of the first ordinary stride.
    // A key release on the short loft landing can otherwise shut a knee
    // by 30 degrees in a frame as the support foot changes.
    this.landing = stairs ? 0.65 : Math.max(0, this.landing - dt);
    LEGS.forEach((names, side) => {
      const leg = this.legs[side], joints = names.map(name => j[name].quaternion);
      // (the thigh by its way in the body, not on the hips: they turn over a planted foot)
      joints[0].premultiply(j.hips.quaternion);
      const turned = joints.map((joint, i) => joint.angleTo(leg.solved[i]));
      leg.left = Math.max(0, leg.left - dt / OVER);
      // (from what was drawn, so a jump while another is on its way goes on from there)
      if (eases && !down[side] && this.kept && turned.some((angle, i) => angle > leg.turned[i] + JUMPS)) {
        leg.left = 1;
        // (it goes on as fast as it was going: stopped where it was, frame after frame as a step set off, it was left
        // behind by the body and then leapt after it)
        const share = Math.min(...turned.map((angle, i) => angle > 1e-4 ? Math.min(1, (leg.turned[i] + JUMPS / 2) / angle) : 1));
        joints.forEach((joint, i) => leg.off[i].copy(joint).invert().premultiply(this.turn.copy(leg.last[i]).slerp(joint, share)));
      }
      // A target on the next tread can arrive a whole riser higher. Move
      // the chain together, keeping the boot aligned with the shin.
      let share = 1;
      const rate = this.landing > 0 ? (stairs ? 18 : 16) : down[side] ? 0 : this.swingRate;
      if (rate && this.kept && dt > 0) {
        for (let i = 0; i < joints.length; i++) {
          const angle = leg.last[i].angleTo(joints[i]);
          // On flat ground match CarryThrough's toe-off limit so its
          // first unrestricted frame doesn't have to make up lost bend.
          if (angle > 0) share = Math.min(share, rate * dt / angle);
        }
      }
      joints.forEach((joint, i) => {
        leg.turned[i] = turned[i];
        leg.solved[i].copy(joint);
        if (leg.left > 0) joint.premultiply(this.turn.copy(this.rest).slerp(leg.off[i], smooth(leg.left)));
        if (share < 1) joint.slerp(leg.last[i], 1 - share);
        leg.last[i].copy(joint);
      });
      joints[0].premultiply(this.turn.copy(j.hips.quaternion).invert());
    });
    this.kept = true;
  }

  reset(): void { this.kept = false; this.landing = 0; }
}

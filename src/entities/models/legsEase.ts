// His legs as a sit takes them from the leg IK (`ik.ts`) and gives them back. The IK shows its planted legs only at its
// whole weight, the pose's own under it, so the frame a sit began his legs jumped from how he stood to how the pose
// stands (30 degrees at the thigh), and again as the weight came back whole, half a second after he was up. Mixed by
// the weight instead, the two are too far apart half way down by a fire: an ankle whipped 72 cm in three frames. So
// each change is an ease over `takes`, from the legs as they were last shown.
import { Quat, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, damp, smooth } from '../../util';
import type { Joints } from './rig';

/** how long a change takes (s) */
export const LEGS_EASE = tunable('legsEase', { takes: 0.3 });
/** the IK's weight follows what it's asked at this rate, and its legs show from this much of it (as `LegIK` has them) */
const FOLLOWS = 10, SHOWN_FROM = 0.999;

/** One hero's legs over his sits. */
export class LegsEase {
  private readonly joints: readonly Node[];
  private readonly roots: readonly Node[];
  /** the legs as last shown, and as they were when the ease under way began */
  private readonly last: Quat[];
  private readonly from: Quat[];
  /** how much of the ease is left, 1 to 0 */
  private left = 0;
  private weight = 1;
  private planted = true;
  /** whether the change back is still to come */
  private sat = false;
  private seen = false;

  constructor(j: Joints) {
    this.roots = [j.thighL, j.thighR];
    this.joints = [j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR];
    this.last = this.joints.map(() => new Quat());
    this.from = this.joints.map(() => new Quat());
  }

  /** Over the legs as the IK left them this frame, asked for `weight` of them. `sits`: he's at a sit; `stands`: he's
   *  alive and not walking off, else his legs are his stride's at once. */
  apply(dt: number, weight: number, sits: boolean, stands: boolean): void {
    if (dt <= 0) return;
    this.weight = damp(this.weight, weight, FOLLOWS, dt);
    const planted = this.weight >= SHOWN_FROM;
    if (sits) this.sat = true;
    if (planted !== this.planted && this.sat && this.seen) {
      this.last.forEach((turn, i) => this.from[i].copy(turn));
      this.left = 1;
      if (planted && !sits) this.sat = false;
    }
    this.planted = planted;
    if (!stands) this.left = 0;
    if (this.left > 0) this.lay(dt);
    this.joints.forEach((joint, i) => this.last[i].copy(joint.quaternion));
    this.seen = true;
  }

  private lay(dt: number): void {
    this.left -= dt / Math.max(1e-3, LEGS_EASE.takes);
    const share = smooth(clamp(this.left, 0, 1));
    this.joints.forEach((joint, i) => joint.quaternion.slerp(this.from[i], share));
    for (const root of this.roots) root.updateMatrixWorld(true);
  }
}

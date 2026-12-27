// Contact on the keep's stone stair. The village walk drives the whole rig,
// but its interpolated height grid can put a supporting boot between treads.
import { COURT, FRONT, FRONT_FOOT, KEEP_FLOOR, STEP } from '../../data/castlePlan';
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { reachArm, type Joints } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';

const target = new Vec3(), at = new Vec3(), pole = new Vec3();
const yaw = new Quat(), hips = new Quat(), foot = new Quat();
const ease = (v: number) => smooth(clamp(v, 0, 1));
const top = FRONT.edge - FRONT.going / 2;
const level = (i: number) => clamp(KEEP_FLOOR - STEP.rise * i, COURT, KEEP_FLOOR);

export class Treads {
  private slope = 0;
  private sign = 0;
  private left = 0;

  place(j: Joints, goal: { x: number; z: number } | null): void {
    const { root } = j;
    const { x, z } = root.position;
    const weight = ease((z - FRONT.edge + 0.56) / 0.44) * ease((FRONT_FOOT + 0.62 - z) / 0.43);
    if (!weight) { this.sign = 0; return; }
    // At the head of the flight, keep the leading foot of the approach.
    // Each following support is one stone further along that same bearing.
    const step = (z - top) / FRONT.going;
    if (!this.sign) {
      if (!goal || Math.abs(goal.z) < 0.04) return;
      this.slope = goal.x / goal.z;
      this.sign = Math.sign(goal.z);
      const leading = j.ankleL.getWorldPosition(at).z > j.ankleR.getWorldPosition(target).z;
      this.left = (Math.floor(step - 0.15) + Number(leading) + 2) % 2;
    }
    const sign = this.sign;
    const along = 1 / Math.hypot(1, this.slope);
    // The stance shortens at a stair. Leave room to extend the downhill leg.
    const change = (-0.138 + 0.012 * Math.cos(2 * Math.PI * (step - 0.15)) - j.body.position.y) * weight;
    j.body.position.y += change;
    j.hips.getWorldQuaternion(hips).invert();
    root.getWorldQuaternion(yaw);
    pole.set(0, 0, 1).applyQuaternion(yaw).applyQuaternion(hips);
    for (const i of [0, 1]) {
      const thigh = i ? j.thighR : j.thighL, knee = i ? j.kneeR : j.kneeL, ankle = i ? j.ankleR : j.ankleL;
      const parity = i ? 1 - this.left : this.left;
      const from = parity + 2 * Math.floor((step - parity - 0.15) / 2);
      const through = step - 0.15 - from;
      // The heel clears the nosing before descending. Read from the bottom
      // on the way up, the toe rises before coming forward over the lip.
      const t = clamp((through - 0.53) / 0.94, 0, 1);
      const u = ease(t / 0.84);
      const drop = from < 0 ? 0.60 : 0.38;
      const height = level(from) + (level(from + 2) - level(from)) * ease((t - drop) / (1 - drop));
      const arc = Math.sin(Math.PI * t) ** 2;
      const lift = from < 0 ? 0.092 * arc : 0.096 * arc / (1 + arc * (sign > 0 ? 1.1 : 0.35));
      const landing = top + FRONT.going * (from + 2 * u) - sign * 0.05;
      const track = (i ? -1 : 1) * sign * 0.104 / along;
      ankle.getWorldPosition(at);
      at.y -= change * root.scale.y;
      ankle.getWorldQuaternion(foot);
      target.set(x + this.slope * (landing - z) + track, height + lift + 0.034 * root.scale.y, landing);
      // Transfer a foot to level walking while it swings. Blending a
      // planted boot across the approach made it slide along the ground.
      const out = from === 8 ? ease(1 - t / 0.44) : from === 7 ? ease((0.86 - t) / 0.47) : from > 8 ? 0 : 1;
      const into = from === -2 ? ease((t - 0.44) / 0.55) : from === -1 ? ease(t / 0.46) : from < -2 ? 0 : 1;
      const share = Math.min(into, out);
      at.lerp(target, share);
      // The uphill boot gathers under the approaching shin on the paving.
      if (from === 8 && sign < 0) at.y += 0.018 * 4 * share * (1 - share);
      j.hips.worldToLocal(at);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, at, pole, -1, 0.012);
      ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(foot.slerp(yaw, share));
    }
  }
}

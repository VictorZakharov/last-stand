// Contact on the keep's stone stair. The village walk drives the whole rig,
// but its interpolated height grid can put a supporting boot between treads.
import { COURT, FRONT, FRONT_FOOT, KEEP_FLOOR, STEP } from '../../data/castlePlan';
import { Quat, Vec3 } from '../../engine/api/index.ts';
import type { FootShape } from '../../entities/models/ik';
import { reachArm, type Joints } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';

const target = new Vec3(), at = new Vec3(), pole = new Vec3();
const yaw = new Quat(), hips = new Quat(), foot = new Quat();
const ease = (v: number) => smooth(clamp(v, 0, 1));
// Keep both ends of the transfer still as the boot takes or gives up weight.
function transfer(v: number): number {
  const t = clamp(v, 0, 1);
  return t * t * t * (10 + t * (6 * t - 15));
}
const top = FRONT.edge - FRONT.going / 2;
const level = (i: number) => clamp(KEEP_FLOOR - STEP.rise * i, COURT, KEEP_FLOOR);

export class Treads {
  private slope = 0;
  private sign = 0;
  private left = 0;
  private settle = 0;
  private resting = -1;
  private stone = 0;

  constructor(private readonly boots: FootShape[]) {}

  place(j: Joints, goal: { x: number; z: number } | null, dt: number): void {
    const { root } = j;
    const { x, z } = root.position;
    const weight = ease((z - FRONT.edge + 0.56) / 0.44) * ease((FRONT_FOOT + 0.62 - z) / 0.43);
    if (!weight) {
      this.landing(j);
      this.sign = this.settle = 0;
      return;
    }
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
    // A player can stop a guard between steps. Keep the supporting boot
    // planted, lower the moving one to the nearest stone and lift it
    // again before resuming the stride.
    const stopped = !goal || Math.abs(goal.z) < 0.04;
    const choose = stopped && !this.settle;
    if (choose) this.resting = -1;
    this.settle = clamp(this.settle + dt * (stopped ? 2.8 : -3.8), 0, 1);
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
      const leaving = from === -2 && sign < 0;
      // Lift the sole before drawing it across the stone. On the way up,
      // finish moving forward before the boot takes the guard's weight.
      const toeOff = 0.035;
      const u = from < 0 ? ease(t / (leaving ? 0.75 : 0.84)) : ease((t - toeOff) / (0.84 - toeOff));
      const drop = from < 0 ? 0.60 : 0.38;
      const height = level(from) + (level(from + 2) - level(from)) * ease((t - drop) / (1 - drop));
      const arc = Math.sin(Math.PI * t) ** 2;
      // Delay the last toe-off until the village gait has taken the load.
      const lift = leaving ? 0.008 * ease((0.96 - t) / 0.16) + 0.08 * arc * ease((0.76 - t) / 0.34)
        : from < 0 ? 0.092 * arc : 0.096 * arc / (1 + arc * (sign > 0 ? 1.1 : 0.35));
      const landing = top + FRONT.going * (from + 2 * u) - sign * 0.05;
      const track = (i ? -1 : 1) * sign * 0.104 / along;
      ankle.getWorldPosition(at);
      at.y -= change * root.scale.y;
      ankle.getWorldQuaternion(foot);
      const sole = this.boots[i].sole * root.scale.y;
      target.set(x + this.slope * (landing - z) + track, height + lift + sole, landing);
      if (choose && t > 0 && t < 1) {
        this.resting = i;
        this.stone = from + Math.round(2 * u);
      }
      // Transfer a foot to level walking while it swings. Blending a
      // planted boot across the approach made it slide along the ground.
      const out = from === 8 ? transfer(1 - t / 0.44) : from === 7 ? ease((0.86 - t) / 0.47) : from > 8 ? 0 : 1;
      const into = leaving ? ease((t - 0.34) / 0.42)
        : from === -2 ? ease((t - 0.44) / 0.55) : from === -1 ? ease(t / 0.46) : from < -2 ? 0 : 1;
      const share = Math.min(into, out);
      at.lerp(target, share);
      if (from === -1 && sign < 0) at.y += 0.028 * Math.sin(Math.PI * Math.sqrt(share));
      if (this.settle && i === this.resting) {
        const wait = ease(this.settle);
        const restZ = top + FRONT.going * this.stone - sign * 0.05;
        target.set(x + this.slope * (restZ - z) + track, level(this.stone) + sole, restZ);
        at.lerp(target, wait);
        at.y += 0.05 * Math.sin(Math.PI * wait);
      }
      // The uphill boot gathers under the approaching shin on the paving.
      if (from === 8 && sign < 0) at.y += 0.018 * 4 * share * (1 - share);
      j.hips.worldToLocal(at);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, at, pole, -1, 0.012);
      ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(foot.slerp(yaw, share));
    }
    // On the level landing the returning walk may resume on either foot
    // after a wait. Carry the weight on the lower sole until it takes over.
    this.landing(j);
  }

  private landing(j: Joints): void {
    const { root } = j;
    const z = root.position.z;
    const distance = Math.max(FRONT.edge - z, z - FRONT_FOOT);
    if (distance <= 0.12 || distance >= 1.1) return;
    let lowest = Infinity;
    for (const i of [0, 1]) {
      const ankle = i ? j.ankleR : j.ankleL;
      const { heel, toe, sole } = this.boots[i];
      for (const end of [-heel, toe]) {
        ankle.localToWorld(at.set(0, -sole, end));
        lowest = Math.min(lowest, at.y);
      }
    }
    const gap = lowest - (z < FRONT.edge ? KEEP_FLOOR : COURT);
    const blend = ease((distance - 0.12) / 0.15) * ease((1.1 - distance) / 0.24);
    j.body.position.y -= clamp(gap - 0.008, 0, 0.035) * blend / root.scale.y;
  }
}

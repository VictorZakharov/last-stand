// The Warrior running with his Sword at his belt. The boot bears the change of direction first. His breastplate
// follows, then the free arm, while the other hand stays with the case. None of these offsets moves the player.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, damp, smooth } from '../../util';
import { WEIGHTY } from '../movement';
import { ROM, wristTurn, type BodyShape } from './anatomy';
import { solveArm } from './armIK';
import { ArmSway } from './armSway';
import type { Carriage } from './carriage';
import type { LegIK } from './ik';
import type { Joints } from './rig';

const RAD = Math.PI / 180;
// Angles in degrees, distances in metres at rig scale, joint delays in radians of the stride.
const DRIVE = tunable('swordRun', {
  on: 1, lean: 5, load: 4, unwind: 4, elbowLag: 0.65, handLag: 1.1,
  lift: 0.16, reach: 0.24, across: 0.07, lead: 8, look: 12, bank: 1.5, balance: 0.14,
  trail: 6,
});

/** Whether the study is on, for paired takes on the same steering course. */
export const swordRunOn = (): boolean => !!DRIVE.on;

/** A lift that joins the solver at both ends with zero velocity. */
function lift(at: number, peak: number): number {
  return smooth(clamp(at < peak ? at / peak : (1 - at) / (1 - peak), 0, 1));
}

/** A single body's response to ground contact and changes of speed. */
export class SwordRun {
  private readonly arm = new ArmSway();
  private readonly facing = new Quat();
  private readonly wrist = new Vec3();
  private readonly pole = new Vec3();
  private readonly point = new Vec3();
  private readonly wristBase = new Vec3();
  private readonly palm = new Quat();
  private readonly planted = [0, 0];
  private readonly shoulder = new Quat();
  private readonly elbow = new Quat();
  private readonly tip = new Quat();
  private stride = 0;
  private push = 0;
  private steer = 0;
  private bank = 0;
  private load = 0;

  /** Drop the last stride when the Sword comes out, or the body is placed again. */
  reset(): void {
    this.stride = this.push = this.steer = this.bank = this.load = 0;
    this.planted[0] = this.planted[1] = 0;
    this.arm.rest(0, 0);
  }

  /** Follow the supporting boot after the leg solve. Leave the sole and the length of the stride to IK. */
  carry(j: Joints, legs: LegIK, motion: Carriage, dt: number, move: number, cycle: number, free: number): void {
    if (!DRIVE.on || !free || (move === 0 && !this.stride)) return this.reset();
    const phase = legs.bodyPhase(cycle);
    const stride = free * smooth(clamp((move - 0.2) / 0.6, 0, 1));
    if (!this.stride && stride) this.arm.rest(phase, this.drive(legs));
    this.stride = stride;

    // Read the acceleration the feet actually produced, including a key release. Let his weight travel
    // on briefly as the legs brake. His chest catches up later than the turn of his head.
    const across = clamp(motion.across / WEIGHTY.brake, -1, 1) * stride;
    const push = clamp(motion.ahead / WEIGHTY.brake, -1, 1) * stride;
    this.steer = damp(this.steer, across, 17, dt);
    this.bank = damp(this.bank, this.steer, 9, dt);
    this.push = damp(this.push, push, 10, dt);
    let support = 0;
    // The engine sends the foot state and swing progress back to the rig. Time support from contact.
    for (let side = 0; side < 2; side++) {
      this.planted[side] = legs.feet[side].state === 'plant' ? this.planted[side] + dt : 0;
      support = Math.max(support, lift(this.planted[side] / 0.18, 0.35));
    }
    this.load = damp(this.load, stride * support, 32, dt);
    // The heavy chest carries on over the braking foot and trails his first push. Keep both thigh roots
    // still when the pelvis tips over them, including their small offset below the belt.
    const tilt = RAD * (stride * DRIVE.lean + this.load * DRIVE.load - DRIVE.trail * this.push);
    this.overHips(j);
    const turn = RAD * DRIVE.unwind * stride * Math.sin(phase);
    const roll = RAD * DRIVE.bank * this.bank;
    const look = RAD * DRIVE.look * this.steer;
    j.spine.rotation.x += 0.65 * tilt;
    j.spine.rotation.z -= 0.6 * roll;
    j.chest.rotation.x += 0.35 * tilt;
    j.chest.rotation.y += RAD * DRIVE.lead * this.steer - turn;
    j.chest.rotation.z -= 0.4 * roll;
    j.neck.rotation.x -= tilt * 0.55;
    j.head.rotation.x -= tilt * 0.35;
    j.neck.rotation.z += 0.55 * roll;
    j.head.rotation.z += 0.35 * roll;
    j.neck.rotation.y += 0.55 * (turn + look);
    j.head.rotation.y += 0.35 * turn + 0.45 * look;
    if (stride) {
      j.head.getWorldQuaternion(this.facing);
      const right = this.point.set(1, 0, 0).applyQuaternion(this.facing).y;
      const up = this.point.set(0, 1, 0).applyQuaternion(this.facing).y;
      j.head.rotateZ(-Math.atan2(right, up) * stride * 0.65);
    }
  }

  private overHips(j: Joints): void {
    const { hips, thighL, thighR, spine } = j;
    const left = this.flexion(thighL.quaternion);
    const right = this.flexion(thighR.quaternion);
    const [min, max] = ROM['hip.flexion'];
    const pitch = clamp(0, min * RAD - Math.min(left, right), max * RAD - Math.max(left, right));
    if (Math.abs(pitch) < 1e-6) return;
    const axle = this.point.set(0, thighL.position.y, thighL.position.z);
    this.tip.setFromAxisAngle(this.wristBase.set(1, 0, 0), pitch);
    this.wrist.copy(axle).applyQuaternion(this.tip);
    j.body.position.add(axle.sub(this.wrist).applyQuaternion(hips.quaternion).applyQuaternion(j.body.quaternion));
    hips.quaternion.multiply(this.tip);
    this.tip.invert();
    thighL.quaternion.premultiply(this.tip);
    thighR.quaternion.premultiply(this.tip);
    spine.quaternion.premultiply(this.tip);
  }

  private flexion(orientation: Quat): number {
    const leg = this.point.set(0, -1, 0).applyQuaternion(orientation);
    return Math.atan2(leg.z, -leg.y);
  }

  private drive(legs: LegIK): number {
    return (legs.thighForward(0) - legs.thighForward(1)) / 1.15;
  }

  /** Swing the free arm as a chain, before fitting the mail and seating the grip. */
  pump(j: Joints, legs: LegIK, body: BodyShape, cycle: number, dt: number): void {
    if (!this.stride) {
      this.shoulder.copy(j.shoulderR.quaternion);
      this.elbow.copy(j.elbowR.quaternion);
      return;
    }

    // The rig can be under a turning parent. Transform both the wrist and elbow preference into world space.
    const phase = legs.bodyPhase(cycle);
    // The settled stride is periodic. Give the thighs more say as he shortens a step in a turn.
    const changing = Math.min(1, Math.abs(this.bank) + Math.abs(this.push) + 1 - this.stride);
    this.arm.follow(phase, Math.sin(phase) * (1 - changing) + this.drive(legs) * changing);
    const forward = this.arm.late(0);
    const bend = this.arm.late(DRIVE.elbowLag);
    const outside = Math.max(0, this.bank);
    j.root.getWorldQuaternion(this.facing);
    const wrist = this.wrist.set(
      DRIVE.across * forward - 0.015 - DRIVE.balance * outside,
      -0.30 + DRIVE.lift * (0.65 * forward + 0.35 * bend) + 0.055 * forward ** 2,
      0.214 + DRIVE.reach * forward - 0.109 * forward ** 2,
    ).applyQuaternion(this.facing).multiplyScalar(j.root.scale.x);
    wrist.add(j.shoulderR.getWorldPosition(this.point));
    const pole = this.pole.set(-0.23 - 0.5 * outside, -0.65, -1).applyQuaternion(this.facing);
    if (this.stride < 1) {
      wrist.lerp(j.handR.getWorldPosition(this.point), 1 - this.stride);
      j.elbowR.getWorldPosition(this.point).sub(j.shoulderR.getWorldPosition(this.wristBase));
      pole.lerp(this.point.normalize(), 1 - this.stride);
    }
    solveArm(j, false, { wrist, pole, body, keep: 24, remember: false });
    const follow = 1 - Math.exp(-19 * dt);
    j.shoulderR.quaternion.copy(this.shoulder.slerp(j.shoulderR.quaternion, follow));
    j.elbowR.quaternion.copy(this.elbow.slerp(j.elbowR.quaternion, follow));
  }

  /** Only the visible hand trails the elbow. The hand joint itself holds the Sword in its case. */
  relax(j: Joints, visible: Quat): void {
    if (!this.stride) return;
    const bend = this.arm.late(DRIVE.elbowLag);
    const trail = this.arm.late(DRIVE.handLag);
    wristTurn(10 - 5 * trail, 3 * trail, -3 + 6 * (trail - bend), false, this.palm);
    this.palm.premultiply(this.facing.copy(j.handR.quaternion).invert());
    visible.slerp(this.palm, this.stride);
  }
}

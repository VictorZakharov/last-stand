// The Ranger and Mage brake in a shorter distance than a Warrior in armour.
// Use the quick recovery steps throughout the stop. Their own hand passes
// still fit the bow, string, crossbow or staff after the legs have settled.
import { Vec3 } from '../../engine/api';
import type { AnimState } from '../../types';
import { clamp, lerp, smooth } from '../../util';
import { groundHeight } from '../../world/ground';
import { IK, type LegIK } from './ik';
import { LegEase } from './legEase';
import type { Joints } from './rig';
import { stairContacts, type StairPass } from './stairRun';
import { CarryThrough, StrideRecovery } from './strideRecovery';

export class LightStride {
  private readonly here = new Vec3();
  private readonly last = new Vec3();
  private readonly goal = new Vec3();
  private readonly velocity = new Vec3();
  private readonly landing = new LegEase(16);
  private recovery?: StrideRecovery;
  private carry?: CarryThrough;
  private pass?: StairPass;
  private yaw = 0;
  private moving = false;
  private stairs = false;
  private still = 0;
  private braking = false;

  // At full roll the outside corner of a box extends beyond a rounded
  // boot. The dressed Ranger has a narrower heel than the Mage.
  constructor(private readonly j: Joints, private readonly legs: LegIK, private readonly soleInset: number) {}

  reset(): void {
    this.legs.forwardBalance = false;
    this.carry = this.recovery = this.pass = undefined;
    this.moving = this.stairs = this.braking = false;
    this.landing.reset();
  }

  /** Sample the last visible soles before resetPose. Don't filter any action or aim. */
  begin(st: AnimState, eyes: boolean, aiming: boolean): number {
    const { j, legs } = this;
    const { dt, move } = st;
    const data = j.root.userData;
    const goal = data.headed as Vec3 | undefined;
    if (!IK || !goal || eyes || aiming || st.action || st.dead >= 0 || st.sit || st.over ||
      st.puts || st.flinch || st.guard || st.chairStep || dt > 0.12) {
      this.reset();
      return move;
    }
    legs.forwardBalance = true;
    this.stairs = !!data.onStairs;
    this.pass = this.stairs ? data.stairPass : undefined;
    if (this.stairs) {
      this.carry = this.recovery = undefined;
      this.braking = false;
      // Measure the first ordinary stride from the landing. Measuring it
      // from the bottom of the flight makes it look like a teleport and
      // discards the knee's last angle just as it leaves the tread.
      j.root.getWorldPosition(this.last);
      return this.pass ? lerp(move, 0.68, this.pass.weight) : move;
    }
    if (dt <= 0) return move;
    j.root.getWorldPosition(this.here);
    const facing = this.velocity.set(0, 0, 1).transformDirection(j.root.matrixWorld);
    const yaw = Math.atan2(facing.x, facing.z);
    const moving = goal.lengthSq() > (data.brakingForObstacle ? 1.1 ** 2 : 0.001);
    const changed = moving !== this.moving || (moving && goal.dot(this.goal) < 0);
    this.velocity.subVectors(this.here, this.last).multiplyScalar(1 / dt);
    if (this.velocity.lengthSq() > 16 ** 2) {
      this.reset();
      legs.forwardBalance = true;
    }
    if (!this.carry) {
      this.carry = new CarryThrough(j, legs, groundHeight);
      this.still = 1;
    } else {
      // At speed the gait already has a landing planned for this stride.
      // Let that foot come down before gathering the short steps. Projecting
      // a full sprint into a short step pulled the trailing heel up to the hip.
      if (changed) this.braking = !moving;
      if ((changed || this.braking) && !this.recovery && this.velocity.lengthSq() < 2.8 ** 2) {
        this.recovery = new StrideRecovery(j, legs, groundHeight, this.last, this.here, yaw, this.yaw);
      }
    }
    if (this.recovery && !this.recovery.advance(dt, this.velocity, changed, moving)) this.recovery = undefined;
    if (this.recovery) this.braking = false;
    this.still = moving || this.recovery ? 0 : this.still + dt;
    this.goal.copy(goal);
    this.last.copy(this.here);
    this.yaw = yaw;
    this.moving = moving;
    return move;
  }

  /** A walking step also turns the shoulders against the hips. Keep the
   * gaze steady while that weight rolls across the planted foot. */
  walk(phase: number, move: number): void {
    if (!this.carry && !this.stairs) return;
    // Keep a little flexion through idle breathing and the last step.
    const ready = 0.05 * (1 - move);
    this.j.spine.rotation.x += ready;
    this.j.neck.rotation.x -= ready;
    const strength = smooth(clamp(move * 4, 0, 1)) * (1 - smooth(clamp((move - 0.27) / 0.25, 0, 1)));
    const round = Math.sin(phase) * strength;
    this.j.hips.rotation.y -= 0.035 * round;
    this.j.spine.rotation.y += 0.032 * round;
    this.j.chest.rotation.y += 0.05 * round;
    this.j.neck.rotation.y -= 0.068 * round;
    this.j.head.rotation.y -= 0.025 * round;
  }

  /** After the ground pass and before the final fit of the hands and cloth. */
  plant(dt: number, fitArms: boolean): void {
    if (this.stairs) {
      stairContacts(this.j, this.legs, this.landing, dt, this.pass);
    } else if (this.carry) {
      this.recovery?.apply(this.here, this.yaw, dt, this.moving);
      this.carry.followFeet(dt, this.still < 0.45);
      if (!fitArms) this.settle(dt);
      const down = this.legs.contacts.map(foot => foot.state === 'plant');
      if (this.recovery) {
        if (!down[0]) this.legs.gatherHeel(0);
        if (!down[1]) this.legs.gatherHeel(1);
      }
      this.landing.update(this.j, dt, false, down);
      if (this.still === 0 || this.braking) this.legs.settleSupport(this.soleInset);
    }
  }

  /** A free arm can be refitted after the legs have moved. */
  settle(dt: number): void {
    this.carry?.followUpper(dt, this.still < 0.45);
  }
}

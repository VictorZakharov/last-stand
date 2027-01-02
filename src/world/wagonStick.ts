// The shaft is vertical. Aim the wrist along the forearm, then put that
// same grip in the palm. The cuff stays free as he leans in to greet us.
import { GRINDER, STAFF } from '../data/wagonStops';
import { Vec3 } from '../engine/api/index.ts';
import { fistReach, hold, type HandJoints } from '../entities/models/hands';
import { reachArm, type Joints } from '../entities/models/rig';
import { clamp, damp, smooth } from '../util';

export const STICK_RADIUS = 0.019;
export const STICK_GRIP = 1.14;
export const CRANK = { throw: 0.113, radius: 0.018, out: 0.34 };

/** Refit the wrist to the forearm before closing the fingers. The cane and
 * crank both stand in the croft's frame, even when viewed from the ward. */
function gripAt(j: Joints, hand: HandJoints, left: boolean, axis: Vec3, radius: number) {
  const shoulder = left ? j.shoulderL : j.shoulderR;
  const elbow = left ? j.elbowL : j.elbowR, end = left ? j.handL : j.handR;
  const pole = new Vec3(left ? 0.45 : -0.55, -1, -0.45);
  const wrist = new Vec3(), offset = new Vec3(), forearm = new Vec3();
  const grip = radius / j.root.scale.x;
  return (target: Vec3) => {
    j.root.parent?.localToWorld(target);
    forearm.set(-1, 0, 0);
    const passes = left ? 4 : 2;
    for (let i = 0; i < passes; i++) {
      fistReach(hand, axis, forearm, grip, offset);
      j.chest.worldToLocal(wrist.copy(target).sub(offset));
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole);
      if (i === passes - 1) break;
      elbow.getWorldPosition(forearm).sub(end.getWorldPosition(offset));
      forearm.addScaledVector(axis, -forearm.dot(axis)).normalize();
    }
    hold(hand, axis, grip, forearm);
  };
}

export function elderGrip(j: Joints, hand: HandJoints) {
  const target = new Vec3(), grip = gripAt(j, hand, false, new Vec3(0, 1, 0), STICK_RADIUS);
  return () => grip(target.set(STAFF.x, STICK_GRIP, STAFF.z));
}

export function crankGrip(j: Joints, hand: HandJoints) {
  const target = new Vec3(), grip = gripAt(j, hand, true, new Vec3(0, 0, 1), CRANK.radius);
  return (angle: number) => grip(target.set(GRINDER.x + CRANK.throw * Math.cos(angle),
    GRINDER.y + CRANK.throw * Math.sin(angle), GRINDER.z + CRANK.out));
}

/** A long pass and a lighter finish, pausing to look along the edge.
 * Slow the stone under his hand when he stops to greet a visitor. */
export class Sharpening {
  angle = 0;
  lean = 0;
  roll = 0;
  turn = 0.15;
  nod = 0;
  glance = 0;
  private work = 1.2;
  private greeting = 0;
  private listening = 0;
  private near = false;
  private owed = 0;

  /** The clock always advances. Sample the two grip solves and wheel together from far down the road. */
  poseStep(dt: number, cameraGapSq: number) {
    this.owed += dt;
    if (cameraGapSq > 30 * 30 && this.owed < 0.1 - 1e-8) return 0;
    const elapsed = this.owed;
    this.owed = 0;
    return elapsed;
  }

  step(dt: number, distance: number, attention: number, speaking = false) {
    if (!this.near && distance < 5.8 && !this.greeting) this.greeting = 2.35;
    this.near = distance < (this.near ? 6.7 : 5.8);
    this.greeting = Math.max(0, this.greeting - dt);
    const ease = (x: number) => smooth(clamp(x, 0, 1));
    this.listening = clamp(this.listening + (speaking ? dt : -dt) / 0.52, 0, 1);
    const pause = Math.max(ease(this.listening), ease(Math.min(this.greeting, 2.35 - this.greeting) / 0.68));
    this.nod = 0.15 * ease(1 - Math.abs(this.greeting - 1.17) / 0.44);
    this.work = (this.work + dt * (1 - pause)) % 11.6;
    const t = this.work;
    const stroke = (start: number, end: number) => ease(Math.min(t - start, end - t) / 0.76);
    const grind = 3.15 * stroke(0, 5.15) + 2.42 * stroke(5.8, 9.68);
    this.angle -= dt * grind * (1 - pause) * (1 - 0.11 * Math.sin(this.angle));
    const check = stroke(9.28, 11.6) * (1 - pause);
    const glance = distance < 12.8 ? Math.max(pause, stroke(4.35, 6.67)) : 0;
    this.glance = damp(this.glance, glance, 6, dt);
    this.turn = damp(this.turn, 0.15 + (0.105 * attention - 0.15) * this.glance, 7, dt);
    this.lean = 0.128 + 0.042 * check + 0.024 * Math.cos(this.angle) - 0.052 * pause + 0.18 * this.nod;
    this.roll = -0.052 - 0.026 * check + 0.024 * Math.sin(this.angle);
  }
}

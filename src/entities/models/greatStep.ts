// A passing step through a two-handed chain. The feet, hips and weapon share the same clock.
import { Vec3, Quat, type Node } from '../../engine/api/index.ts';
import { reachArm, type Joints } from './rig';
import { clampAnkle, elevationLimit, rotationRange, shoulderAngles, twistAngle } from './anatomy';
import { GREAT_BODY } from './greatChain';
import { linked, read } from './swordChain';
import { heldBetween } from './swordReadyPose';
import type { Held } from '../../combat/swordHew';
import { curve, type Keys } from './motion';
import { clamp, lerp, smooth } from '../../util';

const cuts = ['open', 'back', 'drive'] as const;

/** At a keyed beat: chest turn, forward fold, bank, sink, left, forward and pelvis turn (degrees and cm). */
type BodyKey = [number, number, number, number, number, number, number, number];
type Cut = typeof cuts[number];
/** Beat, share, hand relative to chest (cm), direction of the haft. */
type GripKey = [number, number, number, number, number, number, number, number];
/** Beat and the directions of the palm (hero space) and elbow (chest space). */
type ArmKey = [number, number, number, number, number, number, number];
/** Seconds, ankle left and forward in world space, lift (m), foot yaw and toe-down pitch (degrees). */
type StepKey = [number, number, number, number, number, number];
/** A two-handed weapon can replace any of the three cuts and pose the steps that join them. */
export type StrikeBody = Partial<Record<Cut, BodyKey[]>> & {
  /** Seconds since the first tap and continuous beat, including the check in each target and recovery. */
  pace?: [number, number][];
  /** Seconds from the start of the film, left and forward (m). */
  travel?: [number, number, number][];
  boots?: Record<'L' | 'R', StepKey[]>;
  /** Forward travel removed in place, changing support only while that boot is off the ground. */
  stance?: Record<'L' | 'R' | 'hips', Keys>;
  /** Weapon face in hero space at the end of each wind-up. */
  wound?: [number, number, number][];
  weapon?: GripKey[];
  /** Pose the fist and haft in the moving rib cage's axes before the two arms solve. */
  fromChest?: boolean;
  arm?: ArmKey[];
  /** Continuous beat and total degrees of roll about the Greataxe haft since the first tap. */
  roll?: [number, number][];
  /** Continuous beat and how far both hands have gone up the haft from their striking grip (cm). */
  slide?: [number, number][];
};

/** Keep the arm columns of the great weapon's shared stance. Make separate rows so a Maul or another
 *  Warrior posed between frames can never see the axe's turn. Link only after replacing the end keys. */
export function prepareStrike(keys: StrikeBody, share = 1) {
  const body = linked(cuts.map(cut => {
    const rows = GREAT_BODY[cut].map(row => [...row]);
    const seen = new Set<number>();
    for (const key of keys[cut] ?? []) {
      const row = rows.find(([beat]) => beat === key[0]);
      if (!row || seen.has(key[0]) || key.length !== 8 || !key.every(Number.isFinite)) {
        throw Error(`Invalid or repeated ${cut} body key at ${key[0]}`);
      }
      seen.add(key[0]);
      for (const [i, column] of [1, 2, 3, 4, 5, 6, 10].entries()) row[column] += (key[i + 1] - row[column]) * share;
    }
    return rows;
  }));
  return { keys, body };
}

export interface GreatStep {
  take: ReturnType<typeof prepareStrike>;
  /** Continuous beat, and seconds along the footwork. */
  at: number;
  time: number;
  travelling: boolean;
}

/** Pose the leading fist in the moving rib cage before fitting either arm. The pole stays in chest
 *  space but the palm (and the targets of the arm solver) are in hero space. */
export function carriedBy(j: Joints, base: Held, { take: { keys }, at }: GreatStep): Held {
  if (!keys.weapon) return base;
  const [weight, x, y, z, dx, dy, dz] = read(keys.weapon, at);
  if (weight <= 0) return base;
  const blade = new Vec3(dx, dy, dz).normalize();
  const fist = new Vec3(x, y, z).multiplyScalar(0.01);
  if (keys.fromChest) {
    const chest = j.root.getWorldQuaternion(new Quat()).invert().multiply(j.chest.getWorldQuaternion(new Quat()));
    fist.applyQuaternion(chest);
    blade.applyQuaternion(chest);
  }
  const arm = keys.arm && read(keys.arm, at);
  const palm = arm ? new Vec3().fromArray(arm).projectOnPlane(blade).normalize()
    : base.palm.clone().applyQuaternion(new Quat().setFromUnitVectors(base.blade, blade));
  const elbow = arm ? new Vec3().fromArray(arm, 3).normalize() : base.elbow;
  return heldBetween(base, { at: fist, blade, palm, elbow }, weight);
}

/** The studio opponent retreats 1.4 m. In play pursuit owns that travel, including stopping at
 *  walls and backing off close foes. Keep the sideways transfer and the lean over each planted boot.
 *  Rebase a boot only during its flight so it cannot skate backwards with the hips. */
const axeStance = {
  hips: [[0, -0.512], [0.55, -0.27], [0.82, 0.017], [1.14, 0.21], [1.483, 0.455],
    [1.88, 0.60], [2.353, 0.839], [3.55, 0.88]],
  L: [[0.38, -0.512], [0.737, 0.025], [1.39, 0.025], [1.715, 0.59], [1.973, 0.59], [2.262, 0.86]],
  R: [[0.758, -0.29], [1.357, 0.47], [2.795, 0.47], [3.05, 0.88]],
} as const satisfies Record<string, Keys>;
const rad = Math.PI / 180;

/** The blend back from the low lift can rotate the upper arm farther behind him than either
 *  pose. Keep the elbow in the shoulder's arc before seating the lower fist on the haft. */
export function lowerElbow(j: Joints): void {
  const arm = j.shoulderR.quaternion;
  const { plane, elevation, rotation } = shoulderAngles(arm, false);
  const height = elevation > 165 ? elevation : Math.min(elevation, elevationLimit(plane));
  const [low, high] = rotationRange(height);
  const turn = Math.min(high, Math.max(low, rotation));
  if (height === elevation && turn === rotation) return;
  const up = new Vec3(0, 1, 0), swing = new Quat();
  twistAngle(arm, up, swing);
  if (height < elevation) swing.slerp(new Quat(), 1 - height / elevation);
  arm.copy(swing).multiply(new Quat().setFromAxisAngle(up, -turn * rad));
}

/** In the studio the root follows the sparring partner. In play the collision body stays under
 *  player control. Solve in the hero's axes in both cases, even on a turned or scaled root. */
export function stepUnder(j: Joints, { take: { keys }, time, travelling }: GreatStep, share: number,
  from?: GreatStep, gather = 1): void {
  if (!keys.travel || !keys.boots || share <= 0) return;
  const stance = keys.stance ?? axeStance;
  const [x, z] = read(keys.travel, time);
  if (!travelling) {
    // Bring the pelvis off the front foot with the weight transfer. Jumping to
    // the opener's lateral offset here whips the shin around its planted toe.
    let left = x, ahead = z - curve(stance.hips, time);
    if (from && gather < 1) {
      const [side, forward] = read(keys.travel, from.time);
      const k = smooth(Math.min(1, gather * 1.5));
      left = lerp(side, left, k);
      ahead = lerp(forward - curve(stance.hips, from.time), ahead, k);
    }
    j.body.position.x += left * share;
    j.body.position.z += ahead * share;
  }
  const root = j.root.getWorldQuaternion(new Quat());
  const hips = j.hips.getWorldQuaternion(new Quat()).invert().multiply(root);
  for (const side of ['L', 'R'] as const) {
    const boot = (t: number) => {
      const frame = read(keys.boots![side], t);
      frame[1] -= travelling ? z : curve(stance[side], t);
      return frame;
    };
    const now = boot(time);
    if (from && gather < 1) {
      // A buffered opener interrupts the chop's lift. Pull the rear foot back under
      // him first and let the front one push off into the next cut.
      const was = boot(from.time);
      const k = smooth(clamp(side === 'R' ? gather * 1.45 : (gather - 0.32) / 0.68, 0, 1));
      for (let i = 0; i < now.length; i++) now[i] = lerp(was[i], now[i], k);
      now[2] += 0.06 * Math.sin(k * Math.PI);
    }
    const [left, ahead, lift, yaw, pitch] = now;
    const foot = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), yaw * rad);
    const front = new Vec3(0, 0, 1).applyQuaternion(foot);
    const toe = new Vec3(left - (travelling ? x : 0), lift, ahead)
      .addScaledVector(front, 0.16);
    foot.multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), pitch * rad));
    const target = toe.add(new Vec3(0, 0.081, -0.16).applyQuaternion(foot));
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    const gait = share < 1 ? [thigh, knee, ankle].map(part => part.quaternion.clone()) : undefined;
    // As he turns over the planted left toe the knee follows part of the pelvis
    // rotation. The foot stays put. Locking both to its heading buckled the knee inward.
    if (!travelling && side === 'L' && yaw > 10) {
      const up = new Vec3(0, 1, 0);
      const turn = -twistAngle(hips, up) - yaw * rad;
      front.applyAxisAngle(up, clamp(turn * 0.4, 0, 12 * rad) * smooth(Math.min(1, (yaw - 10) / 20)));
    }
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(j.root.localToWorld(target)),
      front.applyQuaternion(hips), -1, 0.015);
    knee.updateWorldMatrix(true, false);
    ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(root).multiply(foot));
    if (gait) [thigh, knee, ankle].forEach((part, i) => part.quaternion.slerp(gait[i], 1 - share));
    clampAnkle(ankle.quaternion, side === 'L', !lift);
  }
}

// Direction of the cutting bit in the hero's frame as he finishes winding up each cut.
// Taken from the studio's drawn edge. A new chain can begin anywhere in the previous
// recovery, so parallel transport alone would accumulate roll with every repetition.
const wound = [new Vec3(0, 0.53, 0.85), new Vec3(0, -0.73, -0.69), new Vec3(0.26, 0.90, 0.35)];

/** Parallel transport the edge along the haft's path. Let the other bit lead on the return
 *  instead of turning the axe over twice. All history belongs to this Warrior. */
export class AxeGrip {
  private readonly shaft = new Vec3();
  private readonly edge = new Vec3();
  private slide = 0;
  private turn = 0;
  private roll = 0;

  get active(): boolean { return !!(this.turn || this.slide || this.shaft.lengthSq()); }

  reset(): void {
    this.shaft.set(0, 0, 0);
    this.slide = this.turn = this.roll = 0;
  }

  pose(root: Node, axe: Node, mount: number, step: GreatStep | undefined, dt: number): number {
    const keys = step?.take.keys;
    if (step && keys?.roll) {
      const held = root.getWorldQuaternion(new Quat()).invert().multiply(axe.parent!.getWorldQuaternion(new Quat()));
      const next = new Vec3(0, 1, 0).applyQuaternion(held);
      if (this.shaft.lengthSq() === 0) this.edge.set(1, 0, 0).applyQuaternion(axe.quaternion).applyQuaternion(held);
      else this.edge.applyQuaternion(new Quat().setFromUnitVectors(this.shaft, next));
      const roll = curve(keys.roll, step.at) * rad;
      if (this.shaft.lengthSq() && Math.abs(roll - this.roll) < 0.5) this.edge.applyAxisAngle(next, roll - this.roll);
      this.roll = roll;
      this.shaft.copy(next);
      const cut = Math.floor(step.at / 2), beat = step.at - cut * 2;
      if (!step.travelling && beat > 0.12 && beat <= 0.58) {
        const face = keys.wound ? new Vec3().fromArray(keys.wound[cut]) : wound[cut].clone();
        const want = face.projectOnPlane(next).normalize();
        const diff = Math.atan2(next.dot(this.edge.clone().cross(want)), this.edge.dot(want));
        // Either edge can lead. Take the shorter turn before the swing accelerates.
        const by = Math.atan2(Math.sin(2 * diff), Math.cos(2 * diff)) / 2;
        this.edge.applyAxisAngle(next, by * Math.min(1, 22 * dt) * smooth(Math.min(1, (beat - 0.12) / 0.23)));
      }
      const local = this.edge.clone().applyQuaternion(held.invert());
      this.turn = Math.atan2(-local.z, local.x) - mount;
      this.slide = keys.slide ? -curve(keys.slide, step.at) / 100 : 0;
    } else {
      this.shaft.set(0, 0, 0);
      // Return from one or two taps without snapping the closer grip back to its full reach.
      const decay = Math.exp(-dt * 16);
      this.slide *= decay;
      this.turn = Math.atan2(Math.sin(this.turn * 2), Math.cos(this.turn * 2)) * 0.5 * decay;
      if (Math.abs(this.turn) + Math.abs(this.slide) < 0.001) this.reset();
    }
    axe.rotation.y = mount + this.turn;
    return axe.position.y = this.slide;
  }
}

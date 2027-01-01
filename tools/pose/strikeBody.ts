// Pose a two-handed chain on the game's beats, with its grip, leg IK and hit response.
// The linked curves in swordChain keep references to the rows in greatChain.
import { GREAT_BODY } from '../../src/entities/models/greatChain';
import { read } from '../../src/entities/models/swordChain';
import { Vec3, Quat, type Node } from '../../src/engine/api/index.ts';
import { reachArm, type Joints } from '../../src/entities/models/rig';
import { clampAnkle } from '../../src/entities/models/anatomy';
import { tunable } from '../../src/core/tuning';

const mix = tunable('strikeBody', { share: 1 });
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
/** A studio take can replace any of the three cuts and pose the steps that join them. */
export type StrikeBody = Partial<Record<Cut, BodyKey[]>> & {
  recover?: number;
  /** Seconds since the first tap and continuous beat, including the check in each target and recovery. */
  pace?: [number, number][];
  /** Seconds from the start of the film, left and forward (m). */
  travel?: [number, number, number][];
  boots?: Record<'L' | 'R', StepKey[]>;
  weapon?: GripKey[];
  /** Pose the fist and haft in the moving rib cage's axes before the two arms solve. */
  fromChest?: boolean;
  arm?: ArmKey[];
  /** Continuous beat and total degrees of roll about the Greataxe haft since the first tap. */
  roll?: [number, number][];
  /** Continuous beat and how far both hands have gone up the haft from their striking grip (cm). */
  slide?: [number, number][];
};

let active: (StrikeBody & { joints?: Joints }) | undefined;

/** The Warrior poses his trunk just before he asks for the grip. Read that pose in the same tick. */
export function driveFrom(joints: Joints): void {
  if (active?.fromChest) active.joints = joints;
}

/** One track across both changes of hand direction, so the tangents survive the joins. */
export function activeWeapon(index: number, beat: number) {
  if (!active?.weapon || index >= cuts.length) return;
  const at = index * 2 + beat;
  const j = active.joints;
  if (active.fromChest && !j) return; // First-person arms have their own camera and grip.
  const chest = j && j.root.getWorldQuaternion(new Quat()).invert().multiply(j.chest.getWorldQuaternion(new Quat()));
  return { grip: read(active.weapon, at), arm: active.arm && read(active.arm, at), chest };
}

/** Carry the blade with the shortest turn between successive haft directions. Either bit can lead the return.
 * Only the keyed change of cutting plane should spin the axe in his hands, even when it slows or reverses. */
export class AxeGrip {
  private readonly shaft = new Vec3();
  private readonly edge = new Vec3();
  readonly axe: Node;
  readonly roll = active?.roll;

  static forGrip(grip: Node, weapon?: string): AxeGrip | undefined {
    if (!active?.roll && !active?.slide) return;
    const axe = grip.children.find(({ name }) => name === weapon);
    if (axe?.name !== 'Greataxe') throw Error('A keyed roll or slide needs the Greataxe');
    return new AxeGrip(axe);
  }

  private constructor(axe: Node) { this.axe = axe; }

  /** The weapon is mounted along the grip's Y. A roll about that axis leaves both fists in place. */
  pose(beat?: number): void {
    if (beat === undefined) {
      this.shaft.set(0, 0, 0);
      if (!this.axe.position.y) return;
      this.axe.position.y = 0;
    } else {
      if (active?.slide) this.axe.position.y = -read(active.slide, beat)[0] / 100;
      if (this.roll) this.turn(read(this.roll, beat)[0]);
    }
    this.axe.updateMatrixWorld(true);
  }

  private turn(degrees: number): void {
    const held = this.axe.parent!.getWorldQuaternion(new Quat());
    const next = new Vec3(0, 1, 0).applyQuaternion(held);
    if (this.shaft.lengthSq() === 0) this.edge.set(1, 0, 0).transformDirection(this.axe.matrixWorld);
    else this.edge.applyQuaternion(new Quat().setFromUnitVectors(this.shaft, next));
    this.shaft.copy(next);
    const local = this.edge.clone().applyQuaternion(held.invert());
    this.axe.rotation.y = Math.atan2(-local.z, local.x) + degrees * Math.PI / 180;
  }
}

/** Pose a travelling attack on the studio floor. A boot stays at the same spot as the pelvis passes over it. */
export function stepInto(j: Joints, t: number, keys?: StrikeBody): void {
  if (!keys?.travel) return;
  const [x, z] = read(keys.travel, t);
  j.root.position.set(x, 0, z);
  j.root.updateMatrixWorld(true);
  if (!keys.boots) return;
  const rad = Math.PI / 180;
  for (const side of ['L', 'R'] as const) {
    const [left, ahead, lift, yaw, pitch] = read(keys.boots[side], t);
    const foot = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), yaw * rad);
    const front = new Vec3(0, 0, 1).applyQuaternion(foot);
    const toe = new Vec3(left, lift, ahead).addScaledVector(front, 0.16);
    foot.multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), pitch * rad));
    const target = toe.add(new Vec3(0, 0.081, -0.16).applyQuaternion(foot));
    const pole = front.applyQuaternion(j.hips.getWorldQuaternion(new Quat()).invert());
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(target), pole, -1, 0.015);
    knee.updateWorldMatrix(true, false);
    ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(foot));
    clampAnkle(ankle.quaternion, side === 'L', !lift);
    ankle.updateWorldMatrix(false, true);
  }
}

/** Extra time to lift the weapon after the last blow, in seconds. */
export const recoveryOf = (keys?: StrikeBody): number => (keys?.recover ?? 0) * mix.share;

/** A studio play owns the page until it finishes. Put every row back, including on a failed play. */
export async function withStrikeBody<T>(keys: StrikeBody, play: () => Promise<T>): Promise<T> {
  const restore = new Map<number[], number[]>();
  try {
    active = mix.share ? { ...keys } : undefined;
    for (const cut of cuts) {
      for (const key of keys[cut] ?? []) {
        const row = GREAT_BODY[cut].find(([beat]) => beat === key[0]) as number[] | undefined;
        if (!row || restore.has(row) || key.length !== 8 || !key.every(Number.isFinite)) {
          throw Error(`Invalid or repeated ${cut} body key at ${key[0]}`);
        }
        restore.set(row, row.slice());
        for (const [i, column] of [1, 2, 3, 4, 5, 6, 10].entries()) {
          row[column] += (key[i + 1] - row[column]) * mix.share;
        }
      }
    }
    return await play();
  } finally {
    active = undefined;
    for (const [row, original] of restore) Object.assign(row, original);
  }
}

// Pose a two-handed chain on the game's beats, with its grip, leg IK and hit response.
// The linked curves in swordChain keep references to the rows in greatChain.
import { GREAT_BODY } from '../../src/entities/models/greatChain';
import { read } from '../../src/entities/models/swordChain';
import { Vec3, Quat } from '../../src/engine/api/index.ts';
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
  arm?: ArmKey[];
};

let active: StrikeBody | undefined;
/** One track across both changes of hand direction, so the tangents survive the joins. */
export function activeWeapon(index: number, beat: number) {
  if (!active?.weapon || index >= cuts.length) return;
  const at = index * 2 + beat;
  return { grip: read(active.weapon, at), arm: active.arm && read(active.arm, at) };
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
    active = mix.share ? keys : undefined;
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

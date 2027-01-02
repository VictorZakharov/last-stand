// Additions to the common contact poses, in the Warrior's axes. The hips can turn under
// a shoulder that is still winding up. The hand can come in for the lift independently
// of the body's advance. Continuous beats keep that transfer alive across both joins.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { shoulderExcess } from './anatomy';
import type { Held } from '../../combat/swordHew';
import { CUT } from '../../combat/chainLinks';
import { smooth, clamp } from '../../util';
import { curve } from './motion';
import type { Joints } from './rig';

type Key = [beat: number, hips: number, chest: number, fold: number, sink: number, left: number, advance: number,
  lift: number, drawIn: number, plane: number, pitch: number];
const rad = Math.PI / 180;
const forward = new Vec3(0, 0, 1), across = new Vec3(1, 0, 0);

// Compile the columns once. Degrees for turns, cm for displacements. Beats 1, 3 and 5 are the hits.
function track(rows: Key[]) {
  const channels = rows[0].slice(1).map((_, i) => rows.map(row => [row[0], row[i + 1]] as const));
  return (beat: number) => channels.map(keys => curve(keys, beat));
}

const forms = new Map([
  // Balance near the guard. Lead with the point, change edges high and recover on the front foot.
  ['Sword', track([
    [-0.75, 0, 0, 0, 0, 0, 0,   0, 0, 0, 0],
    [0.18, 9, 13, 6, -2, 3, 4,  -7, 0, 9, 3],
    [0.53, 8, 13, 1, -4, 3, 6,  -8, 0, 11, 1],
    [1, -1, 0, -6, -4, -2, 4,   1, -2, 12, 0],
    [1.5, -4, -8, -10, -4, -4, 2,  9, 0, 10, -4],
    [2, -6, -9, -6, -3, -3, 0,  5, 4, 3, -4],
    [2.48, -5, -7, -6, -4, 2, 0,  2, 5, -4, 0],
    [3, 2, 3, -7, -3, 3, 3,  -2, -2, -12, 0],
    [3.54, 5, 9, -4, -2, 4, 3,  4, 5, -9, -4],
    [4.32, 6, 11, 8, 2, 2, 6,  -2, 1, -8, 1],
    [5, -3, -4, -5, -2, 0, 3,  0, -1, -5, 0],
    [5.54, -3, -5, -10, -4, 1, 1,  6, 2, 0, -9],
    [6, 0, 0, -4, -2, 0, 0,  3, 2, 0, -4],
  ])],
  // The bit carries on low past the left thigh. Turn back under it while the elbow folds,
  // bringing the head up by the ribs instead of lifting it out at arm's length.
  ['Axe', track([
    [-0.75, 0, 0, 0, 0, 0, 0,  0, 0, 0, 0],
    [0.2, -5, -8, 2, 1, -3, -2,  4, 6, -10, 0],
    [0.57, 7, -8, 1, 2, 0, 2,  5, 7, -19, -4],
    [1, 5, 9, 4, 2, 3, 3,  0, 0, -19, 1],
    [1.44, 6, 15, 9, 5, 5, 5,  -4, 0, -15, 9],
    [1.94, -6, 11, 10, 5, 4, 3,  -14, 6, -8, 14],
    [2.36, -8, 5, 4, 2, -1, -1,  -14, 8, -15, 11],
    [2.68, -6, -3, 1, 1, -3, 1,  -7, 4, -20, 4],
    [3, -4, -6, 1, 2, -4, 5,  1, 0, -18, 0],
    [3.58, -3, -9, -4, 0, -3, 2,  7, 4, -10, -7],
    [4.4, 4, -5, 5, 1, 0, -2,  0, 7, -7, -6],
    [5, 4, 7, 6, 4, 3, 4,  0, 0, 7, 0],
    [5.4, 6, 12, 10, 6, 4, 5,  -4, 2, 12, 5],
    [6, 3, 6, 5, 2, 2, 1,  -2, 6, 6, 4],
  ])],
  // Compact hammer blows. Load on bent knees, drive up, then sit into the hit.
  // The head rebounds toward the opposite shoulder for a second descending blow.
  ['Mace', track([
    [-0.75, 0, 0, 0, 0, 0, 0,  0, 0, 0, 0],
    [0.15, 3, 5, 9, 5, 1, 0,  -5, 7, -7, 3],
    [0.55, 9, -4, -3, -3, 1, 0,  6, 10, -10, -8],
    [1, 2, -3, 6, 4, 0, 5,  0, -2, -8, 0],
    [1.25, -4, -5, 10, 7, 1, 6,  -3, 0, -4, 6],
    [1.7, -9, -12, 0, 1, -2, 1,  11, 6, 8, -4],
    [2.21, -7, -8, -5, -2, -1, -3,  12, 5, 17, -8],
    [2.58, -6, 4, -4, -1, 0, -1,  6, 4, 20, -4],
    [3, 1, 4, 6, 5, 2, 6,  0, -2, 18, 0],
    [3.37, 5, 6, 10, 6, 2, 6,  -6, 2, 13, 6],
    [3.95, 10, 12, 7, 3, 3, 0,  -6, 8, 4, 4],
    [4.58, 8, 6, 5, -1, 2, 0,  -2, 6, 0, -7],
    [5, 0, 0, 6, 6, 0, 4,  0, 0, 0, 0],
    [5.26, -3, -5, 12, 9, 0, 6,  -4, 1, 0, 6],
    [6, 0, 0, 1, 1, 0, 0,  6, 7, 0, -7],
  ])],
  // Long blade, fixed grip. Open the hips early, carry the point all the way around in
  // a flatter arc and extend into a long passing cut without the hammer's deep squat.
  ['Greatsword', track([
    [-0.75, 0, 0, 0, 0, 0, 0,  0, 0, 0, 0],
    [0.25, 5, 5, 6, -2, 2, 1,  -7, 4, 10, 0],
    [0.64, 12, 2, -8, -6, 3, 6,  -9, 3, 14, -4],
    [1, 2, 2, -17, -7, 2, 3,  1, 0, 12, 0],
    [1.46, -4, 7, -12, -6, 1, 1,  5, 1, 6, -2],
    [2, -9, 4, -6, -3, -1, -2,  -3, 4, 0, 2],
    [2.47, -12, -6, -4, -6, -4, 4,  -6, 5, -6, 4],
    [3, -1, 2, -14, -8, -1, 1,  2, 0, -8, 0],
    [3.55, 2, -5, -9, -5, -2, 0,  6, 2, -6, -4],
    [4.26, 6, 2, 5, 0, 1, 1,  1, 4, 0, -2],
    [4.72, 4, 5, 7, 3, 2, 5,  0, 2, 3, -3],
    [5, 3, 6, -5, -3, 1, 4,  0, 0, 4, 0],
    [5.35, 4, 8, -13, -10, 2, 5,  1, 1, 6, 0],
    [6, -1, 1, -3, -2, 0, 0,  0, 2, 0, 0],
  ])],
]);

/** Set the load in the legs before solving the arms. Free the legs for locomotion as he runs.
 *  A paired backhand is a mirrored opener. Ease the extra turn away at the exchange of hands. */
export function loadCut(j: Joints, weapon: string, kind: number, beat: number, planted: number,
  paired = false, side = 1, share = 1): HeldOffset | undefined {
  const sample = forms.get(weapon);
  if (!sample || kind > CUT.drive) return;
  const single = paired && kind !== CUT.drive;
  const [hips, yaw, fold, sink, left, advance, lift, draw, plane, pitch] = sample((single ? 0 : kind * 2) + beat);
  const weight = paired ? smooth(clamp(Math.min(beat, 2 - beat) / 0.55, 0, 1)) * 0.8 : 1;
  const angle = rad * weight * share, shift = 0.01 * weight * share * planted;
  const turn = (yaw - hips) * side * angle, gaze = (yaw - hips * (1 - planted)) * side * angle;
  j.body.position.x += left * side * shift;
  j.body.position.y -= sink * shift;
  j.body.position.z += advance * shift;
  j.hips.rotation.y += hips * side * angle * planted;
  j.hips.rotation.x += fold * angle * 0.2 * planted;
  j.spine.rotation.y += turn * 0.4;
  j.chest.rotation.y += turn * 0.6;
  j.spine.rotation.x += fold * angle * 0.4;
  j.chest.rotation.x += fold * angle * 0.4;
  j.neck.rotation.y -= gaze * 0.45;
  j.head.rotation.y -= gaze * 0.45;
  j.neck.rotation.x -= fold * angle * 0.45;
  j.head.rotation.x -= fold * angle * 0.3;
  // Close the tracks as he raises both weapons. Keep them on either side of
  // the centre line until the heads have passed the ribs, then open the arms.
  // A lone chop has to counter the right shoulder turning through the target.
  const down = kind === CUT.drive && weapon !== 'Greatsword'
    ? smooth(clamp((beat - 0.46) / 0.48, 0, 1)) * smooth(clamp((1.72 - beat) / 0.42, 0, 1)) : 0;
  const narrow = down * (paired ? side * 21 : -4);
  const yawIn = down * (paired ? side * (weapon === 'Axe' ? 21 : weapon === 'Mace' ? 15 : 9) : -13);
  // The return starts with the elbow high. Drop it into the cut so the
  // protruding bit clears the crown on the way in and bites at shoulder height.
  const hook = paired && kind === CUT.back && weapon === 'Axe'
    ? smooth(clamp((beat - 0.24) / 0.55, 0, 1)) * smooth(clamp((1.54 - beat) / 0.54, 0, 1)) : 0;
  // The trailing fist comes from across his chest. Keep the short head
  // over the ribs instead of reaching around the far side of the body.
  const trail = paired && side < 0 && weapon === 'Mace' ? down : 0;
  return { lift: lift - 24 * hook, draw: draw - 5 * hook + 9 * trail, plane: plane * side,
    pitch: pitch + 14 * hook - 6 * trail, weight, narrow: narrow + 9 * hook, yawIn: yawIn + 8 * hook };
}

interface HeldOffset { lift: number; draw: number; plane: number; pitch: number; weight: number; narrow: number; yawIn: number }

/** Bring the drive forward through the middle of the stroke, making up the
 *  smoothing time of the arm. Both ends still join the neighbouring cuts. */
function driveBeat(beat: number, lead: number): number {
  return beat + lead * smooth(clamp((beat - 0.19) / 0.65, 0, 1)) * smooth(clamp((1.76 - beat) / 0.7, 0, 1));
}

/** How much of a beat the torso leads the step. A shield holds back the
 *  sword shoulder, and the short Mace needs the shoulder through sooner. */
export function driveBody(beat: number, kind: number, name: string, shield: boolean, paired: boolean): number {
  if (paired) return kind === CUT.open && name === 'Mace' ? driveBeat(beat, 0.065) : beat;
  if (kind === CUT.drive) return driveBeat(beat, 0.045);
  if (name === 'Mace') return driveBeat(beat, 0.09);
  return shield && name === 'Sword' && kind === CUT.open ? driveBeat(beat, 0.075) : beat;
}

/** The returning arm has an extra frame of smoothing. Let it catch up to
 *  the lead hand on the descent without losing the stagger on the lift. */
export function pairBeat(beat: number, kind: number, left: boolean, name: string): number {
  if (kind === CUT.drive) return driveBeat(beat, left ? 0.125 : 0.015);
  if (kind !== (left ? CUT.back : CUT.open)) return beat;
  if (name === 'Axe') return driveBeat(beat, left ? 0.16 : 0.035);
  return driveBeat(beat, left ? 0.19 : 0.1);
}

const up = new Vec3(0, 1, 0);

/** Guide a paired cut through the foe's ribs with the whole arm. The aim
 *  crosses the body at speed. A stationary aim pins the head like a thrust.
 *  Turn in shoulder space so grip, elbow bend and wrist angles stay intact. */
export function sweepThrough(j: Joints, prop: Node, left: boolean, at: Vec3, beat: number): void {
  const k = smooth(clamp((beat - 0.48) / 0.46, 0, 1)) * smooth(clamp((1.55 - beat) / 0.46, 0, 1));
  if (!k) return;
  const shoulder = left ? j.shoulderL : j.shoulderR, parent = shoulder.parent!;
  const aim = at.clone().addScaledVector(new Vec3(1, 0, 0).transformDirection(j.root.matrixWorld),
    (left ? -1 : 1) * (beat - 1) * 2.5);
  aim.y += 0.05 - (beat - 1) * 0.65;
  const head = prop.localToWorld(prop.name === 'Axe' ? new Vec3(0.21, 0.61, 0) : new Vec3(0, 0.63, 0));
  const from = parent.worldToLocal(head).sub(shoulder.position).normalize();
  const to = parent.worldToLocal(aim).sub(shoulder.position).normalize();
  const angle = from.angleTo(to);
  if (angle < 1e-5 || angle > Math.PI / 2) return;
  const target = new Quat().setFromUnitVectors(from, to).multiply(shoulder.quaternion);
  const fitted = new Quat();
  // The Sword can meet the body anywhere along its edge. Steering as hard
  // as for a short bit snapped the returning point through 35 degrees.
  const limit = prop.name === 'Sword' ? 0.12 : 0.36;
  let turn = Math.min(1, limit / angle) * k * smooth(clamp((Math.PI / 2 - angle) / 0.45, 0, 1));
  while (turn > 0.01) {
    fitted.copy(shoulder.quaternion).slerp(target, turn);
    if (shoulderExcess(fitted, left) <= 0) {
      shoulder.quaternion.copy(fitted);
      return;
    }
    turn *= 0.5;
  }
}

/** Move the grip and the weapon together. Pitch about the hand, never about the tip. */
export function weightedGrip(held: Held, offset?: HeldOffset): Held {
  if (!offset?.weight) return held;
  const { lift, draw, plane, pitch, weight } = offset;
  const rotation = new Quat().setFromAxisAngle(forward, plane * weight * rad);
  held.at.applyQuaternion(rotation);
  held.at.x += offset.narrow * weight * 0.01;
  held.at.y += lift * weight * 0.01;
  held.at.z -= draw * weight * 0.01;
  rotation.multiply(new Quat().setFromAxisAngle(across, pitch * weight * rad));
  if (offset.yawIn) rotation.premultiply(new Quat().setFromAxisAngle(up, offset.yawIn * rad));
  held.blade.applyQuaternion(rotation);
  held.palm.applyQuaternion(rotation);
  return held;
}

/** A different elbow solution can turn the forearm 40 degrees in one frame as a cut
 *  changes hands. Share the solved turn over three samples, before seating either
 *  grip. Keep the raw samples so the elbow never chases a filtered pose. */
export class CutTurns {
  private readonly previous = [new Quat(), new Quat(), new Quat()];
  private readonly before = [new Quat(), new Quat(), new Quat()];
  private readonly solved = [new Quat(), new Quat(), new Quat()];
  private readonly raw = new Quat();
  private kept = false;

  reset(): void { this.kept = false; }

  follow(chain: readonly { quaternion: Quat }[], dt: number, arm = false, share = 1): void {
    // At lower frame rates shorten the history. A full frame at 30 Hz would
    // leave a sword out of the target on the tick it takes damage.
    const lag = share * clamp(1 / (60 * Math.max(dt, 0.001)), 0, 1);
    chain.forEach(({ quaternion }, i) => {
      const last = this.previous[i], earlier = this.before[i];
      this.raw.copy(quaternion);
      if (this.kept) {
        quaternion.slerp(last, lag / (3 - lag)).slerp(earlier, lag / 3);
        earlier.copy(last);
      } else earlier.copy(quaternion);
      last.copy(this.raw);
      // A free wrist can flip to another elbow solution as the guard clears the
      // belt. Feather the ends of the sampling window for one-handed swings.
      if (arm) {
        this.raw.copy(quaternion);
        if (this.kept) quaternion.slerp(this.solved[i], lag * 0.5);
        this.solved[i].copy(this.raw);
      }
    });
    this.kept = true;
  }
}

/** Keep the centre of the step and both supporting legs on the same clock.
 *  Easing the swing leg alone snapped it forward on its first planted frame. */
export class CutBodyEase extends CutTurns {
  private readonly legs = [new CutTurns(), new CutTurns()];
  private readonly last = new Vec3();
  private readonly prior = new Vec3();
  private readonly place = new Vec3();

  step(j: Joints, dt: number, first: boolean, planted: boolean): void {
    const at = j.body.position;
    if (first) {
      this.reset();
      this.last.copy(at);
      this.prior.copy(at);
    }
    this.follow([j.hips, j.spine, j.chest], dt);
    if (first || !planted) this.legs.forEach(leg => leg.reset());
    if (planted) {
      this.legs[0].follow([j.thighL, j.kneeL, j.ankleL], dt);
      this.legs[1].follow([j.thighR, j.kneeR, j.ankleR], dt);
    }
    const lag = clamp(1 / (60 * Math.max(dt, 0.001)), 0, 1);
    this.place.copy(at);
    at.lerp(this.last, lag / (3 - lag)).lerp(this.prior, lag / 3);
    this.prior.copy(this.last);
    this.last.copy(this.place);
  }
}

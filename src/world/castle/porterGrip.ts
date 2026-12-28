// Solve the bearer's shoulders and wrists against the actual ash bars after
// the village walk has moved his hips. Both ends of a chest share one frame.
import { type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { fistOn, fistReach, hold, poseHand, type Hand } from '../../entities/models/hands';
import { reachArm, type Joints } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import type { Body } from './folk';
import { HANDLE_RADIUS, type Grips } from './porterCargo';

const ease = (v: number) => smooth(clamp(v, 0, 1));
const pole = new Vec3(), start = new Vec3(), at = new Vec3(), wrist = new Vec3(), offset = new Vec3();
const up = new Vec3(), axis = new Vec3(), down = new Vec3(), along = new Vec3();
const hips = new Quat(), sole = new Quat(), identity = new Quat(), upper = new Quat(), lower = new Quat();

/** Let the knees take the first few centimetres. Keep each boot where the gait
 * planted it, even halfway through a transfer of weight between feet. */
function brace(j: Joints, share: number): void {
  if (!share) return;
  const drop = share * 0.048;
  const back = share * 0.022;
  j.body.position.y -= drop;
  j.body.position.z -= back;
  j.hips.getWorldQuaternion(hips).invert();
  j.root.getWorldQuaternion(sole);
  pole.set(0, 0, 1).applyQuaternion(sole).applyQuaternion(hips);
  for (const left of [true, false]) {
    const thigh = left ? j.thighL : j.thighR;
    const knee = left ? j.kneeL : j.kneeR;
    const ankle = left ? j.ankleL : j.ankleR;
    ankle.getWorldQuaternion(sole);
    j.root.worldToLocal(ankle.getWorldPosition(at));
    at.y += drop;
    at.z += back;
    j.hips.worldToLocal(j.root.localToWorld(at));
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, at, pole, -1);
    ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(sole);
  }
}

/** Signed distances in metres and angles in radians for one occupied grip. */
export interface Contact {
  off: number;
  along: number;
  curl: number;
  across: number;
  bend: number;
  wrist: number;
}

/** Solve just one hand when the other has a separate job, such as the halter. */
export function grasp(body: Body, hand: Hand) {
  const { j } = body;
  const { s } = hand;
  const shoulder = s > 0 ? j.shoulderL : j.shoulderR;
  const elbow = s > 0 ? j.elbowL : j.elbowR;
  const joint = hand.vis.parent!;
  const digits = [...hand.f, hand.thumb].flatMap(f => f.j.map(bone => ({ bone, old: new Quat() })));
  const radius = HANDLE_RADIUS / j.root.scale.x;
  let bar: Node | null = null;

  function take(handle: Node | null, grip: number, overWheel: boolean, crank = false): void {
    bar = grip ? handle : null;
    if (!bar) {
      poseHand(hand, 0.43, 0.11);
      return;
    }
    const reach = ease(grip / 0.72);
    const approach = 1 - ease((grip - 0.56) / 0.3);
    const wrap = ease((grip - 0.73) / 0.27);
    const arc = Math.sin(Math.PI * reach);
    bar.getWorldPosition(at);
    // The bar runs from the join to this end. Both thumbs point to the join.
    axis.set(0, -1, 0).transformDirection(bar.matrixWorld);
    joint.getWorldPosition(start);
    // Lead with the heel of the palm, clear the wheels, then drop onto the bar.
    j.root.worldToLocal(at);
    at.y += 0.068 * approach + 0.115 * arc;
    at.x += s * (overWheel ? -0.018 : 0.064) * arc;
    if (crank) at.x -= 0.102 * approach;
    const height = at.y;
    j.root.localToWorld(at);
    if (reach < 1) {
      upper.copy(shoulder.quaternion);
      lower.copy(elbow.quaternion);
    }
    pole.set(s * 0.105, -1, -0.58);
    up.set(0, (1.085 - height) * 2.7, -1).transformDirection(j.root.matrixWorld);
    // The fist has depth. Refine its direction from the actual forearm after
    // the first bend, then solve the wrist again using that same palm axis.
    for (let pass = 0; pass < 3; pass++) {
      fistReach(hand, axis, up, radius, offset);
      wrist.copy(at).sub(offset).lerp(start, 1 - reach);
      // Lift before extending across the rim, while the fingers still point down.
      if (overWheel) {
        j.root.worldToLocal(wrist);
        wrist.y += 0.269 * arc * (1 - reach);
        wrist.z -= 0.123 * arc * (1 - reach);
        j.root.localToWorld(wrist);
      }
      j.chest.worldToLocal(wrist);
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole, 1, 0.012);
      if (pass < 2) elbow.getWorldPosition(up).sub(joint.getWorldPosition(offset)).normalize();
    }
    if (reach < 1) {
      const weight = ease(grip / 0.19);
      shoulder.quaternion.slerp(upper, 1 - weight);
      elbow.quaternion.slerp(lower, 1 - weight);
    }
    if (wrap < 1) {
      poseHand(hand, 0.43 - 0.22 * reach, 0.11 - 0.065 * reach);
      for (const digit of digits) digit.old.copy(digit.bone.quaternion);
    }
    hold(hand, axis, radius, up);
    if (reach < 1) hand.vis.quaternion.slerp(identity, 1 - reach);
    if (wrap < 1) for (const digit of digits) digit.bone.quaternion.slerp(digit.old, 1 - wrap);
  }
  function read(results: Contact[]): void {
    if (!bar) return;
    const grasped = fistOn(hand, bar, radius);
    joint.getWorldPosition(at);
    down.copy(at).sub(elbow.getWorldPosition(start));
    along.set(0, -1, 0).transformDirection(hand.vis.matrixWorld);
    const wrist = down.angleTo(along);
    const bend = down.angleTo(start.sub(shoulder.getWorldPosition(offset)));
    results.push({ ...grasped, bend, wrist });
  }
  return { take, read };
}

/** Fit both elbows after the bend of the knees and the turn of the chest. */
export function porterGrip(body: Body) {
  const left = grasp(body, body.hands.L), right = grasp(body, body.hands.R);
  return {
    pose(handles: Partial<Grips> | undefined, grip: number, lift: number, overWheel: boolean, milling = false): void {
      brace(body.j, handles ? ease(grip / 0.7) * (1 - lift) : 0);
      left.take(handles?.L ?? null, milling ? Math.min(1, grip / 0.84) : grip, overWheel);
      right.take(handles?.R ?? null, milling ? Math.max(0, (grip - 0.16) / 0.84) : grip, overWheel, milling);
    },
    read(results: Contact[]): void {
      left.read(results);
      right.read(results);
    },
  };
}

// A roll to one side, sit on the edge, then carry the weight over the
// feet. The turn and slide of the root are shared with the walk in day().
import { asleepPose } from '../entities/models/bedtime';
import { poseHand } from '../entities/models/hands';
import { Quat, Vec3 } from '../engine/api/index.ts';
import { reachArm } from '../entities/models/rig';
import { feetOnBed, MATTRESS, progress, quiltEnd, type BedMotion } from './cottageBed';
import type { Neighbour } from './neighbourModel';

type Sleeper = Pick<Neighbour, 'j' | 'cover' | 'left' | 'right' | 'drape'> & { id: string };

const limit = (v: number) => Math.min(1, Math.max(-1, v));
const wanted = new Vec3(), pelvis = new Vec3(), pole = new Vec3();
const oldArm = new Quat(), oldElbow = new Quat(), surface = new Quat(), palm = new Quat();
const flat = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2);

const standing = new Quat();
// End the turning step with both boots under the hips. The walking
// solver can otherwise have one knee well forward as the bed takes over.
export function plantByBed(j: Sleeper['j'], amount: number) {
  j.body.position.lerp(pole.set(0, 0.03, 0), amount);
  for (const joint of [j.body, j.hips, j.thighL, j.thighR, j.kneeL, j.kneeR, j.ankleL, j.ankleR]) {
    joint.quaternion.slerp(standing, amount);
  }
}

function bedHands(b: Sleeper, m: BedMotion) {
  const { j, cover } = b, k = j.root.scale.x, t = m.t;
  j.root.worldToLocal(j.hips.getWorldPosition(pelvis));
  for (const sign of [1, -1]) {
    const near = sign === m.side;
    const cloth = near ? 1 - progress(t, 1.17, 1.64) : 0;
    const resting = near ? 1 - progress(t, 0.22, 0.76) : 0;
    const contact = (near ? 1 : progress(t, 0.408, 1.12))
      * (1 - progress(t, near ? 3.81 : 3.43, near ? 4.76 : 4.18));
    if (!contact) continue;
    const hand = sign > 0 ? b.left : b.right;
    const arm = sign > 0 ? j.shoulderL : j.shoulderR;
    const fore = sign > 0 ? j.elbowL : j.elbowR;
    if (near) {
      // Follow the top seam, let go before the turn, then help push off
      // the knee. Bring the palm clear of the raised thigh on the way.
      j.root.worldToLocal((sign > 0 ? j.kneeL : j.kneeR).getWorldPosition(wanted));
      wanted.lerp(pelvis, 0.4);
      wanted.y += b.drape && b.id !== 'fenn' ? 0.142 : 0.123;
      wanted.x += sign * 0.064;
      if (cloth) {
        // Fall asleep with the nearer arm outside the covers. Slide the
        // resting palm along the binding as the elbow begins to straighten.
        const edge = pole.set(sign * (0.179 - 0.038 * resting), 0.177 * cover.scale.y + 0.024,
          (-0.589 - 0.039 * resting) * cover.scale.z)
          .applyQuaternion(cover.quaternion).add(cover.position);
        wanted.lerp(edge, cloth);
        wanted.y += 0.046 * Math.sin(Math.PI * cloth);
      }
    } else {
      // Support the trunk with the far hand on the mattress, slightly
      // behind the hips so the fingers stay away from the turning legs.
      wanted.set(pelvis.x + sign * 0.327, (MATTRESS - m.lift) / k + 0.023, pelvis.z - 0.153);
    }
    oldArm.copy(arm.quaternion);
    oldElbow.copy(fore.quaternion);
    j.chest.worldToLocal(j.root.localToWorld(wanted));
    const outside = near ? 1 - progress(t, 0.83, 1.86) : 0;
    reachArm(arm, fore, j.P.upperL, j.P.foreL, wanted,
      pole.set(sign * (0.73 + 0.59 * outside), -0.29 - 0.27 * outside, -1 + 1.41 * outside), 1, 0.005);
    arm.quaternion.slerp(oldArm, 1 - contact);
    fore.quaternion.slerp(oldElbow, 1 - contact);
    poseHand(hand, 0.28 - 0.24 * contact, 0.16);
    hand.vis.parent!.getWorldQuaternion(palm).invert();
    j.root.getWorldQuaternion(surface);
    const angle = near ? -m.yaw * cloth - sign * (resting * 0.57 + 0.43 * cloth) : sign * 0.76;
    palm.multiply(surface).multiply(surface.setFromAxisAngle(pole.set(0, 1, 0), angle)).multiply(flat);
    hand.vis.quaternion.slerp(palm, contact);
  }
}

export function riseFromBed(b: Sleeper, m: BedMotion, dt: number, time: number) {
  const { j, cover } = b;
  const { side, rise, seat, up, turn, t, fold, yaw, lean } = m;
  const k = j.root.scale.x, hip = j.P.hipY;
  const reach = progress(t, 0.34, 1.12) * (1 - progress(t, 1.75, 2.79));
  const bend = (1 - rise) * Math.PI / 2;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  asleepPose(j, cover, time);
  if (t === 0) {
    if (b.drape) b.drape.mesh.visible = false;
    cover.scale.setScalar(1);
    poseHand(b.left, 0.28, 0.14);
    poseHand(b.right, 0.28, 0.14);
    bedHands(b, m);
    return;
  }
  // Pivot around the middle of the pelvis while the back comes up. The
  // skeleton stays in the bed as the foot origin swings out into the aisle.
  j.body.rotation.x = 0;
  j.body.position.set(s * hip * (1 - turn), -hip * (1 - up) + 0.03 * up, -c * hip * (1 - turn));
  j.hips.rotation.x = -bend;
  j.spine.rotation.x = 0.11 * seat + 0.48 * lean;
  j.chest.rotation.x += 0.17 * reach + 0.09 * lean;
  j.chest.rotation.y = -0.18 * side * reach;
  j.head.rotation.y *= 1 - progress(t, 0.15, 1.24);
  j.head.rotation.x = (j.head.rotation.x + 0.23 * progress(t, 0.29, 0.92)) * (1 - rise) + 0.16 * seat - 0.19 * lean;
  // The nearer leg comes over first. Keep both shins forward until the
  // knees clear the mattress. Feet that reach the floor stay where planted.
  const { thighL: a, shinL: d } = j.P;
  const down = m.lift / k + (hip + 0.03) * up - 0.08;
  const forward = m.ahead / k;
  const length = Math.max(0.01, Math.hypot(forward, down));
  const kneeAngle = Math.acos(limit((length * length - a * a - d * d) / (2 * a * d)));
  const thighAngle = Math.atan2(forward, down) + Math.acos(limit((a * a + length * length - d * d) / (2 * a * length)));
  for (const sign of [1, -1]) {
    const near = sign === side;
    const swing = near ? progress(t, 1.79, 2.89) : m.swing;
    // Let the binding pass the knees before drawing them up. Point
    // the toes under the roll until the covers are clear of both boots.
    const tuck = (near ? 0.46 : 0.37) * progress(t, 1.29, 1.87) * (1 - swing);
    const leg = sign > 0 ? 'L' : 'R';
    // On the smaller beds the feet hang free until the child scoots off.
    const hang = k < 0.8 ? 1 - progress(t, 3.45, 4.14) : 0;
    const thigh = thighAngle * (1 - hang) + 1.48 * hang;
    const knee = kneeAngle * (1 - hang) + 1.37 * hang;
    j[`thigh${leg}`].rotation.x = bend - Math.PI / 2 * (1 - swing) - swing * thigh - tuck;
    j[`thigh${leg}`].rotation.z = sign * 0.072 * seat;
    j[`knee${leg}`].rotation.x = swing * knee + 2 * tuck;
    const toe = progress(t, 0.69, 1.37) * (1 - progress(t, 1.94, 2.43));
    j[`ankle${leg}`].rotation.x = swing * (thigh - knee + 0.27 * hang) + 0.34 * toe;
    const arm = j[`shoulder${leg}`], fore = j[`elbow${leg}`];
    arm.rotation.x = (near ? -0.097 : -0.41) * reach - 0.28 * seat + 0.04 * lean;
    arm.rotation.z = arm.rotation.z * (1 - rise) + sign * (0.17 * rise + 0.116 * reach);
    fore.rotation.x -= (near ? 0.28 : 0.22) * reach + 0.18 * seat;
    poseHand(sign > 0 ? b.left : b.right, 0.28 + 0.07 * up - 0.12 * seat, 0.14);
  }
  // Roll towards the footboard. Keep the fold at toe height until the
  // leading seam has passed the boots, then tuck it against the bedspread.
  const clear = progress(t, 1.915, 2.32);
  // The part at the footboard stays on the bed. Its position depends on
  // the mattress length, even for Hob whose boots reach almost to the end.
  const end = (quiltEnd(k < 0.8) - feetOnBed(k)) / k;
  const drift = progress(t, 1.72, 2.25);
  const roll = cover.position.z + 0.799 * fold;
  const x = -m.across / k, z = roll + (end - roll) * drift - m.along / k;
  cover.rotation.set(cover.rotation.x, -yaw, 0, 'YXZ');
  const high = cover.position.y + 0.064 * fold;
  const rest = (MATTRESS + 0.042 - m.lift) / k;
  cover.position.set(c * x - s * z, high + (rest - high) * clear, s * x + c * z);
  cover.scale.set(1 + (0.808 / k - 1) * clear, 1 - 0.93 * clear, 1 - 0.91 * fold);
  cover.visible = clear < 1;
  bedHands(b, m);
  if (b.drape) {
    b.drape.mesh.visible = t > 0.68;
    if (b.drape.mesh.visible) b.drape(dt, time, 0, 1 - up, m.lift, 1 - progress(t, 2.15, 2.96));
  }
}

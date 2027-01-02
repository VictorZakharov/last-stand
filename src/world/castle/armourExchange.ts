// One guard keeps a blade at his side. The crossguard takes its weight on
// the hooks before the fingers open. Reverse the arc for the new blade.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { FOLK_STANCE_HALF } from '../../entities/models/folkGait';
import { fistReach, hold, loosen, poseHand } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { ISSUE_RACK, swordSlot } from './armouryRack';
import type { Body, Doing } from './folk';
import { CASTLE_BOOT } from './limbwear';
import { equipmentAt } from './quartermaster';
import { wardTalk } from './wardTalk';

const ease = (u: number) => smooth(clamp(u, 0, 1));
const pi = Math.PI;
const readyX = ISSUE_RACK.x + swordSlot(5), returnX = ISSUE_RACK.x + swordSlot(6);
const stopX = readyX - 0.18, stopZ = ISSUE_RACK.z + ISSUE_RACK.reach + 0.495;
export const ARMOUR_POST = { x: -7.67, z: -7.64 };
const { x: postX, z: postZ } = ARMOUR_POST;
export const HANDLE = 0.015;

/** Count the serviceable swords on the five left hooks separately from
 * the ready hook. The repair hook never contributes to stores. */
export function rackAt(index: number, seconds: number) {
  const stock = equipmentAt(index, seconds);
  const ready = !stock.Swords.repair || !stock.Swords.issued;
  return {
    ready, reserve: stock.Swords.stored - Number(ready),
    returning: stock.Swords.repair > 0, inHand: stock.Swords.issued > 0,
    shields: stock.Shield.stored, cuffs: stock.Bracers.stored,
  };
}

export function watchGrip(body: Pick<Body, 'root' | 'j' | 'hands'>) {
  const { root, j, hands: { R } } = body;
  const axis = new Vec3(), wrist = new Vec3(), pole = new Vec3(-0.43, -1, -0.42);
  const elbow = new Vec3(), toward = new Vec3(), position = new Vec3();
  const tilt = new Quat(), straight = new Vec3(0, 1, 0);
  return (x: number, y: number, z: number, pitch: number, open: number, sword?: Node) => {
    // Distances are world metres. The hilt and the hooks cannot scale with his build.
    const r = HANDLE / root.scale.x;
    position.set(x, y, z).applyQuaternion(root.quaternion).add(root.position);
    axis.set(0, Math.cos(pitch), -Math.sin(pitch)).applyQuaternion(root.quaternion);
    toward.set(-0.15, 0, -1).applyQuaternion(root.quaternion);
    // Set the roll from the actual forearm so his wrist stays straight even
    // when he reaches to one side. The last solve seats the grip exactly.
    for (let i = 0; i < 3; i++) {
      fistReach(R, axis, toward, r, wrist).negate().add(position);
      j.chest.worldToLocal(wrist);
      reachArm(j.shoulderR, j.elbowR, j.P.upperL, j.P.foreL, wrist, pole);
      if (i < 2) toward.copy(j.elbowR.getWorldPosition(elbow)).sub(j.handR.getWorldPosition(wrist));
    }
    hold(R, axis, r, toward);
    if (open) {
      loosen(R, open);
      // Let go with the thumb before drawing the fingers past the hilt.
      const [base, middle, end] = R.thumb.j;
      base.rotation.x += (1.41 - base.rotation.x) * open;
      middle.rotation.x *= 1 - open;
      end.rotation.x *= 1 - open;
    }
    if (sword) {
      sword.position.copy(position);
      tilt.setFromUnitVectors(straight, axis);
      sword.quaternion.copy(tilt).multiply(root.quaternion);
    }
  };
}

/** A turn in three pairs of short steps, as at the hall door. */
function turning(body: Body) {
  const { j } = body;
  const sole = new Quat(), up = new Vec3(0, 1, 0), ankleAt = new Vec3(), forward = new Vec3();
  const { thighL, shinL, hipY } = j.P;
  function step(left: boolean, angle: number, lift: number) {
    const thigh = left ? j.thighL : j.thighR, knee = left ? j.kneeL : j.kneeR;
    sole.setFromAxisAngle(up, angle);
    const x = left ? FOLK_STANCE_HALF : -FOLK_STANCE_HALF;
    ankleAt.set(x, CASTLE_BOOT.sole + lift - j.body.position.y - hipY, 0).applyQuaternion(sole);
    forward.set(0, 0, 1).applyQuaternion(sole);
    reachArm(thigh, knee, thighL, shinL, ankleAt, forward, -1);
    const ankle = left ? j.ankleL : j.ankleR;
    ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(sole);
  }
  return (steps: number, angle: number) => {
    const lift = 0.046 * Math.sin(pi * steps) ** 2;
    // Cancel the hips' rotation under the planted foot. Each raised
    // boot travels through two half steps before taking the weight.
    const part = steps % 2;
    step(true, angle / 6 * (2 * ease(part) - part), part < 1 ? lift : 0);
    step(false, angle / 6 * (2 * ease(part - 1) - part), part > 1 ? lift : 0);
  };
}

export function armourWatch(body: Body) {
  const { root } = body;
  const chat = wardTalk(body, 'guard', { room: 'castleKeep', role: 'guard', post: 'armoury' });
  const look = new Vec3(), velocity = new Vec3(), grip = watchGrip(body), stepTurn = turning(body);
  const doing: Doing = { speed: 0, goal: velocity, lean: 0, turn: 0, left: null, right: null, look: null };
  let pivoting = false;
  return (dt: number, t: number, time: number, returned: number, issued: number, carried?: Node) => {
    const taking = time >= (returned + issued) / 2;
    const clock = taking ? time - issued : returned - time;
    // Travel along a single bent path, starting toward the aisle and
    // finishing square to the rack. Ease both ends but keep pace on the bend.
    const walk = 4.65;
    const raw = clamp((clock - (taking ? 3.56 : 1.86)) / walk, 0, 1);
    const progress = 1 - ease(raw);
    const rate = (taking ? -1 : 1) * 6 * raw * (1 - raw) / walk;
    const dx = stopX - postX, dz = stopZ - postZ;
    // Cubic with horizontal and vertical tangents.
    const q = 1 - progress;
    const along = 1 - q * q;
    const deep = progress * progress * (1.72 - 0.72 * progress);
    root.position.set(postX + dx * along, 0, postZ + dz * deep);
    const vx = dx * 2 * q, vz = dz * progress * (3.44 - 2.16 * progress);
    velocity.set(vx * rate, 0, vz * rate);
    doing.speed = velocity.length();
    const turn = taking ? (clock - 1.86) / 1.7 : (clock - 1.86 - walk) / 1.7;
    const steps = 6 * clamp(turn, 0, 1);
    const yaw = Math.atan2(vx, vz);
    // Settle looking diagonally through the doorway, never into the wall.
    const pivot = taking ? pi : pi - 0.8;
    root.rotation.y = yaw + pivot * steps / 6 - (taking ? 0.8 * ease((raw - 0.68) / 0.32) : 0);
    const near = ease((1.86 - clock) / 0.9);
    const x = taking ? readyX : returnX;
    doing.look = near
      ? look.set(x, ISSUE_RACK.grip, ISSUE_RACK.z + ISSUE_RACK.reach) : null;
    // Ease the right shoulder back as he changes hooks. The inner
    // hilt is close enough to lift without folding the wrist inward.
    const across = ease((time - returned - 1.45) / (issued - returned - 2.9));
    doing.lean = (0.067 - 0.05 * across) * near;
    doing.turn = (-0.094 + 0.126 * across) * near;
    doing.glance = doing.look ? 0 : 0.14 * Math.sin(t * 0.65);
    chat.step(dt, raw === 1 && (steps === 0 || steps === 6));
    // A hand-authored pivot supersedes the walker's world-space foot
    // targets. Plant afresh at its end instead of stepping back into them.
    const pivoted = pivoting;
    pivoting = steps > 0 && steps < 6;
    if (pivoted && !pivoting) body.gait.place();
    chat.pose(dt, t, doing);
    if (pivoting) stepTurn(steps, pivot);
    poseHand(body.hands.L, 0.48, 0.1);
    // Lift above the studs, slide away from the rail, then let the
    // point fall. While unarmed he withdraws his open hand between hooks.
    const lift = ease(clock / 0.44);
    const away = 1 - ease((clock - 0.34) / 0.61);
    const lower = ease((clock - 0.69) / 0.97);
    const free = ease((-clock - 0.24) / 0.63);
    const open = 0.9 * ease(-clock / 0.24);
    const rest = 0.008 * Math.sin(1.31 * t) + doing.speed * 0.011 * Math.sin(t * 5.1);
    const side = (stopX - x) * away + (-0.37 + rest) * (1 - away);
    const retract = ease((free - 0.57) / 0.43);
    const clear = side - (taking ? 0.061 : 0.021) * open;
    grip(clear + (-0.358 - clear) * retract,
      ISSUE_RACK.grip + 0.084 * (lift - lower) - (0.055 - rest) * lower - 0.041 * free,
      0.25 + 0.245 * away - 0.2 * free,
      // Tip the blade as the elbow lifts, only after clearing the hooks.
      0.15 * (1 - away) + 0.051 * (1 - away) * (1 - lower), open, carried);
  };
}

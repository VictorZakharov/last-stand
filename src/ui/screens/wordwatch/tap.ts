// A reader points with their own nearer arm. Use the seated pose hook also used by chess,
// before the hero's forearm roll, cloth, cuffs and gloves follow the joints.
import { Node, Quat, Vec3 } from '../../../engine/api/index.ts';
import { poseHand } from '../../../entities/models/hands';
import { clampWrist } from '../../../entities/models/anatomy';
import { reachArm } from '../../../entities/models/rig';
import { partnerPlayer } from '../../../net/session';
import { dropEmoteOf, stopEmote } from '../../../game/emotes';
import { G } from '../../../state';
import { myPlace } from './table';

const up = new Vec3(0, 1, 0);
const ease = (n: number) => {
  const x = Math.min(1, Math.max(0, n));
  return x * x * (3 - 2 * x);
};
export const TAP_MS = 1100;

export function tap(id: string, board: Node, card: Vec3, began: number) {
  const reader = myPlace()?.id === id ? G.player : partnerPlayer(id);
  const hands = reader?.model.hands;
  if (!reader || !hands || reader.chessPose) return;
  // On all clients a pick takes the hand, even if its reader was gesturing.
  if (reader.local) stopEmote();
  dropEmoteOf(reader);
  const target = board.localToWorld(card.clone());
  const side = (h: typeof hands.L) => h.vis.parent!.parent!.parent!.getWorldPosition(new Vec3()).distanceTo(target);
  const hand = side(hands.L) < side(hands.R) ? hands.L : hands.R;
  const wrist = hand.vis.parent!, elbow = wrist.parent!, shoulder = elbow.parent!, chest = shoulder.parent!;
  const trunk = chest.parent!;
  const index = hand.f[0], body = trunk.parent!.parent!;
  const pose = () => {
    const t = (G.time * 1000 - began) / TAP_MS;
    if (t >= 1) return;
    const lift = ease(t / .41) * ease((1 - t) / .43);
    const press = ease((t - .39) / .10) * ease((.57 - t) / .05);
    const start = wrist.getWorldPosition(new Vec3()), rest = wrist.getWorldQuaternion(new Quat());
    const upper = elbow.position.length(), fore = wrist.position.length();
    const base = shoulder.getWorldPosition(new Vec3());
    const distance = Math.hypot(target.x - base.x, target.z - base.z);
    const lean = Math.min(.94, Math.max(.14, (distance - .49) * 1.24));
    const pitch = trunk.rotation.x, yaw = chest.rotation.y;
    const turn = (weight: number) => {
      trunk.rotation.x = pitch + lean * weight;
      chest.rotation.y = yaw - hand.s * weight * (.3 + .38 * lean);
    };
    // Fit the reach to the stationary card. Turn the leading shoulder toward it.
    turn(1);
    const origin = shoulder.getWorldPosition(new Vec3());
    const angle = Math.atan2(target.x - origin.x, target.z - origin.z);
    const aim = new Quat().setFromAxisAngle(up, angle)
      .multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -1.04));
    poseHand(hand, .26 + lift * .62, .19);
    index.j.forEach((joint, i) => { joint.rotation.x = [.16, .14, .08][i]; });
    const pad = index.j[2].localToWorld(new Vec3(0, -index.len[2] + index.r * .42, 0));
    const offset = wrist.worldToLocal(pad).multiplyScalar(wrist.getWorldScale(new Vec3()).x).applyQuaternion(aim);
    const contact = target.clone().sub(offset);
    contact.y += index.r * hand.vis.getWorldScale(new Vec3()).x;
    // Perch forward for the last part of a long reach. The seat stays guided,
    // and the rig resets body and shoulder positions before each new pose.
    const span = (upper + fore - .008) * chest.getWorldScale(new Vec3()).x;
    const delta = contact.clone().sub(origin);
    const across = Math.sqrt(Math.max(0, span * span - delta.y * delta.y));
    delta.y = 0;
    const advance = Math.min(.16, Math.max(0, delta.length() - across - .045));
    const shift = delta.normalize().multiplyScalar(advance);
    shift.y = advance * .35;
    const parent = body.parent!;
    const seat = body.getWorldPosition(new Vec3());
    body.position.lerp(parent.worldToLocal(seat.add(shift)), lift);
    turn(lift);
    const point = start.lerp(contact, lift);
    // First clear the table edge, then lower the pad for a distinct beat.
    point.y += .21 * Math.sin(Math.PI * Math.sqrt(lift)) + .044 * lift * (1 - press);
    const from = shoulder.quaternion.clone(), bend = elbow.quaternion.clone();
    const blend = ease(lift * 5);
    const direction = rest.slerp(aim, lift);
    const pole = new Vec3(hand.s * .8, -.64, -.54);
    // Correct for wrist limits at contact using the actual pad, never a stretched finger.
    const goal = point.clone().add(offset);
    const home = shoulder.position.clone();
    for (let pass = 0; pass < 4; pass++) {
      const local = chest.worldToLocal(point.clone()), toward = local.clone().sub(home);
      const forward = Math.min(.075, Math.max(0, toward.length() - upper - fore + .008));
      shoulder.position.copy(home).addScaledVector(toward.normalize(), forward * lift);
      reachArm(shoulder, elbow, upper, fore, local, pole);
      shoulder.quaternion.copy(from.clone().slerp(shoulder.quaternion, blend));
      elbow.quaternion.copy(bend.clone().slerp(elbow.quaternion, blend));
      wrist.quaternion.copy(elbow.getWorldQuaternion(new Quat()).invert().multiply(direction));
      if (!clampWrist(wrist.quaternion, hand.s > 0, wrist.quaternion, undefined, 2) || lift < .95) break;
      const actual = index.j[2].localToWorld(new Vec3(0, -index.len[2] + index.r * .42, 0));
      point.addScaledVector(goal.clone().sub(actual), ease((lift - .95) / .05));
    }
  };
  reader.chessPose = pose;
  return {
    release() { if (reader.chessPose === pose) reader.chessPose = undefined; },
  };
}

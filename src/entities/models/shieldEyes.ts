// The shield through his own eyes: strapped along his left forearm at the view's lower left, its back to him and its
// rim in the frame, so he sees he carries one. Hung at his side as the others see it, it was under the frame at rest and
// through every cut. Raised, it comes up and across before him by the same hold, and leads
// Bull Rush, driven into what he meets. Hung from the arm that drinks, the move's own pose has it.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { damp } from '../../util';
import { dirFromEyes, fromEyes } from '../eyesFrame';
import { reachArm } from './rig';

/** The arm's parts it's held by, their lengths, and the joints the view is read from. */
interface ShieldArm {
  root: Node; neck: Node; chest: Node;
  shoulder: Node; elbow: Node; hand: Node;
  upper: number; fore: number;
}

type Triple = [number, number, number];

/** In the view (camera space, m): the fist's place, the forearm's way to it and the upper arm's to the elbow, the way
 *  the shield faces; how far from the elbow to the fist its middle lies (a share) and off the forearm (m); how far it
 *  goes down out of a cut raised on his left, and how fast it moves (a second). */
const HELD = tunable('warriorShieldHeld', {
  hand: [-0.42, -0.4, -0.7] as Triple, fore: [0.75, 0.5, -0.3] as Triple, upper: [-0.3, 0.1, -1] as Triple,
  face: [-0.2, 0.12, -1] as Triple, along: 0.6, off: 0.07, aside: [-0.08, -0.12, 0] as Triple, ease: 12,
});

/** ...and raised against a blow: before his left side, low, so what he looks at is clear of it (from the owner: "lower it when
 *  raised too, little to the side, so you can see stuff"). (Left to the pose the others see,
 *  it sank under the view as he raised it, and turned edge on, the hand empty, as he let it down.) How far a blow it
 *  stops drives it back. */
const RAISED = tunable('warriorShieldRaised', {
  hand: [-0.12, -0.34, -0.62] as Triple, fore: [0.94, 0.24, -0.22] as Triple, upper: [-0.35, -0.05, -1] as Triple,
  face: [-0.04, 0.12, -1] as Triple, jolt: [0, -0.03, 0.1] as Triple, ease: 16,
});

const wrist = new Vec3(), elbowAt = new Vec3(), shoulderAt = new Vec3(), pole = new Vec3();
const across = new Vec3(), along = new Vec3(), facing = new Vec3(), palm = new Vec3(), turn = new Vec3();
const basis = new Mat4(), wanted = new Quat(), parent = new Quat(), roll = new Quat();
const posed = { shoulder: new Quat(), elbow: new Quat(), hand: new Quat(), at: new Vec3(), shield: new Quat(), shieldAt: new Vec3() };

export class ShieldInView {
  private weight = 0;
  private aside = 0;
  private up = 0;

  /** Out of the view, or out of his hands: taken up at once the next time. */
  reset(): void {
    this.weight = 0;
    this.aside = 0;
    this.up = 0;
  }

  /** The arm and `shield` (as this frame's pose left them) put in the view, `held` or let go to the pose, and out of the
   *  way of a weapon raised on his left (`makeWay`); `raised` against a blow, `jolt` how hard one has just met it, `leads` how
   *  far it's carried off that place (in the view, m). */
  hold(arm: ShieldArm, shield: Node, held: boolean, makeWay: boolean, dt: number, raised = false, jolt = 0, leads: Vec3 | null = null): void {
    this.weight = damp(this.weight, held ? 1 : 0, HELD.ease, dt);
    this.aside = damp(this.aside, makeWay ? 1 : 0, HELD.ease, dt);
    this.up = damp(this.up, raised ? 1 : 0, RAISED.ease, dt);
    if (this.weight < 1e-3) return;
    const { root, neck, chest, shoulder, elbow, hand } = arm;
    posed.shoulder.copy(shoulder.quaternion);
    posed.elbow.copy(elbow.quaternion);
    posed.hand.copy(hand.quaternion);
    posed.at.copy(shoulder.position);
    posed.shield.copy(shield.quaternion);
    posed.shieldAt.copy(shield.position);

    // the arm, from the fist back to the shoulder
    const scale = root.scale.x;
    const between = (rest: Triple, up: Triple) => turn.fromArray(rest).lerp(facing.fromArray(up), this.up);
    wrist.copy(between(HELD.hand, RAISED.hand)).addScaledVector(turn.fromArray(HELD.aside), this.aside)
      .addScaledVector(turn.fromArray(RAISED.jolt), jolt * this.up);
    if (leads) wrist.addScaledVector(leads, this.up);
    elbowAt.copy(wrist).addScaledVector(between(HELD.fore, RAISED.fore).normalize(), -arm.fore * scale);
    shoulderAt.copy(elbowAt).addScaledVector(between(HELD.upper, RAISED.upper).normalize(), -arm.upper * scale);
    root.updateMatrixWorld(true);
    for (const at of [wrist, elbowAt, shoulderAt]) fromEyes(root, neck, at.clone(), at);
    shoulder.position.copy(chest.worldToLocal(turn.copy(shoulderAt)));
    pole.copy(chest.worldToLocal(turn.copy(elbowAt))).sub(shoulder.position);
    reachArm(shoulder, elbow, arm.upper, arm.fore, chest.worldToLocal(turn.copy(wrist)), pole);
    hand.quaternion.identity();
    shoulder.updateMatrixWorld(true);

    // the forearm rolled so the back of the fist lies to the shield, its palm to him
    along.copy(wrist).sub(elbowAt).normalize();
    dirFromEyes(root, between(HELD.face, RAISED.face), facing);
    facing.addScaledVector(along, -facing.dot(along)).normalize();
    palm.setFromMatrixColumn(hand.matrixWorld, 2);
    palm.addScaledVector(along, -palm.dot(along)).normalize();
    const by = Math.atan2(along.dot(turn.crossVectors(palm, facing)), palm.dot(facing));
    elbow.getWorldQuaternion(wanted);
    elbow.parent!.getWorldQuaternion(parent).invert();
    elbow.quaternion.copy(parent.multiply(roll.setFromAxisAngle(along, by)).multiply(wanted));
    elbow.updateMatrixWorld(true);

    // the shield flat along the forearm
    basis.makeBasis(across.crossVectors(along, facing), along, facing);
    wanted.setFromRotationMatrix(basis);
    shield.quaternion.copy(hand.getWorldQuaternion(parent).invert().multiply(wanted));
    turn.lerpVectors(elbowAt, wrist, HELD.along).addScaledVector(facing, HELD.off * scale);
    shield.position.copy(hand.worldToLocal(turn));

    // and as much of all that as he holds it by
    const back = 1 - this.weight;
    if (back < 1e-3) return;
    shoulder.position.lerp(posed.at, back);
    shoulder.quaternion.slerp(posed.shoulder, back);
    elbow.quaternion.slerp(posed.elbow, back);
    hand.quaternion.slerp(posed.hand, back);
    shield.quaternion.slerp(posed.shield, back);
    shield.position.lerp(posed.shieldAt, back);
  }
}

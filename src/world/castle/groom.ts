// Fit the brush to the moving bridge of the nose. Solve backwards from the bristles to
// the fist before the elbow bends, then use the same frame to close the fingers.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, poseHand, seatHeld, type Hand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import type { Body, Doing } from './folk';
import type { Routine } from './routine';

const normal = new Vec3(), axis = new Vec3(), across = new Vec3(), up = new Vec3();
const contact = new Vec3(), target = new Vec3(), reach = new Vec3();
const frame = new Mat4(), rotation = new Quat(), inverse = new Quat();
const grip = 0.016;
const inward = new Vec3();
const padOffset = new Vec3(0, -0.084, -0.038);
const satchel = new Vec3(-0.204, 1.01, 0.205), loop = new Vec3(0.185, 1.03, 0.198);
const draw = new Vec3(), support = new Vec3();

/** Reach down before lifting. Leave at least half a second to return the brush to the belt. */
function transfer({ action, u }: Routine): number {
  if (action === 'groom') return Math.min(u, 1 - u) / 0.11;
  if (action === 'inspect' || action === 'brush') return Math.min(u, 1 - u) / 0.16;
  return -1;
}

export function toolReach(routine: Routine, doing: Doing): void {
  const t = transfer(routine);
  if (t < 0 || t >= 1 || !doing.right) return;
  const lift = smooth(clamp((t - 0.2) / 0.8, 0, 1));
  doing.right = draw.copy(satchel).lerp(doing.right, lift);
  if (routine.action === 'brush') doing.left = support.copy(loop).lerp(doing.left!, lift);
}

// Keep the same mesh throughout. Its parent is the wrist even while it hangs from the belt.
const belt = new Vec3(), hanging = new Quat(), bristlesIn = new Quat(0, 1, 0, 0);
function stow({ j }: Body, tool: Node, isPad: boolean, t: number): void {
  if (t >= 0.56) return;
  const weight = 1 - smooth(clamp((t - 0.1) / 0.46, 0, 1));
  const wrist = tool.parent!;
  // Bristles against the pouch flap, pad hooked on the coil opposite it (tailoring.ts).
  belt.set(isPad ? 0.146 : -0.151, 0.974 - j.P.hipY, isPad ? 0.151 : 0.184);
  wrist.worldToLocal(j.hips.localToWorld(belt));
  wrist.getWorldQuaternion(inverse).invert();
  j.hips.getWorldQuaternion(hanging);
  if (!isPad) hanging.multiply(bristlesIn);
  tool.position.lerp(belt, weight);
  tool.quaternion.slerp(hanging.premultiply(inverse), weight);
}

export function beltTools(body: Body, brush: Node, pad: Node, routine: Routine): void {
  const t = transfer(routine);
  stow(body, brush, false, t);
  stow(body, pad, true, routine.action === 'brush' ? t : 0);
}

/** Lift the working face into view and roll it a little to look along both edges. */
export function inspectBrush(body: Body, phase: number, doing: Doing): void {
  const roll = Math.sin(phase * Math.PI * 2);
  const lift = Math.sin(phase * Math.PI);
  body.root.localToWorld(contact.set(-0.16 + 0.055 * lift, 1.01 + 0.36 * lift, 0.24 + 0.16 * lift));
  normal.copy(contact).sub(body.j.head.localToWorld(target.set(0, 0.09, 0.085))).normalize();
  // +Y on the hand runs back towards the elbow. Point the thumb out so the forearm
  // comes up from below the handle and leaves the brush in view.
  axis.set(-1, 0.44, 0).transformDirection(body.root.matrixWorld);
  across.crossVectors(normal, axis).normalize();
  axis.crossVectors(across, normal);
  normal.addScaledVector(across, 0.32 * roll).normalize();
  across.crossVectors(normal, axis);
  up.copy(across);
  fistReach(body.hands.R, axis, up, grip, reach);
  doing.right = body.root.worldToLocal(target.copy(contact).sub(reach));
  doing.look = contact;
}

/** Hold the pad flat on the open left palm. Both wrists follow the same work surface. */
export function padReach(body: Body, phase: number, doing: Doing): void {
  const scale = body.root.scale.x;
  body.root.localToWorld(contact.copy(doing.left!));
  normal.set(0, 1, 0).transformDirection(body.root.matrixWorld);
  axis.set(0.4, 0, -0.9165).transformDirection(body.root.matrixWorld);
  across.crossVectors(normal, axis);
  up.copy(across).addScaledVector(normal, 0.24).normalize();
  contact.addScaledVector(axis, padOffset.y * scale).addScaledVector(normal, (0.0165 - padOffset.z) * scale);
  const lift = Math.max(0, Math.abs(2 * phase - 1) - 0.68) / 0.32;
  const sweep = 0.045 * Math.cos(phase * Math.PI * 6);
  fistReach(body.hands.R, axis, up, grip, reach);
  target.copy(contact).addScaledVector(across, sweep * scale)
    .addScaledVector(normal, (0.058 + 0.09 * lift * lift) * scale).sub(reach);
  doing.right = body.root.worldToLocal(target);
  doing.look = contact;
}

/** The back of the pad rests on the palm, its open face towards the bristles. */
export function padGrip(hand: Hand, pad: Node): void {
  poseHand(hand, 0.12, 0.13);
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  rotation.setFromRotationMatrix(frame.makeBasis(across, axis, inward.copy(normal).negate()));
  pad.quaternion.copy(inverse).multiply(rotation);
  hand.vis.quaternion.copy(pad.quaternion);
  pad.position.copy(padOffset).applyQuaternion(pad.quaternion);
}

/** The two horses have the same bridge profile (horse.ts), between the browband and noseband. */
export function brushReach(head: Node, body: Body, time: number, doing: Doing): void {
  const stroke = time * 2.4;
  const along = 0.228 - 0.052 * Math.cos(stroke);
  head.localToWorld(contact.set(0.008 * Math.sin(stroke), -0.003 - 0.85 * (along - 0.24), along));
  normal.set(0, 1, 0.85).transformDirection(head.matrixWorld);
  axis.set(0, -0.85, 1).transformDirection(head.matrixWorld);
  across.set(1, 0, 0).transformDirection(head.matrixWorld);
  up.copy(across).addScaledVector(normal, 0.8).normalize();
  const hand = body.hands.R;
  fistReach(hand, axis, up, grip, reach);
  target.copy(contact).addScaledVector(normal, 0.06 * body.root.scale.x - 0.004).sub(reach);
  doing.right = body.root.worldToLocal(target);
  doing.look = contact;
  doing.lean = 0.33 + 0.035 * Math.cos(stroke);
  doing.turn = 0.25 + 0.055 * Math.sin(stroke);
}

/** Seat the brush in the fist after the arm has reached, including the approach to the horse. */
export function brushGrip(hand: Hand, brush: Node): void {
  hand.vis.parent!.getWorldQuaternion(inverse).invert();
  rotation.setFromRotationMatrix(frame.makeBasis(across, axis, inward.copy(normal).negate()));
  brush.quaternion.copy(inverse).multiply(rotation);
  hold(hand, axis, grip, up);
  seatHeld(hand, brush, grip);
}

// Fit the brush to the moving bridge of the nose. Solve backwards from the bristles to
// the fist before the elbow bends, then use the same frame to close the fingers.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, poseHand, seatHeld } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import type { Body, Doing } from './folk';
import { palm } from './handwork';
import type { Routine } from './routine';

const normal = new Vec3(), axis = new Vec3(), across = new Vec3(), up = new Vec3();
const contact = new Vec3(), target = new Vec3(), reach = new Vec3();
const frame = new Mat4(), rotation = new Quat(), inverse = new Quat();
const grip = 0.016;
const inward = new Vec3();
const padOffset = new Vec3(0, -0.084, -0.038);
// The working frame gives the tool's orientation. During the draw and return, turn
// that frame about the handle and solve the wrist from the grip, right up to the hook.
const brushTurn = new Quat(), padTurn = new Quat(), beltTurn = new Quat();
const belt = new Vec3(), draw = new Vec3(), support = new Vec3(), glance = new Vec3();
const handle = new Vec3(), elbow = new Vec3(), padAt = new Vec3();
const ready = new Vec3(-0.28, 1.04, 0.275);
const jaw = new Vec3(), cradle = new Vec3(), fingers = new Vec3(), down = new Vec3(0, -1, 0);
let supporting = 0;
const cord = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), -0.48);
const parked = new Quat().setFromRotationMatrix(frame.makeBasis(
  new Vec3(-0.8, 0.6, 0), new Vec3(0.6, 0.8, 0), new Vec3(0, 0, -1)));
const ease = (x: number) => smooth(clamp(x, 0, 1));

export function usingBrush({ action }: Routine): boolean {
  return action === 'groom' || action === 'brush' || action === 'inspect';
}

function hook({ j }: Body, pad: boolean): Vec3 {
  j.hips.getWorldQuaternion(beltTurn);
  beltTurn.multiply(pad ? cord : parked);
  return j.hips.localToWorld(belt.set(pad ? 0.146 : -0.151, 0.974 - j.P.hipY, pad ? 0.151 : 0.184));
}

function handling({ action, duration, u }: Routine): number {
  const seconds = Math.min(u, 1 - u) * duration;
  // The pad follows a walk. Both wrists need a quarter second to leave
  // their swing before taking the tools. Keep the first sweep at 0.625 s.
  if (action === 'brush' && u < 0.5) {
    return seconds < 0.25 ? 0.27 * seconds / 0.25 : 0.27 + 0.73 * (seconds - 0.25) / 0.375;
  }
  return seconds / (action === 'groom' ? 1 : action === 'brush' ? 0.625 : 0.76);
}

export function toolReach(body: Body, routine: Routine, doing: Doing, head: Node | undefined, remaining: number): void {
  supporting = 0;
  if (head && doing.left && routine.action !== 'feed') {
    // One continuous cradle. Let the brush return to the belt, stroke
    // the forelock and inspect the strap before letting the muzzle go.
    const ahead = routine.action === 'groom' ? routine.elapsed : Infinity;
    supporting = ease((Math.min(ahead, remaining) - 0.06) / 0.71);
    head.localToWorld(jaw.set(-0.019, -0.365, 0.454));
    fingers.set(-0.32, 0, 1).transformDirection(body.root.matrixWorld);
    const size = body.root.scale.y * body.hands.L.vis.scale.x;
    cradle.copy(jaw).addScaledVector(fingers, -0.09 * size).addScaledVector(down, 0.0205 * size);
    body.root.worldToLocal(cradle);
    doing.left.lerp(cradle, supporting);
    doing.left.y -= 0.073 * Math.sin(Math.PI * supporting);
    doing.gripped = supporting > 0;
  }
  if (routine.action === 'feed' || routine.action === 'whistle') {
    doing.right?.lerp(ready, ease(1 - (1 - routine.u) * routine.duration / 0.52));
  }
  if (!usingBrush(routine) || !doing.right) return;
  const t = handling(routine);
  const lift = ease((t - 0.27) / 0.73);
  const arc = Math.sin(Math.PI * lift);
  const scale = body.root.scale.y;
  const retreat = 1 - ease(t / (routine.action === 'brush' ? 0.26 : 0.21));
  rotation.setFromRotationMatrix(frame.makeBasis(across, axis, inward.copy(normal).negate()));
  // Start the arc out in front of the pouch, clear of the tunic and the horse's lower jaw.
  body.root.localToWorld(draw.copy(doing.right)).add(reach);
  hook(body, false);
  draw.lerp(belt, 1 - lift);
  brushTurn.copy(beltTurn).slerp(rotation, lift);
  handle.set(0, 1, 0).applyQuaternion(brushTurn);
  // Let the handle roll in his grasp while the forearm swings out and up.
  const roll = Math.atan2(up.dot(normal), up.dot(across)) * lift - 0.79 * arc;
  elbow.set(Math.cos(roll), 0, -Math.sin(roll)).applyQuaternion(brushTurn);
  fistReach(body.hands.R, handle, elbow, grip, reach);
  doing.right = body.root.worldToLocal(draw.sub(reach));
  draw.x -= 0.095 * arc + 0.045 * retreat;
  draw.z += 0.087 * arc + 0.058 * retreat;
  if (routine.action === 'brush') {
    body.root.localToWorld(support.copy(doing.left!));
    support.add(padAt.copy(padOffset).applyQuaternion(rotation).multiplyScalar(scale));
    hook(body, true);
    padTurn.copy(beltTurn).slerp(rotation, lift);
    support.lerp(belt, 1 - lift).sub(padAt.copy(padOffset).applyQuaternion(padTurn).multiplyScalar(scale));
    doing.left = body.root.worldToLocal(support);
    support.x += 0.052 * arc + 0.043 * retreat;
    support.z += 0.083 * arc + 0.064 * retreat;
  }
  doing.turn *= lift;
  doing.lean *= lift;
  glance.copy(draw);
  glance.x *= 0.54;
  glance.z += 0.18;
  doing.look = body.root.localToWorld(glance).lerp(contact, lift);
  doing.gripped = true;
}

// The tool is fixed to the belt until his hand closes, and from the instant it opens.
function hang(body: Body, tool: Node, pad: boolean): void {
  const wrist = tool.parent!;
  wrist.worldToLocal(tool.position.copy(hook(body, pad)));
  wrist.getWorldQuaternion(inverse).invert();
  tool.quaternion.copy(inverse).multiply(beltTurn);
}

const open = new Quat();
const loose = Array.from({ length: 15 }, () => new Quat());

export function beltTools(body: Body, brush: Node, pad: Node, routine: Routine): void {
  const t = usingBrush(routine) ? handling(routine) : 0;
  if (t <= 0.27) hang(body, brush, false);
  if (t <= 0.27 || routine.action !== 'brush') hang(body, pad, true);
  if (supporting) {
    poseHand(body.hands.L, 0.23, 0.17);
    palm(body.hands.L, fingers, down, supporting);
  }
  if (!t) return;
  const close = ease((t - 0.07) / 0.19);
  // The pad pass has the shortest draw. Turn both palms throughout the
  // reach to the belt, finishing just before either tool leaves its hook.
  const turn = ease(t / (routine.action === 'brush' ? 0.26 : 0.17));
  const hand = body.hands.R;
  if (close < 1) {
    open.copy(hand.vis.quaternion);
    let k = 0;
    for (const digit of [...hand.f, hand.thumb]) for (const j of digit.j) loose[k++].copy(j.quaternion);
  }
  hold(hand, handle, grip, elbow);
  if (t > 0.27) {
    hand.vis.parent!.getWorldQuaternion(inverse).invert();
    brush.quaternion.copy(inverse).multiply(brushTurn);
    seatHeld(hand, brush, grip);
  } else if (close < 1) {
    hand.vis.quaternion.slerp(open, 1 - turn);
    let k = 0;
    for (const digit of [...hand.f, hand.thumb]) for (const j of digit.j) j.quaternion.slerp(loose[k++], 1 - close);
  }
  if (routine.action === 'brush') {
    const left = body.hands.L;
    open.copy(left.vis.quaternion);
    poseHand(left, 0.12, 0.13);
    left.vis.parent!.getWorldQuaternion(inverse).invert();
    left.vis.quaternion.copy(inverse).multiply(padTurn).slerp(open, 1 - turn);
    if (t > 0.27) {
      pad.quaternion.copy(left.vis.quaternion);
      pad.position.copy(padOffset).applyQuaternion(pad.quaternion);
    }
  }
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

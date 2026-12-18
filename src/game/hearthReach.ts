// The hero mistakes the little iron key for the prize. The right hand leads,
// thumb and forefinger apart, the other coming up to cup it from underneath.
import { Mat4, Quat, Vec3 } from '../engine/api';
import { solveArm } from '../entities/models/armIK';
import { poseHand } from '../entities/models/hands';
import { G } from '../state';
import { clamp, smooth } from '../util';

const turn = new Mat4().makeRotationY(Math.PI);
const eye = new Vec3(), scale = new Vec3(), frame = new Mat4(), offset = new Mat4();
const wrist = new Vec3(), pole = new Vec3(), x = new Vec3(), y = new Vec3(), z = new Vec3(), hand = new Quat();

export function reachForKey(t: number): void {
  // Start below the frame. The fingers rise into view on “Here you are.”
  const start = 0.18;
  if (t < start) return;
  const cam = G.camera, { root, joints, hands } = G.player.model;
  if (!joints || !hands || !root.parent) return;
  // Put the neck under this shot's travelling eye without moving the player or
  // the handoff mark. Player.pose resets the root before each draw.
  cam.updateMatrixWorld();
  root.worldToLocal(joints.neck.getWorldPosition(eye));
  eye.y += 0.16;
  eye.z += 0.035;
  frame.copy(cam.matrixWorld).multiply(turn).multiply(offset.makeScale(root.scale.x, root.scale.y, root.scale.z))
    .multiply(offset.makeTranslation(-eye.x, -eye.y, -eye.z))
    .premultiply(offset.copy(root.parent.matrixWorld).invert());
  frame.decompose(root.position, root.quaternion, scale);
  root.updateMatrixWorld(true);
  const pinch = smooth(clamp((t - 1.19) / 0.58, 0, 1));
  for (const left of [false, true]) {
    const side = left ? -1 : 1;
    const reach = smooth(clamp((t - start - (left ? 0.16 : 0)) / 1.17, 0, 1));
    // Slow the wrists as the hands converge, leaving the teeth visible until the cut.
    wrist.set(side * (0.24 - reach * (left ? 0.084 : 0.093) - 0.017 * pinch),
      -0.38 + reach * (left ? 0.227 : 0.255) + 0.018 * pinch,
      -0.25 - reach * (left ? 0.2 : 0.26) - 0.03 * pinch).applyMatrix4(cam.matrixWorld);
    pole.set(side * 0.55, -1, 0.2).transformDirection(cam.matrixWorld);
    // Hand -Y points down the fingers, -Z out of the palm.
    y.set(side * (left ? 0.5 : 0.35), left ? -0.22 : -0.42, 1).transformDirection(cam.matrixWorld);
    z.set(side, left ? -0.86 : 0.08 + 0.28 * pinch, 0).transformDirection(cam.matrixWorld);
    x.crossVectors(y, z).normalize();
    z.crossVectors(x, y);
    hand.setFromRotationMatrix(frame.makeBasis(x, y, z));
    solveArm(joints, left, { wrist, hand, pole, remember: false, keep: 18 });
    if (left) poseHand(hands.L, 0.25 + 0.16 * pinch, 0.27);
    else {
      // The smaller fingers fold first. Leave the index extended to take the ring.
      poseHand(hands.R, 0.22 + 0.54 * pinch, 0.27 - 0.16 * pinch);
      for (const joint of hands.R.f[0].j) joint.rotation.x *= 0.34;
    }
  }
  root.updateMatrixWorld(true);
}

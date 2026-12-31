import { PerspectiveCamera, Vec3, type Node } from '../engine/api/index.ts';
import { clamp, damp } from '../util';

/**
 * Zoom past the usual limit centres the head without changing the direction chosen by the player.
 * One turn of the wheel stops at the view's closest, and the next goes on from there.
 */
const FACE = {
  /** the wheel's steps from a view's closest to his face */
  steps: 7,
  /** how fast it's eased (1/s) */
  rate: 7,
  /** how high the middle of his face is over his head's joint (m), and how fast the camera follows it (1/s): slower than
   *  he nods as he walks */
  up: 0.12, follows: 5,
  /** how far off the camera ends (m), how much it sees (degrees), and what's nearer than this isn't drawn (m) */
  off: 1.55, fov: 38, near: 0.15,
};

let share = 0, wanted = 0, tracking = false;
/** the camera as it stood before it went on to his face: what the crosshair and the pointer aim along */
const own = new PerspectiveCamera();

/** How near the camera is to his face past the view's closest: 0 not at all, 1 all the way. */
export const faceShare = (): number => share;

/** The wheel's `notches` taken by the way to his face; `closest`: the view is as near as it goes. False: they're the view's. */
export function faceTakes(notches: number, closest: boolean): boolean {
  if (notches < 0 ? !closest : wanted === 0) return false;
  wanted = clamp(wanted - notches / FACE.steps, 0, 1);
  return true;
}

/** Back to the view's own at its own pace, or at once. */
export function leaveFace(atOnce = false): void {
  wanted = 0;
  if (atOnce) { share = 0; tracking = false; }
}

/** Brought to rest at once. */
export function settleFace(): void { share = wanted; tracking = false; }

/** What the crosshair's and the pointer's ray is cast from: the camera, or where it stood before it came to his face. */
export const aimedFrom = (camera: PerspectiveCamera): PerspectiveCamera => (share > 0 ? own : camera);

/** The middle of the face of a hero whose head turns on `joint`. */
export function faceOn(joint: Node, out: Vec3): Vec3 {
  joint.getWorldPosition(out);
  out.y += FACE.up;
  return out;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** his face over where he stands, followed */
const over = new Vec3();
const _face = new Vec3(), _back = new Vec3();

/** Move the eye towards a point behind the head along the current view axis. */
export function towardsFace(cam: PerspectiveCamera, dt: number, feet: Vec3, joint: Node, fov: number, near: number):
  { fov: number; near: number } | null {
  const come = tracking;
  share = damp(share, wanted, FACE.rate, dt);
  if (wanted === 0 && share < 0.002) share = 0;
  tracking = share > 0;
  if (share === 0) return null;
  own.position.copy(cam.position);
  own.quaternion.copy(cam.quaternion);
  own.fov = fov; own.aspect = cam.aspect;
  own.updateProjectionMatrix();
  own.updateMatrixWorld(true);
  const s = smooth(share);
  faceOn(joint, _face).sub(feet);
  if (come) over.lerp(_face, 1 - Math.exp(-FACE.follows * dt)); else over.copy(_face);
  _face.addVectors(feet, over);
  _back.set(0, 0, FACE.off).applyQuaternion(cam.quaternion);
  cam.position.lerp(_face.add(_back), s);
  return { fov: fov + (FACE.fov - fov) * s, near: near + (Math.min(near, FACE.near) - near) * s };
}

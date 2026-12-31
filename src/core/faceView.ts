import { PerspectiveCamera, Vec3, type Node } from '../engine/api/index.ts';
import { clamp, damp } from '../util';

/**
 * Zoom past the usual limit lowers the camera to eye level on the player’s chosen bearing.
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
  /** manual tilt from eye level over the shoulder (rad) */
  low: -0.3, high: 0.5,
};

let share = 0, wanted = 0, tracking = false, entryPitch = 0;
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

/** Keep the view’s horizontal direction. Only manual look changes it or tilts the close-up. */
export function towardsFace(cam: PerspectiveCamera, dt: number, feet: Vec3, joint: Node, round: number | null, fov: number, near: number):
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
  if (!come) entryPitch = round ?? 0;
  // Centre the head by moving the pivot, so the shoulder offset never steers the camera sideways.
  _back.set(0, 0, 1).applyQuaternion(cam.quaternion);
  const far = cam.position.distanceTo(_face);
  cam.position.addScaledVector(_back, -far).lerp(_face, s);
  const from = Math.asin(clamp(_back.y, -1, 1));
  const to = round === null ? 0 : clamp(round - entryPitch, FACE.low, FACE.high);
  const pitch = from + (to - from) * s;
  _back.y = 0;
  _back.normalize().multiplyScalar(Math.cos(pitch));
  _back.y = Math.sin(pitch);
  cam.position.addScaledVector(_back, far + (FACE.off - far) * s);
  cam.lookAt(_face.copy(cam.position).sub(_back));
  return { fov: fov + (FACE.fov - fov) * s, near: near + (Math.min(near, FACE.near) - near) * s };
}

import { PerspectiveCamera, Quat, Vec3, type Node } from '../engine/api/index.ts';
import { angleDamp, clamp, damp, turnBetween } from '../util';

/**
 * The wheel turned in past a view's closest takes the camera on to the hero's face, down to its height and round to his
 * front, so it ends level with him and looks along the ground. Over the shoulder the mouse then turns the camera about him;
 * from above it goes round with him as he turns. In a fight it stays the view's own.
 *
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
  /** how high or low the mouse takes it from there, over the shoulder (rad) */
  low: -0.3, high: 0.5,
  /** how fast it goes round with him from above (1/s): slower than he turns after the pointer */
  turns: 3,
  /** by what share of the way it looks at his face alone */
  looksBy: 0.4,
};

let share = 0, wanted = 0;
/** the camera as it stood before it went on to his face: what the crosshair and the pointer aim along */
const own = new PerspectiveCamera();
/** how low the camera over the shoulder looked as it set out (rad), and which way his front is, followed */
let level = 0, front = 0;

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
  if (atOnce) share = 0;
}

/** Brought to rest at once. */
export function settleFace(): void { share = wanted; }

/** What the crosshair's and the pointer's ray is cast from: the camera, or where it stood before it came to his face. Level
 *  with him, half the screen is sky, and he'd turn to aim at the camera he turns. */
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
const _face = new Vec3(), _off = new Vec3(), _ahead = new Vec3(), _turn = new Quat();

/** `cam`, posed for its view, taken on towards the face of a hero standing at `feet`, his head on `joint`, facing
 *  `facing`. `round`: how low the camera over the shoulder looks (rad); null from above. Its field of view and its near
 *  plane from here, or null while it's the view's own. */
export function towardsFace(cam: PerspectiveCamera, dt: number, feet: Vec3, joint: Node, facing: number, round: number | null, fov: number, near: number):
  { fov: number; near: number } | null {
  const come = share > 0;
  share = damp(share, wanted, FACE.rate, dt);
  if (wanted === 0 && share < 0.002) share = 0;
  if (share === 0) return null;
  own.position.copy(cam.position);
  own.quaternion.copy(cam.quaternion);
  own.fov = fov; own.aspect = cam.aspect;
  own.updateProjectionMatrix();
  own.updateMatrixWorld(true);
  if (!come) { level = round ?? 0; front = facing; }
  front = angleDamp(front, facing, FACE.turns, dt);
  const s = smooth(share);
  faceOn(joint, _face).sub(feet);
  if (come) over.lerp(_face, 1 - Math.exp(-FACE.follows * dt)); else over.copy(_face);
  _face.addVectors(feet, over);
  _off.subVectors(cam.position, _face);
  const far = _off.length();
  // (what the view looks at, as far off as he is: its look comes over to his face before the camera is near him)
  _ahead.set(0, 0, -1).applyQuaternion(_turn.copy(cam.quaternion)).multiplyScalar(far).add(cam.position);
  _ahead.lerp(_face, smooth(Math.min(1, share / FACE.looksBy)));
  const from = Math.asin(clamp(_off.y / far, -1, 1));
  const to = round === null ? 0 : clamp(round - level, FACE.low, FACE.high);
  const up = from + (to - from) * s, away = far * (FACE.off / far) ** s;
  const side = Math.atan2(_off.x, _off.z), about = side + (round === null ? turnBetween(side, front) : Math.PI) * s;
  cam.position.set(Math.sin(about) * Math.cos(up), Math.sin(up), Math.cos(about) * Math.cos(up)).multiplyScalar(away).add(_face);
  cam.lookAt(_ahead);
  return { fov: fov + (FACE.fov - fov) * s, near: near + (Math.min(near, FACE.near) - near) * s };
}

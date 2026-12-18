// The eyes' frame (first person, `viewModel.ts`): where a point of the view will be in the hero's world once
// `viewArms` has placed him, and back, which the heroes' poses read through the eyes. Pure maths over the model and
// the camera as it was last placed, so a worker that poses the heroes (`npm run check:worker-imports`) loads it too:
// `viewModel.ts`, which loads the renderer, sets the camera here as it places a model.
import { Camera, Mat4, Node, PerspectiveCamera, Quat, Vec3 } from '../engine/api/index.ts';

/** Where the camera sits against the neck, in the hero's space (x left, y up, z forward): just above
 *  it, so the shoulders stay below the view and the hands and weapon come into its lower part. */
export const NECK_CAM = new Vec3(0, 0.25, 0.1);
/** tipped back about the camera, so what the hands hold low and ahead rises into the frame */
const TILT = -0.4;
/** the camera turned half round and tipped back: from the eyes' frame to the model's */
export const EYES_FLIP = new Mat4().makeRotationY(Math.PI).multiply(new Mat4().makeRotationX(TILT));

const _eye = new Vec3();
const _r = new Quat().setFromRotationMatrix(EYES_FLIP).invert();
const _rInv = _r.clone().invert();
const _rootInv = new Mat4();

/**
 * Where a point of the eyes' view (camera space: x right, y up, looking down -z, in metres) will be once
 * `viewArms` has placed the model (`root`), in its world as posed so far: for a pose that puts the hands
 * where they are seen. Needs the model's world matrices up to date (where the neck is).
 */
export function fromEyes(root: Node, neck: Node, p: Vec3, out: Vec3): Vec3 {
  root.worldToLocal(neck.getWorldPosition(_eye)).add(NECK_CAM);
  out.copy(p).applyQuaternion(_r).divideScalar(root.scale.x).add(_eye);
  return root.localToWorld(out);
}
/** A direction of the eyes' view in the model's world, as `fromEyes` */
export function dirFromEyes(root: Node, d: Vec3, out: Vec3): Vec3 {
  return out.copy(d).applyQuaternion(_r).transformDirection(root.matrixWorld);
}
/** `node`, a child of the model's `root`, stood so its own space is the eyes' view (camera space as `fromEyes`, m)
 *  once `viewArms` has placed the model: for a thing held in the view, built in the view's own space (the map,
 *  entities/heldMap.ts). Needs the model's world matrices up to date, as `fromEyes`. */
export function eyesSpace(root: Node, neck: Node, node: Node): void {
  root.worldToLocal(neck.getWorldPosition(_eye)).add(NECK_CAM);
  node.position.copy(_eye);
  node.quaternion.copy(_r);
  node.scale.setScalar(1 / root.scale.x);
}
/** Where a point of the model's world (as posed so far) will be in the eyes' view: `fromEyes` undone */
export function intoEyes(root: Node, neck: Node, p: Vec3, out: Vec3): Vec3 {
  root.worldToLocal(neck.getWorldPosition(_eye)).add(NECK_CAM);
  return root.worldToLocal(out.copy(p)).sub(_eye).multiplyScalar(root.scale.x).applyQuaternion(_rInv);
}
/** A direction of the model's world in the eyes' view: `dirFromEyes` undone */
export function dirIntoEyes(root: Node, d: Vec3, out: Vec3): Vec3 {
  return out.copy(d).transformDirection(_rootInv.copy(root.matrixWorld).invert()).applyQuaternion(_rInv);
}

/** the camera's turn the last time a model was placed in view, undone */
const _camInv = new Quat();
/** and half its frame's height and width a metre ahead (the game's 66 degrees on a wide screen till then) */
let halfUp = Math.tan((66 * Math.PI) / 360);
let halfAcross = (halfUp * 16) / 9;

/** The camera a model was just placed before (`viewArms`), its world matrix up to date, and the lens the arms are
 *  drawn with (their own camera's field of view, or null for the camera's own). */
export function eyesCameraPlaced(cam: Camera, armsFov: number | null): void {
  cam.getWorldQuaternion(_camInv).invert();
  if (!(cam as PerspectiveCamera).isPerspectiveCamera) return;
  const lens = cam as PerspectiveCamera;
  const fov = armsFov ?? lens.fov;
  halfUp = Math.tan((fov * Math.PI) / 360) / lens.zoom;
  halfAcross = halfUp * lens.aspect;
}

/** A place on the screen in the eyes' view (camera space, as `fromEyes`), from the camera as it was last placed: `on`
 *  is how far across and up from the middle to the frame's edges (-1..1) and how far ahead (m). A pose held so sits
 *  at the same place in the frame on any screen, wide or narrow. */
export function fromScreen(on: readonly number[], out: Vec3): Vec3 {
  const [across, up, ahead] = on;
  return out.set(across * ahead * halfAcross, up * ahead * halfUp, -ahead);
}
/** A direction of the world as the eyes see it (their frame, as `fromEyes`), from the camera as it was last placed: for
 *  a pose that lines something up with the world through the eyes (the arrow on the string along the shot's line). The
 *  crosshair's aim is taken from that camera too. */
export function toEyes(d: Vec3, out: Vec3): Vec3 {
  return out.copy(d).applyQuaternion(_camInv);
}

const _tx = new Vec3(), _tf = new Vec3();
const Y_UP = new Vec3(0, 1, 0), X_AXIS = new Vec3(1, 0, 0);

/** `from` turned towards `to` by `w` of the angle between them, into `out` (unit ways; the short way round, as a fist
 *  turns its handle: lerped, two flats facing apart passed through nothing halfway) */
export function turnTowards(from: Vec3, to: Vec3, w: number, out: Vec3): Vec3 {
  const angle = from.angleTo(to);
  _tx.crossVectors(from, to);
  if (_tx.lengthSq() < 1e-8) _tx.crossVectors(from, Math.abs(from.y) < 0.9 ? Y_UP : X_AXIS);
  return out.copy(_tf.copy(from).applyAxisAngle(_tx.normalize(), angle * w).normalize());
}

const _fm = new Mat4(), _fq = [new Quat(), new Quat()];
const _fx = new Vec3(), _fy = new Vec3(), _fz = new Vec3();

/** The turn whose x is `dir` and whose y is `flat` square to it, into `out`. */
function frameOf(dir: Vec3, flat: Vec3, out: Quat): Quat {
  _fx.copy(dir).normalize();
  _fy.copy(flat).addScaledVector(_fx, -flat.dot(_fx)).normalize();
  _fz.crossVectors(_fx, _fy);
  return out.setFromRotationMatrix(_fm.makeBasis(_fx, _fy, _fz));
}

/** A weapon's way (`dir`) and its flat (`flat`) turned `w` of the way to `toDir`, `toFlat`, as one turn (slerped), in
 *  place. */
function slerpFrame(dir: Vec3, flat: Vec3, toDir: Vec3, toFlat: Vec3, w: number): void {
  const q = frameOf(dir, flat, _fq[0]).slerp(frameOf(toDir, toFlat, _fq[1]), w);
  dir.set(1, 0, 0).applyQuaternion(q);
  flat.set(0, 1, 0).applyQuaternion(q);
}

/** A fade through the eyes from where a weapon was last placed in the view, as `PoseFade` is for the joints: a
 *  placement made after the pose's fade (a two-hander held in the view, a cut keyed there) would leap from the end
 *  of a move to the next in a frame. */
export class ViewFade {
  private readonly at = new Vec3();
  private readonly dir = new Vec3();
  private readonly flat = new Vec3();
  private readonly fromAt = new Vec3();
  private readonly fromDir = new Vec3();
  private readonly fromFlat = new Vec3();
  private readonly elbow = new Vec3();
  private readonly fromElbow = new Vec3();
  private hold = 0;
  private fromHold = 0;
  private w = 0;
  private dur = 0.2;
  private primed = false;

  /** start a fade from the place shown last frame, over `dur` seconds */
  cut(dur: number): void {
    if (!this.primed) return;
    this.fromAt.copy(this.at);
    this.fromDir.copy(this.dir);
    this.fromFlat.copy(this.flat);
    this.fromElbow.copy(this.elbow);
    this.fromHold = this.hold;
    this.w = 1;
    this.dur = dur;
  }

  /** this frame's place (`at`, the way `dir`, the way its flat faces `flat`), faded from the last cut's, and how far a
   *  swing holds its fist (models/warrior.ts `fitInView`'s `hold`), faded so too: the one to use (a swing's fist let
   *  go of at once as it ended, the weapon turned 60 degrees in a frame); and the way to its elbow (`swingAt`'s), if
   *  it's given, for an arm keyed from one swing to another, which no hold fades */
  apply(at: Vec3, dir: Vec3, dt: number, flat?: Vec3, hold = 0, elbow?: Vec3): number {
    if (this.w > 0) {
      this.w = Math.max(0, this.w - dt / this.dur);
      const e = this.w * this.w * (3 - 2 * this.w);
      at.lerp(this.fromAt, e);
      // (the weapon's way and its flat turned as one, the fist's whole turn slerped: each turned its own short way,
      // the fist between them was turned past what a forearm can, and the blade flipped in a frame, 113 m/s; lerped,
      // a blade turned over between two cuts spun four times as fast halfway)
      if (flat) slerpFrame(dir, flat, this.fromDir, this.fromFlat, e);
      else turnTowards(dir.normalize(), this.fromDir, e, dir);
      hold += (this.fromHold - hold) * e;
      if (elbow) elbow.lerp(this.fromElbow, e);
    }
    this.at.copy(at);
    this.dir.copy(dir).normalize();
    if (flat) this.flat.copy(flat);
    if (elbow) this.elbow.copy(elbow);
    this.hold = hold;
    this.primed = true;
    return hold;
  }

  /** where the weapon was drawn this frame (`at`, `dir`, `flat`, as `apply` takes them) when the view didn't hold it
   *  all the way (a move posed in the hero's own space took its arm over: Steel Tempest's spin), for the next cut to
   *  fade from: faded from where it was asked to be and never reached, as the spin ended a one-hander leapt 53 cm in a
   *  frame, a two-hander 2.7 m (#249) */
  shown(at: Vec3, dir: Vec3, flat: Vec3): void {
    this.at.copy(at);
    this.dir.copy(dir).normalize();
    this.flat.copy(flat);
    this.primed = true;
  }

  /** nothing placed this frame: the next cut does nothing */
  reset(): void { this.primed = false; this.w = 0; }

  /** how much of the last cut's place this frame's still holds (0 once the fade is over) */
  get fading(): number { return this.w * this.w * (3 - 2 * this.w); }
}

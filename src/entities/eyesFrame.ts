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
/** How much closer his arms and what they hold are seen than they are, as through a glass: how many times larger, and how
 *  far across and up the frame's middle is then (its half sides). Nothing of them is posed for it: a pose for a nearer thing
 *  is another pose. */
export interface Closer { times: number; across: number; up: number }
export const AS_THEY_ARE: Readonly<Closer> = { times: 1, across: 0, up: 0 };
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
function slerpFrame(dir: Vec3, flat: Vec3, toDir: Vec3, toFlat: Vec3, w: number, was: Quat, began: boolean): void {
  const q = frameOf(dir, flat, _fq[0]), to = frameOf(toDir, toFlat, _fq[1]);
  // (the way round it set out on, kept: with the two near opposite, the shorter way changed sides as the place it went
  // to moved, and a maul's head leapt across the view in a frame)
  if (q.dot(began ? to : was) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  was.copy(q);
  const between = Math.acos(Math.max(-1, Math.min(1, q.dot(to)))), sine = Math.sin(between);
  const mine = sine > 1e-3 ? Math.sin((1 - w) * between) / sine : 1 - w, its = sine > 1e-3 ? Math.sin(w * between) / sine : w;
  q.set(q.x * mine + to.x * its, q.y * mine + to.y * its, q.z * mine + to.z * its, q.w * mine + to.w * its).normalize();
  dir.set(1, 0, 0).applyQuaternion(q);
  flat.set(0, 1, 0).applyQuaternion(q);
}

const _carried = new Vec3(), _across = new Vec3();
/** two ways nearer than this take `rollFrame` (rad); past it the short way between them is no better told than the turn's */
const ROLLS_UNDER = 2;

/** `slerpFrame` for two ways not far apart: the weapon goes its own short way and its flat rolls about it, by the roll
 *  given back for the next frame (`last`, none as the fade begins). (Turned as one, a fist to be rolled half round had no
 *  one axis to turn about: a maul's head went up out of the view and back between two places side by side.) */
export function rollFrame(dir: Vec3, flat: Vec3, toDir: Vec3, toFlat: Vec3, w: number, last?: number): number {
  const from = _across.copy(dir).normalize().clone();
  _tx.crossVectors(from, toDir);
  const apart = from.angleTo(toDir);
  _carried.copy(flat).addScaledVector(from, -flat.dot(from)).normalize();
  if (_tx.lengthSq() > 1e-10) _carried.applyAxisAngle(_tx.normalize(), apart);
  let roll = Math.atan2(_across.crossVectors(_carried, toFlat).dot(toDir), _carried.dot(toFlat));
  if (last !== undefined) roll += 2 * Math.PI * Math.round((last - roll) / (2 * Math.PI));
  flat.addScaledVector(from, -flat.dot(from)).normalize();
  if (apart > 1e-5) flat.applyAxisAngle(_tx, apart * w);
  dir.copy(from);
  if (apart > 1e-5) dir.applyAxisAngle(_tx, apart * w);
  flat.applyAxisAngle(dir, roll * w);
  return roll;
}

/** how far forward a weapon is laid at the lowest of a sagging fade (its way's height, before it's made a unit again) */
const LAID = 0.55;
/** ...which is for a sag of this much (m); a deeper one lays it over more, or its head stayed in the view as the hand went under */
const LOW_SAG = 0.12;
/** ...how much of its fade such a hand takes to go down, and how much deeper it comes up from (m): its weapon is held for
 *  the next move already, and its tip starts under the view (laid over instead, his wrist couldn't turn so far, and the
 *  blade stood up in the view for a frame) */
const DOWN = 0.25, FROM_BELOW = 1;

/** A fade through the eyes from where a weapon was last placed in the view, as `PoseFade` is for the joints: a
 *  placement made after the pose's fade (a two-hander held in the view, a cut keyed there) would leap from the end
 *  of a move to the next in a frame. */
export class ViewFade {
  /** the turn it fades to as last taken, and whether this fade has begun to turn (`slerpFrame`) */
  private readonly turning = new Quat();
  private turns = false;
  /** the roll of a fade that goes by `rollFrame`, once it has begun */
  private roll?: number;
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
  /** last placed by a cut of the chain, its elbow with it; and the fade is out of one */
  private whole = false;
  /** a pair's arm as last drawn, and as the fade under way began (`carryArm`) */
  private readonly shoulder = new Vec3();
  private readonly toElbow = new Vec3();
  private readonly fromShoulder = new Vec3();
  private readonly fromToElbow = new Vec3();
  private dropsElbow = false;
  /** whether that arm was a cut's (at rest the body has its shoulder: there's none to fade from) */
  private armed = false;
  private fromArmed = false;
  /** how far the hand sinks on its way through the fade (m), its weapon laid forward with it (`cut`) */
  private sag = 0;
  /** ...and how far it has this frame, its shoulder with it: left up there, the upper arm loomed at the view's edge */
  sunk = 0;
  /** how far under its own place the next fade starts (m), from out of the view (`rise`) */
  private under = 0;

  /** start a fade from the place shown last frame, over `dur` seconds, by way of `sag` metres lower */
  cut(dur: number, sag = 0): void {
    if (!this.primed) return;
    this.fromAt.copy(this.at);
    this.fromDir.copy(this.dir);
    this.fromFlat.copy(this.flat);
    this.fromElbow.copy(this.elbow);
    this.fromHold = this.hold;
    this.fromShoulder.copy(this.shoulder);
    this.fromToElbow.copy(this.toElbow);
    this.fromArmed = this.armed;
    this.w = 1;
    this.dur = dur;
    this.sag = sag;
    this.dropsElbow = this.whole;
    this.turns = false;
    this.roll = undefined;
    this.under = 0;
  }

  /** `cut`, for a hand that's out of the view: it comes up into this move's place from `under` it, turned as it'll be held
   *  (faded from where a cut had left it, the blade crossed the whole view beside the camera in one frame) */
  rise(dur: number, under: number): void {
    this.cut(dur);
    this.under = under;
  }

  /** After `apply`: the arm behind the hand, its shoulder and the way to its elbow, faded with it from one of a pair's
   *  cuts to the next (`keyed`), or left where its cut had it as its hold is let go of. (Its shoulder at the next cut's
   *  at once, the hand was out of its reach and the weapon left the view in a frame.) */
  carryArm(shoulder: Vec3, elbow: Vec3, keyed: boolean): void {
    const from = this.sag > LOW_SAG ? (1 - this.w < DOWN ? 1 : 0) : keyed ? this.w * this.w * (3 - 2 * this.w) : 1;
    const fades = this.w > 0 && from > 0 && this.fromArmed;
    this.armed = keyed || fades;
    // (nothing keys the shoulder of a hand at rest: sunk again each frame from where the last frame left it, it was
    // metres down by the next move, which took the hand under the view after it)
    if (!this.armed) return;
    if (fades) {
      shoulder.lerp(this.fromShoulder, from);
      elbow.lerp(this.fromToElbow, from);
    }
    shoulder.y -= this.sunk;
    this.shoulder.copy(shoulder);
    this.toElbow.copy(elbow);
  }

  /** this frame's place (`at`, the way `dir`, the way its flat faces `flat`), faded from the last cut's, and how far a
   *  swing holds its fist (models/warrior.ts `fitInView`'s `hold`), faded so too: the one to use (a swing's fist let
   *  go of at once as it ended, the weapon turned 60 degrees in a frame); and the way to its elbow (`swingAt`'s), if
   *  it's given, for an arm keyed from one swing to another, which no hold fades */
  apply(at: Vec3, dir: Vec3, dt: number, flat?: Vec3, hold = 0, elbow?: Vec3): number {
    if (this.w > 0 && this.under > 0) {
      this.fromAt.copy(at);
      this.fromAt.y -= this.under;
      this.fromDir.copy(dir).normalize();
      if (flat) this.fromFlat.copy(flat);
      this.fromHold = hold;
    }
    this.sunk = 0;
    if (this.w > 0) this.w = Math.max(0, this.w - dt / this.dur);
    if (this.w > 0 && this.sag > LOW_SAG && flat) hold = this.passUnder(at, dir, flat, hold, elbow);
    else if (this.w > 0) {
      const e = this.w * this.w * (3 - 2 * this.w);
      at.lerp(this.fromAt, e);
      // (the weapon's way and its flat turned as one, the fist's whole turn slerped: each turned its own short way,
      // the fist between them was turned past what a forearm can, and the blade flipped in a frame, 113 m/s; lerped,
      // a blade turned over between two cuts spun four times as fast halfway)
      if (flat) {
        const rolls = this.turns ? this.roll !== undefined : dir.angleTo(this.fromDir) < ROLLS_UNDER;
        if (rolls) this.roll = rollFrame(dir, flat, this.fromDir, this.fromFlat, e, this.roll);
        else slerpFrame(dir, flat, this.fromDir, this.fromFlat, e, this.turning, !this.turns);
        this.turns = true;
      }
      else turnTowards(dir.normalize(), this.fromDir, e, dir);
      if (this.sag > 0 && flat) {
        const sinks = 4 * e * (1 - e);
        this.sunk = this.sag * sinks;
        at.y -= this.sunk;
        dir.y -= LAID * sinks;
        dir.normalize();
        flat.addScaledVector(dir, -flat.dot(dir)).normalize();
      }
      hold += (this.fromHold - hold) * e;
      // (out of a cut of the chain his elbow drops before his hand does: with it, his sleeve filled a corner of the view)
      if (elbow) elbow.lerp(this.fromElbow, this.fromHold >= 1 && this.dropsElbow ? e * e * e : e);
    }
    this.whole = false;
    this.at.copy(at);
    this.dir.copy(dir).normalize();
    if (flat) this.flat.copy(flat);
    if (elbow) this.elbow.copy(elbow);
    this.hold = hold;
    this.primed = true;
    return hold;
  }

  /** `apply` for a hand that goes from one side to the other under the view: it goes down where its cut left it, and comes
   *  up in its new place from below, never drawn between the two (blended across, its blade stood up before the foe for
   *  a frame, and leaned in over it on its way up) */
  private passUnder(at: Vec3, dir: Vec3, flat: Vec3, hold: number, elbow?: Vec3): number {
    const gone = 1 - this.w, down = gone < DOWN, share = down ? gone / DOWN : (1 - gone) / (1 - DOWN);
    // (it comes up fast and slows into its place: slowest at the bottom, it was all in one frame at the end)
    const deep = down ? share * share * (3 - 2 * share) : share * share;
    this.sunk = (down ? this.sag : this.sag + FROM_BELOW) * deep;
    if (down) {
      at.copy(this.fromAt);
      dir.copy(this.fromDir);
      flat.copy(this.fromFlat);
      elbow?.copy(this.fromElbow);
      hold = this.fromHold;
    }
    at.y -= this.sunk;
    return hold;
  }

  /** where the weapon was drawn this frame (`at`, `dir`, `flat`, as `apply` takes them) when the view didn't hold it
   *  all the way (a move posed in the hero's own space took its arm over: Steel Tempest's spin), for the next cut to
   *  fade from: faded from where it was asked to be and never reached, as the spin ended a one-hander leapt 53 cm in a
   *  frame, a two-hander 2.7 m (#249) */
  shown(at: Vec3, dir: Vec3, flat: Vec3, elbow?: Vec3, hold?: number): void {
    this.at.copy(at);
    this.dir.copy(dir).normalize();
    this.flat.copy(flat);
    // (a cut of the chain gives its elbow and its fist's hold too: faded from an earlier swing's, the blade turned over in a frame)
    this.whole = !!elbow;
    if (elbow) this.elbow.copy(elbow);
    if (hold !== undefined) this.hold = hold;
    this.primed = true;
  }

  /** nothing placed this frame: the next cut does nothing */
  reset(): void { this.primed = false; this.w = 0; }

  /** how much of the last cut's place this frame's still holds (0 once the fade is over) */
  get fading(): number { return this.w * this.w * (3 - 2 * this.w); }
}

// The keeper's fists brought onto a long thing where it's drawn (#1750). His arms are posed and his wrists eased for where
// a broom is sent, and only then is it laid to the floor and its swing kept to a stick's pace: the handle ended up to 9
// degrees and a centimetre off fists already closed, 1 to 2 cm deep in his fingers as he swept and walked with it.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, smooth } from '../../util';
import { fistAxisLocal, SLANT, type HandJoints } from './hands';
import { reachArm } from './rig';
import { closeOnStick, fistWay } from './stickGrip';

/** `on` 0 leaves them as they closed (a canary's). `turned`: the most a fist turns on its wrist onto it (rad: a
 *  `swung` stick's less, as his wrist is near its end already when he thrusts his poker); a hand
 *  coming onto a thing it doesn't carry is brought onto it from within `far` (m), over `takes` s (by how near it was
 *  alone, it took the last 5 cm in two frames). `quick`: how fast a finger's joint bends or opens (rad/s), a hand
 *  reaching for a thing open till `opens` from it and closed at `shuts` (m) */
export const CLOSES = tunable('keeperCloses', { on: 1, turned: 0.35, swung: 0.09, far: 0.07, takes: 0.2, quick: 12, opens: 0.08, shuts: 0.015 });

/** How far closed a hand is on what it reaches for, `away` from it (m): 0 open, 1 shut on it. */
export const shutAt = (away: number): number =>
  (CLOSES.on ? 1 - smooth(clamp((away - CLOSES.shuts) / (CLOSES.opens - CLOSES.shuts), 0, 1)) : 1);

const UP = new Vec3(0, 1, 0);
const way = new Vec3(), fist = new Vec3(), was = new Vec3(), off = new Vec3(), handAt = new Vec3(), pole = new Vec3();
const turn = new Quat(), part = new Quat(), parent = new Quat(), world = new Quat();

/** `h` closed, `by` of the way, on a stick of radius `r` that runs along `along` (world): its fingers for how that slants
 *  across its palm (`shut` of the way from as they are), its wrist turned by what's left alone. */
function turnOnto(h: HandJoints, along: Vec3, r: number, by: number, shut = 1, turned = CLOSES.turned): void {
  h.vis.parent!.getWorldQuaternion(parent);
  world.copy(parent).multiply(h.vis.quaternion);
  fist.copy(along).applyQuaternion(turn.copy(world).invert());
  if (fist.x < 0) fist.negate();
  const slants = h.slants ?? 0;
  const slant = slants + (clamp(Math.atan2(-fist.y, fist.x), -SLANT, SLANT) - slants) * by;
  digitsBetween(h, shut, () => {}, () => closeOnStick(h, r, slant));
  fistWay(h, fist).applyQuaternion(world);
  if (fist.dot(along) < 0) fist.negate();
  const apart = fist.angleTo(along);
  if (apart < 1e-5) return;
  turn.setFromUnitVectors(fist, along);
  part.identity().slerp(turn, Math.min(1, turned / apart) * by);
  h.vis.quaternion.copy(world.premultiply(part).premultiply(parent.invert()));
}

/** The fist of `h` turned, `by` of the way, onto the `thing` of radius `r` it carries as it lies now, and that kept where
 *  it is in the fist: the fist `below` its own place, down its length (m), and `turned` at the most (rad). */
export function closeOnCarried(h: HandJoints, thing: Node, r: number, by: number, below = 0, turned = CLOSES.turned): void {
  if (!CLOSES.on) return;
  const inJoint = (out: Vec3) => fistAxisLocal(h, r, out).multiplyScalar(h.vis.scale.x).applyQuaternion(h.vis.quaternion);
  inJoint(was);
  turnOnto(h, way.copy(UP).applyQuaternion(thing.getWorldQuaternion(turn)), r, by, 1, turned);
  thing.position.add(inJoint(off).sub(was));
  // (a mug stood upright again after his wrist was eased had swung about its own middle, out of the fist under it)
  if (below) thing.position.lerp(inJoint(off).add(was.set(0, below, 0).applyQuaternion(thing.quaternion)), by);
}

const posedAs = Array.from({ length: 16 }, () => new Quat());

/** The digits of `h` `share` of the way (0 to 1) from as `from` poses them to as `to` does, the rest of the hand as `to`
 *  leaves it. */
export function digitsBetween(h: HandJoints, share: number, from: () => void, to: () => void): void {
  const joints = [...h.f, h.thumb].flatMap((digit) => digit.j);
  if (share < 1) {
    from();
    joints.forEach((joint, i) => posedAs[i].copy(joint.quaternion));
  }
  to();
  if (share < 1) joints.forEach((joint, i) => joint.quaternion.slerp(posedAs[i], 1 - share));
}

/** A hand's digits turned no faster than a hand closes and opens (`CLOSES.quick`), from as they were the frame before: set
 *  at once, a fist opened off a mug in one frame, its fingers through its side. */
export class DigitsEased {
  private readonly joints: Node[];
  private readonly were: Quat[];
  private seen = false;
  /** how far the joint furthest behind is from where it's sent (rad) */
  behind = 0;

  constructor(h: HandJoints) {
    this.joints = [...h.f, h.thumb].flatMap((digit) => digit.j);
    this.were = this.joints.map(() => new Quat());
  }

  ease(dt: number): void {
    const most = CLOSES.quick * dt;
    this.behind = 0;
    this.joints.forEach((joint, i) => {
      const turned = this.were[i].angleTo(joint.quaternion);
      if (this.seen && CLOSES.on && turned > most) {
        joint.quaternion.copy(this.were[i].slerp(joint.quaternion, most / turned));
        this.behind = Math.max(this.behind, turned - most);
      }
      this.were[i].copy(joint.quaternion);
    });
    this.seen = dt > 0;
  }
}

/** An arm of the keeper's: its joints (the hand's, on the elbow's), its hand, its bones' lengths. */
export interface Arm { shoulder: Node; elbow: Node; hand: Node; h: HandJoints; upper: number; fore: number }

/** An arm brought onto a thing it doesn't carry (the broom in his other hand, a mug on a counter, the tap's lever). */
export class BroughtOnto {
  /** how far it's been brought, and by how much its hand was moved for it (the world's, m) */
  private share = 0;
  private readonly moved = new Vec3();

  constructor(private readonly arm: Arm) {}

  /** its hand on the thing, and shut on it */
  get there(): boolean { return this.share >= 1; }

  /** Its fist, closed `r` round, brought onto a thing that runs through `at` along `along` (world). */
  onto(at: Vec3, along: Vec3, r: number, dt: number): void {
    if (!CLOSES.on) return;
    const { shoulder, elbow, hand, h } = this.arm;
    shoulder.parent!.updateWorldMatrix(true, true);
    way.copy(along);
    /** from his fist to its place on the thing, written to `off` */
    const short = (): Vec3 => off.copy(at).sub(h.vis.localToWorld(fistAxisLocal(h, r, fist)));
    const away = short().length();
    this.share = clamp(this.share + (away < CLOSES.far ? dt : -dt) / CLOSES.takes, 0, 1);
    const by = smooth(this.share), shut = shutAt(away * (1 - by));
    if (by <= 0) return;
    const from = hand.getWorldPosition(this.moved);
    // (twice: his forearm turns as it moves, and his hand with it)
    for (let pass = 0; pass < 2; pass++) {
      turnOnto(h, way, r, by, shut);
      h.vis.updateWorldMatrix(false, false);
      short().addScaledVector(way, -off.dot(way));
      this.move(hand.getWorldPosition(handAt).addScaledVector(off, by), elbow);
    }
    turnOnto(h, way, r, by, shut);
    this.moved.copy(hand.getWorldPosition(handAt).sub(from)).divideScalar(by);
  }

  /** Nothing to be brought onto: let back from where it was brought, never all at once. */
  leaves(dt: number): void {
    if (this.share <= 0) return;
    this.share = Math.max(0, this.share - dt / CLOSES.takes);
    this.arm.shoulder.parent!.updateWorldMatrix(true, true);
    this.move(this.arm.hand.getWorldPosition(handAt).addScaledVector(this.moved, smooth(this.share)), this.arm.elbow);
  }

  /** the arm bent as it is, its hand's joint at `to` (world) */
  private move(to: Vec3, elbowAt: Node): void {
    const { shoulder, elbow, upper, fore } = this.arm, chest = shoulder.parent!;
    pole.copy(chest.worldToLocal(elbowAt.getWorldPosition(pole))).sub(shoulder.position);
    reachArm(shoulder, elbow, upper, fore, chest.worldToLocal(to), pole);
    shoulder.updateWorldMatrix(false, true);
  }
}

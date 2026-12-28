// The grip on a round shield's back: a bar on two leather loops, which the hand that carries the shield is closed round
// (`shieldStrap.ts` lays the shield along the forearm). The shield had none, and his fist hung 6 cm short of it, closed
// on nothing: it looked hung on his bracer. The hand goes straight on from his forearm, its back to the shield, bent at
// the wrist till it nearly lies against it, as a hand in a shield's loop is, and the loops reach from the shield to
// wherever the bar is; let go of, they lie flat on the boards.
import { Mat4, type Material, type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistAxisLocal, fistLength, hold, type Hand } from './hands';
import { joint, ramp } from './rig';
import type { Sculpt } from './shapes';
import { STRAP } from './shieldStrap';
import { damp, smooth } from '../../util';

/** The bar's radius, half its length, how deep the loops are built (stretched to the bar's own distance), a hand's
 *  thickness behind the bones it is posed by with its glove and the room left between it and the shield (the hand
 *  joint's units), how far the wrist bends for it (rad) and how fast the hand takes hold (a second) */
const GRIP = { r: 0.014, half: 0.066, deep: 0.06, back: 0.022, clear: 0.008, bends: 0.6, takes: 12 };
/** the bar left alone, as he holds something else in that hand: off the shield's middle, flat on its back (stood off it,
 *  it ran through his fingers as they came down from a drink; the shield's units) */
const LEFT_AT = new Vec3(0, -0.06, -0.032);
/** how far his forearm must be from pointing at the shield for his hand to go straight on from it, the bar square to it
 *  (the sine of the angle: as he holds the shield up before him it points at it, his hand as the pose has it, its knuckles
 *  in the hollow of the boss) */
const SQUARE = [0.35, 0.8];

const _face = new Vec3(), _up = new Vec3(), _out = new Vec3(), _way = new Vec3(), _at = new Vec3();
const _fore = new Vec3(), _was = new Quat(), _turn = new Quat(), _into = new Mat4();

export class ShieldGrip {
  /** where the hand holds it, its +Y along the bar towards the thumb (`fistOn`'s handle) */
  readonly bar: Node;
  readonly r = GRIP.r;
  private readonly loops: Node;
  private readonly open: Quat[] = [];
  /** how far his forearm lies along the shield, not pointing at it: 0..1 (`SQUARE`) */
  private along = 1;
  /** how far his hand is on it: 0..1 */
  private on = 0;

  constructor(sculpt: Sculpt, private readonly shield: Node, leather: Material) {
    this.loops = joint(shield, 0, 0, 0);
    const { half, deep, r } = GRIP;
    sculpt.add(shapes.cylinder(r, r, 2 * half, 12), leather, this.loops, [0, 0, -deep], [0, 0, Math.PI / 2]);
    for (const side of [-1, 1]) {
      sculpt.add(shapes.box(0.006, 0.032, deep + r), leather, this.loops, [side * half, 0, -(deep + r) / 2]);
      sculpt.add(shapes.box(0.034, 0.036, 0.006), leather, this.loops, [side * (half + 0.012), 0, -0.002]);
    }
    this.bar = joint(this.loops, 0, 0, -deep);
    this.bar.rotation.z = Math.PI / 2;
  }

  /** whether his hand is closed on it */
  get held(): boolean { return this.shield.visible && this.on > 0.5; }

  /** Closes `h`, posed as it is without it, round the bar as far as it is on it (`wants`: whether it should be), what
   *  else it holds (`also`) turned with it, and puts the bar where the hand has it. Once the arm and the shield are. */
  take(h: Hand, wants: boolean, dt: number, also?: Node): void {
    this.on = damp(this.on, wants ? 1 : 0, GRIP.takes, dt);
    this.shield.updateWorldMatrix(true, false);
    if (this.on > 1e-3) this.close(h, also);
    this.place(h);
  }

  private close(h: Hand, also?: Node): void {
    const digits = [...h.f, h.thumb].flatMap((digit) => digit.j);
    digits.forEach((bone, i) => (this.open[i] ??= new Quat()).copy(bone.quaternion));
    _was.copy(h.vis.quaternion);
    const length = this.bent(h);
    hold(h, this.across(), GRIP.r, length);
    const off = 1 - this.on;
    h.vis.quaternion.slerp(_was, off);
    // (what it holds besides, the draught as he takes it out: his fingers stay as they are on that)
    if (also) {
      _turn.copy(h.vis.quaternion).multiply(_was.invert());
      also.position.applyQuaternion(_turn);
      also.quaternion.premultiply(_turn);
    }
    digits.forEach((bone, i) => bone.quaternion.slerp(this.open[i], also ? 1 : off));
  }

  /** The bar's way (world), towards his thumb: square to his forearm (`_fore`) where that lies along the shield's back
   *  (`_face`), so his wrist bends to neither side. */
  private across(): Vec3 {
    _way.set(-1, 0, 0).transformDirection(this.shield.matrixWorld);
    const square = _out.crossVectors(_fore, _face).normalize();
    if (square.dot(_way) < 0) square.negate();
    return _way.lerp(square, this.along).normalize();
  }

  /** The hand's length, from its fist to its wrist (world): his forearm's where that lies along the shield, bent at the
   *  wrist till its back is by the shield's. */
  private bent(h: Hand): Vec3 {
    const wrist = h.vis.parent!;
    wrist.updateWorldMatrix(true, false);
    const scale = _at.setFromMatrixScale(wrist.matrixWorld).x;
    _face.set(0, 0, 1).transformDirection(this.shield.matrixWorld);
    _out.setFromMatrixPosition(wrist.matrixWorld);
    _fore.setFromMatrixPosition(wrist.parent!.matrixWorld).sub(_out).normalize();
    this.along = smooth(ramp(_up.crossVectors(_fore, _face).length(), SQUARE[0], SQUARE[1]));
    _up.set(0, 1, 0).transformDirection(wrist.matrixWorld).lerp(_fore, this.along).normalize();
    const middle = _at.setFromMatrixPosition(this.shield.matrixWorld).sub(_out);
    const room = middle.dot(_face) / scale - STRAP.back * this.shield.scale.x - GRIP.back - GRIP.clear;
    // (how far it reaches towards the shield as it is: before him the shield is off the end of his fist)
    const reaches = Math.asin(Math.max(-1, Math.min(1, -_up.dot(_face))));
    const bend = Math.asin(Math.max(-1, Math.min(1, room / fistLength(h)))) - reaches;
    if (bend <= 0) return _up;
    const by = Math.min(bend, GRIP.bends);
    _out.copy(_face).addScaledVector(_up, -_face.dot(_up)).normalize();
    return _up.multiplyScalar(Math.cos(by)).addScaledVector(_out, -Math.sin(by));
  }

  /** Puts the bar in the fist, or where it's left, its loops reaching to it from the shield. */
  private place(h: Hand): void {
    h.vis.updateWorldMatrix(true, false);
    // (turned on the boards as it lies in the hand)
    const turned = this.on > 1e-3 ? _way.transformDirection(_into.copy(this.shield.matrixWorld).invert()) : _way.set(-1, 0, 0);
    this.loops.rotation.z = this.on * Math.atan2(-turned.y, -turned.x);
    this.shield.worldToLocal(h.vis.localToWorld(fistAxisLocal(h, GRIP.r, _at)));
    _at.lerp(LEFT_AT, 1 - this.on);
    const size = 1 / this.shield.scale.x;
    this.loops.position.set(_at.x, _at.y, -STRAP.back);
    this.loops.scale.set(size, size, Math.max(0.1, (-_at.z - STRAP.back) / GRIP.deep));
  }
}

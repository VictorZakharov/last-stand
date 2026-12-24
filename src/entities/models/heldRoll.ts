// How a long thing with a head in a figure's hand (the keeper's broom, his poker) turns about its stick, and how fast
// the stick swings. Stood along a way by the least turn from upright, a stick near straight down has no roll of its own:
// the least lean the other way turned its head half round, and a new hold's way did too, in a frame. Here its roll is its
// hold's, whatever way it leans for the moment, and is eased from where it was as the hold changes. The hold's is worked
// out against him, never the room: a stick hung near straight down turned twice as far as he did in the room, so his
// broom went all the way round in his hand as he turned to walk off with it.
import { Quat, Vec3 } from '../../engine/api/index.ts';

/** how fast its roll comes to its hold's (per s), and the most it turns in a second (rad: a quarter turn and a little
 *  in half a second, however far round the next hold has it) */
const ROLL_EASE = 7, ROLL_MOST = { now: 3.2, was: 7 };
/** the fastest its stick swings as its hold changes (rad/s), how long it takes to come to that as it's taken up (s), and
 *  the share of it that it starts at (at its fastest at once, the poker's point went 10 cm in the frame he took it) */
const SWING_MOST = 8, SWINGS_UP = 0.2, SWING_FROM = 0.15;

const UP = new Vec3(0, 1, 0), DOWN = new Vec3(0, -1, 0);
/** a flat head hung straight down, its width along his way: his leg's side of it clear, and as it lies in a stroke */
const HUNG = new Quat(Math.SQRT1_2, 0, Math.SQRT1_2, 0);
/** (a switch for the canary: the hold's roll worked out in the room) */
export const HELD_ROLL = { byRoom: false };
const _stood = new Quat(), _leant = new Quat(), _spun = new Quat();
const _unturned = new Quat(), _held = new Vec3();
const _was = new Vec3(), _now = new Vec3(), _wayWas = new Vec3(), _turned = new Vec3();

/** A held thing's roll about its stick and its swing, kept from frame to frame. */
export class HeldRoll {
  private thing: unknown = null;
  /** its turn against his root, as it was last stood */
  private readonly last = new Quat();
  /** how far it's still turned from its hold's own roll (rad) */
  private off = 0;
  private flat = false;
  /** how long since it was taken up (s) */
  private heldFor = SWINGS_UP;
  /** how its hold has it stand (world), where that isn't as it hangs from his hand: leant in its corner (null: as it hangs) */
  as: Quat | null = null;

  /** Its hold's own turn (world, into `out`), its stick along `hold`: the same against `root` whichever way he faces. */
  private own(out: Quat, hold: Vec3, root: Quat): Quat {
    if (this.as) return out.copy(this.as);
    if (HELD_ROLL.byRoom) return out.setFromUnitVectors(UP, hold);
    _held.copy(hold).applyQuaternion(_unturned.copy(root).invert());
    if (this.flat) out.setFromUnitVectors(DOWN, _held).multiply(HUNG);
    else out.setFromUnitVectors(UP, _held);
    return out.premultiply(root);
  }

  /** Its turn (world, into `out`) with its hold's own way `hold`, leant to `way`. */
  stood(out: Quat, hold: Vec3, way: Vec3, root: Quat): Quat {
    this.own(out, hold, root);
    return out.premultiply(_leant.setFromUnitVectors(hold, way)).multiply(_spun.setFromAxisAngle(UP, this.off));
  }

  /** `way`, where the stick is to be, no further from where it was the frame before than it swings in `dt`. */
  swing(thing: unknown, way: Vec3, root: Quat, dt: number): Vec3 {
    if (this.thing !== thing) return way;
    _wayWas.copy(UP).applyQuaternion(this.last).applyQuaternion(root);
    const swung = _wayWas.angleTo(way);
    const most = SWING_MOST * Math.min(1, SWING_FROM + (1 - SWING_FROM) * this.heldFor / SWINGS_UP) * dt;
    if (swung <= most) return way;
    _leant.setFromUnitVectors(_wayWas, way);
    return way.copy(_wayWas).applyQuaternion(_spun.identity().slerp(_leant, most / swung));
  }

  /** The frame begun: how far `thing`, leant to `way` in its hold `hold`, is still turned from that hold's own roll,
   *  from where it was the frame before against `root` (his root's turn in the world). A `flat` head is as good either
   *  way round, so it's never turned more than a quarter. */
  begin(thing: unknown, hold: Vec3, way: Vec3, root: Quat, dt: number, flat: boolean): void {
    const seen = this.thing === thing;
    this.thing = thing;
    this.heldFor += dt;
    this.off = 0;
    this.flat = flat;
    if (!seen) return;
    _stood.copy(root).multiply(this.last);
    _wayWas.copy(UP).applyQuaternion(_stood);
    _was.set(1, 0, 0).applyQuaternion(_stood).applyQuaternion(_leant.setFromUnitVectors(_wayWas, way));
    _now.set(1, 0, 0).applyQuaternion(this.stood(_stood, hold, way, root));
    const off = Math.atan2(_turned.copy(_now).cross(_was).dot(way), _now.dot(_was));
    const folded = flat ? off - Math.PI * Math.round(off / Math.PI) : off;
    const most = Math.max(Math.abs(folded) - (HELD_ROLL.byRoom ? ROLL_MOST.was : ROLL_MOST.now) * dt, 0);
    this.off = Math.sign(folded) * Math.max(most, Math.abs(folded) * Math.exp(-ROLL_EASE * dt));
    // (half round from its hold's roll, kept there)
    this.off += off - folded;
  }

  /** The frame ended: where it's stood (world). */
  end(stood: Quat, root: Quat): void {
    this.last.copy(root).invert().multiply(stood);
  }

  /** It's taken up, standing as it does (`stood`, world): swung and turned from there to its hold, not set there at once. */
  taken(thing: unknown, stood: Quat, root: Quat): void {
    this.thing = thing;
    this.heldFor = 0;
    this.end(stood, root);
  }

  /** It's put down. */
  drop(): void {
    this.thing = null;
  }
}

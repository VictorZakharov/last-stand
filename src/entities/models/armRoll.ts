// An arm that rolls over about its reach, the line from its shoulder to its wrist, over a few frames and not in one
// (the Warrior's, once its fit has placed it: `fitArm` in armIK.ts). The fit takes whichever elbow is best on each frame
// and counts an elbow's move by how far it goes. An arm near straight has its elbow a few centimetres off its reach,
// so it changes sides for next to nothing, and his whole arm, its sleeve and its bracer, turned over by 100 to 175
// degrees in a frame, his hand and his sword where they were (his two swords, attacking on the move and turning back).
// Both sides are within his ranges, and the way over is kept within them too, the forearm turning under a hand held still.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';

/** (registered as the Warrior's `armRoll` for the lab: `leap=9`, the arm drawn as its fit has it) */
export const ARM_ROLL = {
  /** the arm leaps where its roll about the reach changes by this much more in a frame than it did in the one before
   *  (rad): the quickest of his blows gather their roll more slowly */
  leap: 0.6,
  /** how quickly it is over on its other side (1/s, a critically damped spring's): half turned in a tenth of a second */
  rate: 16,
  /** how much further past the shoulder's range than its fit the arm on its way over may be (degrees) */
  slack: 0.5,
  /** an arm not placed for longer than this starts afresh (s) */
  gap: 0.1,
};

const X = new Vec3(1, 0, 0);
const _reach = new Vec3(), _hinge = new Vec3(), _was = new Vec3(), _cross = new Vec3();
const _roll = new Quat(), _rolled = new Quat(), _fore = new Quat(), _hand = new Quat();

export class ArmRoll {
  /** the elbow's hinge as last fitted (the shoulder's parent's frame) */
  private readonly hinge = new Vec3();
  /** how far the fit rolled the arm in its last frame (rad), and how far it was drawn rolling where that was a leap */
  private step = 0;
  private drawn = 0;
  /** how far the arm is drawn short of its fit (rad), and how fast that changes (rad/s) */
  private short = 0;
  private speed = 0;
  private at = -Infinity;
  private readonly shoulder: Node;
  private readonly elbow: Node;
  private readonly hand: Node;
  private readonly past: (turn: Quat) => number;

  /** `past`: how far past its range a shoulder turned so is (degrees). */
  constructor(shoulder: Node, elbow: Node, hand: Node, past: (turn: Quat) => number) {
    this.shoulder = shoulder;
    this.elbow = elbow;
    this.hand = hand;
    this.past = past;
  }

  /** The arm its fit has just placed, at `now` (s), rolled back to where it was where it leapt, and on its way over. */
  settle(now: number, dt: number): void {
    const { shoulder, elbow, hand } = this;
    _fore.copy(shoulder.quaternion).multiply(elbow.quaternion);
    _reach.copy(elbow.position).applyQuaternion(shoulder.quaternion);
    _reach.add(_was.copy(hand.position).applyQuaternion(_fore)).normalize();
    _hinge.copy(X).applyQuaternion(shoulder.quaternion).projectOnPlane(_reach).normalize();
    const goesOn = now - this.at <= ARM_ROLL.gap;
    this.at = now;
    if (!goesOn || dt <= 0) {
      if (!goesOn) this.step = this.drawn = this.short = this.speed = 0;
    } else {
      const step = this.stepTo();
      // (a swing under way rolls on as fast in the next frame, a leap is over: either way it goes on from one of the two)
      const gathers = Math.min(Math.abs(step - this.step), Math.abs(step - this.drawn));
      const leapt = gathers > ARM_ROLL.leap;
      if (leapt) this.short += this.drawn - step;
      else this.drawn = step;
      this.step = step;
      this.short = Math.atan2(Math.sin(this.short), Math.cos(this.short));
      this.ease(dt);
    }
    this.hinge.copy(_hinge);
    this.keepWithin();
    if (this.short) this.rollBy();
  }

  /** How far the hinge has rolled about the reach since the last frame (rad). */
  private stepTo(): number {
    _was.copy(this.hinge).projectOnPlane(_reach);
    return Math.atan2(_cross.crossVectors(_was, _hinge).dot(_reach), _was.dot(_hinge));
  }

  /** What it is short by eased to nothing (a critically damped spring, whole for any frame's length). */
  private ease(dt: number): void {
    const { rate } = ARM_ROLL;
    const pull = (this.speed + rate * this.short) * dt;
    const left = Math.exp(-rate * dt);
    this.speed = (this.speed - rate * pull) * left;
    this.short = (this.short + pull) * left;
    if (Math.abs(this.short) < 1e-3 && Math.abs(this.speed) < 1e-2) this.short = this.speed = 0;
  }

  /** Short by no more than leaves the shoulder within its range. (Past it, the pass that keeps a blow clear of the bodies
   *  round him, `skim`, brought the shoulder back within it, and the sword turned 78 degrees in a frame.) */
  private keepWithin(): void {
    if (!this.short) return;
    const most = this.past(this.shoulder.quaternion) + ARM_ROLL.slack;
    const within = (share: number): boolean => this.past(this.rolledBy(share * this.short)) <= most;
    if (within(1)) return;
    let [inside, outside] = [0, 1];
    for (let i = 0; i < 8; i++) {
      const middle = (inside + outside) / 2;
      if (within(middle)) inside = middle;
      else outside = middle;
    }
    this.short *= inside;
  }

  /** The shoulder's turn with the arm rolled by `turn` (rad) about its reach. */
  private rolledBy(turn: number): Quat {
    return _rolled.copy(this.shoulder.quaternion).premultiply(_roll.setFromAxisAngle(_reach, turn));
  }

  /** The arm rolled by what it is short by about its reach, the hand's turn kept as it was. */
  private rollBy(): void {
    const { shoulder, hand } = this;
    _roll.setFromAxisAngle(_reach, this.short);
    // (the hand on the forearm as it now lies: the forearm's turn undone, the roll undone, the hand as it was)
    _hand.copy(_fore).multiply(hand.quaternion);
    hand.quaternion.copy(_fore).premultiply(_roll).invert().multiply(_hand);
    shoulder.quaternion.premultiply(_roll);
  }
}

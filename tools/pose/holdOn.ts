// A hand kept on a piece as the piece goes its way: closed round it, his wrist inside its stops, his elbow swung to
// where that hold is easiest. Turned to the haft with no stop, a wrist read 115° past what a wrist bends.
import { Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import {
  bodyShape, clampWrist, overlaps, shoulderAngles, shoulderExcess, type BodyShape,
} from '../../src/entities/models/anatomy.ts';
import { bringArm, turnInWorld } from '../../src/entities/models/bringArm.ts';
import type { Joints } from '../../src/entities/models/rig.ts';
import { armJoints, SLANTS } from './arm.ts';
import { armOnly } from './touch.ts';

const RAD = Math.PI / 180;
/** how far the elbow may swing round from one frame to the next, tried by these steps (degrees) */
const SWINGS = [0, 1, -1, 3, -3, 6, -6];
/** where it is looked for as a hold begins (degrees) */
const FIRST = [0, 15, -15, 30, -30, 45, -45, 60, -60];
/** and never further round than this from where his arm had it (degrees) */
const ROUND = 60;
/** degrees kept inside each of the wrist's stops */
const INSIDE = 2;
/** what each fault of a hold costs: a degree his fist is off the haft, or his shoulder past its stop, a centimetre
 *  into himself, a degree of the elbow's height over a level arm's, and of its swing from where his arm had it */
const COSTS = { off: 1, shoulder: 1, into: 4, raised: 0.6, swung: 0.12, change: 0.05 };
/** an upper arm raised further than this lifts his elbow (degrees from hanging) */
const RAISED = 70;

/** What a hand is held to at a moment (world). */
export interface Hold {
  /** where his grip is now, and where it goes */
  gripOf: () => Vec3;
  to: Vec3;
  /** the way through his fist now, and the haft's */
  wayOf: () => Vec3;
  along: Vec3;
  /** how far his fist is closed on it (0 to 1) */
  closes: number;
  /** his hand is open and turning over to take it the other way up */
  turning?: boolean;
  /** how far he is on it (0 to 1) */
  by: number;
}

/** One arm's holds, a moment after another. */
export class HoldOn {
  private swung: number | null = null;
  private readonly joints: Node[];

  constructor(private readonly body: Joints, private readonly left: boolean, private readonly drawn: Node) {
    this.joints = armJoints(body, left);
  }

  /** He has let go: the next hold is found afresh. */
  release(): void {
    this.swung = null;
  }

  /** His arm on `hold`. */
  bring(hold: Hold): void {
    const start = this.joints.map((joint) => joint.quaternion.clone());
    const shape = armOnly(bodyShape(this.body, { [this.left ? 'L' : 'R']: this.drawn }), this.left);
    const before = this.swung;
    const tries = before === null ? FIRST : SWINGS.map((step) => before + step)
      .filter((swing) => Math.abs(swing) <= ROUND);
    let best = { swing: 0, cost: Infinity };
    for (const swing of tries) {
      const change = before === null ? 0 : Math.abs(swing - before);
      this.place(start, swing, hold);
      const cost = this.costOf(hold, shape) + COSTS.swung * Math.abs(swing) + COSTS.change * change;
      if (cost < best.cost) best = { swing, cost };
    }
    this.place(start, best.swing, hold);
    this.swung = best.swing;
  }

  /** The arm from `start`, its elbow swung `swing` round the line from his shoulder to the grip. */
  private place(start: Quat[], swing: number, hold: Hold): void {
    const [shoulder, , hand] = this.joints;
    this.joints.forEach((joint, k) => joint.quaternion.copy(start[k]));
    shoulder.updateMatrixWorld(true);
    const from = new Vec3().setFromMatrixPosition(shoulder.matrixWorld);
    const line = hold.gripOf().sub(from).normalize();
    turnInWorld(shoulder, new Quat().setFromAxisAngle(line, swing * hold.by * RAD));
    // (read once: read again as each round brought it nearer, it was pulled the harder and flipped in a frame)
    const closes = hold.closes * (hold.turning ? comesRound(hold) : 1);
    for (let round = 0; round < 4; round++) {
      closeRound(hand, hold.wayOf, hold.along, closes);
      this.stopWrist(hand);
      bringArm(this.joints, hold.gripOf, hold.to);
    }
  }

  /** His hand's turn on his forearm kept inside its stops. */
  private stopWrist(hand: Node): void {
    const turned = hand.quaternion.clone().multiply(this.drawn.quaternion);
    const within = new Quat();
    if (!clampWrist(turned, this.left, within, undefined, INSIDE)) return;
    hand.quaternion.copy(within.multiply(this.drawn.quaternion.clone().invert())).normalize();
    hand.updateMatrixWorld(true);
  }

  private costOf(hold: Hold, shape: BodyShape): number {
    const upper = this.joints[0].quaternion;
    const off = Math.max(0, hold.wayOf().angleTo(hold.along) / RAD - SLANTS) * hold.closes;
    const into = overlaps(shape).reduce((sum, { depth }) => sum + depth * 100, 0);
    const raised = Math.max(0, shoulderAngles(upper, this.left).elevation - RAISED);
    return COSTS.off * off + COSTS.shoulder * shoulderExcess(upper, this.left) + COSTS.into * into
      + COSTS.raised * raised;
  }
}

/** between these his turning hand begins to close: further off the haft it still has to come round (degrees) */
const ROUND_FROM = { none: 130, whole: 30 };

/** How far a hand turning over is round to the haft (0 to 1): pulled to it from the far side, it flipped in a frame. */
function comesRound({ wayOf, along }: Hold): number {
  const off = wayOf().angleTo(along) / RAD;
  return Math.max(0, Math.min(1, (ROUND_FROM.none - off) / (ROUND_FROM.none - ROUND_FROM.whole)));
}

/** His hand turned on its arm, `by` so far, till what goes through his fist goes `along`, or slants
 *  as far as it may. */
function closeRound(hand: Node, wayOf: () => Vec3, along: Vec3, by: number): void {
  const way = wayOf();
  const off = way.angleTo(along) / RAD;
  if (off <= SLANTS) return;
  const turn = new Quat().setFromUnitVectors(way, along);
  turnInWorld(hand, new Quat().slerp(turn, by * (1 - SLANTS / off)));
}

/** how deep an arm may lie on his own body unmoved, a hand at rest on his thigh (m) */
const LIES = 0.015;
const FEELS = 0.01;

/** An arm on its way with nothing to hold to, moved off his own body where it would go through it: his hand goes the
 *  way that brings it out soonest. */
export function keepOut(body: Joints, left: boolean, drawn: Node, shape: BodyShape): void {
  const joints = armJoints(body, left);
  const deep = () => overlaps(shape).reduce((sum, { depth }) => sum + Math.max(0, depth - LIES), 0);
  const palm = () => new Vec3().setFromMatrixPosition(drawn.matrixWorld);
  for (let round = 0; round < 6; round++) {
    const now = deep();
    if (now <= 1e-4) return;
    const from = palm();
    const start = joints.map((joint) => joint.quaternion.clone());
    const moved = (by: Vec3) => {
      joints.forEach((joint, k) => joint.quaternion.copy(start[k]));
      joints[0].updateMatrixWorld(true);
      bringArm(joints, palm, from.clone().add(by));
      return deep();
    };
    const out = new Vec3();
    for (const axis of ['x', 'y', 'z'] as const) {
      const step = new Vec3();
      step[axis] = FEELS;
      out[axis] = (now - moved(step)) / FEELS;
    }
    if (out.length() < 1e-3) return void moved(new Vec3());
    // (its depth over how fast that way brings it out: Newton's step, no longer than a hand's breadth)
    const by = Math.min(0.08, now / out.length());
    moved(out.normalize().multiplyScalar(by));
  }
}


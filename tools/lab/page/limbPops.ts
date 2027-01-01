// A limb that pops: turned in one frame by far more than in the frames either side of it, as no body moves. A fast blow
// speeds up and slows down over several frames, so its limbs' turns are like their neighbours'. The weapons are read as
// limbs are: one that jumps between two poses and back is seen first by its blade.
import type { Player } from '../../../src/entities/player';
import { Vec3, type Node } from '../../../src/engine/api';
import { breaches, drawnHand, measureBody, type Breach } from '../../../src/entities/models/anatomy';

/** each limb by the joints at its ends */
const LIMBS = {
  'left thigh': ['thighL', 'kneeL'], 'left shin': ['kneeL', 'ankleL'],
  'right thigh': ['thighR', 'kneeR'], 'right shin': ['kneeR', 'ankleR'],
  'right upper arm': ['shoulderR', 'elbowR'], 'right forearm': ['elbowR', 'handR'],
} as const;
const WEAPONS = ['weapon', 'off weapon'] as const;
type Limb = keyof typeof LIMBS | typeof WEAPONS[number];
/** a turn this much past both its neighbours' is a pop (degrees) */
const POPS = 9;
const DEGREES = 180 / Math.PI;
/** how many of the worst are named */
const NAMED = 8;

interface Pop { limb: Limb; at: number; turned: number; around: number }

/** A limb that jumps from one frame to the next. */
export class LimbPops {
  private readonly ways = new Map<Limb, Vec3[]>();
  private readonly times: number[] = [];
  private readonly worst = new Map<string, Breach & { at: number }>();

  /** what holds each weapon in its fist, the right hand's then the left's */
  private readonly grips: (Node | null | undefined)[];

  /** Made while he stands ready, his tip the right hand's. */
  constructor(private readonly hero: Player) {
    const { tip, offTip } = hero.model;
    this.grips = [tip?.parent, offTip?.parent];
  }

  /** Read the limbs as the frame at `t` drew them. */
  read(t: number, ranges = false): void {
    const { joints: posed, root } = this.hero.model;
    const joints = posed!;
    root.updateMatrixWorld(true);
    if (ranges) {
      const hands = { L: drawnHand(joints.handL), R: drawnHand(joints.handR) };
      for (const breach of breaches(measureBody(joints, hands), 5)) {
        if (breach.by > (this.worst.get(breach.name)?.by ?? 0)) this.worst.set(breach.name, { ...breach, at: t });
      }
    }
    this.times.push(t);
    for (const [limb, [from, to]] of Object.entries(LIMBS) as [keyof typeof LIMBS, readonly [string, string]][]) {
      const named = joints as unknown as Record<string, { getWorldPosition(out: Vec3): Vec3 }>;
      const way = named[to].getWorldPosition(new Vec3()).sub(named[from].getWorldPosition(new Vec3())).normalize();
      this.note(limb, way);
    }
    // (by its grip: read along its edge, a two-edged weapon turned right over as the other edge took the lead, and a
    // pair's tip is the left hand's while that one strikes)
    this.grips.forEach((grip, hand) => {
      if (grip) this.note(WEAPONS[hand], new Vec3(0, 1, 0).transformDirection(grip.matrixWorld));
    });
  }

  private note(limb: Limb, way: Vec3): void {
    const ways = this.ways.get(limb) ?? [];
    ways.push(way);
    this.ways.set(limb, ways);
  }

  private pops(): Pop[] {
    const found: Pop[] = [];
    for (const [limb, ways] of this.ways) {
      const turned = ways.slice(1).map((way, i) => way.angleTo(ways[i]) * DEGREES);
      for (let i = 1; i < turned.length - 1; i++) {
        const around = Math.max(turned[i - 1], turned[i + 1]);
        if (turned[i] - around > POPS) found.push({ limb, at: this.times[i + 1], turned: turned[i], around });
      }
    }
    return found.sort((a, b) => b.turned - b.around - a.turned + a.around);
  }

  problems(): string[] {
    const limits = [...this.worst.values()].map(({ name, at, value, min, max }) =>
      `${name} at ${at} turned ${value.toFixed(0)} degrees, outside ${min}..${max}`);
    return limits.concat(this.pops().slice(0, NAMED).map(({ limb, at }) => `${limb} popped at ${at}`));
  }

  report(): string {
    const said = this.pops().slice(0, NAMED)
      .map(({ limb, at, turned, around }) =>
        `${limb} ${turned.toFixed(0)} degrees at ${at} (${around.toFixed(0)} beside it)`);
    return `Limbs popping in a frame: ${said.join(', ') || 'none'}`;
  }
}

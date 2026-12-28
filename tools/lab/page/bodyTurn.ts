// How far his body turns through each blow, as drawn: his hips and his chest against the way he faces. A cut whose arm
// does all the work reads weak however fast its blade is.
import type { Player } from '../../../src/entities/player';
import { Vec3, type Node } from '../../../src/engine/api';

/** how long before and after a blow its turn is looked for (60ths of a second) */
const ROUND = 14;

type Part = 'hips' | 'chest';
interface Frame { t: number; hips: number; chest: number }
interface Blow { at: number; cut: string }

const ahead = new Vec3();

/** How far his hips and chest turn through each cut. */
export class BodyTurn {
  private readonly frames: Frame[] = [];
  private readonly blows: Blow[] = [];
  private wasFired = false;

  constructor(private readonly hero: Player) {}

  /** Read the frame at `t` as it was drawn. */
  read(t: number): void {
    const { casting, model } = this.hero;
    model.root.updateMatrixWorld(true);
    const fired = !!casting?.fired;
    if (fired && !this.wasFired) this.blows.push({ at: t, cut: casting.motion?.cut ?? 'cut' });
    this.wasFired = fired;
    const joints = model.joints!;
    this.frames.push({ t, hips: this.headed(joints.hips), chest: this.headed(joints.chest) });
  }

  /** The way a joint faces off the way he does (degrees, to his left). */
  private headed(joint: Node): number {
    const facing = this.wayOf(this.hero.model.root);
    const off = this.wayOf(joint) - facing;
    return (Math.atan2(Math.sin(off), Math.cos(off)) * 180) / Math.PI;
  }

  private wayOf(node: Node): number {
    ahead.set(0, 0, 1).transformDirection(node.matrixWorld);
    return Math.atan2(ahead.x, ahead.z);
  }

  /** The most a part turns from one side of the blow to the other: wound to, at the blow, and followed through to. */
  private turned({ at }: Blow, part: Part): string {
    const near = (from: number, to: number) =>
      this.frames.filter(({ t }) => t >= at + from && t <= at + to).map((frame) => frame[part]);
    const furthest = (turns: number[], from: number) =>
      turns.reduce((most, turn) => (Math.abs(turn - from) > Math.abs(most - from) ? turn : most), from);
    const blow = near(0, 0)[0];
    const wound = furthest(near(-ROUND, 0), blow), through = furthest(near(0, ROUND), blow);
    return `${part} ${[wound, blow, through].map((turn) => turn.toFixed(0)).join(' > ')}`;
  }

  report(): string {
    const each = this.blows.map((blow) =>
      `${blow.cut} at ${blow.at}: ${this.turned(blow, 'hips')}, ${this.turned(blow, 'chest')}`);
    return `His body's turn (degrees to his left; wound, at the blow, through): ${each.join('; ') || 'no blow'}`;
  }
}

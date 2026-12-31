// What `lab tavern` reads of the keeper as he walks with a mug in his hand (Victor's review of #1062: "His left arm is
// shaking"): each hand's way frame to frame in his chest's own frame,
// where a steady carry or an easy swing turns back at
// most twice a stride and a shake turns back every frame or two. (His apron over his legs is his own body's, the cloth
// swung clear of them by Bulwark, whose `lab people --taped` judges it.)
import { Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** walking with a mug, the most often a hand may turn back on its way (a second: a stride's two turns, walking at a
 *  stride a second or so, and some slack) */
export const HAND_TURNS_MOST = 3;
/** a hand's frame move it must make, before and after, for a turn back to count (m: a hand held still wavers a hair) */
const TURN_MOVE_LEAST = 0.002;
const RATE = 60;

/** The worst of something, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** a hand's way in his chest's frame: where it was, its last move, and the turns back counted */
interface HandWay { was: Vec3 | null; moved: Vec3 | null; turns: number }

/** His walks with a mug in hand, read every frame. */
export class CarryWatch {
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly ways: [HandWay, HandWay] = [
    { was: null, moved: null, turns: 0 },
    { was: null, moved: null, turns: 0 },
  ];
  /** frames read walking, with a mug in hand and any */
  carryFrames = 0;
  walkFrames = 0;
  /** the turns back each hand made over the carry, and the most in any second of it, where */
  private second: [number, number] = [0, 0];
  private secondFrames = 0;
  readonly turnsMost = new Worst();
  /** the same on his walks with nothing in his hands (said beside it, never a problem: what a carry adds) */
  readonly turnsBare = new Worst();
  private carryingWas = false;
  /** each hand's way over the second being read, frame by frame (his chest's frame, cm: across, up, ahead), and the
   *  worst second's, said */
  private trace: [string[], string[]] = [[], []];
  worstTrace = '';

  /** his body's speed this frame (m/s), said with each hand's place in the trace */
  private speedNow = 0;

  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const d = tv.doing();
    this.speedNow = d.speed;
    if (!d.walking || d.speed < 0.3) {
      this.forgetWays();
      return;
    }
    this.walkFrames++;
    const carrying = tv.mugs.mugs.some((m) => m.place.at === 'keeper');
    if (carrying !== this.carryingWas) this.forgetWays();
    this.carryingWas = carrying;
    if (carrying) this.carryFrames++;
    this.readHands(keeper, doing, carrying);
  }

  /** each hand's way in his chest's frame: a turn back where its move reverses (the two moves more than a right angle
   *  apart, each of them more than a hair) */
  private readHands(keeper: Keeper, doing: string, carrying: boolean): void {
    keeper.hands(this.hands);
    for (const i of [0, 1] as const) {
      const at = keeper.joints.chest.worldToLocal(this.hands[i].clone());
      this.trace[i].push(
        `${(at.x * 100).toFixed(1)},${(at.y * 100).toFixed(1)},${(at.z * 100).toFixed(1)}@` +
        `${(this.speedNow * 100).toFixed(0)}`
      );
      const way = this.ways[i];
      if (way.was) {
        const moved = at.clone().sub(way.was);
        if (
          way.moved &&
          moved.length() > TURN_MOVE_LEAST &&
          way.moved.length() > TURN_MOVE_LEAST &&
          moved.dot(way.moved) < 0
        ) {
          way.turns++;
          this.second[i]++;
        }
        way.moved = moved;
      }
      way.was = at;
    }
    if (++this.secondFrames < RATE) return;
    for (const i of [0, 1] as const) {
      const turns = this.second[i];
      const worst = carrying ? this.turnsMost : this.turnsBare;
      const was = worst.value;
      worst.see(turns, () => `his ${i ? 'right' : 'left'} hand turned back ${turns} times in a second, ${doing}`);
      if (carrying && worst.value > was) this.worstTrace = this.trace[i].join(' ');
    }
    this.second = [0, 0];
    this.secondFrames = 0;
    this.trace = [[], []];
  }

  private forgetWays(): void {
    for (const way of this.ways) {
      way.was = null;
      way.moved = null;
    }
    this.second = [0, 0];
    this.secondFrames = 0;
    this.trace = [[], []];
  }

  problems(): string[] {
    const out: string[] = [];
    if (!this.walkFrames) out.push('carry: he was never read walking');
    if (!this.carryFrames) out.push('carry: he was never read walking with a mug');
    if (this.turnsMost.value > HAND_TURNS_MOST)
      out.push(`carry: a hand shook walking with a mug: ${this.turnsMost.at}`);
    return out;
  }

  said(): string {
    const turns = this.turnsMost.value === -Infinity ? '-' : `${this.turnsMost.value} (${this.turnsMost.at})`;
    const bare = this.turnsBare.value === -Infinity ? '-' : `${this.turnsBare.value} (${this.turnsBare.at})`;
    return (
      `carry: walking ${this.walkFrames} frames; with a mug (${this.carryFrames} frames) a hand turned back at most ${
        turns
      } times in a second, with nothing in his hands ` +
      `at most ${
        bare
      }; that worst second's hand, frame by frame in his chest's frame (cm, @ his body's speed in cm/s): ${
        this.worstTrace || '-'
      }`
    );
  }
}

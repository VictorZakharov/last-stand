// What `lab tavern` reads of the keeper as he walks with a mug in his hand (Victor's review of #1062: "When he walks
// after picking up the mug, his legs clip through apron", "His left arm is shaking"): his apron's skirt against his
// trouser legs as drawn, every point of it outside each thigh and shin, and each hand's way frame to frame in his
// chest's own frame, where a steady carry or an easy swing turns back at most twice a stride and a shake turns back
// every frame or two.
import { Attribute, Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { nearestOnSegment } from './segment';

/** the most the apron's skirt may be inside a trouser leg (m: a few mm is the cloth's own thickness) */
export const APRON_INTO_MOST = 0.008;
/** walking with a mug, the most often a hand may turn back on its way (a second: a stride's two turns, walking at a
 *  stride a second or so, and some slack) */
export const HAND_TURNS_MOST = 3;
/** a hand's frame move it must make, before and after, for a turn back to count (m: a hand held still wavers a hair) */
const TURN_MOVE_LEAST = 0.002;
/** the trouser legs' radii as drawn (m: keeper.ts's `trouser thigh` from its top to the knee, and its shin) */
const THIGH_R = [0.098, 0.08] as const, SHIN_R = 0.07;
const RATE = 60;

/** the step he works his way along the bar in, sideways, his thighs under his apron then too */
const SIDLING = 'wipe bar';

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
  private readonly a = new Vec3();
  private readonly b = new Vec3();
  private readonly p = new Vec3();
  private readonly c = new Vec3();
  private readonly vertices: Vec3[] = [];
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly ways: [HandWay, HandWay] = [{ was: null, moved: null, turns: 0 }, { was: null, moved: null, turns: 0 }];
  /** frames read walking (with a mug in hand, and any), and stepping along the bar */
  carryFrames = 0;
  sidleFrames = 0;
  walkFrames = 0;
  readonly apron = new Worst();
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
      if (d.step === SIDLING) {
        this.sidleFrames++;
        this.readApron(keeper, doing);
      }
      this.forgetWays();
      return;
    }
    this.walkFrames++;
    this.readApron(keeper, doing);
    const carrying = tv.mugs.mugs.some((m) => m.place.at === 'keeper');
    if (carrying !== this.carryingWas) this.forgetWays();
    this.carryingWas = carrying;
    if (carrying) this.carryFrames++;
    this.readHands(keeper, doing, carrying);
  }

  /** the apron's skirt against his trouser legs: its deepest point inside one */
  readApron(keeper: Keeper, doing: string): void {
    const skirt = keeper.root.getObjectByName('keeper apron skirt') as Mesh | undefined;
    if (!skirt?.geometry.index) throw new Error('Missing indexed keeper apron skirt');
    const index = skirt.geometry.index;
    const pos = skirt.geometry.attributes.position as Attribute;
    const vertices = this.vertices;
    for (let i = 0; i < pos.count; i++) (vertices[i] ??= new Vec3()).fromBufferAttribute(pos, i);
    const j = keeper.joints;
    const legs: [Node, Node, readonly [number, number], string][] = [
      [j.thighL, j.kneeL, THIGH_R, 'left thigh'], [j.kneeL, j.ankleL, [SHIN_R, SHIN_R], 'left shin'],
      [j.thighR, j.kneeR, THIGH_R, 'right thigh'], [j.kneeR, j.ankleR, [SHIN_R, SHIN_R], 'right shin'],
    ];
    for (const [from, to, r, name] of legs) {
      skirt.worldToLocal(from.getWorldPosition(this.a));
      skirt.worldToLocal(to.getWorldPosition(this.b));
      const sample = (point: Vec3) => {
        const t = nearestOnSegment(point, this.a, this.b, this.c);
        const into = r[0] + (r[1] - r[0]) * t - point.distanceTo(this.c);
        if (into <= this.apron.value) return;
        this.apron.see(into, () => {
          const cm = point.toArray().map((x) => (x * 100).toFixed(0)).join(', ');
          const gap = `${(Math.abs(into) * 100).toFixed(1)} cm ${into > 0 ? 'into' : 'clear of'}`;
          return `the apron ${gap} his ${name} ${(t * 100).toFixed(0)}% down it (its point at `
            + `${cm} cm in his hips' frame), ${doing}`;
        });
      };
      // A raised shin can cut across a face with all three corners outside it.
      for (const v of vertices) sample(v);
      for (let i = 0; i < index.count; i += 3) {
        const a = vertices[index.getX(i)], b = vertices[index.getX(i + 1)], c = vertices[index.getX(i + 2)];
        sample(this.p.copy(a).add(b).multiplyScalar(0.5));
        sample(this.p.copy(b).add(c).multiplyScalar(0.5));
        sample(this.p.copy(c).add(a).multiplyScalar(0.5));
        sample(this.p.copy(a).add(b).add(c).multiplyScalar(1 / 3));
      }
    }
  }

  /** each hand's way in his chest's frame: a turn back where its move reverses (the two moves more than a right angle
   *  apart, each of them more than a hair) */
  private readHands(keeper: Keeper, doing: string, carrying: boolean): void {
    keeper.hands(this.hands);
    for (const i of [0, 1] as const) {
      const at = keeper.joints.chest.worldToLocal(this.hands[i].clone());
      this.trace[i].push(`${(at.x * 100).toFixed(1)},${(at.y * 100).toFixed(1)},${(at.z * 100).toFixed(1)}@${(this.speedNow * 100).toFixed(0)}`);
      const way = this.ways[i];
      if (way.was) {
        const moved = at.clone().sub(way.was);
        if (way.moved && moved.length() > TURN_MOVE_LEAST && way.moved.length() > TURN_MOVE_LEAST && moved.dot(way.moved) < 0) {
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
    if (this.apron.value > APRON_INTO_MOST) out.push(`carry: his legs went through his apron: ${this.apron.at}`);
    if (!this.carryFrames) out.push('carry: he was never read walking with a mug');
    if (this.turnsMost.value > HAND_TURNS_MOST) out.push(`carry: a hand shook walking with a mug: ${this.turnsMost.at}`);
    return out;
  }

  said(): string {
    const turns = this.turnsMost.value === -Infinity ? '-' : `${this.turnsMost.value} (${this.turnsMost.at})`;
    const bare = this.turnsBare.value === -Infinity ? '-' : `${this.turnsBare.value} (${this.turnsBare.at})`;
    return `carry: walking (${this.walkFrames} frames) and stepping along the bar (${this.sidleFrames}) `
      + `${this.apron.at || '-'}; with a mug `
      + `(${this.carryFrames} frames) a hand turned back at most ${turns} times in a second, with nothing in his hands `
      + `at most ${bare}; that worst second's hand, frame by frame in his chest's frame (cm, @ his body's speed in cm/s): ${this.worstTrace || '-'}`;
  }
}

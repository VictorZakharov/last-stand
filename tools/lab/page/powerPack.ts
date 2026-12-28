// The foes a Power Strike is filmed and judged on: three husks about the hero and a Brute behind them, stood up again
// before each strike. Each strike must become a Power Strike and put every husk it reaches on the ground, and each must
// be on its feet again after it; the Brute, too big for it, must stay on his.
import { roundFaults, type Tip } from './powerRound.ts';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Strike } from '../../../src/combat/heldStrikes';
import { MARKED } from '../../../src/fx/strikeGround';
import { G } from '../../../src/state';
import type { Lab } from './lab';

/** where each stands, ahead of the hero and to his left (m): in a row across for most, in a line for a thrust */
const ACROSS = [[1.8, 0], [1.6, 0.9], [1.6, -0.9]] as const;
const IN_LINE = [[1.8, 0], [3.4, 0.15], [5, -0.15]] as const;
/** ...and spread out, some in a blow's reach and some just past it, one behind him: who is marked must be who is hit */
const SPREAD = [[1.7, 0], [1.1, 1.9], [1.1, -1.9], [2.9, 1.2], [2.7, -1.4], [0.1, 2.6], [0.1, -2.6], [4.4, 0.3],
  [-1.9, 0.4]] as const;
/** by then after its press a strike has landed on all it will (60ths of a second) */
const LANDED = 220;
/** a cut across carries those it hits at least so far the way it goes (m, the mean) */
const CARRIED = 0.4;
const BRUTE_AT = [5.2, 2.6] as const, BRUTE_CLEAR = [6.6, 2.6] as const;
/** how long before each press they're stood up again (60ths of a second) */
const READIED = 24;

/** What one strike did. */
interface Struck {
  peaked: boolean;
  downed: Set<Enemy>;
  rose: Set<Enemy>;
  /** where it would land was on the ground as it was held, all it had gathered */
  shown: boolean;
  /** those last marked as it was on its way, and those it hurt */
  marked: Set<Enemy>;
  stood: Map<Enemy, string>;
  /** those marked as the button was let go, the last he saw while he could still choose */
  promised: Set<Enemy>;
  hurt: Set<Enemy>;
  /** where each stood as it was hurt, his left then, and how far that way they had gone once it was over (m, the mean)
   * */
  from: Map<Enemy, Vec3>;
  left?: Vec3;
  went: number;
  /** how far each of them went to his left, and on from him (m) */
  each?: { left: number; on: number }[];
  /** where the weapon's tip was each frame of a cut across, from its letting go: how far round to his left of the way
   * he faced
   *  as it landed (degrees), how far out from him and how high (m) */
  swept: Tip[];
}

/** Power Strikes let go at a pack: whom each took in. */
export class PowerPack {
  private readonly husks: Enemy[];
  private readonly brute: Enemy;
  private readonly struck: Struck[];
  private stood: [Enemy, Vec3][] = [];
  private bruteFell = false;
  private life = new Map<Enemy, number>();

  constructor(lab: Lab, private readonly hero: Player, first: Enemy,
    private readonly ways: { forward: Vec3; left: Vec3 },
    private readonly presses: readonly { strike: Strike; at: number }[],
    private readonly spread = false) {
    const facing = Math.atan2(-ways.forward.x, -ways.forward.z);
    const spot = ([ahead, aside]: readonly [number, number]) => this.spot(ahead, aside);
    this.husks = [first, ...(spread ? SPREAD : ACROSS).slice(1).map((at) =>
      lab.spawnFoe('husk', spot(at), { facing }))];
    this.brute = lab.spawnFoe('brute', spot(spread ? BRUTE_CLEAR : BRUTE_AT), { facing });
    this.struck = presses.map(() => ({ peaked: false, downed: new Set(), rose: new Set(), shown: false,
      marked: new Set(), stood: new Map(), promised: new Set(), hurt: new Set(), from: new Map(), went: 0,
      swept: [] }));
    for (const foe of [...this.husks, this.brute]) foe.life = 1e6;
  }

  private bruteAt(): readonly [number, number] {
    return this.spread ? BRUTE_CLEAR : BRUTE_AT;
  }

  private spot(ahead: number, aside: number): Vec3 {
    return this.hero.pos.clone().addScaledVector(this.ways.forward, ahead).addScaledVector(this.ways.left, aside);
  }

  /** The pack readied before each press, and what the strike before it does watched. */
  step(tick: number): void {
    const next = this.presses.findIndex(({ at }) => tick === at - READIED);
    if (next >= 0) this.standUp(this.presses[next].strike);
    for (const foe of [...this.husks, this.brute]) foe.cd = 20;
    const now = this.presses.findLastIndex(({ at }) => tick >= at);
    if (now < 0) return;
    const struck = this.struck[now];
    if (!this.hero.casting?.fired && !this.husks.some((foe) => foe.felled)) this.hold();
    const { casting } = this.hero;
    struck.shown ||= !!casting?.brace?.peak && G.scene.children.some(({ name }) => name === 'strike ground');
    if (casting?.brace?.peak) struck.promised = this.markedNow();
    if (casting?.motion?.peak && !casting.fired) this.readMarked(struck);
    this.readSwept(struck);
    this.readHurt(struck, tick - this.presses[now].at);
    struck.peaked ||= !!this.hero.casting?.motion?.peak;
    for (const foe of this.husks) {
      if (foe.felled) struck.downed.add(foe);
      else if (struck.downed.has(foe)) struck.rose.add(foe);
    }
    this.bruteFell ||= !!this.brute.felled;
  }

  /** Where the weapon's tip is as he cuts across. */
  private readSwept(struck: Struck): void {
    const { hero } = this, { casting } = hero, move = casting?.motion;
    if (!casting || casting.brace || !move?.peak || (move.strike !== 'right' && move.strike !== 'left')) return;
    const blades = hero.model.swung ?? [],
      blade = blades[move.style === 'dual' && move.strike === 'left' ? 1 : 0] ?? blades[0];
    if (!blade) return;
    const tip = blade.to.getWorldPosition(new Vec3()).sub(hero.pos), off = Math.atan2(tip.x, tip.z) - hero.facing;
    struck.swept.push({
      beat: casting.t < casting.fireAt ? casting.t / casting.fireAt
        : 1 + (casting.t - casting.fireAt) / (casting.dur - casting.fireAt),
      round: Math.atan2(Math.sin(off), Math.cos(off)) * 180 / Math.PI,
      out: Math.hypot(tip.x, tip.z),
      high: tip.y,
    });
  }

  private markedNow(): Set<Enemy> {
    return new Set([...this.husks, this.brute].filter((foe) => MARKED.targets.some((target) => target === foe)));
  }

  /** Who is marked as his strike is on its way, and where everyone stands from him. */
  private readMarked(struck: Struck): void {
    const all = [...this.husks, this.brute], { pos, facing } = this.hero;
    struck.marked = this.markedNow();
    for (const foe of all) {
      const x = foe.pos.x - pos.x, z = foe.pos.z - pos.z, off = Math.atan2(x, z) - facing;
      const round = Math.round(Math.atan2(Math.sin(off), Math.cos(off)) * 180 / Math.PI);
      struck.stood.set(foe, `${Math.hypot(x, z).toFixed(2)} m off, ${round} degrees to his left`);
    }
  }

  /** Who lost health since the frame before, till the strike has landed. */
  private readHurt(struck: Struck, since: number): void {
    for (const foe of [...this.husks, this.brute]) {
      const before = this.life.get(foe);
      if (before !== undefined && foe.life < before && since < LANDED) {
        struck.hurt.add(foe);
        if (foe !== this.brute && !struck.from.has(foe)) struck.from.set(foe, foe.pos.clone());
        struck.left ??= this.ways.left.clone();
      }
      this.life.set(foe, foe.life);
    }
    const { left, from } = struck;
    if (!left || !from.size || since >= LANDED) return;
    const ahead = this.ways.forward;
    struck.each = [...from].map(([foe, at]) => {
      const gone = foe.pos.clone().sub(at);
      return { left: gone.dot(left), on: gone.dot(ahead) };
    });
    struck.went = struck.each.reduce((sum, one) => sum + one.left, 0) / from.size;
  }

  private standUp(strike: Strike): void {
    const places = this.spread ? SPREAD : strike === 'poke' ? IN_LINE : ACROSS;
    this.husks.forEach((foe, k) => {
      foe.pos.copy(this.spot(places[k][0], places[k][1]));
      foe.knock.set(0, 0, 0);
      // (still down from the strike before, they lay where it left them)
      foe.felled = null;
      foe.tossed = null;
      foe.facing = Math.atan2(this.hero.pos.x - foe.pos.x, this.hero.pos.z - foe.pos.z);
    });
    this.brute.pos.copy(this.spot(...this.bruteAt()));
    this.stood = [...this.husks, this.brute].map((foe) => [foe, foe.pos.clone()]);
    this.hero.energy = this.hero.stats.maxEnergy;
  }

  /** They wait where they were stood till the strike lands: free, they walked into him as he held it. */
  private hold(): void {
    for (const [foe, at] of this.stood) {
      foe.pos.copy(at);
      foe.vel.set(0, 0, 0);
    }
  }

  /** Where each stands who was marked and not hit, or hit and never marked. */
  private amiss(strike: Strike, { promised, marked, hurt, stood }: Struck): string[] {
    const where = (foe: Enemy): string => {
      return `${foe === this.brute ? 'the Brute' : 'a husk'} ${stood.get(foe)}`;
    };
    const missed = [...new Set([...marked, ...promised])].filter((foe) => !hurt.has(foe)).map((foe) =>
      `the ${strike} marked ${where(foe)} and missed it`);
    // (he turns and steps in as it comes, and what's outlined goes with him till it lands)
    const unsaid = [...hurt].filter((foe) => !promised.has(foe) && !marked.has(foe)).map((foe) =>
      `the ${strike} hit ${where(foe)}, never marked`);
    return [...(promised.size ? [] : [`the ${strike} marked nobody: the first is ${stood.get(this.husks[0])}`]),
      ...missed, ...unsaid];
  }

  report(): string {
    const said = this.struck.map(({ peaked, downed, rose, promised, marked, hurt, went, each }, k) =>
      `${this.presses[k].strike}: `
      + `${peaked ? 'a Power Strike' : 'NO Power Strike'}, ${promised.size} marked as he let go, `
      + `${marked.size} as it landed and ${hurt.size} hit, `
      + `carried ${went.toFixed(2)} m to his left (each, and on from him: `
      + `${(each ?? []).map(({ left, on }) => `${left.toFixed(1)}/${on.toFixed(1)}`).join(', ')}), `
      + `${downed.size} of ${this.husks.length} husks down, ${rose.size} up again`);
    const swept = this.struck.flatMap(({ swept: went }, k) => (went.length ? [`\nIts tip, ${this.presses[k].strike}: `
      + went.map(({ beat, round, out, high }) =>
        `${beat.toFixed(2)}: ${round.toFixed(0)}deg ${out.toFixed(1)}m h${high.toFixed(1)}`)
        .join(' | ')] : []));
    return `Power Strikes on three husks and a Brute: ${said.join('; ')}${swept.join('')}`;
  }

  problems(): string[] {
    const faults = this.struck.flatMap(({ peaked, downed, rose, shown }, k) => {
      const { strike } = this.presses[k];
      const found: string[] = [];
      if (!peaked) found.push(`the ${strike} held never became a Power Strike`);
      if (!shown) found.push(`where the ${strike} would land was never shown before it was let go`);
      found.push(...this.amiss(strike, this.struck[k]));
      // (a cut from his right goes to his left, and takes them with it)
      const along = strike === 'right' ? this.struck[k].went : strike === 'left' ? -this.struck[k].went : undefined;
      if (!this.hero.eyes && this.struck[k].swept.length) {
        found.push(...roundFaults(this.struck[k].swept).map((said) => `the ${strike} cut: ${said}`));
      }
      if (along !== undefined && along < CARRIED)
        found.push(`the ${strike} cut carried them ${along.toFixed(2)} m its way`);
      if (this.spread) return found;
      // (an upswing's arc is narrow: those it marks go down, however many of the three they are)
      const due = strike === 'under' ? this.struck[k].marked.size : 3;
      if (downed.size < due) found.push(`the ${strike} put ${downed.size} of ${due} husks on the ground`);
      if (rose.size < downed.size) found.push(`${downed.size - rose.size} husks never got up from the ${strike}`);
      return found;
    });
    return this.bruteFell ? [...faults, 'the Brute was knocked flat'] : faults;
  }
}

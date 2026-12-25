// When and where the yard's two roosters have it out (world/beasts/scuffle.ts is how it goes): once in a while, on open
// ground of theirs, while no hero's near. The hens clear off; a hero coming up breaks it up; one gives way in the end,
// neither hurt, and both go back about their day. A party sees one scuffle: the game that leads the village's life
// (net/villageLink.ts) calls it, says who wins and when it's over, and any of the party's heroes breaks it up.
import { G } from '../state';
import { heroesOutdoors, shareLife, villageClock } from '../net/villageLink';
import { ramp } from '../world/beasts/pelt';
import { Eased } from '../world/beasts/manner';
import { CROWS, GIVES_WAY, LASTS, STANDS, stanceAt } from '../world/beasts/scuffle';
import { roosters } from '../core/sounds/rooster';
import type { Roaming } from './villageAnimals';

/** What the village's walk of them lends it: a clear way for a body from one place to another, ground clear for so many
 *  metres round, one sent off away from somewhere, and one set down and posed where it is. */
export interface Ground {
  way(x: number, z: number, tx: number, tz: number, body: number): boolean;
  clear(x: number, z: number, r: number): boolean;
  off(a: Roaming, from: { x: number; z: number }): void;
  show(a: Roaming, going: { speed: number; turn: number }, high: number, dt: number): void;
}

/** how long from one to the next (s, from and to), the first sooner */
const BETWEEN = [80, 170] as const, FIRST = [25, 50] as const;
/** how much clear ground it takes (m, round its middle), how near a hero breaks it up, how near a hen is moved on */
const TAKES = 1.05, HERO = 2.1, HENS = 1.25;
/** how long they have to come to it, before each goes his own way (s) */
const MEETS_IN = 16;

type Stage = 'apart' | 'meet' | 'square' | 'fight';
const STAGES: readonly Stage[] = ['apart', 'meet', 'square', 'fight'];
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Scuffle {
  stage: Stage = 'apart';
  /** how far into this stage it is (s) */
  t = 0;
  /** how many there have been (a harness's) */
  fought = 0;
  readonly at = { x: 0, z: 0 };
  private due: number;
  private wins: 0 | 1 = 0;
  private axis = 0;
  private apart = STANDS;
  private readonly turned: [number, number] = [0, 0];
  private leaps = 0;

  constructor(readonly pair: readonly [Roaming, Roaming], private readonly ground: Ground, private readonly rng: () => number) {
    this.due = FIRST[0] + rng() * (FIRST[1] - FIRST[0]);
    let told: Stage = 'apart';
    shareLife('s', {
      count: () => 1,
      changed: () => { const is = told !== this.stage; told = this.stage; return is; },
      said: () => [STAGES.indexOf(this.stage), this.t, this.at.x, this.at.z, this.wins, this.axis, this.apart, ...this.turned],
      hear: (_k, said) => this.hears(said),
    });
  }

  /** Where it has got to, as the game that leads says. */
  private hears([stage, t, x, z, wins, axis, apart, one, other]: readonly number[]): void {
    const now = STAGES[stage];
    if (!now || other === undefined) return;
    // The same report already supplied their escape routes. Clear only the fighting poses.
    if (now === 'apart') { if (this.stage !== 'apart') this.over(true); return; }
    if (now === this.stage && now !== 'fight') return;
    this.stage = now;
    this.t = t;
    this.at.x = x;
    this.at.z = z;
    this.wins = wins ? 1 : 0;
    this.axis = axis;
    this.apart = Math.min(1, Math.max(0.1, apart));
    this.turned[0] = one;
    this.turned[1] = other;
  }

  /** Whether `a` is held by it now, not walked about. */
  holds(a: Roaming): boolean {
    const k = this.pair.indexOf(a);
    return k >= 0 && (this.stage === 'square' || (this.stage === 'fight' && (k === this.wins || this.t < GIVES_WAY)));
  }

  /** Whether `a` is on its way to it: about nothing else. */
  meets(a: Roaming): boolean { return this.stage === 'meet' && this.pair.includes(a); }

  /** One begun as soon as they can come to it (a harness's). */
  soon(): void { this.due = 0; }

  /** Its frame; `others` are the rest of the animals, `leads` whether this game says how it goes on. */
  step(dt: number, others: readonly Roaming[], leads = true): void {
    this.t += dt;
    if (!leads) {
      if (this.stage === 'square') this.squares(dt, false);
      else if (this.stage === 'fight') this.fights(dt);
      return;
    }
    if (this.stage === 'apart') { if (this.t >= this.due) this.meet(); return; }
    const hero = heroesOutdoors().find(({ pos }) => Math.hypot(pos.x - this.at.x, pos.z - this.at.z) < HERO);
    const lands = this.stage === 'fight' && this.t < GIVES_WAY && this.pair.some((_, k) => stanceAt(this.t, k as 0 | 1, this.wins).high > 0);
    if (hero && !lands) { this.ends(hero.pos); return; }
    for (const a of others) if (a.bout !== 'aside' && Math.hypot(a.x - this.at.x, a.z - this.at.z) < HENS) this.ground.off(a, this.at);
    if (this.stage === 'meet') this.meeting();
    else if (this.stage === 'square') this.squares(dt);
    else this.fights(dt);
  }

  private to(stage: Stage): void { this.stage = stage; this.t = 0; }

  /** Somewhere on their ground both can walk to, clear all round. */
  private meet(): void {
    const [a, b] = this.pair, { x, z, range } = a.animal;
    this.t = 0;
    // (nowhere just now: asked again a little later)
    this.due = 4;
    if (a.bout !== 'day' || b.bout !== 'day') return;
    for (let k = 0; k < 24; k++) {
      const mx = x + (this.rng() * 2 - 1) * range * 0.7, mz = z + (this.rng() * 2 - 1) * range * 0.7;
      if (!this.ground.clear(mx, mz, TAKES) || heroesOutdoors().some(({ pos }) => Math.hypot(pos.x - mx, pos.z - mz) < HERO + 1.5)) continue;
      const turn = Math.atan2(a.x - b.x, a.z - b.z), sx = Math.sin(turn) * STANDS, sz = Math.cos(turn) * STANDS;
      if (!this.ground.way(a.x, a.z, mx + sx, mz + sz, a.habits.body) || !this.ground.way(b.x, b.z, mx - sx, mz - sz, b.habits.body)) continue;
      a.way = [[mx + sx, mz + sz]];
      b.way = [[mx - sx, mz - sz]];
      for (const one of this.pair) { one.pace = 0; one.faces = null; one.minds++; }
      this.at.x = mx;
      this.at.z = mz;
      this.to('meet');
      return;
    }
  }

  private meeting(): void {
    const [a, b] = this.pair;
    if (a.bout !== 'day' || b.bout !== 'day' || this.t > MEETS_IN) { this.over(); return; }
    // (the first there waits for the other)
    for (const one of this.pair) if (!one.way.length) { one.does = 'look'; one.until = villageClock() + 1; one.crows = Infinity; }
    if (!a.way.length && !b.way.length) this.to('square');
  }

  /** Each turned to face the other. */
  private squares(dt: number, leads = true): void {
    const [a, b] = this.pair;
    let faced = true;
    for (const [one, other] of [[a, b], [b, a]]) {
      const left = wrap(Math.atan2(other.x - one.x, other.z - one.z) - one.facing), turn = one.turning.to(Math.max(-3, Math.min(3, left * 4)), 0.2, dt);
      one.facing += turn * dt;
      if (Math.abs(left) > 0.12) faced = false;
      this.ground.show(one, { speed: one.pressing.to(0, 0.1, dt), turn }, 0, dt);
    }
    if ((!faced && this.t < 3) || !leads) return;
    this.wins = this.rng() < 0.5 ? 0 : 1;
    this.axis = Math.atan2(a.x - b.x, a.z - b.z);
    this.apart = Math.hypot(a.x - b.x, a.z - b.z) / 2;
    this.at.x = (a.x + b.x) / 2;
    this.at.z = (a.z + b.z) / 2;
    this.turned[0] = wrap(a.facing - this.axis - Math.PI);
    this.turned[1] = wrap(b.facing - this.axis);
    this.leaps = 0;
    this.to('fight');
  }

  private fights(dt: number): void {
    const { t, wins } = this;
    let up = false;
    this.pair.forEach((a, k) => {
      const side = k as 0 | 1;
      if (t >= GIVES_WAY && side !== wins) return;
      const now = stanceAt(t, side, wins), way = this.axis + now.round, s = side ? -1 : 1, off = now.off + (this.apart - STANDS) * ramp(1.2, 0, t);
      const x = this.at.x + Math.sin(way) * off * s, z = this.at.z + Math.cos(way) * off * s, facing = way + (side ? 0 : Math.PI) + this.turned[side] * ramp(0.6, 0, t);
      const speed = ((x - a.x) * Math.sin(facing) + (z - a.z) * Math.cos(facing)) / dt, turn = wrap(facing - a.facing) / dt;
      a.x = x;
      a.z = z;
      a.facing = facing;
      const { ruff, low, air, kick, flap, crow, beat } = now;
      Object.assign(a.pose, { ruff, low, air, kick, flap, crow, beat });
      if (now.high > 0) up = true;
      this.ground.show(a, { speed: air > 0 ? 0 : speed, turn: air > 0 ? 0 : turn }, now.high, dt);
    });
    const metres = Math.hypot(G.player.pos.x - this.at.x, G.player.pos.z - this.at.z);
    if (up && !this.leaps) roosters.wings(metres);
    this.leaps = up ? 1 : 0;
    const winner = this.pair[wins], loser = this.pair[wins ? 0 : 1];
    if (t - dt < CROWS && t >= CROWS) roosters.crow(metres, winner.animal.coat ? 1.12 : 1);
    if (t - dt < GIVES_WAY && t >= GIVES_WAY) { this.lets(loser); this.ground.off(loser, winner); }
    if (t >= LASTS) { this.fought++; this.over(); }
  }

  /** `a` back about his day. */
  private lets(a: Roaming, keepRoute = false): void {
    Object.assign(a.pose, { ruff: 0, low: 0, air: 0, kick: 0, flap: 0, crow: 0, beat: undefined });
    if (keepRoute) return;
    a.way = [];
    a.does = 'look';
    a.until = villageClock() + 2;
    a.minds++;
    a.pressing = new Eased();
    a.turning = new Eased();
    a.crows = villageClock() + 40 + this.rng() * 60;
  }

  private over(keepRoutes = false): void {
    for (const a of this.pair) if (this.holds(a) || this.stage === 'meet') this.lets(a, keepRoutes);
    this.due = BETWEEN[0] + this.rng() * (BETWEEN[1] - BETWEEN[0]);
    this.to('apart');
  }

  /** Broken up by someone at `from`: both make off. */
  private ends(from: { x: number; z: number }): void {
    this.over();
    for (const a of this.pair) this.ground.off(a, from);
  }
}

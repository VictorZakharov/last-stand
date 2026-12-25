// A piece of village life every game of a party has alike (the forge's: game/forgeRound.ts): a round that goes on by
// exact steps of `STEP` s, the same on every game that steps it as often and hears the same things at the same steps.
// So nothing of what it looks like is sent, a pose or a place: one game leads (the room's host while he's in the
// village, else one of those who are) and tells the others how far it has come and what befell it (somebody in a man's
// way, a word said), each at its step. The others follow a moment behind, never past what they've heard, so what they
// show is what the leader showed. Whoever comes later is told how the round stood as its last lap began and all that
// has befallen it since, and runs it on from there unseen till it's where the rest are; and whoever leads next has it
// all already. A lap is begun wherever there's little to tell of the round (`Round.stands`), so that is never long.
// Nothing here knows the forge or the network, so it's checked alone (sharedRound.test.ts).

/** a step of a round (s) */
export const STEP = 1 / 240;
/** how often the leader says how far it is (s), how far behind that the others keep (s), and how much faster or slower
 *  than time they go to keep there */
const TELLS = 0.12, BEHIND = 0.25, PACE = { least: 0.6, most: 1.12, by: 0.8 };
/** further behind than this (s) a follower runs its steps through unseen; for no longer a frame than this (ms) */
const LOST = 2, RUNS = 7;
/** how long whoever comes to a village with others in it waits to be told how things stand there (s), how often it asks,
 *  how long nobody may be heard before the next in line leads, and how much longer each after that waits */
const WAITS = { told: 1.6, asks: 0.7, silent: 3, each: 0.6 };

/** Something that befell a round: at which step, what, and its numbers. */
export type Befell = readonly [step: number, what: string, ...how: number[]];
/** What a round is made of. `S`: how it stands between laps, as plain numbers. */
export interface Round<S> {
  /** a step on; `last` of its frame */
  tick(last: boolean, time: number): void;
  /** `what` befell it, before the step to come */
  hears(what: string, how: readonly number[]): void;
  /** put as `stands` says, whatever it was at */
  put(stands: S): void;
}
/** A lap: as it began, at which step, and of which round (one game's own, till it's given to others). */
export interface Lap<S> { id: number; at: number; stands: S }
/** What's sent: how far the leader is, what befell the round since it last said, how many of these there are of this lap;
 *  and the lap itself as it begins, or whole to whoever asked. */
export interface RoundSaid<S> { id: number; n: number; k: number; i?: Befell[]; lap?: Lap<S>; whole?: true }
/** The party in the village. */
export interface Party<S> {
  self: string;
  /** the room's host's id, wherever he is */
  host: string;
  /** everybody else who's in the village now */
  others: readonly string[];
  say(said: RoundSaid<S>, to: readonly string[]): void;
  /** asked to be told it all */
  ask(of: readonly string[]): void;
}

const near = (a: unknown, b: unknown): boolean => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6
  : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => near(v, b[i]))
    : a && b && typeof a === 'object' && typeof b === 'object' ? Object.keys(a).every((k) => near((a as never)[k], (b as never)[k])) : a === b);

export class SharedRound<S> {
  /** how many steps it has gone */
  n = 0;
  /** the lap it's in */
  lap: Lap<S> | null = null;
  /** the laps the leader has begun ahead of this game */
  private ahead: Lap<S>[] = [];
  /** all that has befallen it since the lap began, those yet to come here too */
  private befell: Befell[] = [];
  private next = 0;
  /** how far the leader is known to have come; how far it was when it last said, and when that was */
  private known = 0;
  private said = { n: 0, at: 0 };
  private time = 0;
  private spare = 0;
  /** come to others who may have a round of their own: how much longer their word is waited for (s) */
  private fresh = 0;
  /** out of step with the leader: it's to be told it all again */
  private lost = false;
  /** it's run through now, on the way to where the others are: nothing of it is to be seen or heard */
  unseen = false;
  private running = false;
  private asked = -Infinity;
  private told = { at: -Infinity, k: 0 };
  /** when the leader was last heard */
  private heard = 0;
  private leading = true;

  private readonly round: Round<S>;
  constructor(round: Round<S>) { this.round = round; }

  /** Begun as `stands` says. `among`: others may have a round under way here, theirs is taken up if so. */
  begin(stands: S, among = false): void {
    this.takes({ id: 1 + Math.floor(Math.random() * 1e6), at: 0, stands }, []);
    this.known = 0;
    this.leading = true;
    if (among) this.joins(); else this.fresh = 0;
  }
  /** Come among others: theirs is taken up, if they've one. */
  joins(): void { this.fresh = WAITS.told; this.asked = -Infinity; }

  /** What befalls the round is this game's to say: it leads, and has come as far as anybody. */
  get leads(): boolean { return (this.leading || this.fresh > 0) && this.known <= this.n; }

  /** `what` befalls it before its next step (the leader's alone to say). */
  befalls(what: string, ...how: number[]): void {
    if (!this.leads) return;
    this.befell.push([this.n, what, ...how]);
    this.next = this.befell.length;
    this.round.hears(what, how);
  }

  /** The round has come to where a lap can begin, `stands` how it stands: told by the round itself, after a step. */
  laps(stands: S): void {
    const { lap, ahead } = this;
    if (!lap) return;
    // (a follower's own, held against the leader's of the same step: should they differ, the leader's is taken)
    if (this.leads) this.starts({ id: lap.id, at: this.n, stands });
    else if (ahead[0]?.at === this.n && near(ahead[0].stands, stands)) this.starts(ahead.shift()!);
  }
  private starts(lap: Lap<S>): void {
    this.lap = lap;
    this.befell = this.befell.filter(([at]) => at >= lap.at);
    this.next = this.befell.findIndex(([at]) => at >= this.n);
    if (this.next < 0) this.next = this.befell.length;
    if (this.leads) this.told = { at: -Infinity, k: -1 };
  }
  private takes(lap: Lap<S>, befell: readonly Befell[]): void {
    this.lap = lap;
    this.ahead = [];
    this.befell = [...befell];
    this.next = 0;
    this.n = lap.at;
    this.spare = 0;
    this.round.put(lap.stands);
  }

  /** A frame of it, `dt` s long, `clock` the time of day in ms: how many steps it went, and whether they were run through
   *  unseen, on the way to where the others are. */
  frame(dt: number, party: Party<S>, clock = (): number => performance.now()): { steps: number; unseen: boolean } {
    this.time += dt;
    const { others } = party;
    if (this.fresh > 0) {
      if (!others.length || (this.fresh -= dt) <= 0) {
        this.fresh = 0;
        this.heard = this.time;
        this.leading = !others.length || !this.after(party);
      } else if (this.time - this.asked > WAITS.asks) { this.asked = this.time; party.ask(others); }
    } else if (!others.length) this.leading = true;
    else if (!this.leading) {
      // (the first in line leads as soon as it's in step; the next, once nobody has been heard a while)
      const after = this.after(party);
      if (!this.lost && (after ? this.time - this.heard > WAITS.silent + after * WAITS.each : (this.known - this.n) * STEP < BEHIND * 2)) {
        this.leading = true;
        this.told = { at: -Infinity, k: this.befell.length };
      }
    }
    const going = this.goes(dt, clock);
    if (this.leading && !this.fresh && others.length && this.lap) this.tells(party);
    return going;
  }
  /** How many of the others lead before this game: the room's host first, then each by his id. */
  private after({ self, host, others }: Party<S>): number { return self === host ? 0 : others.filter((id) => id === host || id < self).length; }
  private yields(from: string, { self, host }: Party<S>): boolean { return self !== host && (from === host || from < self); }

  /** The steps of a frame. */
  private goes(dt: number, clock: () => number): { steps: number; unseen: boolean } {
    const behind = (this.known - this.n) * STEP;
    if ((this.leading || this.fresh > 0) && behind <= 0) {
      const steps = this.even(dt);
      this.steps(steps);
      this.known = this.n;
      return { steps, unseen: false };
    }
    // (begun on it, it's run till it's all but there)
    this.running = behind > (this.running ? BEHIND : LOST);
    if (this.running) {
      const from = clock(), was = this.n;
      this.unseen = true;
      while ((this.known - this.n) * STEP > BEHIND && clock() - from < RUNS) for (let k = 0; k < 40 && this.n < this.known; k++) this.step(false);
      this.unseen = false;
      return { steps: this.n - was, unseen: true };
    }
    // (a moment behind where the leader must be by now; a leader new to it goes on to where the last one had come)
    const aim = this.leading ? this.known : this.said.n + (this.time - this.said.at - BEHIND) / STEP, off = (aim - this.n) * STEP;
    const steps = Math.min(this.even(dt * (this.leading ? 1 : Math.min(PACE.most, Math.max(PACE.least, 1 + off * PACE.by)))), this.known - this.n);
    this.steps(steps);
    return { steps, unseen: false };
  }
  /** `dt` in whole steps, the same each frame where the screen's own beat allows it. */
  private even(dt: number): number {
    const whole = dt / STEP, steps = Math.round(whole);
    this.spare += whole - steps;
    const more = this.spare >= 1 ? 1 : this.spare <= -1 && steps > 0 ? -1 : 0;
    this.spare -= more;
    return steps + more;
  }
  private steps(count: number): void { for (let k = 1; k <= count; k++) this.step(k === count); }
  private step(last: boolean): void {
    // (a lap the leader began here that isn't this game's own: it goes on from the leader's)
    if (this.ahead.length && this.ahead[0].at <= this.n) {
      const lap = this.ahead.shift()!, rest = this.ahead, befell = this.befell.filter(([at]) => at >= lap.at);
      this.takes(lap, befell);
      this.ahead = rest;
    }
    for (; this.next < this.befell.length && this.befell[this.next][0] <= this.n; this.next++) {
      const [, what, ...how] = this.befell[this.next];
      this.round.hears(what, how);
    }
    this.n++;
    this.round.tick(last, this.n * STEP);
  }

  // --- what's said and heard ------------------------------------------------------------------------------------------

  private tells(party: Party<S>): void {
    const { lap, befell, told } = this, k = befell.length;
    if (told.k === k && this.time - told.at < TELLS) return;
    const said: RoundSaid<S> = { id: lap!.id, n: this.n, k };
    if (told.k < 0) said.lap = lap!;
    if (k > Math.max(0, told.k)) said.i = befell.slice(Math.max(0, told.k));
    this.told = { at: this.time, k };
    party.say(said, party.others);
  }

  /** Asked for it all by `who`. */
  asks(who: string, party: Party<S>): void {
    if (this.fresh || !this.lap) return;
    const { lap, befell } = this;
    party.say({ id: lap.id, n: this.known, k: befell.length, i: befell, lap, whole: true }, [who]);
  }

  /** What another of the party said of it. */
  hear(said: RoundSaid<S>, from: string, party: Party<S>): void {
    if (said.whole && said.lap) {
      // (only by whoever asked, and has nothing of it)
      if (!this.fresh && !this.lost) return;
      this.takes(said.lap, said.i ?? []);
      this.known = said.n;
      this.said = { n: said.n, at: this.time };
      this.fresh = 0;
      this.leading = this.lost = false;
      this.heard = this.time;
      return;
    }
    if (this.fresh || !this.lap) return;
    const same = said.id === this.lap.id, off = (said.n - this.known) * STEP;
    // (word from long before is of a game that stood still a while: it finds that out itself)
    if (same && off < -LOST) return;
    if (this.leading) {
      if (this.yields(from, party)) {
        this.leading = false;
        this.known = Math.max(this.known, this.n);
      } else if (!same) return;
      else if (off > LOST) { this.joins(); return; }
      else if (this.known <= this.n) return;
    }
    this.heard = this.time;
    if (!same || this.lost) { this.wants(from, party); return; }
    if (said.lap && said.lap.at > this.latest.at) this.ahead.push(said.lap);
    // (one missed, or one that came too late: it's all asked for afresh)
    const { at } = this.latest, have = this.befell.filter(([n]) => n >= at).length + (said.i?.length ?? 0);
    if (have !== said.k || said.i?.some(([n]) => n < this.n)) { this.wants(from, party); return; }
    if (said.i) this.befell.push(...said.i);
    this.known = Math.max(this.known, said.n);
    this.said = { n: said.n, at: this.time };
  }
  /** the last lap that's been begun, here or ahead of here */
  private get latest(): Lap<S> { return this.ahead.at(-1) ?? this.lap!; }
  private wants(of: string, party: Party<S>): void {
    this.lost = true;
    if (this.time - this.asked < WAITS.asks) return;
    this.asked = this.time;
    party.ask([of]);
  }
}

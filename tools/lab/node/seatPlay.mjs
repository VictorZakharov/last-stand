// What the player in a seat of `lab seats` does, as his page would send it (src/net/session.ts's `send` and
// `updateSession`, src/net/versus.ts): where he is 20 times a second to whoever hears it, his casts and numbers, a
// hero's blows and his choice after a wave, a mob player's foe asked for and steered, a duel's hits and falls.
import { hearersOf } from '../../../src/net/villageReports.ts';

/** the game's reports a second (COOP.sendRate; a foe's steering goes as often, `CONTROL.every`) */
export const REPORT_MS = 50;
export const REPORTS = 1000 / REPORT_MS;
/** the phases a snapshot's run says by number (src/net/sync.ts `PHASES`), and where its run says what */
const PHASE = { fighting: 1, cleared: 2 };
const RUN = { wave: 0, phase: 1, waveTime: 3 };
/** how far a player runs before he turns back (radians of his ring), how fast (radians a second), and the ring (m) */
const SWING = 1.6;
const PACE = 0.8;
const RING = 6;
const VILLAGE_RING = 20;
/** in reports: a hero's blow, a cast, his numbers, a duel's hits, a mob player's ask for a foe */
const EVERY = { blow: 4, cast: 10, numbers: 20, hits: 7, ask: 20 };
/** blows of a wave held long enough: enough at once, each enough for a foe of these waves, to end it */
const FINISH = { foes: 6, damage: 3000 };
const TICKLE = 5;
/** how long a fallen side of a duel fought first (ms) */
const ROUND_MS = 4000;

const round = (value) => Math.round(value * 100) / 100;

export class Play {
  blows = 0;
  held = null;
  asked = -Infinity;
  chosen = 0;
  roundAt = Infinity;
  round = 0;

  /**
   * `plan`: `kind` 'hero', 'mob', 'fighter' or 'villager'; `key`, `fs` and `party` (its players' ids) the group's, or
   * for a fight a player's own game runs `leader`, his id; `slot` his place; `hold` how long a wave is fought before
   * it's ended (s), `last` the wave banked, `mobReports` how often a mob player says where his unseen hero is (a
   * second). A villager has `partners`, the others in the village and those away.
   */
  constructor(seat, plan) {
    this.seat = seat;
    this.plan = plan;
    // (each on a clock of his own, begun apart, as pages are)
    this.phase = seat.roll() * 7;
    this.turn = Math.floor(seat.roll() * REPORTS);
    seat.hear = (message) => this.hear(message);
  }

  /** To the fight and to the group, as the game's `send` splits it. */
  toGroup(ch, d) {
    const { key, fs, party } = this.plan;
    if (fs) this.seat.send(ch, d, fs);
    this.seat.fight?.hear(ch, d, this.seat.id);
    const others = party.filter((id) => id !== this.seat.id);
    if (others.length) this.seat.send(ch, { expedition: key, packet: d }, others);
  }

  /** To whoever runs the fight alone. */
  toFight(ch, d) {
    const { key, fs, leader } = this.plan;
    if (fs) this.seat.send(ch, d, fs);
    else if (this.seat.fight) this.seat.fight.hear(ch, d, leader);
    else this.seat.send(ch, { expedition: key, packet: d }, [leader]);
  }

  hear({ ch, d, from, ...relayed }) {
    this.seat.notice?.({ ch, d, from, ...relayed });
    const packet = d?.packet ?? d;
    if (packet?.t === 'vsy' && packet.by === this.seat.id) this.held = packet.id;
    else if (packet?.t === 'vsx' && packet.id === this.held) this.held = null;
    else if (packet?.t === 'dfight') {
      this.round = packet.n;
      this.roundAt = performance.now();
    }
  }

  /** The world as the seat last heard it. */
  world() {
    if (!this.seat.worldText) return null;
    const { d } = JSON.parse(this.seat.worldText);
    return (d.packet ?? d).s;
  }

  /** Where he is: along a ring, turning back every other second, so there are reversals to follow. */
  place() {
    const now = performance.now() / 1000 + this.phase;
    const ring = this.plan.kind === 'villager' ? VILLAGE_RING : RING;
    const lap = (now * PACE) % (2 * SWING);
    const back = lap > SWING;
    const angle = this.phase + (back ? 2 * SWING - lap : lap);
    const speed = (back ? -PACE : PACE) * ring;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    return {
      x: round(sin * ring), z: round(cos * ring), vx: round(cos * speed), vz: round(-sin * speed),
      f: round(angle % 6), ax: round(sin * 9), az: round(cos * 9),
    };
  }

  /** His state, as his page reports it. */
  state() {
    return this.seat.numbered({
      t: Math.round(performance.now() * 10) / 10, ...this.place(), run: this.plan.kind === 'villager' ? 0 : 1,
      e: 0.93, l: 412.5, av: 3, rm: 0, sw: 0, sh: 0, sf: 0, sb: 0, sa: 0,
      ...(this.plan.kind === 'fighter' ? { duelLife: 0.8 } : {}),
    });
  }

  /** What he sends this twentieth of a second. */
  report() {
    this.turn++;
    const { kind } = this.plan;
    if (kind === 'villager') this.villager();
    else if (kind === 'fighter') this.fighter();
    else {
      const every = kind === 'mob' ? REPORTS / this.plan.mobReports : 1;
      if (this.turn % every === 0) this.toGroup('pl', this.state());
      if (kind === 'hero') this.hero();
      else this.mob();
    }
  }

  villager() {
    const state = this.state();
    const hears = hearersOf(this.turn, state.x, state.z, this.plan.partners);
    if (hears.length) this.seat.send('pl', state, hears.map(({ id }) => id));
    if (this.turn % EVERY.numbers === 0) this.seat.send('st', this.numbers());
  }

  numbers() {
    const seconds = Math.round(performance.now() / 1000);
    return { n: [this.blows * 40, 210, 95, 60, this.blows, 0, 0, seconds], p: 104 };
  }

  cast() {
    const { x, z } = this.place();
    return { t: Math.round(performance.now()), a: [{ t: 'fire', s: 'frostbolt', x, z, px: x, pz: z, f: 1.23 }] };
  }

  hero() {
    if (this.turn % EVERY.numbers === 0) this.seat.send('st', this.numbers());
    if (this.turn % EVERY.cast === 0) this.toGroup('ev', this.cast());
    if (this.turn % EVERY.blow) return;
    const world = this.world();
    if (!world || this.gone) return;
    const [wave, phase, waveTime] = [world.r[RUN.wave], world.r[RUN.phase], world.r[RUN.waveTime]];
    if (phase === PHASE.cleared && wave > this.chosen) {
      this.chosen = wave;
      this.gone = wave >= this.plan.last;
      this.toFight('ctl', { t: this.gone ? 'bank' : 'vote' });
      return;
    }
    if (phase !== PHASE.fighting || !world.e.length) return;
    const finish = waveTime > this.plan.hold;
    const foes = world.e.slice(0, finish ? FINISH.foes : 1);
    this.toFight('dmg', foes.map(([id]) => [++this.blows, id, finish ? FINISH.damage : TICKLE, 0, 0]));
  }

  mob() {
    const { key } = this.plan;
    if (this.held === null) {
      if (this.turn - this.asked < EVERY.ask) return;
      const foes = this.world()?.e ?? [];
      if (!foes.length) return;
      this.asked = this.turn;
      this.toFight('ctl', { t: 'vs?', k: key, id: foes[Math.floor(this.seat.roll() * foes.length)][0] });
      return;
    }
    const angle = performance.now() / 900 + this.phase;
    this.toFight('ctl', {
      t: 'vsc', k: key, id: this.held, mx: round(Math.sin(angle)), mz: round(Math.cos(angle)), ax: 0.4, az: 1.2,
      m: this.turn % EVERY.ask === 0 ? 0 : -1,
    });
    // (a foe felled is let go by the snapshots alone)
    if (this.turn % EVERY.ask === 0 && !this.world().e.some(([id]) => id === this.held)) this.held = null;
  }

  /** A duel's fighter: heard by the whole room, as a run of the room's own is. */
  fighter() {
    const { rivals, side } = this.plan;
    this.seat.send('pl', this.state());
    if (this.turn % EVERY.numbers === 0) this.seat.send('st', this.numbers());
    if (this.turn % EVERY.cast === 0) this.seat.send('ev', this.cast());
    if (this.turn % EVERY.hits === 0) {
      const hit = { t: 'pvp', n: ++this.blows, rows: [[this.blows, 14.5, 0, 0]] };
      this.seat.send('ctl', hit, rivals[this.blows % rivals.length]);
    }
    // (the sides fall in turn, so that every round is fought)
    if (performance.now() - this.roundAt > ROUND_MS && this.round % 2 === side) {
      this.roundAt = Infinity;
      this.seat.send('ev', { t: Math.round(performance.now()), a: [{ t: 'died' }] });
    }
  }
}

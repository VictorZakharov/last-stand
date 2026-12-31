// What the player in a seat of `lab seats` does, as his page would send it (src/net/session.ts's `send` and
// `updateSession`, src/net/versus.ts): where he is 20 times a second to whoever hears it, his casts and numbers, a
// hero's blows and his choice after a wave, a mob player's foe asked for and steered, a duel's hits and falls.
import { clock, rollsOf } from './seat.mjs';
import { UnseenReports } from '../../../src/net/unseenReports.ts';
import { COMBAT_HZ } from '../../../src/net/timeline.ts';
import { hearersOf } from '../../../src/net/villageReports.ts';

/** the game's reports a second (COOP.sendRate; a foe's steering goes as often, `CONTROL.every`) */
export const REPORT_MS = 50;
/** State reports sent by one seat per second. */
export const REPORTS = 1000 / REPORT_MS;
/** the phases a snapshot's run says by number (src/net/sync.ts `PHASES`), and where its run says what */
const PHASE = { fighting: 1, cleared: 2 };
const SAID = { wave: 0, phase: 1, waveTime: 3 };
/** how far a player runs before he turns back (m), how fast (m/s), and the ring he runs along (m) */
const RUN = 9.6;
const SPEED = 4.8;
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

/** Where a player is: along a ring, turning back every other second, so there are reversals to follow. `phase` is
 *  his own place on it (radians) and in time (s), so pages of one clock begin apart. */
function placeOf(kind, phase) {
  const now = clock() / 1000 + phase;
  const ring = kind === 'villager' ? VILLAGE_RING : RING;
  const lap = (now * SPEED) % (2 * RUN);
  const back = lap > RUN;
  const angle = phase + (back ? 2 * RUN - lap : lap) / ring;
  const speed = back ? -SPEED : SPEED;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  return {
    x: round(sin * ring), z: round(cos * ring), vx: round(cos * speed), vz: round(-sin * speed),
    f: round(angle % 6), ax: round(sin * 9), az: round(cos * 9),
  };
}

/** A player's phase, from his id: every process knows where every player is. */
export const phaseOf = (id) => rollsOf(id)() * 7;

/** Produce a simulated player’s actions and reports for the relay. */
export class Play {
  blows = 0;
  held = null;
  asked = -Infinity;
  chosen = 0;
  roundAt = Infinity;
  round = 0;
  unseen = new UnseenReports();

  /**
   * `plan`: `kind` 'hero', 'mob', 'fighter' or 'villager'; `key`, `fs` and `party` (its players' ids) the group's, or
   * for a fight a player's own game runs `leader`, his id; `slot` his place; `hold` how long a wave is fought before
   * it's ended (s), `last` the wave banked. A villager has `partners`, the others in the village and those away.
   */
  constructor(seat, plan) {
    this.seat = seat;
    this.plan = plan;
    this.phase = phaseOf(seat.id);
    this.turn = Math.floor(seat.roll() * REPORTS);
    seat.hear = (message) => this.hear(message);
  }

  /** To the fight and to the group, as the game's `send` splits it. */
  toGroup(ch, d) {
    const { key, fs, party } = this.plan;
    const others = party.filter((id) => id !== this.seat.id);
    const shared = fs && others.length && this.seat.targets.groups;
    if (fs && !shared) this.seat.send(ch, d, fs);
    this.seat.fight?.hear(ch, d, this.seat.id);
    if (others.length) this.seat.send(ch, { expedition: key, packet: d }, others, shared ? fs : undefined);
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

  place() { return placeOf(this.plan.kind, this.phase); }

  /** His state, as his page reports it. */
  state() {
    return {
      t: Math.round(performance.now() * 10) / 10, ...this.place(), run: this.plan.kind === 'villager' ? 0 : 1,
      e: 0.93, l: 412.5, av: 3, rm: 0, sw: 0, sh: 0, sf: 0, sb: 0, sa: 0,
      ...(this.plan.kind === 'fighter' ? { duelLife: 0.8 } : {}),
    };
  }

  /** What he sends this twentieth of a second. */
  report() {
    this.turn++;
    const { kind } = this.plan;
    if (kind === 'villager') this.villager();
    else if (kind === 'fighter') this.fighter();
    else {
      const state = this.state();
      if (kind !== 'hero' && this.unseen.due(state, performance.now())) this.toGroup('pl', this.seat.numbered(state));
      if (kind === 'hero') this.hero();
      else this.mob();
    }
  }

  /** Active fighters send their poses separately from the 20 Hz combat script. */
  move() {
    const state = this.seat.numbered({ ...this.state(), hz: COMBAT_HZ });
    if (this.plan.kind === 'fighter') this.seat.send('pl', state);
    else this.toGroup('pl', state);
  }

  villager() {
    const state = this.state();
    const partners = this.plan.partners.map((partner) => ({ ...partner, ...placeOf('villager', partner.phase) }));
    const hears = hearersOf(this.turn, state.x, state.z, partners).map(({ id }) => id);
    if (hears.length) this.seat.send('pl', this.seat.numbered(state, hears), hears);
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
    const [wave, phase, waveTime] = [world.r[SAID.wave], world.r[SAID.phase], world.r[SAID.waveTime]];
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

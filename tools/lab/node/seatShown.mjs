// How a seat of `lab seats` would show its partners and its foes: their reports played out by the game's own timeline
// (src/net/timeline.ts), a frame at a time, and each correction counted: a copy carried on past the last report and
// then moved onto the next one's way, as a late report has it.
import { Smoother, Timeline, Track } from '../../../src/net/timeline.ts';

/** the game's reports a second (COOP.sendRate) */
const SPACING = 1000 / 20;
/** a correction smaller than this isn't seen (m) */
const SEEN = 0.02;

/** One thing shown: its reports, and where it's drawn. */
class Copy {
  track = new Track();
  smoother = new Smoother();
  pose = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
  out = { x: 0, z: 0, vx: 0, vz: 0, f: 0 };
  drawn = false;
}

/** Track the positions a seat would display for the other actors. */
export class Shown {
  /** by partner: his clock and his copy */
  partners = new Map();
  worldClock = new Timeline(SPACING);
  foes = new Map();
  corrections = { partners: [], foes: [] };
  /** seconds of copies shown: what the corrections are a rate of */
  seconds = { partners: 0, foes: 0 };
  last = performance.now();

  /** `drawn`: the partners whose heroes his screen shows (a mob player's hero is out of the run, unseen). */
  constructor(drawn) { this.drawn = new Set(drawn); }

  /** A message as it reached the player. */
  hear(text) {
    const { ch, d, from } = JSON.parse(text);
    const now = performance.now();
    if (ch === 'pl') {
      if (this.drawn.has(from)) this.partner(from, d.packet ?? d, now);
    } else this.world((d.packet ?? d), now);
  }

  partner(from, state, now) {
    let partner = this.partners.get(from);
    if (!partner) {
      partner = { clock: new Timeline(SPACING), copy: new Copy() };
      this.partners.set(from, partner);
    }
    partner.clock.heard(state.t, now);
    if (state.run) partner.clock.closeUp(state.t, state.hz);
    else partner.clock.placed(state.t);
    partner.copy.track.add(state.t, state);
  }

  world({ t, s, hz }, now) {
    this.worldClock.world(t, hz, now);
    const standing = new Set();
    for (const [id, x, z, f] of s.e) {
      standing.add(id);
      let copy = this.foes.get(id);
      if (!copy) {
        copy = new Copy();
        this.foes.set(id, copy);
      }
      copy.track.add(t, { x, z, vx: 0, vz: 0, f }, undefined, false);
    }
    for (const id of this.foes.keys()) if (!standing.has(id)) this.foes.delete(id);
  }

  /** A frame drawn. */
  frame() {
    const now = performance.now();
    const dt = (now - this.last) / 1000;
    this.last = now;
    for (const { clock, copy } of this.partners.values()) this.draw('partners', copy, clock.advance(now), dt);
    if (!this.worldClock.started) return;
    const time = this.worldClock.advance(now);
    for (const copy of this.foes.values()) this.draw('foes', copy, time, dt);
  }

  draw(kind, copy, time, dt) {
    if (!copy.track.at(time, copy.pose)) return;
    const { offX, offZ } = copy.smoother;
    copy.smoother.follow(copy.pose, copy.track, dt, copy.out);
    this.seconds[kind] += dt;
    // (eased away by itself each frame: what it grew by is what a report moved the copy)
    const moved = Math.hypot(copy.smoother.offX, copy.smoother.offZ) - Math.hypot(offX, offZ);
    if (moved > SEEN) this.corrections[kind].push(moved);
  }

  /** The corrections of each kind so far: their sizes (m) and the seconds of copies they came in. */
  read() {
    return { corrections: this.corrections, seconds: this.seconds };
  }

  begin() {
    this.corrections = { partners: [], foes: [] };
    this.seconds = { partners: 0, foes: 0 };
  }
}

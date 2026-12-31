// One seat of `lab seats`: a player's socket to the real relay over a link of its own delay, and what came through it.
// Only what a count needs is read of a partner's report (64 seats hear some 80,000 of them a second between them); the
// rest is parsed and handed to whoever plays the seat (seatPlay.mjs).
import { createRequire } from 'node:module';
import { mulberry } from '../../../src/util.ts';
import { RelayTargets } from '../../../src/net/relayTargets.ts';
import { WorldStreams } from '../../../src/net/worldDelta.ts';

const { WebSocket } = createRequire(new URL('../../../server/relay/package.json', import.meta.url))('ws');

/** the protocol's app id the game's rooms are kept under (src/net/transport.ts `APP`) */
const APP = 'last-stand-coop-1';
/** Browser origin presented to the relay by the simulated seat. */
export const ORIGIN = 'http://localhost:5199';
/** how long a socket has to be let in (ms) */
const OPEN_MS = 10_000;
/** a histogram's last bucket (ms) */
const SLOWEST = 2000;
/** more reports than are ever between two seats at once (2 s of them) */
const ON_THEIR_WAY = 40;
/** the run's turns a seat counts as it hears them */
const TURNS = ['clear', 'next', 'over'];

/** One clock for every process of this machine (ms). */
export const clock = () => performance.timeOrigin + performance.now();

/** A random source of a seat's own, the same every time: from its name alone. */
export function rollsOf(id) {
  let seed = 7;
  for (const letter of id) seed = (seed * 31 + letter.charCodeAt(0)) >>> 0;
  return mulberry(seed);
}

const numberAfter = (text, key, from) => {
  const at = text.indexOf(key, from);
  return at < 0 ? NaN : parseFloat(text.slice(at + key.length, at + key.length + 20));
};

/** What a seat counted since `begin`. */
class Counts {
  /** his own reports that went to some alone: the number of each, and to whom */
  toSome = [];

  begin() {
    this.at = clock();
    this.up = { messages: 0, bytes: 0 };
    this.down = { messages: 0, bytes: 0 };
    /** by sender: the first, the last and how many of its numbered reports came */
    this.reports = new Map();
    // (those still on their way as the measure begins are counted by whoever hears them)
    this.toSome = this.toSome.slice(-ON_THEIR_WAY);
    /** how long each report was between the two sockets, in buckets of a millisecond */
    this.transit = new Uint32Array(SLOWEST + 1);
    this.worlds = 0;
    this.worldGap = 0;
    this.worldAt = 0;
    /** the time his own game spent on the fight, where it runs one */
    this.fightMs = 0;
  }

  report(from, number, sentAt) {
    const now = clock();
    this.transit[Math.min(SLOWEST, Math.max(0, Math.round(now - sentAt)))]++;
    const heard = this.reports.get(from);
    if (!heard) this.reports.set(from, { first: number, last: number, count: 1 });
    else {
      heard.last = number;
      heard.count++;
    }
  }

  world() {
    const now = clock();
    if (this.worldAt) this.worldGap = Math.max(this.worldGap, now - this.worldAt);
    this.worldAt = now;
    this.worlds++;
  }
}

/** Messages held for a link's delay, let through in their order. */
class Delay {
  constructor({ half, jitter }, roll, pass) {
    this.half = half;
    this.jitter = jitter;
    this.roll = roll;
    this.pass = pass;
    this.waiting = [];
    this.last = 0;
  }

  push(message) {
    const due = performance.now() + this.half + this.roll() * this.jitter;
    // (a socket's messages keep their order: one held up holds up those behind it)
    this.last = Math.max(this.last, due);
    this.waiting.push({ due: this.last, message });
  }

  turn() {
    const now = performance.now();
    let count = 0;
    while (count < this.waiting.length && this.waiting[count].due <= now) count++;
    for (const { message } of this.waiting.splice(0, count)) this.pass(message);
  }
}

/**
 * A player's seat in room `code` of the relay at `port`. `link` is its way to the relay: `half` a round trip and up to
 * `jitter` ms more, each way. `drop` loses that share of what it hears (the canary).
 */
export class Seat {
  counts = new Counts();
  /** heard by whoever plays it: a parsed message, and one partner's report or world as it reaches the player */
  hear = () => {};
  shown = null;
  /** the fight this player's own game runs, where no server does */
  fight = null;
  /** the latest world's text, parsed as it's asked for */
  worldText = '';
  number = 0;
  /** the run's turns as heard since its fight began */
  turns = {};
  closed = false;

  constructor({ id, port, code, link, drop = 0 }) {
    Object.assign(this, { id, port, code, drop, roll: rollsOf(id) });
    this.out = new Delay(link, this.roll, (message) => this.put(message));
    this.in = new Delay(link, this.roll, (message) => this.shown?.(message));
    this.counts.begin();
  }

  /** Let into the room, the room's host opening it for `max`. Fails with the relay's own reason. */
  open({ host = false, max = 0 } = {}) {
    const query = new URLSearchParams({ id: this.id });
    if (host) {
      query.set('host', '1');
      query.set('max', String(max));
    }
    const url = `ws://127.0.0.1:${this.port}/room/${APP}/${this.code}?${query}`;
    const socket = new WebSocket(url + '&world=1', { headers: { Origin: ORIGIN } });
    const streams = new WorldStreams();
    this.socket = socket;
    const targets = this.targets = new RelayTargets();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${this.id} was never let in`)), OPEN_MS);
      const settle = (done, value) => {
        clearTimeout(timer);
        done(value);
      };
      socket.on('error', (error) => settle(reject, error));
      socket.on('message', (raw, binary) => {
        if (binary) {
          if (socket !== this.socket) return;
          const packet = streams.read(raw);
          if (!packet?.d.s) throw Error('an unreadable dedicated world reached a seat');
          this.got(JSON.stringify(packet), raw.length);
          return;
        }
        const text = raw.toString();
        if (text.startsWith('{"t":"hi"')) {
          const hi = JSON.parse(text);
          targets.version = hi.v ?? 0;
          settle(resolve, hi);
        } else if (text.startsWith('{"t":"savedTo"')) {
          targets.saved(JSON.parse(text).n);
          return;
        } else if (text.startsWith('{"t":"denied"')) settle(reject, new Error(JSON.parse(text).why));
        if (socket === this.socket) this.got(text, raw.length);
      });
    });
  }

  got(text, bytes) {
    this.counts.down.messages++;
    this.counts.down.bytes += bytes;
    if (this.drop && this.roll() < this.drop) return;
    if (text.startsWith('{"ch":"pl"')) {
      const at = text.indexOf('"q":');
      const from = text.slice(text.lastIndexOf('"from":"') + 8, -2);
      this.counts.report(from, numberAfter(text, '"q":', at), numberAfter(text, '"sent":', at));
      if (this.shown) this.in.push(text);
      if (this.fight) this.toFight(text);
      return;
    }
    if (text.startsWith('{"ch":"w"')) {
      if (text.includes('"s":{')) {
        if (!this.worldText) this.notice?.({ t: 'world' });
        this.worldText = text;
        this.counts.world();
        if (this.shown) this.in.push(text);
      }
      if (text.includes('"x":[')) this.events(JSON.parse(text));
      return;
    }
    if (this.fight && text.startsWith('{"ch"')) this.toFight(text);
    // (partners' casts and numbers only go past: nothing here plays them)
    const passing = text.startsWith('{"ch":"ev"') || text.startsWith('{"ch":"st"');
    if (!passing) this.hear(JSON.parse(text));
  }

  /** The fight's events: its run's turns counted, and heard by whoever plays the seat. */
  events(message) {
    for (const { k } of (message.d.packet ?? message.d).x) {
      if (TURNS.includes(k)) this.turns[k] = (this.turns[k] ?? 0) + 1;
    }
    this.hear(message);
  }

  toFight(text) {
    const { ch, d, from } = JSON.parse(text);
    this.fight.hear(ch, d?.packet ?? d, from);
  }

  /** A message sent, as the game's own link frames it. A report is numbered, and stamped as it leaves. */
  send(ch, d, to, referee) {
    this.out.push({ ch, d, to, referee });
  }

  /** A state report's number and the place of its stamp, first among its fields. `to` where it goes to some alone. */
  numbered(state, to) {
    if (to) this.counts.toSome.push([this.number, to]);
    return { q: this.number++, sent: 0, ...state };
  }

  /** A fight to come: nothing of the last one's world or turns kept. */
  fresh() {
    this.worldText = '';
    this.turns = {};
  }

  put({ ch, d, to, referee }) {
    if (this.socket.readyState !== WebSocket.OPEN) return;
    const message = this.targets.packet(ch, d, to);
    if (referee) message.referee = referee;
    const text = JSON.stringify(message).replace('"sent":0,', () => `"sent":${clock().toFixed(1)},`);
    this.counts.up.messages++;
    this.counts.up.bytes += text.length;
    this.socket.send(text);
  }

  /** A word to the relay itself, or to the room's host's game's own, at once. */
  tell(message) { this.socket.send(JSON.stringify(message)); }

  /** What the link lets through by now. */
  turn() {
    this.out.turn();
    this.in.turn();
  }

  /** Reads nothing for a while, as a page that hangs. */
  pause(on) {
    if (on) this.socket.pause();
    else this.socket.resume();
  }

  /** The connection lost, with no word said. */
  drops() { this.socket.terminate(); }

  /** The room left on purpose. */
  leave() {
    this.closed = true;
    this.socket.close(1000, 'left');
  }
}

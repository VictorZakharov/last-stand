// A Patch room for lab patch: the emitted handlers with the SDK's part in memory, every call into them timed. The
// players' packets are made outside the timed calls, as their pages would make them.
import assert from 'node:assert/strict';
import { aiSpecs } from '../../../server/patch/aiSpecs.ts';
import { FIGHTS } from '../../../server/patch/frames.ts';

export const TICK_RATE = 30;
/** a page's reports a second (COOP.sendRate), sent on two ticks of three */
const REPORTS_ON = 3;
/** what one streamed packet may hold; a longer one goes on the reliable channel, as server/patch/link.ts sends it */
const STREAM_BYTES = 1024;
const encoder = new TextEncoder();

/** The process's CPU so far (ms), its helper threads (garbage collection, compiling) counted in. */
const cpu = () => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
};

/**
 * The room at work. `groups` fight side by side, each `{ biome, seed, wave, heroes, mobs, ai }`: their numbers of
 * players and of AI heroes.
 * `active` players move, strike and steer the foes they possess; the others only stand and listen.
 */
export class PatchLoad {
  constructor(server, groups, { active = false, memory = {} } = {}) {
    this.server = server;
    this.active = active;
    this.now = 0;
    this.spent = 0;
    this.ticks = [];
    this.cpus = [];
    this.sends = { count: 0, bytes: 0, largest: 0 };
    this.groups = groups.map((plan, index) => new LoadGroup(plan, index));
    const players = this.groups.flatMap((group) => group.players);
    this.greeted = new Set();
    this.room = {
      code: 'trial', host: players[0].id, players: [], memory, now: () => this.now,
      send: (packet, options) => this.sent(packet, options?.to),
      stream: () => {},
    };
    this.players = players;
    // (the SDK's clocks stand still inside a handler)
    const epoch = Date.now();
    performance.now = () => this.now;
    Date.now = () => epoch + Math.floor(this.now);
  }

  /** A call into the handlers, its time added to the tick's. */
  timed(call) {
    const began = process.hrtime.bigint();
    const result = call();
    this.spent += Number(process.hrtime.bigint() - began) / 1e6;
    return result;
  }

  sent(packet, to) {
    const bytes = Buffer.byteLength(JSON.stringify(packet));
    this.sends.count++;
    this.sends.bytes += bytes;
    this.sends.largest = Math.max(this.sends.largest, bytes);
    if (packet.ch === 'hello') this.greeted.add(to);
    else this.groups[packet.by ?? 0].hear(packet, to);
  }

  /** Everyone in, one after another; how long the handlers took. */
  join() {
    for (const player of this.players) {
      this.room.players.push(player);
      this.timed(() => this.server.join(this.room, player));
    }
    assert.equal(this.greeted.size, this.players.length, 'the room greeted every player');
    return this.take();
  }

  say(player, packet) { this.timed(() => this.server.message(this.room, player, [packet])); }

  /** The groups sent out by the room's host, each player's page ready at once. */
  start() {
    for (const group of this.groups) {
      const packet = { ch: 'ctl', data: group.command(), to: group.fs };
      this.say(this.players.at(-1), packet);
      assert.ok(!this.save(group), 'a guest started a fight');
      this.say(this.players[0], packet);
      assert.ok(this.save(group), 'the room took the start');
      for (const player of group.players) this.say(player, { ch: 'ctl', data: { t: 'inrun' }, to: group.fs });
    }
    return this.take();
  }

  save(group) { return this.room.memory.fights?.[group.fs]; }

  /** One tick of the room with what its players send meanwhile; the handlers' time in it. */
  async tick() {
    this.now += 1000 / TICK_RATE;
    if (this.active && this.ticks.length % REPORTS_ON) {
      for (const group of this.groups) if (group.ready) this.report(group);
    }
    const began = process.hrtime.bigint();
    await this.server.tick(this.room);
    this.spent += Number(process.hrtime.bigint() - began) / 1e6;
    this.ticks.push(this.take());
    this.cpus.push(cpu());
    return this.ticks.at(-1);
  }

  take() {
    const { spent } = this;
    this.spent = 0;
    return spent;
  }

  report(group) {
    for (const [player, packets] of group.packets(this.ticks.length)) {
      const fast = packets.filter((packet) => packet.ch === 'pl' || packet.data.t === 'vsc');
      const slow = packets.filter((packet) => !fast.includes(packet));
      const bytes = encoder.encode(JSON.stringify(fast));
      if (bytes.length <= STREAM_BYTES) this.timed(() => this.server.stream(this.room, player, bytes));
      else slow.push(...fast);
      if (slow.length) this.timed(() => this.server.message(this.room, player, slow));
    }
  }

  /** The most the handlers took in any second from tick `from` on and in one tick, and the most CPU the whole process
   *  used in a second (its helper threads, and the packets this harness makes and checks, counted in). */
  busiest(from = 0) {
    let second = 0, process = 0;
    for (let end = from + TICK_RATE; end <= this.ticks.length; end++) {
      second = Math.max(second, this.ticks.slice(end - TICK_RATE, end).reduce((sum, ms) => sum + ms, 0));
      if (end > TICK_RATE) process = Math.max(process, this.cpus[end - 1] - this.cpus[end - 1 - TICK_RATE]);
    }
    return { second, process, tick: Math.max(0, ...this.ticks.slice(from)) };
  }
}

/** One group of the room's, on a fight server of its own. */
class LoadGroup {
  constructor({ biome, seed, wave, heroes, mobs, ai = 0 }, index) {
    Object.assign(this, { biome, seed, wave, heroes, ai });
    this.fs = FIGHTS[index];
    this.key = 'trial-' + index;
    // (ids as long as a signed-in player's)
    this.players = Array.from({ length: heroes + mobs }, (_, i) => ({ id: `${this.key}-player-${String(i).padStart(20, '0')}` }));
    this.partners = new Map(this.players.map(({ id }) => [id, this.players.map((p) => p.id).filter((other) => other !== id)]));
    this.ready = false;
    this.notices = [];
    this.worlds = [];
    /** what the server's AI heroes did, as it told it */
    this.aiWords = [];
    this.most = 0;
    this.held = new Map();
    this.blows = 0;
  }

  command() {
    const [heroes, mobs] = [this.players.slice(0, this.heroes), this.players.slice(this.heroes)];
    return {
      t: 'fight', seed: this.seed, biome: this.biome, wave: this.wave,
      party: heroes.map(({ id }, slot) => [id, slot, slot % 2 ? 'ranger' : 'mage']),
      versus: mobs.length ? { key: this.key, mobs: mobs.map(({ id }) => [id, id.slice(-16)]) } : undefined,
      ...(this.ai ? { ai: aiSpecs(this.ai, this.wave, 'expert', this.seed), aiLevel: 'expert' } : {}),
    };
  }

  /** What the group's first player hears (all hear the same): the rest are only checked to be its own. */
  hear({ ch, data }, to) {
    if (to !== undefined && to !== this.players[0].id) {
      assert.ok(this.partners.has(to), 'a group heard the other\'s fight');
      if (data.t !== 'vsy') return;
    }
    if (ch === 'w' && data.s) {
      this.worlds.push(data.s);
      this.most = Math.max(this.most, data.s.e.length);
    } else if (ch === 'ctl') {
      if (data.t === 'aip' || data.t === 'aie') this.aiWords.push(data);
      else if (data.t === 'vsy') this.held.set(data.by, data.id);
      else if (data.t === 'vsx') for (const [id, foe] of this.held) if (foe === data.id) this.held.delete(id);
      if (!data.t.startsWith('fight-')) return;
      this.notices.push(data.t);
      this.ready = data.t !== 'fight-recovering';
    }
  }

  /** What each of its players sends at `tick`: where he is, to the fight and to his partners; a hero's blows; a mob
   *  player's hold on a foe, and his steering of it. */
  packets(tick) {
    const foes = this.worlds.at(-1)?.e ?? [];
    return this.players.map((player, i) => {
      const angle = tick / 40 + i;
      const state = {
        t: Math.round(tick * 1000 / TICK_RATE), x: round(Math.sin(angle) * 6), z: round(Math.cos(angle) * 6), vx: 0.4,
        vz: 1.2, f: round(angle % 6), ax: 1, az: 0, run: 1, e: 0.9, l: 100, av: 1, rm: 0, sw: 0, sh: 0, sf: 0, sb: 0, sa: 0,
      };
      const packets = [
        { ch: 'pl', data: state, to: this.fs },
        { ch: 'pl', data: { expedition: this.key, packet: state }, to: this.partners.get(player.id) },
      ];
      const foe = foes[(i * 7 + tick) % Math.max(1, foes.length)]?.[0];
      if (i < this.heroes) {
        if (tick % 5 === i && foe) packets.push({ ch: 'dmg', data: [[++this.blows, foe, 0.5, 0, 0]], to: this.fs });
      } else if (this.held.has(player.id)) {
        const steer = { t: 'vsc', k: this.key, id: this.held.get(player.id), mx: round(Math.sin(angle)), mz: round(Math.cos(angle)) };
        packets.push({ ch: 'ctl', data: { ...steer, ax: state.x, az: state.z, m: -1 }, to: this.fs });
      } else if (foe && tick % 30 === i % 30) packets.push({ ch: 'ctl', data: { t: 'vs?', k: this.key, id: foe }, to: this.fs });
      return [player, packets];
    });
  }
}

const round = (value) => Math.round(value * 100) / 100;

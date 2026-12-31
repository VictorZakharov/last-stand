// A Patch room for lab patch: the emitted handlers with the SDK's part in memory, every call into them timed. The
// players' packets are made outside the timed calls, as their pages would make them.
import assert from 'node:assert/strict';
import { UnseenReports } from '../../../src/net/unseenReports.ts';
import { FIGHTS } from '../../../server/patch/frames.ts';

/** Room simulation ticks per second. */
export const TICK_RATE = 30;
/** a page's reports a second (COOP.sendRate), sent on two ticks of three */
const REPORTS_ON = 3;
const REPORTS_PER_SECOND = TICK_RATE * 2 / REPORTS_ON;
/** what one streamed packet may hold; a longer one goes on the reliable channel, as server/patch/link.ts sends it */
const STREAM_BYTES = 1024;
const encoder = new TextEncoder();

/** The process's CPU so far (ms), its helper threads (garbage collection, compiling) counted in. */
const cpu = (read = process.cpuUsage) => {
  const { user, system } = read();
  return (user + system) / 1000;
};

/**
 * The room at work. `groups` fight side by side, each `{ biome, seed, wave, heroes, mobs, ai }`: their numbers of
 * players and of AI heroes.
 * `active` players move, strike and steer the foes they possess; the others only stand and listen.
 */
export class PatchLoad {
  constructor(server, groups, { active = false, unseen = false, memory = {}, aiSpecs } = {}) {
    this.server = server;
    this.active = active;
    this.aiSpecs = aiSpecs;
    this.unseen = unseen;
    this.now = 0;
    this.spent = 0;
    this.ticks = [];
    this.cpus = [cpu()];
    this.samples = [];
    this.thread = this.delivery = this.streams = 0;
    this.pending = [];
    this.sends = { count: 0, bytes: 0, largest: 0 };
    this.groups = groups.map((plan, index) => new LoadGroup(plan, index));
    const players = this.groups.flatMap((group) => group.players);
    this.greeted = new Set();
    this.room = {
      code: 'trial', host: players[0].id, players: [], memory, now: () => this.now,
      // Collect calls inside the handler. The stand-in serializes and checks them after it returns.
      send: (packet, options) => { this.pending.push(packet, options?.to); },
      stream: () => { this.streams++; },
    };
    this.players = players;
    // (the SDK's clocks stand still inside a handler)
    const epoch = Date.now();
    performance.now = () => this.now;
    Date.now = () => epoch + Math.floor(this.now);
  }

  /** A call into the handlers, its time added to the tick's. */
  timed(call) {
    const began = process.hrtime.bigint(), start = cpu(process.threadCpuUsage);
    call();
    this.finish(began, start);
  }

  finish(began, start) {
    const end = cpu(process.threadCpuUsage);
    this.thread += end - start;
    this.spent += Number(process.hrtime.bigint() - began) / 1e6;
    if (!this.pending.length) return;
    for (let i = 0; i < this.pending.length; i += 2) this.sent(this.pending[i], this.pending[i + 1]);
    this.pending.length = 0;
    this.delivery += cpu(process.threadCpuUsage) - end;
  }

  sent(packet, to) {
    const bytes = Buffer.byteLength(JSON.stringify(packet));
    this.sends.count++;
    this.sends.bytes += bytes;
    this.sends.largest = Math.max(this.sends.largest, bytes);
    for (const part of Array.isArray(packet) ? packet : [packet]) {
      if (part.ch === 'hello') this.greeted.add(to);
      else this.groups[part.by ?? 0].hear(part, to, this.ticks.length);
    }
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
      const packet = { ch: 'ctl', data: group.command(this.aiSpecs), to: group.fs };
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
      for (const group of this.groups) if (group.ready) {
        if (this.clients) await this.report(group);
        else this.report(group);
      }
    }
    const input = this.thread, inputWall = this.spent;
    const began = process.hrtime.bigint(), start = cpu(process.threadCpuUsage);
    await this.server.tick(this.room);
    this.finish(began, start);
    this.samples.push({ input, inputWall, step: this.thread - input, delivery: this.delivery });
    if (this.active) {
      for (const group of this.groups) if (group.full) group.checkFull(this.ticks.length);
    }
    this.ticks.push(this.take());
    this.thread = this.delivery = 0;
    this.cpus.push(cpu());
    return this.ticks.at(-1);
  }

  take() {
    const { spent } = this;
    // Keep join and start CPU in the first rolling second.
    this.spent = 0;
    return spent;
  }

  report(group) {
    const send = (slot, packet) => {
      const player = group.players[slot];
      if (Array.isArray(packet)) this.timed(() => this.server.message(this.room, player, packet));
      else this.timed(() => this.server.stream(this.room, player, packet));
    };
    const count = steered => {
      group.steered = steered;
      group.peak = Math.max(group.peak, steered);
    };
    const tick = this.ticks.length;
    if (this.clients) {
      const index = this.groups.indexOf(group);
      return this.clients.report(index, group, tick, this.unseen, send).then(count);
    }
    count(group.prepare(tick, this.unseen, send));
  }

  /** The most the handlers took in any second from tick `from` on and in one tick, and the most CPU the whole process
   *  used in a second (its helper threads, and the packets this harness makes and checks, counted in). */
  busiest(from = 0) {
    let second = 0, process = 0;
    let peak = { handlers: 0, input: 0, step: 0, delivery: 0, end: 0 };
    for (let end = from + TICK_RATE; end <= this.ticks.length; end++) {
      second = Math.max(second, this.ticks.slice(end - TICK_RATE, end).reduce((sum, ms) => sum + ms, 0));
      process = Math.max(process, this.cpus[end] - this.cpus[end - TICK_RATE]);
      let input = 0, step = 0, delivery = 0;
      for (const sample of this.samples.slice(end - TICK_RATE, end)) {
        input += sample.input;
        step += sample.step;
        delivery += sample.delivery;
      }
      if (input + step >= peak.handlers) peak = { handlers: input + step, input, step, delivery, end };
    }
    return { ...peak, second, process, tick: Math.max(0, ...this.ticks.slice(from)) };
  }
}

/** One group of the room's, on a fight server of its own. */
export class LoadGroup {
  constructor({ biome, seed, wave, heroes, mobs, ai = 0, full = false }, index) {
    Object.assign(this, { biome, seed, wave, heroes, ai, full });
    this.fs = FIGHTS[index];
    this.key = 'trial-' + index;
    // (ids as long as a signed-in player's)
    this.players = Array.from({ length: heroes + mobs }, (_, i) => ({
      id: `${this.key}-player-${String(i).padStart(20, '0')}`,
    }));
    this.partners = new Map(
      this.players.map(({ id }) => [id, this.players.map(p => p.id).filter(other => other !== id)])
    );
    this.ready = false;
    this.notices = [];
    this.worlds = [];
    /** what the server's AI heroes did, as it told it */
    this.aiWords = [];
    this.most = 0;
    this.held = new Map();
    this.targets = new Map();
    this.moved = new Set();
    this.steered = 0;
    this.peak = 0;
    this.from = 0;
    this.streak = 0;
    this.longest = 0;
    this.unseen = this.players.map(() => new UnseenReports());
    this.blows = 0;
  }

  command(aiSpecs) {
    const [heroes, mobs] = [this.players.slice(0, this.heroes), this.players.slice(this.heroes)];
    return {
      t: 'fight', seed: this.seed, biome: this.biome, wave: this.wave,
      party: heroes.map(({ id }, slot) => [id, slot, slot % 2 ? 'ranger' : 'mage']),
      versus: mobs.length ? { key: this.key, mobs: mobs.map(({ id }) => [id, id.slice(-16)]) } : undefined,
      ...(this.ai ? { ai: aiSpecs(this.ai, this.wave, 'expert', this.seed), aiLevel: 'expert' } : {}),
    };
  }

  /** What the group's first player hears (all hear the same): the rest are only checked to be its own. */
  hear({ ch, data }, to, tick) {
    if (to !== undefined && to !== this.players[0].id) {
      assert.ok(this.partners.has(to), 'a group heard the other\'s fight');
      if (data.t !== 'vsy' && data.t !== 'vsm') return;
    }
    if (ch === 'w' && data.s) {
      this.worlds.push(data.s);
      this.most = Math.max(this.most, data.s.e.length);
    } else if (ch === 'ctl') {
      if (data.t === 'aip' || data.t === 'aie') this.aiWords.push(data);
      if (data.t === 'aip' && data.s && Number.isInteger(data.i) && data.i >= 0 && data.i < this.ai) {
        this.targets.set(data.i, { ...data.s, tick });
      }
      if (data.t === 'vsm' && this.held.has(to) && this.held.get(to) === data.id) this.moved.add(to);
      else if (data.t === 'vsy') this.held.set(data.by, data.id);
      else if (data.t === 'vsx') for (const [id, foe] of this.held) if (foe === data.id) this.held.delete(id);
      if (!data.t.startsWith('fight-')) return;
      this.notices.push(data.t);
      this.ready = data.t !== 'fight-recovering';
    }
  }

  /** Between the 20 Hz reports, check every server tick for losses, releases or a silent AI hero. */
  checkFull(tick) {
    const live = this.targets.size === 4
      && [...this.targets.values()].every(hero => hero.l > 0 && tick - hero.tick < REPORTS_ON);
    const full = this.ready && this.steered === 64 && this.held.size === 64 && this.moved.size === 64 && live;
    this.streak = full ? this.streak + 1 : 0;
    if (this.streak > this.longest) {
      this.longest = this.streak;
      this.from = tick + 1 - this.longest;
    }
  }

  /** Average only over the longest uninterrupted run at 64 against four, with no loading or recovery. */
  controls(samples) {
    const run = samples.slice(this.from, this.from + this.longest);
    const seconds = run.length / TICK_RATE;
    const cpu = run.reduce((sum, sample) => sum + sample.input + sample.step, 0);
    return {
      peak: this.peak, heroes: this.targets.size, moved: this.moved.size,
      seconds, average: seconds ? cpu / seconds : 0,
    };
  }

  prepare(tick, unseen, send) {
    const steered = new Set();
    const lists = this.packets(tick, unseen);
    for (let slot = 0; slot < lists.length; slot++) {
      const packets = lists[slot][1];
      if (!packets.length) continue;
      // As in link.ts, a long list of recipients falls back to reliable without displacing steering.
      const fast = [], slow = [];
      let length = 1;
      for (const packet of packets) {
        if (packet.ch !== 'pl' && packet.data.t !== 'vsc') {
          slow.push(packet);
          continue;
        }
        if (packet.ch === 'ctl') steered.add(packet.data.id);
        const text = JSON.stringify(packet), size = Buffer.byteLength(text) + 1;
        if (length + size > STREAM_BYTES) slow.push(packet);
        else {
          fast.push(text);
          length += size;
        }
      }
      if (slow.length) send(slot, slow);
      if (fast.length) {
        const bytes = encoder.encode('[' + fast.join(',') + ']');
        send(slot, bytes);
      }
    }
    return steered.size;
  }

  /** What each of its players sends at `tick`: where he is, to the fight and to his partners; a hero's blows; a mob
   *  player's hold on a foe, and his steering of it. */
  packets(tick, unseen) {
    const foes = this.worlds.at(-1)?.e ?? [];
    // Only ticks 1 and 2 of each three send controls. Assign a turn by report, or player 0, 3, 6... never ask.
    const turn = 2 * Math.floor(tick / REPORTS_ON) + tick % REPORTS_ON - 1;
    const taken = new Set(this.held.values());
    const free = foes.filter(([id]) => !taken.has(id));
    let next = 0;
    return this.players.map((player, i) => {
      const angle = tick / 40 + i;
      const state = {
        t: Math.round((tick * 1000) / TICK_RATE),
        x: round(Math.sin(angle) * 6),
        z: round(Math.cos(angle) * 6),
        vx: 0.4,
        vz: 1.2,
        f: round(angle % 6),
        ax: 1,
        az: 0,
        run: 1,
        e: 0.9,
        l: 100,
        av: 1,
        rm: 0,
        sw: 0,
        sh: 0,
        sf: 0,
        sb: 0,
        sa: 0,
      };
      const mob = i >= this.heroes;
      if (mob) state.vm = 1;
      const packets = unseen && mob && !this.unseen[i].due(state, state.t) ? [] : [
        { ch: 'pl', data: state, to: this.fs },
        { ch: 'pl', data: { expedition: this.key, packet: state }, to: this.partners.get(player.id) },
      ];
      if (i < this.heroes) {
        const foe = foes[(i * 7 + tick) % Math.max(1, foes.length)]?.[0];
        if (tick % 5 === i && foe) packets.push({ ch: 'dmg', data: [[++this.blows, foe, 0.5, 0, 0]], to: this.fs });
      } else if (this.held.has(player.id)) {
        const hero = this.full && this.targets.get(i % this.ai);
        const steer = {
          t: 'vsc', k: this.key, id: this.held.get(player.id), mx: round(Math.sin(angle)), mz: round(Math.cos(angle)),
          ax: hero ? hero.x : state.x, az: hero ? hero.z : state.z, m: this.full ? 0 : -1,
        };
        packets.push({ ch: 'ctl', data: steer, to: this.fs });
      } else if (turn % REPORTS_PER_SECOND === i % REPORTS_PER_SECOND && next < free.length) {
        const [id] = free[next++];
        packets.push({ ch: 'ctl', data: { t: 'vs?', k: this.key, id }, to: this.fs });
      }
      return [player, packets];
    });
  }
}

const round = (value) => Math.round(value * 100) / 100;

/** A body counted once per checkpoint. Row six in older saves held the pose interpreter's state. */
export function poseCounts(points) {
  const counts = new Map();
  for (const [shapes, rows] of points) {
    for (const row of rows) {
      const shape = shapes[row[0]];
      if (!shape?.includes('ownModel')) continue;
      const kind = row[shape.indexOf('type')], [id] = row[shape.indexOf('ownModel')];
      if (rows[id][0] !== 'b') throw Error('Missing body of ' + kind);
      if (!counts.has(kind)) counts.set(kind, [0, 0]);
      const count = counts.get(kind);
      if (rows[id].length > 5) count[0]++;
      count[1]++;
    }
  }
  return [...counts].map(([kind, ns]) => kind + ' ' + ns.join('/')).join(', ') || 'no foes';
}

/** Which layouts account for the most fields in the largest checkpoint? Count top-level
 * cells after decoding. Row references count once and their targets get their own rows. */
export function checkpointRows(points) {
  let most;
  for (const [shapes, rows] of points) {
    const cells = rows.reduce((n, row) => n + row.length - 1, 0);
    if (!most || cells > most.cells) most = { shapes, rows, cells };
  }
  if (!most) return;
  const counts = new Map();
  for (const row of most.rows) {
    const tag = row[0];
    const count = counts.get(tag) ?? { rows: 0, cells: 0 };
    count.rows++;
    count.cells += row.length - 1;
    counts.set(tag, count);
  }
  const layouts = [...counts].sort((a, b) => b[1].cells - a[1].cells).slice(0, 8)
    .map(([tag, count]) => {
      const keys = most.shapes[tag];
      const name = keys?.includes('ownModel') ? 'foe' : keys ? keys.slice(1, 5).join('/') : tag;
      return (name || 'empty') + ' ' + count.rows + '/' + count.cells;
    });
  return most.rows.length + ' rows, ' + most.cells + ' cells. Largest layouts (rows/cells): ' + layouts.join(', ');
}

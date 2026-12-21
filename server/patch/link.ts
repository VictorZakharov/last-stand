// A private Patch room as the game's Link. This is a separate entry for the optional build.
// Only type imports from the native transport. Never open a relay socket from here.
import type { WorldMessage } from '../../src/net/sync.ts';
import type { Departure } from '../../src/net/expeditions.ts';
import { Assembly, BATCH, bytes, FIGHTS, MAX_WAIT, split } from './frames.ts';
import { PROTOCOL } from '../../src/net/protocol.ts';
import type { Channel, Link } from '../../src/net/transport.ts';

const toFight = (to: unknown): to is string => FIGHTS.includes(to as string);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

// Departures.occupied holds the same roster for every reserved id. Share that roster on the
// wire too. Keep the explicit ids: a player can return while their group is still fighting.
function pack(data: unknown) {
  const welcome = data as { t?: string; away?: [string, Departure][] };
  if (welcome?.t !== 'welcome' || !welcome.away?.length) return data;
  const groups = [...new Set(welcome.away.map(([, d]) => d))];
  return { ...welcome, groups, away: welcome.away.map(([id, d]) => [id, groups.indexOf(d)]) };
}

function unpack(data: Record<string, unknown>) {
  const { groups, away, ...welcome } = data;
  if (!Array.isArray(groups) || !Array.isArray(away) || groups.length > 64 || away.length > 64 ||
      !away.every(row => Array.isArray(row) && Number.isInteger(row[1]) && row[1] >= 0 && row[1] < groups.length)) {
    return;
  }
  return { ...welcome, away: away.map(([id, index]) => [id, groups[index]]) };
}

type Seat = { id: string };
interface Events {
  message: (data: unknown, from: string | null, at: number) => void;
  stream: (data: Uint8Array, from: string | null) => void;
  join: (player: Seat) => void;
  leave: (player: Seat) => void;
  host: (id: string) => void;
  close: (event: { code: string }) => void;
  error: (event: { code: string }) => void;
}

// The subset of window.patch used here. The SDK supplies the code and identity, including for guests.
interface Room {
  readonly code: string;
  readonly me: Seat;
  readonly players: readonly Seat[];
  readonly host: string;
  readonly status?: string;
  on<K extends keyof Events>(name: K, fn: Events[K]): void;
  off(name: string, fn: (...args: never[]) => void): void;
  send(packet: unknown): void;
  stream(packet: Uint8Array): boolean;
  invite(): Promise<{ link: string; copied: boolean }>;
  leave(): void;
}
export interface SDK {
  rooms: {
    create(options: { max: number }): Promise<Room>;
    join(code: string): Promise<Room>;
  };
}
interface Hooks {
  closed(reason: string): void;
  hostChanged(id: string): void;
}
export interface PatchLink extends Link {
  readonly code: string;
  readonly host: string;
}

// One frequent update replaces the previous one on Patch, even when it described a different input.
// Combine the hero, expedition partners and mob controls. Reliable commands share an ordered queue.
function sender(room: Room, fail: (why: string) => void) {
  const latest = new Map<string, string>();
  const queue: { text: string; size: number }[] = [];
  let queued = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => { timer ??= setTimeout(flush, 40); }; // <=25 reliable sends/s, leaving room for setup
  function reliable(text: string) {
    const size = bytes(text) + 1;
    if (size < BATCH) return enqueue(text, size);
    for (const piece of split(text)) {
      const part = JSON.stringify(piece);
      enqueue(part, bytes(part) + 1);
    }
  }
  function enqueue(text: string, size: number) {
    if (size >= BATCH) throw Error('Patch message is too large');
    if (queued + size > 256000) throw Error('Patch message queue full');
    queue.push({ text, size });
    queued += size;
  }
  function flush() {
    timer = undefined;
    if (room.status === 'reconnecting') {
      latest.clear();
      if (queue.length) schedule();
      return;
    }
    try {
      const fast: string[] = [];
      let length = 1;
      for (const text of latest.values()) {
        const size = bytes(text) + 1;
        // A long list of recipients may not fit. Keep it private on the reliable channel.
        if (length + size > 1024) reliable(text);
        else { fast.push(text); length += size; }
      }
      latest.clear();
      const batch = [];
      let total = 1;
      while (queue.length && batch.length < 64 && total + queue[0].size <= BATCH) {
        const { text, size } = queue.shift()!;
        batch.push(JSON.parse(text));
        queued -= size;
        total += size;
      }
      if (batch.length) room.send(batch);
      // A slow connection can skip this update. Never resend an old movement command.
      if (fast.length) room.stream(encoder.encode('[' + fast.join(',') + ']'));
      if (queue.length) schedule();
    } catch (error) { fail(String(error)); }
  }
  const send: Link['send'] = (ch, data, to) => {
    try {
      const text = JSON.stringify({ ch, data: ch === 'ctl' ? pack(data) : data, to });
      if (ch === 'pl') latest.set(toFight(to) ? 'referee' : 'partners', text);
      else if (ch === 'ctl' && toFight(to) && (data as { t?: string })?.t === 'vsc') latest.set('mob', text);
      else reliable(text);
      schedule();
    } catch (error) { fail(String(error)); }
  };
  return { send, stop() { clearTimeout(timer); queue.length = 0; latest.clear(); } };
}

export async function openPatchLink(patch: SDK, plan: { max: number } | { code: string }, hooks: Hooks): Promise<PatchLink> {
  if ('max' in plan && (!Number.isInteger(plan.max) || plan.max < 2 || plan.max > 64)) throw Error('Invalid room size');
  const room = 'code' in plan ? await patch.rooms.join(plan.code) : await patch.rooms.create({ max: plan.max });
  return new Promise<PatchLink>((resolve, reject) => {
    const self = room.me.id;
    let closed = false, ready = false;
    // The fight servers that have greeted this page. The first opens the link.
    const greeted = new Set<string>();
    let join: Parameters<Link['onJoin']>[0] | undefined;
    let leave: Parameters<Link['onLeave']>[0] | undefined;
    type Listener = Parameters<Link['onMessage']>[0];
    let message: Listener | undefined;
    const pending: Parameters<Listener>[] = [];
    const timeout = setTimeout(() => end('No Patch fight server'), 10000);
    const output = sender(room, end);
    // A room can resume just before events the page has already received. Remember only a
    // counter per event kind and slot. No items, profile data or awards persist on the link.
    // A page is in one fight at a time, and only its server sends it these.
    const received = new Map<string, { wave: number; n: number }>();
    let choice: { t: 'vote' | 'bank'; decision: number } | undefined;
    function retry(decision: unknown, fight: string) {
      if (choice && choice.decision === decision) output.send('ctl', choice, fight);
    }
    function world(msg: WorldMessage, fight: string) {
      if (!msg.x) return msg;
      return { ...msg, x: msg.x.filter(event => {
        const e = event as typeof event & { receipt?: [string, number, number] };
        if (!e.receipt) return true;
        const [key, wave, n] = e.receipt;
        delete e.receipt;
        const prior = received.get(key);
        if (prior && (wave < prior.wave || (wave === prior.wave && n <= prior.n))) {
          if (key === 'clear') retry(n, fight);
          return false;
        }
        received.set(key, { wave, n });
        return true;
      }) };
    }
    let incoming: Assembly | undefined;
    let expiry: ReturnType<typeof setTimeout> | undefined;

    function end(reason: string, departed = false) {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      clearTimeout(expiry);
      incoming = undefined;
      output.stop();
      for (const [name, fn] of Object.entries(events)) room.off(name, fn);
      if (!departed) room.leave();
      if (!ready) reject(Error(reason));
      else if (reason !== 'left') hooks.closed(reason);
    }
    function deliver(ch: Channel, data: unknown, from: string) {
      if (message) message(ch, data, from, performance.now());
      else if (pending.length < 128) pending.push([ch, data, from, performance.now()]);
      else end('Patch room did not finish opening');
    }
    const link: PatchLink = {
      code: room.code, self, get host() { return room.host; },
      villageLimit: () => 'max' in plan ? plan.max : 64,
      onJoin(fn) {
        join = fn;
        for (const p of room.players) if (p.id !== self) fn(p.id);
      },
      onLeave(fn) { leave = fn; },
      onMessage(fn) { message = fn; for (const row of pending.splice(0)) fn(...row); },
      send(ch, data, to) {
        if (closed) return;
        if (toFight(to) && ch === 'ctl') {
          const t = (data as { t?: string })?.t;
          const decision = received.get('clear')?.n;
          if (decision && (t === 'bank' || t === 'vote')) choice = { t, decision };
        }
        output.send(ch, data, to);
      },
      invite: () => room.invite(),
      leave() { end('left'); },
      isServer: id => greeted.has(id) && !closed,
      askFight: async (n = 0) => n >= FIGHTS.length || closed ? { ok: false, why: 'unavailable' } : { ok: true, why: '' },
      handsOn: () => true,
      card() {}, // Private rooms only. Patch chooses the lobby host.
      power() {},
    };
    const events: Events = {
      join(p) {
        if (toFight(p.id)) end('Reserved Patch identity');
        else if (p.id !== self) join?.(p.id);
      },
      leave(p) { leave?.(p.id, room.host === p.id ? '' : room.host); },
      host(id) { hooks.hostChanged(id); },
      close(e) { end(e.code, true); },
      error(e) { end(e.code); },
      message(value, source) {
        if (source !== null || !value || typeof value !== 'object') return;
        if ('piece' in value) {
          if (!incoming) {
            incoming = new Assembly();
            expiry = setTimeout(() => end('Incomplete Patch message'), MAX_WAIT);
          }
          try { value = incoming.append(value); }
          catch { return end('Invalid Patch message'); }
          if (!value) return;
          incoming = undefined;
          clearTimeout(expiry);
        } else if (incoming || 'broken' in value) return end('Incomplete Patch message');
        const { ch, data, from, by = 0 } = value as {
          ch: Channel; data: Record<string, unknown>; from?: string; by?: number;
        };
        const fight = FIGHTS[by];
        if (!data || typeof data !== 'object') return;
        if (from !== undefined) {
          if (from === self || toFight(from) || !room.players.some(p => p.id === from)) return;
          if (ch === 'w' || ch === 'dmg' || (ch === 'hello' && data.fs)) return;
          if (ch === 'ctl' && data.t === 'welcome' && 'groups' in data) {
            const welcome = unpack(data);
            if (!welcome) return end('Invalid Patch welcome');
            deliver(ch, welcome, from);
          } else deliver(ch, data, from);
        } else if (!fight) {
          return;
        } else if (ch === 'hello' && data.fs === 1) {
          if (data.v !== PROTOCOL) return end('Patch fight protocol mismatch');
          if (greeted.has(fight)) return;
          greeted.add(fight);
          deliver(ch, data, fight);
          if (ready) return;
          ready = true;
          clearTimeout(timeout);
          resolve(link);
        } else if (ch === 'ctl') {
          if (data.t === 'fight-ready') { received.clear(); choice = undefined; }
          if (data.t === 'fight-resumed') {
            // (his wave is on again: he is asked afresh as it's won. A bank he has already.)
            if (data.decision === undefined && choice?.t === 'vote') choice = undefined;
            retry(data.decision, fight);
          }
          deliver(ch, data, fight);
        } else if (ch === 'w') deliver(ch, world(data as unknown as WorldMessage, fight), fight);
      },
      stream(packet, from) {
        if (!from || from === self || toFight(from) || !room.players.some(p => p.id === from)) return;
        let data;
        try { data = JSON.parse(decoder.decode(packet)); } catch { return; }
        deliver('pl', data, from);
      },
    };
    for (const name of Object.keys(events) as (keyof Events)[]) room.on(name, events[name]);
    if (room.players.some(p => toFight(p.id))) return end('Reserved Patch identity');
    // A hello sent during join can precede the page's listeners. Require a server-authored answer.
    try { room.send({ probe: 1 }); } catch (error) { end(String(error)); }
  });
}

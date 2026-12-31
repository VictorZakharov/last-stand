// Links for co-op. Players meet in a room named by a short code, on our own relay server (`server/relay`), and every
// message goes through it over one WebSocket: no public relays, STUN or TURN servers, and it gets through any network a
// web page does (peer to peer, a player behind a mobile carrier's NAT met the host and then never connected). With the
// server down there's no co-op. `?server=wss://host` picks another relay server, and `?net=local` a BroadcastChannel
// between tabs of one browser, for testing with no server at all.
import { netLog, countMsg, watchServer, serverState, serverRtt } from './netlog';
import { arrivedAt, relaySocket, type RelaySocket } from './relaySocket';
import { RelayTargets } from './relayTargets';
import { WorldStreams } from './worldDelta';
import type { BankKeeper } from '../loot/keptBanks';
import { COOP } from '../data/balance';

export type Channel = 'hello' | 'look' | 'pl' | 'ev' | 'w' | 'dmg' | 'st' | 'ctl';

export interface Link {
  /** this peer's id in the room */
  readonly self: string;
  /** A platform room assigns its own code and host, and creates invitations inside the game window. */
  readonly code?: string;
  readonly host?: string;
  invite?(): Promise<{ link: string; copied: boolean }>;
  villageLimit?(): number;
  /** a public room's card, sent to the relay by its host for the list (`server/relay/rooms.mjs`) */
  card(c: RoomCard): void;
  /** Temporary private tavern capacity. Older relays keep the normal party size. */
  tableSeats?(seats: number): boolean;
  /** a message for every other peer, one (`to`), or each of a list once (a group's fight: one send on a relay of
   *  v5, its leader's upload a party's, where a send a member made it three times one) */
  send(ch: Channel, data: unknown, to?: string | readonly string[]): void;
  /** When supported, one upload gives the party the report and the referee its unwrapped packet. */
  shareReport?(ch: 'pl' | 'ev', report: unknown, party: readonly string[], referee: string): boolean;
  /** each message as it comes, with when it arrived (`performance.now()`: in a worker, before the frame that hands
   *  it over; a partner's play-out judges the link's lateness by it, `Timeline.heard`) */
  onMessage(fn: (ch: Channel, data: unknown, from: string, at: number) => void): void;
  onJoin(fn: (peer: string) => void): void;
  /** a peer gone; the room's host gone, `heir` the peer the relay handed the room to ('' none) */
  onLeave(fn: (peer: string, heir: string) => void): void;
  leave(): void;
  /** whether the relay hands a room on as its host leaves (`heir` with the leave: net/hostHandover.ts) */
  handsOn(): boolean;
  /** this machine's measure (ms, net/machinePower.ts) told the relay, which hands the room to a machine fit to host it */
  power(ms: number): void;
  /** whether the relay vouches for `peer` as our fight server (`server/relay/fights.mjs`): a game takes the server's
   *  word from no other peer, whatever its hello says */
  isServer(peer: string): boolean;
  /** a room's host asks the relay for its runs' fights on our server (`n` 1: a second server, for a room of two
   *  portal groups, on a relay of v5): the fight service's answer */
  askFight(n?: 0 | 1): Promise<FightAnswer>;
}

/** The fight service's answer to a room's host (`ok`), or why not: 'off' (none on the relay), 'old relay', 'no
 *  answer', 'local' (no relay), or the service's own ('busy: ...', its headroom). */
export interface FightAnswer { ok: boolean; why: string }
/** the relay that can host a fight server says so in its hi (`RELAY_VERSION` in server/relay/relay.mjs) */
const FIGHTS_RELAY = 3;
/** the relay that hands a room on as its host leaves says so in its hi (`RELAY_VERSION`) */
const HEIRS_RELAY = 4;
/** the relay that sends a message to a list of peers, and lets a room have two fight servers (`RELAY_VERSION`) */
const LISTS_RELAY = 5;
/** how long a host waits for the fight service's answer (ms) */
const FIGHT_ANSWER_MS = 10_000;

/** the protocol changes with the game: a room only ever holds one version (the server keeps them apart) */
const APP = 'last-stand-coop-1';
/** the relay server every game meets on (`VITE_COOP_SERVER` at build time, `?server=` to try another) */
const SERVER: string = import.meta.env.VITE_COOP_SERVER ?? 'wss://ls.wellscoped.dev';

/** The server's address over HTTP(S), as `?server=` or the build names it (its health check, the traces it takes:
 *  `src/perf/upload.ts`). */
export const serverHttp = (): string =>
  (new URLSearchParams(location.search).get('server') ?? SERVER).replace(/^ws/, 'http').replace(/\/+$/, '');

/** What a public room's host tells the relay of it, for the list (the relay counts its players itself). */
export interface RoomCard {
  /** the room's name, as its host typed it */
  name: string;
  /** the host's name tag and hero's class */
  tag: string; cls: string;
  /** the battleground, and the wave: the one fought in a run, else the one it starts at */
  map: string; wave: number; run: boolean;
  /** the game's protocol */
  v: number;
}

/** A public room as the relay lists it. */
export interface RoomListing extends RoomCard {
  code: string; players: number; max: number; locked: boolean; since: number;
}

/** How a host opens its room: listed for anyone or not, how many it holds, its password ('' for none). */
export interface RoomOpening { pub: boolean; max: number; password: string }

/** Why the relay turned a link to a room away: the password missing or wrong, too many wrong ones, the room's
 *  password not set yet, its code held by another host, full, or a relay too old for public and password rooms. */
export type RefusedWhy = 'needs-password' | 'password' | 'tries' | 'wait' | 'taken' | 'full' | 'old-server';
export class RoomRefused extends Error {
  constructor(readonly why: RefusedWhy) { super(`the room turned us away (${why})`); }
}

/** what a relay must be (its hi's `v`) to have hosts, public rooms and passwords (`server/relay/rooms.mjs`) */
const ROOMS_RELAY = 2;
/** the relay's own words for why it turned a link away */
const WHYS: readonly RefusedWhy[] = ['password', 'tries', 'wait', 'taken', 'full'];

/**
 * The public rooms of this site and game, as the relay lists them (`GET /rooms`), or null where it couldn't be read
 * (the server down, or too old to list them). `?net=local` lists none.
 */
export async function listRooms(): Promise<RoomListing[] | null> {
  if (new URLSearchParams(location.search).get('net') === 'local') {
    relayMost = COOP.villagePlayers;
    return [];
  }
  try {
    const url = `${serverHttp()}/rooms?app=${APP}`;
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(CHECK_TIMEOUT * 1000) });
    if (!r.ok) return null;
    const body = await r.json() as { rooms?: unknown; most?: unknown };
    relayMost = mostOf(body.most);
    return Array.isArray(body.rooms) ? body.rooms.filter(isListing) : null;
  } catch { return null; }
}
const isListing = (r: unknown): r is RoomListing => {
  const l = r as RoomListing;
  return typeof l?.code === 'string' && /^[A-Z0-9]{4,8}$/.test(l.code) && typeof l.name === 'string'
    && typeof l.tag === 'string' && typeof l.map === 'string' && Number.isFinite(l.players) && Number.isFinite(l.max);
};

/** the most a relay before rooms of 64 holds, and says nothing of */
const OLD_RELAY_MOST = 8;
/** how many a room may be opened for on this relay, as its list last said (`OLD_RELAY_MOST` till it says) */
let relayMost = OLD_RELAY_MOST;
/** The most a relay's list says a room holds, within the game's own; an older relay's, which says none, 8. */
const mostOf = (most: unknown): number => (typeof most === 'number' && Number.isInteger(most) && most >= 2
  ? Math.min(most, COOP.villagePlayers) : OLD_RELAY_MOST);
/** How many a room may be opened for on the co-op server: asked for more, an older relay opened a room of 4. */
export const roomMost = (): number => relayMost;

/** The server didn't answer: co-op isn't available (said so plainly, not as an error). */
export class ServerDown extends Error {}
/** what a player is told when the co-op server doesn't answer */
export const SERVER_DOWN = "The co-op server is offline, so playing together isn't available right now. Try again in a while.";

/**
 * Whether the co-op server answers its health check (`/health`, within `CHECK_TIMEOUT`): the co-op dialog asks as it
 * opens, so a player is told the server is down before trying (and waiting) to open a room.
 */
export async function serverUp(): Promise<boolean> {
  const q = new URLSearchParams(location.search);
  if (q.get('net') === 'local') return true;
  const url = serverHttp() + '/health';
  try {
    const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(CHECK_TIMEOUT * 1000) });
    return r.ok && (await r.text()).trim() === 'ok';
  } catch { return false; }
}
const CHECK_TIMEOUT = 5;

/** What a link is opened as: a host opening its room (how), or a joiner with the room's password if it has one. */
export interface LinkAs {
  host?: RoomOpening;
  password?: string;
  closed?(reason: string): void;
  hostChanged?(id: string): void;
}

/** A platform can supply an invitation at launch. The web game reads its address instead. */
export const launchRoom: Promise<string | null> | undefined = undefined;
/** Or an account that keeps the banks a browser refuses to store (loot/keptBanks.ts). */
export const bankKeeper: BankKeeper | undefined = undefined;

export async function openLink(code: string, as: LinkAs = {}): Promise<Link> {
  const q = new URLSearchParams(location.search);
  if (q.get('net') === 'local') return localLink(code);
  return serverLink(code, q.get('server') ?? SERVER, as);
}

/**
 * Through our relay server: one WebSocket, JSON text frames (`server/relay/relay.mjs`). A dropped socket reconnects
 * with the same id, and the server holds the peer for a few seconds meanwhile, so a blip doesn't end a run.
 */
const OPEN_TIMEOUT = 6;
/** how long a peer missing after a reconnect has to come back (ms, as long as the server holds a dropped one) */
const GRACE = 8000;
/** how long a dropped link keeps trying to reach the server again (ms) */
const RECONNECT = 30_000;
/** a ping to the server every so often, for the round trip (the scoreboard graphs it) */
const PING_MS = 1000;
/** the close code of a room left on purpose: the relay lets its place go at once (`LEFT` in server/relay/relay.mjs),
 *  where a dropped socket's is held for its grace. Held, a joiner the host turned away for a name tag taken kept its
 *  place, and its next try as another tag found a room of two full. */
const LEFT_CODE = 1000;
function serverLink(code: string, server: string, as: LinkAs): Promise<Link> {
  const self = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
  const opening = as.host;
  // (a host's flags; never its password, which goes in a message over the encrypted socket, not in an address)
  const flags = opening
    ? `&host=1&max=${opening.max}${opening.pub ? '&pub=1' : ''}${opening.password ? '&lock=1' : ''}` : '';
  const url = `${server.replace(/\/+$/, '')}/room/${APP}/${code}?id=${self}${flags}`;
  /** why the relay turned this link away, as it said before closing the socket */
  let refused: RefusedWhy | null = null;
  let onMsg: (ch: Channel, data: unknown, from: string, at: number) => void = () => {};
  let join: (peer: string) => void = () => {}, gone: (peer: string, heir: string) => void = () => {};
  const peers = new Set<string>();
  let ws: RelaySocket | null = null, left = false, tries = 0, opened = false, lostAt = 0;
  /** the peers the relay vouches for as our fight server, the relay's version, a host's ask on its way */
  const servers = new Set<string>();
  let relayVersion = 0;
  let targets: RelayTargets;
  let tableMax = 4, tableSeats = 4;
  /** what this game last said of its machine (ms; 0 nothing yet), said again on every hi: a restarted relay forgot it */
  let powerSaid = 0;
  /** a host's asks on their way, by which of the room's servers each asks for */
  const fightAsked = new Map<number, (answer: FightAnswer) => void>();
  const host = new URL(server).host;
  watchServer(host);
  netLog(`opening the link to room ${code} as ${self.slice(0, 6)} through ${host}`);
  return new Promise((resolve, reject) => {
    const link: Link = {
      self,
      send(ch, data, to) {
        // (a relay before lists: the list sent to one at a time)
        if (typeof to !== 'string' && to && relayVersion < LISTS_RELAY) {
          for (const one of to) link.send(ch, data, one);
          return;
        }
        countMsg('out');
        ws?.send(JSON.stringify(targets.packet(ch, data, to)));
      },
      shareReport(ch, report, party, referee) {
        if (!targets.groups) return false;
        countMsg('out');
        ws?.send(JSON.stringify({ ...targets.packet(ch, report, party), referee }));
        return true;
      },
      card(c) { toServer({ t: 'card', c }); },
      villageLimit: () => tableMax,
      tableSeats(seats) {
        if (seats > tableMax) return false;
        tableSeats = seats;
        toServer({ t: 'table', seats });
        return true;
      },
      onMessage(fn) { onMsg = fn; },
      onJoin(fn) { join = fn; },
      onLeave(fn) { gone = fn; },
      leave() { left = true; for (const t of missing.values()) clearTimeout(t); missing.clear(); netLog('left the room'); ws?.close(LEFT_CODE, 'left'); },
      isServer: (peer) => servers.has(peer),
      handsOn: () => relayVersion >= HEIRS_RELAY,
      power(ms) {
        powerSaid = ms;
        if (relayVersion >= HEIRS_RELAY) toServer({ t: 'power', ms });
      },
      askFight(n = 0) {
        if (relayVersion < (n ? LISTS_RELAY : FIGHTS_RELAY)) return Promise.resolve({ ok: false, why: 'old relay' });
        fightAsked.get(n)?.({ ok: false, why: 'asked again' });
        return new Promise((resolve) => {
          const timer = setTimeout(() => answered({ ok: false, why: 'no answer' }), FIGHT_ANSWER_MS);
          const answered = (answer: FightAnswer) => {
            clearTimeout(timer);
            fightAsked.delete(n);
            resolve(answer);
          };
          fightAsked.set(n, answered);
          toServer(n ? { t: 'fight?', n } : { t: 'fight?' });
        });
      },
    };
    /** a message for the relay itself (a host's password and card, a joiner's password) */
    const toServer = (m: unknown) => ws?.send(JSON.stringify(m));
    /** peers not back after a reconnect, and when they're given up */
    const missing = new Map<string, ReturnType<typeof setTimeout>>();
    const lose = (p: string) => { missing.delete(p); if (peers.delete(p)) { netLog(`peer ${p.slice(0, 6)} left`); gone(p, ''); } };
    const arrive = (p: string) => {
      const t = missing.get(p);
      if (t !== undefined) { clearTimeout(t); missing.delete(p); netLog(`peer ${p.slice(0, 6)} back`); return; }
      if (!peers.has(p)) { peers.add(p); netLog(`peer ${p.slice(0, 6)} joined`); join(p); }
    };
    const connect = () => {
      const t0 = performance.now(), sock = relaySocket(url + '&world=1');
      const worlds = new WorldStreams();
      targets = new RelayTargets();
      ws = sock;
      serverState('connecting');
      sock.onopen = () => { tries = 0; serverState('open'); netLog(`server ${host} open after ${((performance.now() - t0) / 1000).toFixed(1)}s`); };
      sock.onRtt = serverRtt;
      sock.onmessage = (text, at) => {
        if (ws !== sock) return;
        if (typeof text !== 'string') {
          const packet = worlds.read(new Uint8Array(text));
          if (packet && servers.has(packet.from) && peers.has(packet.from)) {
            countMsg('in');
            onMsg('w', packet.d, packet.from, at);
          }
          return;
        }
        let m: {
          t?: string; p?: string; peers?: string[]; ch?: Channel; d?: unknown; from?: string; n?: number; v?: number; why?: string; table?: number;
          fs?: string[] | number; ok?: boolean; host?: string;
        };
        try { m = JSON.parse(text); } catch { return; }
        if (m.t === 'savedTo') { targets.saved(m.n); return; }
        // a locked room asks for its password (again after a reconnect: the relay may have restarted)
        if (m.t === 'locked') {
          if (as.password) toServer({ t: 'pass', pw: as.password });
          else { refused = 'needs-password'; sock.close(); }
          return;
        }
        if (m.t === 'denied') {
          refused = WHYS.find((w) => w === m.why) ?? 'password';
          netLog(`the room turned us away (${refused})`);
          return;
        }
        // (the fight service's answer to our ask, as a room's host: net/fightServer.ts)
        if (m.t === 'fight') {
          fightAsked.get(m.n === 1 ? 1 : 0)?.({ ok: m.ok === true, why: typeof m.why === 'string' ? m.why : '' });
          return;
        }
        if (m.t === 'hi') {
          relayVersion = m.v ?? 0;
          targets.version = relayVersion;
          // (the most a room of this relay holds: 8 from a relay before rooms of 64, 4 from one before villages)
          const table = typeof m.table === 'number' && Number.isInteger(m.table) ? m.table : 0;
          tableMax = table >= 4 ? Math.min(table, COOP.villagePlayers) : 4;
          if (tableSeats > 4 && tableMax >= tableSeats) toServer({ t: 'table', seats: tableSeats });
          if (Array.isArray(m.fs)) for (const p of m.fs) servers.add(p);
          // (a public or password room needs a relay that lists and locks rooms: an older one would let anyone in)
          if (opening && (opening.pub || opening.password) && !((m.v ?? 0) >= ROOMS_RELAY)) {
            refused = 'old-server';
            sock.close();
            return;
          }
          // (a host's password, set on every hi: a restarted relay has forgotten it, as it has the machine's measure)
          if (opening?.password) toServer({ t: 'lock', pw: opening.password });
          if (powerSaid && relayVersion >= HEIRS_RELAY) toServer({ t: 'power', ms: powerSaid });
          // (the peers already there are met once the session has its handlers on the link, after it's resolved)
          if (!opened) {
            opened = true; resolve(link); setTimeout(() => sock.onmessage(text, at), 0);
            sock.ping(PING_MS);
            return;
          }
          sock.ping(PING_MS);
          // (after a reconnect: whoever came meanwhile is new, and whoever isn't there yet has GRACE to come back, as a
          // restarted server, a deploy, loses its rooms and every game reconnects on its own: told at once, the guest
          // took the host as gone and left the room before the host was back)
          const now = new Set(m.peers ?? []);
          for (const p of peers) if (!now.has(p) && !missing.has(p)) missing.set(p, setTimeout(() => lose(p), GRACE));
          for (const p of now) arrive(p);
        } else if (m.t === 'join' && m.p) {
          if (m.fs === 1) servers.add(m.p);
          arrive(m.p);
        } else if (m.t === 'leave' && m.p && peers.delete(m.p)) {
          worlds.left(m.p);
          const heir = typeof m.host === 'string' ? m.host : '';
          netLog(`peer ${m.p.slice(0, 6)} left${heir ? `, the room ${heir.slice(0, 6)}'s now` : ''}`);
          gone(m.p, heir);
        }
        else if (m.ch && m.from && peers.has(m.from)) { countMsg('in'); onMsg(m.ch, m.d, m.from, at); }
      };
      sock.onclose = (closeCode, reason) => {
        if (ws !== sock || left) return;
        serverState('closed');
        netLog(`server ${host} closed (${closeCode}${reason ? ' ' + reason : ''})`);
        // (turned away by the room: said why, and not tried again)
        if (refused) {
          left = true;
          if (!opened) reject(new RoomRefused(refused));
          else for (const p of [...peers]) { peers.delete(p); gone(p, ''); }
          return;
        }
        // (never opened: the server is down or turned us away; open, it has RECONNECT to come back: a deploy restarts it)
        if (!opened) { reject(new ServerDown(`the co-op server ${host} didn't answer`)); return; }
        if (!tries++) lostAt = performance.now();
        if (performance.now() - lostAt > RECONNECT) { netLog(`server ${host} lost`); for (const p of [...peers]) { peers.delete(p); gone(p, ''); } return; }
        setTimeout(connect, Math.min(4000, 500 * tries));
      };
    };
    connect();
    setTimeout(() => { if (!opened && !refused) { left = true; ws?.close(); serverState('closed'); reject(new ServerDown(`the co-op server ${host} didn't answer`)); } }, OPEN_TIMEOUT * 1000);
  });
}

/** Tabs of one browser, over a BroadcastChannel: the same messages, no server. */
function localLink(code: string): Link {
  const self = Math.random().toString(36).slice(2, 10);
  const bc = new BroadcastChannel(`${APP}:${code}`);
  const peers = new Set<string>();
  let onMsg: (ch: Channel, data: unknown, from: string, at: number) => void = () => {};
  let join: (peer: string) => void = () => {}, gone: (peer: string, heir: string) => void = () => {};
  type Packet = {
    from: string; to?: string | readonly string[]; ch?: Channel; data?: unknown; sys?: 'here' | 'bye' | 'ack'; fs?: 1;
  };
  /** (a fight server of a harness's says so as it's met: no relay vouches here, `?net=local` being for testing) */
  const servers = new Set<string>();
  let left = false;
  // (left before its first word went out, 50 ms in: a closed channel throws)
  const post = (p: Omit<Packet, 'from'>) => { if (!left) bc.postMessage({ from: self, ...p }); };
  bc.onmessage = (e: MessageEvent<Packet>) => {
    const p = e.data;
    if (typeof p.to === 'string' ? p.to !== self : p.to && !p.to.includes(self)) return;
    if (p.sys === 'bye') { if (peers.delete(p.from)) gone(p.from, ''); return; }
    if (p.sys) {
      if (p.fs === 1) servers.add(p.from);
      if (!peers.has(p.from)) { peers.add(p.from); join(p.from); }
      if (p.sys === 'here') post({ sys: 'ack', to: p.from });
      return;
    }
    // (when it came: its event's own time, made as a channel hands it over, as now; the lab's carried link stamps the
    // moment it arrived)
    if (peers.has(p.from) && p.ch) onMsg(p.ch, p.data, p.from, arrivedAt(e.timeStamp));
  };
  const bye = () => post({ sys: 'bye' });
  window.addEventListener('pagehide', bye);
  setTimeout(() => post({ sys: 'here' }), 50);
  return {
    self,
    card() { /* (no relay: nothing lists a room) */ },
    tableSeats: () => true,
    send(ch, data, to) { post({ ch, data, to }); },
    onMessage(fn) { onMsg = fn; },
    onJoin(fn) { join = fn; },
    onLeave(fn) { gone = fn; },
    leave() { bye(); left = true; window.removeEventListener('pagehide', bye); bc.close(); },
    isServer: (peer) => servers.has(peer),
    // (no relay to hand a room on: its host gone, the room breaks up, as on a relay before it could)
    handsOn: () => false,
    power() {},
    askFight: () => Promise.resolve({ ok: false, why: 'local' }),
  };
}

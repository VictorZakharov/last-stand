// Co-op relay: the games in a room talk through this one server over a WebSocket (JSON text frames), so co-op needs no
// peer-to-peer link, TURN server or public Nostr relays: a socket on 443 gets through any NAT a web page does.
//   ws(s)://host/room/<app>/<code>?id=<peer id>   a game joins a room (the app id keeps protocol versions apart);
//                                                 a host opens it with &host=1 and its flags (rooms.mjs)
//   game -> relay  { ch, d, to? }                 a message for every other peer, one, or a list of them (v5)
//   relay -> game  { t: 'hi', self, peers, v } on joining (v: what this relay can do, 2 with rooms.mjs), { t: 'join', p },
//                  { t: 'leave', p, host? }, { ch, d, from }: a room's host gone, `host` the peer that holds it now
//   game <-> relay { t: 'ping', n } / { t: 'pong', n } the game's round trip
//   game -> relay  { t: 'power', ms }             its machine's measure, for who takes the room as its host leaves
//                                                 (heirs.mjs)
//   GET /health                                   200 "ok"
//   GET /rooms?app=<app>                          the public rooms of the page's site (rooms.mjs)
//   ws(s)://host/agent/open, /agent/join          an agent invited into a preview's game (agents.mjs): never co-op's
//   ws://host/fight/service, /room/...&fs=1       our fight server's socket and its room peers (fights.mjs)
//   ws://host/relay/link                          the relay taking over from this one in a deploy (siblings.mjs)
// A peer whose socket drops and comes back with the same id within GRACE is the same peer: the others never see it go.
// One whose game closed it on purpose (`LEFT`) is gone at once.
import { lookup } from 'node:dns/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { agentRooms, DEFAULT_AGENT_ORIGINS } from './agents.mjs';
import { fightRooms } from './fights.mjs';
import { framed, Gather } from './gather.mjs';
import { heirAmong, powerOf } from './heirs.mjs';
import {
  addressOf, cardOf, hashPassword, LISTS_PER_MINUTE, listedFirst, listRooms, openingOf, passwordFits, passwordOf, PerMinute, siteOf,
  TRIES_PER_MINUTE,
} from './rooms.mjs';
import { siblingRelays } from './siblings.mjs';

/** what this relay can do, said in its hi: 2 has hosts, public rooms and passwords (rooms.mjs), 3 a fight server
 *  (fights.mjs), 4 a room handed on as its host leaves (heirs.mjs), 5 a message sent to a list of peers (`to`: a
 *  group's fight, one send of its leader's in place of one a member) and more than one fight server a room,
 *  6 saved lists and sharing a report with the referee, 7 opt-in dedicated binary worlds */
export const RELAY_VERSION = 7;

/** Origins from a comma-separated list, a `*` standing for one DNS label's worth (`https://pr-*.ls.wellscoped.dev`:
 *  each PR's preview, at a host of its own), as something with `has(origin)` and the list as `names`. */
export function originsFrom(list) {
  const exact = new Set(), patterns = [];
  for (const o of list.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (!o.includes('*')) { exact.add(o); continue; }
    const parts = o.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
    patterns.push(new RegExp(`^${parts.join('[a-z0-9-]+')}$`));
  }
  return { names: [...exact, ...patterns.map(String)], has: (origin) => exact.has(origin) || patterns.some((p) => p.test(origin)) };
}
/** pages allowed to open a socket (a browser always sends its Origin; anything else is turned away) */
const DEFAULT_ORIGINS = 'https://last-stand.cc,https://www.last-stand.cc,https://victorzakharov.github.io,https://ls.wellscoped.dev,https://pr-*.ls.wellscoped.dev,https://c-*.ls.wellscoped.dev,http://localhost:5173,http://localhost:5199';
const ROOM_MAX = 4, ROOMS_MAX = 500, MSG_MAX = 64 * 1024, PING = 20000;
/** Gather each turn's writes only in rooms larger than this (players and fight servers). */
const CROWD = 10;
/** the most a room opened for more holds (the game says one of over 8 is experimental) */
export const ROOM_MOST = 64;
/** each socket's budget: messages and bytes a second, with a burst of two seconds' worth (a game sends ~60 a second) */
const RATE = { msgs: 400, bytes: 1 << 20 };
const NAME = /^[\w.-]{1,48}$/;
/** how long a joiner of a locked room has to give its password (ms) */
const PASS_WAIT = 15000;
/** the close codes of a socket its game closed on purpose, leaving its room for good (1000: the game's own leave, with
 *  its reason `left`; 1005: no code, as an older game's leave closed it): its place is let go at once, not held for
 *  the grace. A dropped socket (1006) or a page gone (1001: a reload comes back with a new id anyway) is held. */
const LEFT = new Set([1000, 1005]);

/**
 * Starts a relay on `port` (0: any free one). `origins` the pages it takes, `grace` how long a dropped peer is held
 * (ms). `faults` are the lab's canaries alone, never set by the deploy: `anyPassword` lets any password in,
 * `listPrivate` lists private rooms, `heirByJoin` hands a room to the player in it longest whatever his machine
 * or his way to the relay, `tripsAlike` counts every way to it as alike (`lab hostleaves`). `agentOrigins` the
 * pages that may invite an agent (agents.mjs: previews and dev builds, never production's), `agentTtl` how long an invitation's code is good unjoined (ms), `fightToken` the
 * token our fight server proves itself with (fights.mjs; '' none, no server let in), `ping` how often every socket is
 * pinged, one that answered none since the last closed (ms), `siblings` finds the relays already running that this one takes over from (siblings.mjs).
 * Resolves to the HTTP server once it listens, its `finish()` a deploy's stop: no new room, settled once the last one
 * it holds is left.
 */
export function startRelay({
  port = 0, origins = DEFAULT_ORIGINS, grace = 8000, faults = {}, log = defaultLog,
  agentOrigins = DEFAULT_AGENT_ORIGINS, agentTtl, fightToken = '', ping = PING, siblings: find,
} = {}) {
  const ORIGINS = originsFrom(origins);
  const agents = agentRooms({ origins: originsFrom(agentOrigins), ttl: agentTtl, faults, log });
  const fights = fightRooms({ token: fightToken, log, faults, changed: () => news() });
  /** room key -> { peers: peer id -> peer, meta: the host's room (rooms.mjs) or null for a room opened by no host } */
  const rooms = new Map();
  const siblings = siblingRelays({
    token: fightToken, find, log, changed: () => settle(),
    held: () => [...rooms.keys()],
    state: () => ({ finishing: finished !== null, service: fights.here }),
    ask: (key, n, reply) => fights.ask({ meta: {} }, key, reply, n),
  });
  /** stopping, once `finish` is called: what to call as the last room is left */
  let finished = null;
  /** the relays already running have said their rooms: healthy from then on */
  let ready = false;
  function news() { siblings.say({ t: 'state', finishing: finished !== null, service: fights.here }); }
  /** A stopping relay's fight service sent to the one taking over, and its stop settled once nothing is left here. */
  function settle() {
    if (!finished) return;
    if (fights.here && siblings.next()) fights.move();
    if (!rooms.size && !siblings.passing) finished();
  }
  function openRoom(key) {
    const room = { peers: new Map(), meta: null };
    rooms.set(key, room);
    siblings.say({ t: 'room', key, held: true });
    return room;
  }

  const tries = new PerMinute(TRIES_PER_MINUTE), lists = new PerMinute(LISTS_PER_MINUTE);

  const http = createServer((req, res) => {
    // (readable by our pages, which check it before opening a room)
    const origin = req.headers.origin ?? '';
    const cors = ORIGINS.has(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {};
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(ready ? 200 : 503, { 'content-type': 'text/plain', 'cache-control': 'no-store', ...cors });
      // (what it's still finishing, in the line Dokci reads from the health check, Dokci's ADR 0185)
      res.end(finished ? `ok\ndokci-finishing: ${rooms.size} rooms\n` : ready ? 'ok' : 'starting');
      return;
    }
    if (url.pathname === '/rooms' && req.method === 'GET') {
      const app = url.searchParams.get('app') ?? '';
      if (!ORIGINS.has(origin) || !NAME.test(app)) { res.writeHead(403, cors); res.end(); return; }
      const handed = siblings.handed(req);
      if (!handed && !lists.spend(addressOf(req))) { res.writeHead(429, { 'retry-after': '60', ...cors }); res.end(); return; }
      // (`most`: how many a room may be opened for, so a game asks for no more; one before rooms of 64 said none)
      const listed = listRooms(rooms, siteOf(origin), app, Date.now(), faults);
      // (the rooms of the relay it takes over from, or that takes over from it, are the page's to find too)
      void (handed ? Promise.resolve([]) : siblings.listed(req.url, origin)).then((others) => {
        const body = JSON.stringify({ rooms: listedFirst([...listed, ...others]), most: ROOM_MOST });
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors });
        res.end(body);
      });
      return;
    }
    res.writeHead(404); res.end();
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: MSG_MAX });

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://x'), [, path, app, code] = url.pathname.split('/');
    // (an agent's room is no co-op room: its own origins, codes and messages, agents.mjs)
    if (path === 'agent') { agents.upgrade(req, socket, head, app); return; }
    const handed = siblings.handed(req);
    // (a relay started beside this one by a deploy, proved by the same token: siblings.mjs)
    if (path === 'relay' && app === 'link' && siblings.on) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        ws.alive = true;
        ws.on('pong', () => { ws.alive = true; });
        fights.prove(ws, (m) => siblings.accept(ws, m, req.socket.remoteAddress ?? ''));
      });
      return;
    }
    // (our fight server's own socket: no page's, proved by its token, fights.mjs)
    if (path === 'fight' && app === 'service' && fights.on) {
      const next = finished && !handed ? siblings.next() : null;
      if (next) { siblings.pass(next, req, socket, head, false); return; }
      wss.handleUpgrade(req, socket, head, (ws) => {
        // (pinged as every socket is: never marked alive, the service was closed at every ping, every 20 s, and
        // reconnected 2 s later, a room's host asking meanwhile told the server was off)
        ws.alive = true;
        ws.on('pong', () => { ws.alive = true; });
        fights.serve(ws);
      });
      return;
    }
    const id = url.searchParams.get('id') ?? '', origin = req.headers.origin ?? '';
    // (the fight server's peer of a room: no page's, so no origin; only into a room whose host asked for it)
    const fight = url.searchParams.get('fs') === '1';
    const key = `${app}/${code}`, room = rooms.get(key);
    // (another relay's room, or a new one while this relay is only finishing its own: passed on, checked there)
    const other = path === 'room' && !room && !handed ? siblings.holder(key) ?? (finished && siblings.next()) : null;
    if (other) { siblings.pass(other, req, socket, head); return; }
    const unasked = fight && (!fights.on || !fights.expected(room));
    const bad = path !== 'room' || !NAME.test(app ?? '') || !NAME.test(code ?? '') || !NAME.test(id)
      || (!fight && !ORIGINS.has(origin)) || unasked;
    if (bad || (!room && rooms.size >= ROOMS_MAX)) {
      socket.end(`HTTP/1.1 ${bad ? 403 : 503} ${bad ? 'Forbidden' : 'Full'}\r\n\r\n`);
      return;
    }
    if (fight) {
      wss.handleUpgrade(req, socket, head, (ws) => fights.prove(Object.assign(ws, { wire: socket }), () => {
        if (rooms.get(key) === room) enter(ws, key, room, id, true);
        else ws.close(4003, 'gone');
      }));
      return;
    }
    const asHost = url.searchParams.get('host') === '1';
    // Older clients omit max and still expect four. Only an explicit choice opens a larger village.
    const opening = asHost ? openingOf(url.searchParams, ROOM_MOST) : null;
    const world = url.searchParams.get('world') === '1';
    wss.handleUpgrade(req, socket, head, (ws) => arrive(Object.assign(ws, { wire: socket, world }), key, id,
      { site: siteOf(origin), opening, address: addressOf(req) }));
  });

  const gather = new Gather();
  function pass(peer, frame) {
    if (peer.ws?.readyState !== 1) return;
    gather.send(peer.ws.wire, frame, peer.peers.size > CROWD);
  }
  function send(peer, msg) { pass(peer, framed(msg)); }
  function others(room, id, msg) {
    const frame = framed(msg);
    for (const [pid, p] of room.peers) if (pid !== id) pass(p, frame);
  }
  /** A Versus group can name the whole room. Skip the sender and send once per peer. */
  function toEach(peers, named, msg) {
    const frame = framed(msg);
    for (const pid of named) {
      const p = peers.get(pid);
      if (p) pass(p, frame);
    }
  }
  function deny(ws, why) { ws.send(JSON.stringify({ t: 'denied', why })); ws.close(4003, why); }

  /** A socket for room `key`: a host opening (or taking back) its room, a peer back within the grace, a joiner asked
   *  for the room's password, or let straight in. */
  function arrive(ws, key, id, { site, opening, address }) {
    let room = rooms.get(key);
    const known = room?.peers.has(id);
    if (opening && !known) {
      // (a host takes a room nobody holds: its own, opened afresh after the relay restarted and a guest came back first)
      const owner = room?.meta ? room.peers.get(room.meta.owner) : null;
      if (owner?.ws) { deny(ws, 'taken'); return; }
      room ??= openRoom(key);
      room.meta = { site, owner: id, pub: opening.pub, max: opening.max, lock: opening.lock ? 'pending' : null,
        card: null, cardAt: 0, since: room.meta?.since ?? Date.now() };
    }
    room ??= openRoom(key);
    const max = room.meta?.table ?? room.meta?.max ?? ROOM_MAX;
    if (!known && fights.players(room) >= max) { deny(ws, 'full'); dropIfEmpty(key, room); return; }
    const lock = room.meta?.lock;
    if (known || !lock || room.meta.owner === id) { enter(ws, key, room, id); return; }
    // a locked room: the joiner gives its password before it's in
    if (tries.spent(address)) { deny(ws, 'tries'); dropIfEmpty(key, room); return; }
    ws.send(JSON.stringify({ t: 'locked' }));
    const timer = setTimeout(() => ws.close(4003, 'password'), PASS_WAIT);
    ws.once('message', async (raw) => {
      clearTimeout(timer);
      let m;
      try { m = JSON.parse(raw.toString()); } catch { m = null; }
      const pw = m?.t === 'pass' ? passwordOf(m.pw) : null;
      const now = rooms.get(key);
      if (now !== room || ws.readyState !== 1) return;
      if (room.meta.lock === 'pending') { deny(ws, 'wait'); return; }
      const fits = pw !== null && (faults.anyPassword || await passwordFits(room.meta.lock, pw));
      if (!fits) {
        log('wrong password', key);
        if (!tries.spend(address)) { deny(ws, 'tries'); return; }
        deny(ws, 'password');
        return;
      }
      if (!room.peers.has(id) && fights.players(room) >= room.meta.max) { deny(ws, 'full'); return; }
      enter(ws, key, room, id);
    });
  }

  /** The player a room passes to as its host leaves (heirs.mjs: his machine fit to run its fight, the least round
   *  trip, the one in it longest; '' none: only its fight server, or nobody, is left). */
  function heirOf(room) {
    const tripOf = (peer) => (faults.tripsAlike ? 0 : peer.rtt ?? null);
    const players = [...room.peers].filter(([, peer]) => !peer.fight)
      .map(([id, peer]) => ({ id, open: Boolean(peer.ws), power: peer.power ?? null, rtt: tripOf(peer) }));
    // (our fight server in the room runs its fights: no player's machine does)
    const serverFights = [...room.peers.values()].some((peer) => peer.fight && peer.ws);
    return heirAmong(players, { serverFights, byJoin: Boolean(faults.heirByJoin) });
  }

  function dropIfEmpty(key, room) {
    if (room.peers.size || rooms.get(key) !== room) return;
    rooms.delete(key);
    siblings.say({ t: 'room', key, held: false });
    settle();
  }

  /** A room's host's ask for our fight server: this relay's, else a sibling's, which has it while a deploy goes on. */
  function askFights(room, key, reply, n) {
    const sibling = fights.here ? null : siblings.withService();
    if (!sibling) { fights.ask(room, key, reply, n); return; }
    const meta = room.meta;
    siblings.ask(sibling, key, n === 1 ? 1 : 0, (ok, why) => {
      if (ok) meta.fightAsked = true;
      reply({ t: 'fight', ok, ...(ok ? {} : { why: why || 'busy' }) });
    });
  }

  /** What a room's host alone may say of it: its password (once, as it opens) and its card. */
  async function fromHost(room, id, m) {
    const meta = room.meta;
    if (!meta || meta.owner !== id) return;
    if (m.t === 'table' && !meta.pub && !meta.lock && meta.max === ROOM_MAX
        && Number.isInteger(m.seats) && m.seats >= ROOM_MAX && m.seats <= 8) {
      meta.table = m.seats;
    } else if (m.t === 'lock' && meta.lock === 'pending') {
      const pw = passwordOf(m.pw);
      if (pw) meta.lock = await hashPassword(pw);
    } else if (m.t === 'card' && (meta.pub || faults.listPrivate)) {
      const card = cardOf(m.c);
      if (card) { meta.card = card; meta.cardAt = Date.now(); }
    }
  }

  /** `ws` into `room` as peer `id` (`fight`: the fight server's, marked so to the games). */
  function enter(ws, key, room, id, fight = false) {
    const peers = room.peers;
    let peer = peers.get(id);
    if (peer) {
      // back within the grace: the same peer, on a new socket
      clearTimeout(peer.gone); peer.gone = null;
      try { peer.ws?.terminate(); } catch { /* */ }
      peer.ws = ws;
    } else {
      peer = { ws, gone: null, fight, peers };
      peers.set(id, peer);
      others(room, id, JSON.stringify({ t: 'join', p: id, ...(fight ? { fs: 1 } : {}) }));
    }
    log('join', key, id, `(${peers.size} in the room${fight ? ', the fight server' : ''})`);
    const servers = [...peers].filter(([p, other]) => p !== id && other.fight).map(([p]) => p);
    const hi = { t: 'hi', self: id, peers: [...peers.keys()].filter((p) => p !== id), v: RELAY_VERSION, table: ROOM_MOST };
    ws.send(JSON.stringify(servers.length ? { ...hi, fs: servers } : hi));
    const bucket = { msgs: RATE.msgs * 2, bytes: RATE.bytes * 2, at: Date.now() };
    // Local to this socket, even when the same peer returns inside the grace period.
    // Keep ids only. A disconnected peer's socket must never receive new frames.
    let saved;
    const source = fight ? Buffer.from(String.fromCharCode(id.length) + id, 'ascii') : null;
    if (fight) peer.refresh = who => {
      if (!saved?.ids.has(who)) return;
      // A reconnect needs its own full table. Keep forwarding in-flight events to the other
      // sockets while the worker learns of the replacement and negotiates the list again.
      saved.binary?.delete(who);
      if (ws.readyState === 1) ws.send('{"t":"refreshWorld"}');
    };
    else for (const other of peers.values()) other.refresh?.(id);
    ws.alive = true;
    // (each pong timed: the round trip a room's heir is judged by, heirs.mjs; the first asked for at once)
    ws.on('pong', () => {
      ws.alive = true;
      const trip = Date.now() - ws.pingedAt;
      if (peer.ws === ws && Number.isFinite(trip)) peer.rtt = peer.rtt == null ? trip : peer.rtt * 0.7 + trip * 0.3;
    });
    ws.pingedAt = Date.now();
    ws.ping();
    ws.on('message', (raw, binary) => {
      const now = Date.now(), dt = (now - bucket.at) / 1000; bucket.at = now;
      bucket.msgs = Math.min(RATE.msgs * 2, bucket.msgs + dt * RATE.msgs) - 1;
      bucket.bytes = Math.min(RATE.bytes * 2, bucket.bytes + dt * RATE.bytes) - raw.length;
      if (bucket.msgs < 0 || bucket.bytes < 0 || peer.ws !== ws) return;
      if (binary) {
        // A client cannot provide a sender, a channel or an audience inside a binary frame.
        if (fight && saved?.binary?.size && raw.length >= 7 && raw.readUInt32LE(0) === saved.n) {
          toEach(peers, saved.binary, Buffer.concat([source, raw.subarray(4)]));
        }
        return;
      }
      let m;
      try { m = JSON.parse(raw.toString()); } catch { return; }
      // (the game's own ping, answered straight back for its round trip)
      if (m?.t === 'ping') { ws.send(JSON.stringify({ t: 'pong', n: m.n })); return; }
      if (m?.t === 'lock' || m?.t === 'card' || m?.t === 'table') { void fromHost(room, id, m); return; }
      if (m?.t === 'power') { peer.power = powerOf(m); return; }
      // (the host's ask for its fights on our server, answered by the service: fights.mjs)
      if (m?.t === 'fight?') {
        const reply = (answer) => send(peer, JSON.stringify({ ...answer, ...(m.n === 1 ? { n: 1 } : {}) }));
        if (room.meta?.owner === id) askFights(room, key, reply, m.n);
        return;
      }
      if (typeof m?.ch !== 'string') return;
      let named;
      if ('useTo' in m) {
        if (!saved || m.useTo !== saved.n || !Array.isArray(m.to) || m.to.length || 'saveTo' in m) return;
        named = saved.ids;
      } else if (Array.isArray(m.to)) {
        named = new Set(m.to.slice(0, ROOM_MOST).filter(pid => typeof pid === 'string' && pid !== id));
        if ('saveTo' in m) {
          if (!Number.isSafeInteger(m.saveTo) || m.saveTo <= 0 || m.to.length > ROOM_MOST ||
              !m.to.every(pid => typeof pid === 'string' && NAME.test(pid))) return;
          // A Versus roster can be registered by a control message before the first world.
          // A disconnected seat cannot receive anything. Rejoining invalidates the registration above.
          const packed = fight && named.size > 0 && [...named].every(pid => {
            const player = peers.get(pid);
            return player && !player.fight && (!player.ws || player.ws.world === true);
          });
          saved = { n: m.saveTo, ids: named, binary: packed ? new Set(named) : null };
          ws.send(JSON.stringify({ t: 'savedTo', n: saved.n, ...(packed ? { packed } : {}) }));
        }
      } else if ('saveTo' in m) return;
      if ('referee' in m) {
        // Never unwrap for another player or turn a missing group into a broadcast.
        if (!named || (m.ch !== 'pl' && m.ch !== 'ev') || !m.d?.packet) return;
        const referee = peers.get(m.referee);
        if (referee?.fight && !named.has(m.referee)) {
          send(referee, JSON.stringify({ ch: m.ch, d: m.d.packet, from: id }));
        }
      }
      const out = JSON.stringify({ ch: m.ch, d: m.d, from: id });
      if (typeof m.to === 'string') { const p = peers.get(m.to); if (p) send(p, out); }
      else if (named) toEach(peers, named, out);
      else others(room, id, out);
    });
    ws.on('close', (code) => {
      if (peer.ws !== ws) return;
      peer.ws = null;
      const leave = () => {
        peers.delete(id);
        // (the room's host gone: the room is the next player's, told with the leave, so no game takes it as the room
        // broken up, and only the new host may say what the room is: its card, its fights on our server)
        const heir = room.meta?.owner === id ? heirOf(room) : '';
        // (its card the old host's: the room listed again once the new one sends its own)
        if (heir) Object.assign(room.meta, { owner: heir, card: null, cardAt: 0, table: undefined });
        log('leave', key, id, `(${peers.size} in the room${heir ? `, ${heir} its host now` : ''})`);
        others(room, id, JSON.stringify({ t: 'leave', p: id, ...(heir ? { host: heir } : {}) }));
        dropIfEmpty(key, room);
      };
      // (closed by its game on purpose, it's gone at once: held for the grace, a joiner its host had turned away (a
      // name tag taken) kept its place, and its next try as another tag found the room full. A dropped socket is
      // held for the grace, to come back unseen)
      if (LEFT.has(code) && !faults.holdLeft) leave();
      else peer.gone = setTimeout(leave, grace);
    });
  }

  // a socket that stops answering pings is closed (and its peer leaves after the grace); old counts let go
  const pinger = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.pingedAt = Date.now();
      ws.ping();
    }
    tries.prune();
    lists.prune();
    agents.tick();
  }, ping);
  // (closed, its sockets go too: an upgraded socket holds the HTTP server open, which would never close)
  const closeHttp = http.close.bind(http);
  http.close = (done) => {
    clearInterval(pinger);
    for (const ws of wss.clients) ws.terminate();
    agents.close();
    fights.close();
    siblings.close();
    for (const room of rooms.values()) for (const peer of room.peers.values()) clearTimeout(peer.gone);
    return closeHttp(done);
  };

  http.finish = () => new Promise((resolve) => {
    finished = resolve;
    log('stopping: finishing', rooms.size, 'rooms');
    news();
    settle();
  });

  return new Promise((resolve) => http.listen(port, () => {
    void siblings.start(http.address().port).then(() => { ready = true; });
    log(`co-op relay on :${http.address().port}, origins ${ORIGINS.names.join(' ')}`);
    resolve(http);
  }));
}

function defaultLog(...a) { console.log(new Date().toISOString(), ...a); }

/** The other relays `name` stands for in the deploy's network: every address it has but this machine's own. */
async function relaysNamed(name, port) {
  const own = new Set(Object.values(networkInterfaces()).flat().map((face) => face.address));
  const found = await lookup(name, { all: true, family: 4 });
  return found.filter(({ address }) => !own.has(address)).map(({ address }) => ({ host: address, port }));
}

// run as the deploy's process (not when the tests or the lab import it)
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 8080), name = process.env.SIBLINGS ?? '';
  const started = startRelay({
    port, siblings: name ? () => relaysNamed(name, port) : undefined, origins: process.env.ORIGINS ?? DEFAULT_ORIGINS,
    agentOrigins: process.env.AGENT_ORIGINS ?? DEFAULT_AGENT_ORIGINS,
    fightToken: process.env.FIGHT_TOKEN ?? '',
  });
  let signals = 0;
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, async () => {
      // (the first SIGTERM, a deploy's, lets the rooms here finish; another signal leaves them now)
      if (signal === 'SIGTERM' && ++signals === 1) await (await started).finish();
      defaultLog('stopping');
      process.exit(0);
    });
  }
}

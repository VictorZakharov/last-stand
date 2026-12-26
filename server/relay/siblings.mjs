// The relays running side by side while a deploy replaces one (Dokci starts the new one first and leaves the old one
// to finish its rooms). Each tells the other which rooms it holds, and a socket for a room of the other's is passed on
// to it byte for byte, so a joiner, or a player back from a dropped connection, reaches the room's one relay whichever
// of the two the proxy picked. The relay started later dials those already there (`/relay/link`), proved by the token
// the fight service proves itself with; with no token, or alone, a relay has no siblings and works as one.
//   both ways  { t: 'state', finishing, service }   stopping and only finishing its rooms; whether it has the fights
//   both ways  { t: 'rooms', keys }                 every room it holds, as the link opens
//   both ways  { t: 'room', key, held }             a room opened or gone since
//   asking     { t: 'ask', ask, room, n }           its room's host asks for our fight server, which the other has
//   answering  { t: 'answer', ask, ok, why }
import { request } from 'node:http';
import { connect as connectTo } from 'node:net';
import WebSocket from 'ws';
import { tokenFits } from './fights.mjs';

/** marks what a sibling passed on (its value the token), so it's never passed on again */
const HANDED = 'x-relay-handed';
/** how long a relay that just started waits to hear its siblings' rooms before it says it's healthy (ms) */
const READY_WAIT = 1500;
/** how soon a lost sibling is dialled again, and how often one that never answered is (a relay from before links) */
const AGAIN = 1000;
const TRIES = 5;
/** how long a sibling has to take a passed-on socket, to list its rooms, and to answer an ask (ms) */
const CONNECT_WAIT = 3000;
const LIST_WAIT = 700;
const ANSWER_WAIT = 9000;

/**
 * This relay's siblings: `token` the one they share ('' none), `find` resolves to the addresses to dial
 * (`{ host, port }`, its own left out). `held` gives this relay's rooms' keys, `state` what it says of itself,
 * `ask(room, n, reply)` asks this relay's own fight service, `changed` hears of any link's news and any passed-on
 * socket's end.
 */
export function siblingRelays({
  token = '', find = async () => [], held, state, ask, changed = () => {}, log = () => {},
}) {
  /** every sibling linked now */
  const links = new Set();
  const tries = new Map();
  /** the sockets passed on through this relay, but the fight service's own */
  const passing = new Set();
  let port = 0, closed = false, asks = 0, looking = null;

  /** `ws` linked to the sibling at `address`: each says what it holds, then its news. Settled once it has said. */
  function link(ws, address) {
    const sibling = { ...address, ws, rooms: new Set(), finishing: false, service: false, asked: new Map() };
    const say = (message) => { if (ws.readyState === 1) ws.send(JSON.stringify(message)); };
    sibling.say = say;
    return new Promise((resolve) => {
      ws.on('message', (raw) => {
        let m;
        try { m = JSON.parse(raw.toString()); } catch { return; }
        if (m?.t === 'state') {
          sibling.finishing = m.finishing === true;
          sibling.service = m.service === true;
          changed();
        } else if (m?.t === 'rooms' && Array.isArray(m.keys)) {
          sibling.rooms = new Set(m.keys);
          resolve();
        } else if (m?.t === 'room') {
          if (m.held === true) sibling.rooms.add(m.key); else sibling.rooms.delete(m.key);
        } else if (m?.t === 'ask') {
          ask(String(m.room), m.n === 1 ? 1 : 0, ({ ok, why }) => say({ t: 'answer', ask: m.ask, ok, why }));
        } else if (m?.t === 'answer') answered(sibling, m.ask, m.ok === true, m.why);
      });
      ws.on('close', () => {
        links.delete(sibling);
        for (const number of [...sibling.asked.keys()]) answered(sibling, number, false, 'gone');
        log('sibling relay gone', address.host);
        changed();
        resolve();
      });
      links.add(sibling);
      log('sibling relay linked', address.host);
      say({ t: 'state', ...state() });
      say({ t: 'rooms', keys: held() });
    });
  }

  function answered(sibling, number, ok, why = '') {
    const wait = sibling.asked.get(number);
    if (!wait) return;
    sibling.asked.delete(number);
    clearTimeout(wait.timer);
    wait.reply(ok, why);
  }

  /** Dials the sibling at `address`: settled once it's linked and has said its rooms, or didn't answer. */
  function dial(address) {
    const name = `${address.host}:${address.port}`;
    return new Promise((resolve) => {
      const ws = new WebSocket(`ws://${name}/relay/link`, { handshakeTimeout: CONNECT_WAIT });
      ws.on('open', () => {
        tries.set(name, 0);
        ws.send(JSON.stringify({ t: 'auth', token, port }));
        void link(ws, address).then(resolve);
      });
      ws.on('error', () => {});
      ws.on('close', () => {
        tries.set(name, (tries.get(name) ?? 0) + 1);
        if (!closed && tries.get(name) < TRIES) again();
        resolve();
      });
    });
  }

  function again() {
    looking ??= setTimeout(() => { looking = null; void look(); }, AGAIN);
    looking.unref?.();
  }

  /** Every address found that isn't linked yet, dialled. */
  async function look() {
    let found = [];
    try { found = await find(); } catch { /* no name to find them by: alone */ }
    if (closed) return;
    const linked = new Set([...links].map((sibling) => `${sibling.host}:${sibling.port}`));
    await Promise.all(found.filter(({ host, port: at }) => !linked.has(`${host}:${at}`)).map(dial));
  }

  return {
    get on() { return token !== ''; },
    /** Looks for the relays already there, this one listening on `at`: settled once each has said its rooms, or after
     *  `READY_WAIT`. */
    start(at) {
      port = at;
      if (!token) return Promise.resolve();
      const late = new Promise((resolve) => { setTimeout(resolve, READY_WAIT).unref(); });
      return Promise.race([look(), late]);
    },
    /** A sibling that dialled us, its token checked (`m` its first message), its socket from `host`. */
    accept(ws, m, host) {
      const at = Number.isInteger(m.port) && m.port > 0 && m.port < 65536 ? m.port : port;
      void link(ws, { host: host.replace(/^::ffff:/, ''), port: at });
    },
    say(message) { for (const sibling of links) sibling.say(message); },
    /** the sibling holding room `key`, else null */
    holder: (key) => [...links].find((sibling) => sibling.rooms.has(key)) ?? null,
    /** a sibling that takes new rooms, else null */
    next: () => [...links].find((sibling) => !sibling.finishing) ?? null,
    withService: () => [...links].find((sibling) => sibling.service) ?? null,
    /** how many sockets go through this relay to a sibling's rooms */
    get passing() { return passing.size; },
    /** whether a sibling passed this request on */
    handed: (req) => tokenFits(token, req.headers[HANDED]),
    /** `sibling`'s fight service asked for `room`'s fights. */
    ask(sibling, room, n, reply) {
      const number = ++asks;
      const timer = setTimeout(() => answered(sibling, number, false, 'no answer'), ANSWER_WAIT);
      sibling.asked.set(number, { reply, timer });
      sibling.say({ t: 'ask', ask: number, room, n });
    },
    /** Upgrade `req` passed on to `sibling`, its bytes both ways from then on. `counted`: this relay waits for it. */
    pass(sibling, req, socket, head, counted = true) {
      const onward = connectTo({ host: sibling.host, port: sibling.port });
      const refuse = () => { if (!socket.destroyed) socket.end('HTTP/1.1 503 Unavailable\r\n\r\n'); onward.destroy(); };
      const timer = setTimeout(refuse, CONNECT_WAIT);
      let through = false;
      if (counted) passing.add(socket);
      const end = () => {
        clearTimeout(timer);
        socket.destroy();
        onward.destroy();
        if (passing.delete(socket)) changed();
      };
      onward.on('connect', () => {
        clearTimeout(timer);
        through = true;
        onward.setNoDelay(true);
        socket.setNoDelay(true);
        const lines = [`${req.method} ${req.url} HTTP/1.1`];
        for (let at = 0; at < req.rawHeaders.length; at += 2) {
          const name = req.rawHeaders[at];
          if (name.toLowerCase() !== HANDED) lines.push(`${name}: ${req.rawHeaders[at + 1]}`);
        }
        onward.write(`${lines.join('\r\n')}\r\n${HANDED}: ${token}\r\n\r\n`);
        if (head.length) onward.write(head);
        onward.pipe(socket);
        socket.pipe(onward);
      });
      onward.on('error', () => { if (through) end(); else refuse(); });
      socket.on('error', end);
      onward.on('close', () => { if (through) end(); });
      socket.on('close', end);
    },
    /** Every sibling's own listing of public rooms (`path` the page's ask, `origin` its page's); one that's late or
     *  fails lists none. */
    async listed(path, origin) {
      const lists = await Promise.all([...links].map((sibling) => new Promise((resolve) => {
        const asking = request({
          host: sibling.host, port: sibling.port, path, timeout: LIST_WAIT,
          headers: { origin, [HANDED]: token },
        }, (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (text) => { body += text; });
          res.on('error', () => resolve([]));
          res.on('end', () => {
            try { resolve(JSON.parse(body).rooms ?? []); } catch { resolve([]); }
          });
        });
        asking.on('timeout', () => asking.destroy());
        asking.on('error', () => resolve([]));
        asking.on('close', () => resolve([]));
        asking.end();
      })));
      return lists.flat();
    },
    close() {
      closed = true;
      clearTimeout(looking);
      for (const sibling of links) sibling.ws.terminate();
      for (const socket of passing) socket.destroy();
    },
  };
}

// The fight service's side of the relay: our dedicated server (server/fight) simulating rooms' fights, so one player's
// slow game no longer slows everyone's. The service holds one socket here (`/fight/service`) and joins each room it
// takes as a peer of it (`/room/<app>/<code>?id=<id>&fs=1`), both proved by the token both sides are given
// (`FIGHT_TOKEN`, Dokci's configuration; unset, no service is let in and every room's host runs its own fight). The
// relay marks the service's room peers to the games (`fs` in `hi` and `join`), so a game takes the server's word only
// from a peer the relay vouches for, never a player's page saying it's the server; and counts none of them among a
// room's players.
//   game -> relay    { t: 'fight?', n? }           a room's host asks for its runs' fights on the server (`n`: its
//                                                 second server, 1, for a room of two portal groups)
//   relay -> game    { t: 'fight', ok, why? }      the service's answer ('off': none here; 'busy...': its headroom)
//   relay -> service { t: 'open', room, ask, n }   a room asking (its key, the ask's number, which of its servers)
//   service -> relay { t: 'answer', ask, ok, why? } and it then joins the room as its peer
//   either -> relay  { t: 'auth', token }          the first message of a service's socket
import { createHash, timingSafeEqual } from 'node:crypto';

/** how long a service's socket has to prove itself (ms), and a room's ask to be answered */
const AUTH_WAIT = 5000;
const ANSWER_WAIT = 8000;
/** how a relay that's finishing closes the service's socket, for it to come back to the relay taking over */
const MOVED = { code: 1012, reason: 'moved' };
/** how the relay closes a service's socket: taken over by a service started later, or turned away as started earlier
 *  than the one it holds (server/fight/service.mjs reads both) */
export const REPLACED = { code: 1000, reason: 'replaced' };
export const OLDER = { code: 4009, reason: 'older' };

/** Whether `given` is `token` (compared in constant time: hashed alike first, so its length tells nothing). */
export function tokenFits(token, given) {
  if (!token || typeof given !== 'string') return false;
  const digest = (text) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(token), digest(given));
}

/**
 * The relay's fights: `token` the service proves itself with ('' none: no service), `log` the relay's. `faults` are
 * the lab's canaries alone: `counted` counts the server among a room's players. `changed` hears the service come and
 * go.
 */
export function fightRooms({ token = '', log = () => {}, faults = {}, changed = () => {} } = {}) {
  /** the service's socket, once it has proved itself, and when that service started (ms; 0 for one that never said) */
  let service = null;
  let serviceStarted = 0;
  let asks = 0;
  /** asks on their way to the service: their number -> the room's key, the answer's way back, its timer */
  const waiting = new Map();

  /** `ws` proved by its first message (the token), then `proved(message)`; else closed. */
  function prove(ws, proved) {
    const timer = setTimeout(() => ws.close(4003, 'auth'), AUTH_WAIT);
    ws.once('message', (raw) => {
      clearTimeout(timer);
      let m;
      try { m = JSON.parse(raw.toString()); } catch { m = null; }
      if (m?.t !== 'auth' || !tokenFits(token, m.token)) {
        log('fight service refused: wrong token');
        ws.close(4003, 'auth');
        return;
      }
      proved(m);
    });
  }

  /** The service's own socket: proved, then its answers to rooms' asks. */
  function serve(ws) {
    prove(ws, (m) => {
      const started = Number.isFinite(m.started) ? m.started : 0;
      // (a deploy starts the new service beside the old, Dokci's start-first: the one started last holds the relay,
      // and an older one trying again is turned away, never taking it back. Letting the last to connect in, the old
      // service of a deploy took the relay back from the new one, which then stayed off till it was gone)
      if (service && started < serviceStarted) {
        log('fight service refused: one started later holds the relay');
        ws.close(OLDER.code, OLDER.reason);
        return;
      }
      service?.close(REPLACED.code, REPLACED.reason);
      service = ws;
      serviceStarted = started;
      log('fight service in');
      changed();
      ws.on('message', (raw) => {
        let m;
        try { m = JSON.parse(raw.toString()); } catch { return; }
        if (m?.t === 'answer') answered(m.ask, m.ok === true, typeof m.why === 'string' ? m.why : '');
      });
      ws.on('close', () => {
        if (service !== ws) return;
        service = null;
        log('fight service gone');
        changed();
        for (const ask of [...waiting.keys()]) answered(ask, false, 'gone');
      });
    });
  }

  function answered(ask, ok, why) {
    const wait = waiting.get(ask);
    if (!wait) return;
    waiting.delete(ask);
    clearTimeout(wait.timer);
    if (ok) wait.room.fightAsked = true;
    wait.reply({ t: 'fight', ok, ...(ok ? {} : { why: why || 'busy' }) });
  }

  /** A room's host asks for its fights on the server (`n`: which of its servers, 0 or 1), told the service's answer
   *  (`reply`), or why there's none. */
  function ask(room, key, reply, n = 0) {
    if (!service || service.readyState !== 1) { reply({ t: 'fight', ok: false, why: 'off' }); return; }
    const number = ++asks;
    const timer = setTimeout(() => answered(number, false, 'no answer'), ANSWER_WAIT);
    waiting.set(number, { room: room.meta ?? room, reply, timer });
    service.send(JSON.stringify({ t: 'open', room: key, ask: number, n: n === 1 ? 1 : 0 }));
  }

  return {
    /** whether a service may be let in at all */
    get on() { return token !== ''; },
    /** whether the service holds its socket here now */
    get here() { return service?.readyState === 1; },
    /** The service sent to the relay taking over from this one. */
    move() { service?.close(MOVED.code, MOVED.reason); },
    serve,
    prove,
    ask,
    /** whether a room's server may come in: one its host asked for, and the service's answer let it */
    expected: (room) => room?.meta?.fightAsked === true,
    /** the room's players, its server's peers left out (a canary counts them) */
    players: (room) => [...room.peers.values()].filter((peer) => faults.counted || !peer.fight).length,
    close() {
      service?.terminate();
      for (const wait of waiting.values()) clearTimeout(wait.timer);
      waiting.clear();
    },
  };
}

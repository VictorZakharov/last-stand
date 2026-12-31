// One room's fight in the fight service (service.mjs): the server's build of the fight (`dist/fight.js`, its peer of a
// room `src/headless/fightPeer.ts`) joined to the room through the relay as its fight server's peer (`&fs=1`, proved
// by the service's token: server/relay/fights.mjs), stepped at `STEP_HZ` on the clock. Each second it tells the
// service how long its steps took and their 90th percentile (its headroom, headroom.mjs), and around a battleground's
// build that one is building. It ends once the room has had no player for `EMPTY_S`, or the relay lets it go. Told the
// service is stopping (`finish`), it leaves the room as soon as no run is under way there: the room's host then asks
// for a server again, and its next run is the new service's (src/net/session.ts `peerLeft`).
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import { p90 } from './headroom.mjs';
import { rewardReceipt } from './reward.mjs';

const { bundle, relay, token, room, id, emptyS = 30, finishNow = false } = workerData;
/** how often the fight steps (Hz): `lab coop --scenarios server` steps it so too */
export const STEP_HZ = 30;
/** the longest step taken at once (s): a stall caught up in steps no longer than this */
const MOST_STEP = 0.1;
/** how long a room with no player in it is kept (s): `emptyS`, 30 unless the lab says */
const EMPTY_S = emptyS;

const fight = await import(pathToFileURL(bundle).href);
const targets = new fight.RelayTargets();
const worlds = new fight.WorldWriter();
const FAST_HZ = 60;
let rate = STEP_HZ;
const players = new Set();
let ws = null;
let lastStep = performance.now();
let steps = [];
let emptySince = performance.now();
let ended = false;
/** the service is stopping: the room left once no run is under way in it */
let finishing = false;

/** The room's message to send, through the relay (to one peer, a list of them, or every other). */
function send(ch, data, to) {
  if (ws?.readyState !== WebSocket.OPEN) return;
  const packet = targets.packet(ch, data, to);
  // A control message can register a different group before its first world.
  if (packet.saveTo) worlds.reset();
  if (ch === 'w' && data.s) {
    data.hz = rate;
    if (targets.packed && packet.useTo) {
      const bytes = worlds.pack(packet.useTo, data);
      if (bytes) { ws.send(bytes); return; }
    }
    worlds.reset();
  }
  ws.send(JSON.stringify(packet));
}

const peer = fight.openPeer({ self: id, send,
  bank(to, nonce, hero, gear, run) {
    send('ctl', { t: 'odoBank', receipt: rewardReceipt(token, nonce, hero, gear, run) }, to);
  },
});

/** A peer come into the room (`fs`: another server's, which plays no part). */
function met(p, fs) {
  if (fs || players.has(p)) return;
  players.add(p);
  peer.joined(p);
}

function gone(p) {
  if (!players.delete(p)) return;
  peer.left(p);
  if (!players.size) emptySince = performance.now();
}

/** A message of the relay's, or of a peer's through it. */
function heard(text) {
  let m;
  try { m = JSON.parse(text); } catch { return; }
  // Only the roster carries an array. A second server joins with the scalar flag fs=1.
  if (m.t === 'hi') {
    targets.version = m.v ?? 0;
    const servers = new Set(m.fs ?? []);
    for (const p of m.peers ?? []) met(p, servers.has(p));
  } else if (m.t === 'savedTo') targets.saved(m.n, m.packed);
  else if (m.t === 'refreshWorld') {
    targets.reset();
    worlds.reset();
  }
  else if (m.t === 'join') met(m.p, m.fs === 1);
  else if (m.t === 'leave') gone(m.p);
  else if (typeof m.ch === 'string' && players.has(m.from)) {
    // (a run's start builds its battleground, a second of a core: the service counts the builds under way)
    const builds = m.ch === 'ctl' && m.d?.t === 'fight';
    if (builds) parentPort.postMessage({ type: 'building', on: true });
    try {
      peer.hear(m.ch, m.d, m.from);
    } finally {
      if (builds) parentPort.postMessage({ type: 'building', on: false });
    }
  }
}

function end(why) {
  if (ended) return;
  ended = true;
  ws?.close(1000, 'left');
  parentPort.postMessage({ type: 'ended', why });
  process.exit(0);
}

/** The room joined through the relay, the service's token its first word. */
function connect() {
  ws = new WebSocket(`${relay}/room/${room}?id=${id}&fs=1`);
  ws.addEventListener('open', () => ws.send(JSON.stringify({ t: 'auth', token })));
  ws.addEventListener('message', (event) => heard(String(event.data)));
  ws.addEventListener('close', (event) => end(`the relay closed it (${event.code})`));
}

/** One step of the fight, as much of the clock as has gone (in steps of at most `MOST_STEP`), timed. */
function step() {
  const now = performance.now();
  let owed = Math.min(1, (now - lastStep) / 1000);
  lastStep = now;
  while (owed > 1e-4) {
    const dt = Math.min(owed, MOST_STEP);
    owed -= dt;
    const start = performance.now();
    // Events go through on every step. Only the freshest state is useful after a stall.
    peer.step(dt, owed <= 1e-4);
    steps.push(performance.now() - start);
  }
  if (!players.size && now - emptySince > EMPTY_S * 1000) end('empty');
}

/** Whether a run is under way in the room: begun, and not over (its phase '' between runs). */
function runUnderWay(state) {
  return state.phase !== '' && state.phase !== 'over';
}

/** Each second, the service told its steps' busy time and their 90th percentile; a room of a stopping service left
 *  once no run is under way. */
function report() {
  if (finishing && !runUnderWay(peer.state())) end('the service is stopping, and no run is under way');
  const busyMs = steps.reduce((sum, ms) => sum + ms, 0);
  parentPort.postMessage({ type: 'stats', busyMs, p90Ms: p90(steps) });
  steps = [];
}

// Only a fully opted-in audience gets the faster simulation. Keep one deadline, avoiding both
// the 16 ms interval's 62.5 Hz and bursts of overdue snapshots after a stall.
let deadline = performance.now();
function schedule() {
  rate = targets.packed ? FAST_HZ : STEP_HZ;
  const period = 1000 / rate;
  const now = performance.now();
  deadline += period;
  if (deadline <= now) deadline = now + period;
  setTimeout(() => { step(); schedule(); }, Math.ceil(deadline - now));
}

connect();
schedule();
setInterval(report, 1000);
parentPort.on('message', (message) => {
  if (message?.type === 'close') end('the service closed');
  // (the lab's canary: the room left at once, a run under way or not)
  else if (message?.type === 'finish' && finishNow) end('the service closed');
  else if (message?.type === 'finish') finishing = true;
});

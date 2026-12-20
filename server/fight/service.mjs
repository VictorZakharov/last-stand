// The fight service: our dedicated server for co-op fights (the dedicated server's step 2). It holds one socket to the
// relay (`/fight/service`, proved by `FIGHT_TOKEN`: server/relay/fights.mjs), takes each room whose host asks while its
// measured headroom allows (headroom.mjs), and runs each room's fight in a worker of its own (room.worker.mjs, on the
// server's build, `dist/fight.js`: `npm run fight:build`), a worker a room as `lab fight` found best (#1009).
//   GET /health   200 with what it holds (its rooms, its cores' share, whether it would take one now), and its
//                 rooms in play as Dokci reads them (`dokci`: `healthAnswer`)
// Stopped (SIGTERM, as a deploy stops the old service once the new one serves), it takes no new room and each room's
// worker leaves its room once no run is under way there; it exits when the last has. A second signal (or SIGINT)
// leaves every room at once, as Docker's stop at the end of the service's `stop_grace_period` does.
// Run as the deploy's process (`RELAY_URL`, `FIGHT_TOKEN`, `PORT`); `startService` runs it in-process (`lab
// fightservice`). With no token it takes nothing and says so: every room's host runs its own fight.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { Headroom } from './headroom.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
export const FIGHT_BUNDLE = `${HERE}dist/fight.js`;
const ROOM_WORKER = `${HERE}room.worker.mjs`;
/** each room's worker's heap, held as `lab fight` holds it (its 33 MB a room) */
const ROOM_LIMITS = { maxYoungGenerationSizeMb: 8, maxOldGenerationSizeMb: 96 };
/** how soon a lost socket to the relay is tried again (ms) */
const AGAIN_MS = 2000;
/** how soon a service the relay took off or turned away for one started later tries again (ms): it gets back in
 *  only once that one is gone */
const AGAIN_REPLACED_MS = 10_000;
/** how long a socket the relay has not turned away stays open before this service counts as holding the relay */
const HOLDS_AFTER_MS = 1000;
/** how long a room's worker has to leave its room as the service closes (ms) */
const LEAVE_WAIT_MS = 1000;
/** how the relay closes a service's socket: taken over by one started later, or turned away as started earlier than
 *  the one it holds (server/relay/fights.mjs) */
export const REPLACED = { code: 1000, reason: 'replaced' };
export const OLDER = { code: 4009, reason: 'older' };

/** The cores and memory this process may use: its container's share (cgroup v2), else the machine's. */
export function machine() {
  const read = (file) => {
    try { return readFileSync(file, 'utf8').trim(); } catch { return ''; }
  };
  const [quota, period] = read('/sys/fs/cgroup/cpu.max').split(' ');
  const cores = quota && quota !== 'max' ? Number(quota) / Number(period) : availableParallelism();
  const memory = read('/sys/fs/cgroup/memory.max');
  const memoryMb = (memory && memory !== 'max' ? Number(memory) : totalmem()) / 2 ** 20;
  return { cores, memoryMb };
}

const usedMb = () => process.memoryUsage().rss / 2 ** 20;

/**
 * The service on relay `relay` (ws://host:port), proved by `token`. `bundle` the server's build of the fight,
 * `limits` and `cores`/`memoryMb` its headroom's (the machine's by default), `emptyS` how long a room with no player
 * is kept (s; the worker's 30 by default), `started` when it started (ms: the relay keeps the service started last),
 * `againReplacedMs` how soon it tries again once one started later holds the relay, `faults` the lab's canaries alone
 * (`admitAll`: every room taken whatever its headroom; `finishNow`: a stopping service's rooms left at once).
 * Returns its handle once its socket is open.
 */
export async function startService({
  relay, token, bundle = FIGHT_BUNDLE, limits, cores, memoryMb, emptyS, started = Date.now(),
  againReplacedMs = AGAIN_REPLACED_MS, faults = {}, log = defaultLog,
}) {
  const box = machine();
  const headroom = new Headroom({ cores: cores ?? box.cores, memoryMb: memoryMb ?? box.memoryMb, limits });
  /** each room's worker, by the room's key */
  const rooms = new Map();
  let ws = null;
  let closed = false;
  /** stopping: no new room, each room left once no run is under way in it */
  let finishing = false;
  /** a service started later holds the relay: this one only finishes its rooms, and tries again now and then */
  let replaced = false;
  let opened;
  const open = new Promise((resolve) => { opened = resolve; });
  const now = () => performance.now() / 1000;

  function answer(ask, ok, why = '') {
    ws?.send(JSON.stringify({ t: 'answer', ask, ok, ...(why ? { why } : {}) }));
  }

  /** A room's host asks: taken while its headroom allows (a worker of its own joins it), else told why not. A room
   *  of two portal groups asks for a second server (`n` 1), a worker of its own beside the first. */
  function take(room, ask, n = 0) {
    const key = n === 1 ? `${room}#1` : room;
    if (rooms.has(key)) { answer(ask, true); return; }
    const verdict = faults.admitAll ? { ok: true } : headroom.admit(now(), usedMb());
    if (!verdict.ok) {
      log('refused', room, verdict.why);
      answer(ask, false, verdict.why);
      return;
    }
    const id = `fs${randomBytes(5).toString('hex')}`;
    const workerData = { bundle, relay, token, room, id, emptyS, finishNow: Boolean(faults.finishNow) };
    const worker = new Worker(ROOM_WORKER, { workerData, resourceLimits: ROOM_LIMITS });
    rooms.set(key, worker);
    worker.on('message', (message) => heard(key, message));
    worker.on('error', (error) => log('room', key, 'failed', error.message));
    worker.on('exit', () => {
      if (rooms.get(key) === worker) rooms.delete(key);
      headroom.forget(key);
    });
    log('took', key, `(${rooms.size} rooms)`);
    // (taken once its worker is under way: it joins the room once the host has heard the yes)
    answer(ask, true);
  }

  function heard(room, message) {
    if (message.type === 'stats') headroom.record(room, now(), message.busyMs, message.p90Ms);
    else if (message.type === 'building') headroom.building(message.on ? 1 : -1);
    else if (message.type === 'ended') log('room', room, 'ended:', message.why);
  }

  function connect() {
    // (a try again that was due as the service closed)
    if (closed) return;
    const socket = new WebSocket(`${relay}/fight/service`);
    ws = socket;
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ t: 'auth', token, started }));
      log(`on the relay ${relay}`);
      // (the relay answers a service it lets in with nothing, and closes one it turns away at once: still open a
      // moment on, this one holds the relay)
      setTimeout(() => { if (ws === socket && socket.readyState === WebSocket.OPEN) replaced = false; }, HOLDS_AFTER_MS);
      opened();
    });
    socket.addEventListener('message', (event) => {
      let m;
      try { m = JSON.parse(String(event.data)); } catch { return; }
      if (m.t === 'open' && typeof m.room === 'string') take(m.room, m.ask, m.n);
    });
    socket.addEventListener('close', (event) => {
      if (ws !== socket || closed) return;
      // (a service started later holds the relay: a deploy starts the new one beside this one, Dokci's start-first.
      // This one keeps its rooms, whose workers have sockets of their own, and takes no new one; it tries again
      // seldom, and the relay turns it away while the later one is in. Once that one is gone, it's let back in)
      const isReplaced = (event.code === REPLACED.code && event.reason === REPLACED.reason)
        || (event.code === OLDER.code && event.reason === OLDER.reason);
      if (isReplaced && !replaced) log('a service started later holds the relay: finishing my', rooms.size, 'rooms');
      replaced = isReplaced;
      setTimeout(connect, isReplaced ? againReplacedMs : AGAIN_MS);
    });
    socket.addEventListener('error', () => {});
  }

  connect();
  await open;
  return {
    /** what it holds now: its rooms, its cores' share, whether it would take one more */
    state: () => ({
      rooms: rooms.size,
      replaced,
      finishing,
      cores: headroom.cores,
      share: headroom.cpuShare(now()),
      admits: headroom.admit(now(), usedMb()),
    }),
    headroom,
    /** Stops taking rooms, and has each room's worker leave once no run is under way in it: settled once none is
     *  left. */
    finish() {
      closed = true;
      finishing = true;
      ws?.close(1000, 'left');
      const workers = [...rooms.values()];
      log('stopping: finishing the runs of', workers.length, 'rooms');
      for (const worker of workers) worker.postMessage({ type: 'finish' });
      return Promise.all(workers.map((worker) => new Promise((resolve) => {
        worker.once('exit', resolve);
      })));
    },
    async close() {
      closed = true;
      ws?.close(1000, 'left');
      await Promise.all([...rooms.values()].map(leaveRoom));
      rooms.clear();
    },
  };
}

/** A room's worker asked to leave its room (its socket closed as a peer leaving, so the room hears it at once: a
 *  socket dropped is held by the relay for its grace, 8 s), then ended, at most `LEAVE_WAIT_MS` later. */
function leaveRoom(worker) {
  const exited = new Promise((resolve) => worker.once('exit', resolve));
  worker.postMessage({ type: 'close' });
  const late = new Promise((resolve) => setTimeout(resolve, LEAVE_WAIT_MS).unref());
  return Promise.race([exited, late]).then(() => worker.terminate());
}

/** `/health`'s answer: what `service` holds (null while the relay isn't reached yet, or with no token), and its
 *  rooms in play in the line Dokci looks for in the health check's output, `dokci-finishing: N rooms` (Dokci's ADR
 *  0185: shown on the environment's page while an old service finishes after a deploy stopped it). Always said, 0
 *  too, and short: Dokci keeps only the tail of the output. */
export function healthAnswer(service, token) {
  const waiting = { on: Boolean(token), relay: token ? 'not reached yet' : 'no token' };
  const state = service ? { on: true, ...service.state() } : waiting;
  return { ...state, dokci: `dokci-finishing: ${service ? state.rooms : 0} rooms` };
}

/** Serves `/health` on `port` (0: any free one), its answer `answer()`'s. Kept open while a stopped service finishes
 *  its rooms, so Dokci's count goes down to the last. */
export function serveHealth(port, answer) {
  return createServer((req, res) => {
    if (req.url !== '/health') { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(answer()));
  }).listen(port);
}

function defaultLog(...words) { console.log(new Date().toISOString(), ...words); }

// run as the deploy's process (not when the lab imports it)
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const token = process.env.FIGHT_TOKEN ?? '';
  const relay = process.env.RELAY_URL ?? 'ws://relay:8080';
  let service = null;
  // (its health answered at once, the relay reached when it's up: it may start after the service)
  if (token) void startService({ relay, token }).then((started) => { service = started; });
  else defaultLog('no FIGHT_TOKEN: the service takes no room, and every room\'s host runs its own fight');
  serveHealth(Number(process.env.PORT ?? 8080), () => healthAnswer(service, token));
  let signals = 0;
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, async () => {
      // (the first SIGTERM finishes the runs under way; another signal leaves the rooms now)
      if (signal === 'SIGTERM' && ++signals === 1 && service) {
        await service.finish();
        defaultLog('every run finished: stopping');
      } else {
        await service?.close();
      }
      process.exit(0);
    });
  }
}

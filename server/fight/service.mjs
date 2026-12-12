// The fight service: our dedicated server for co-op fights (the dedicated server's step 2). It holds one socket to the
// relay (`/fight/service`, proved by `FIGHT_TOKEN`: server/relay/fights.mjs), takes each room whose host asks while its
// measured headroom allows (headroom.mjs), and runs each room's fight in a worker of its own (room.worker.mjs, on the
// server's build, `dist/fight.js`: `npm run fight:build`), a worker a room as `lab fight` found best (#1009).
//   GET /health   200 with what it holds (its rooms, its cores' share, whether it would take one now)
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
/** how the relay closes a service's socket when a newer one proves itself (server/relay/fights.mjs) */
export const REPLACED = { code: 1000, reason: 'replaced' };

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
 * is kept (s; the worker's 30 by default), `faults` the lab's canaries alone
 * (`admitAll`: every room taken whatever its headroom). Returns its handle once its socket is open.
 */
export async function startService({
  relay, token, bundle = FIGHT_BUNDLE, limits, cores, memoryMb, emptyS, faults = {}, log = defaultLog,
}) {
  const box = machine();
  const headroom = new Headroom({ cores: cores ?? box.cores, memoryMb: memoryMb ?? box.memoryMb, limits });
  /** each room's worker, by the room's key */
  const rooms = new Map();
  let ws = null;
  let closed = false;
  /** a newer service took the relay: this one only finishes its rooms */
  let replaced = false;
  let opened;
  const open = new Promise((resolve) => { opened = resolve; });
  const now = () => performance.now() / 1000;

  function answer(ask, ok, why = '') {
    ws?.send(JSON.stringify({ t: 'answer', ask, ok, ...(why ? { why } : {}) }));
  }

  /** A room's host asks: taken while its headroom allows (a worker of its own joins it), else told why not. */
  function take(room, ask) {
    if (rooms.has(room)) { answer(ask, true); return; }
    const verdict = faults.admitAll ? { ok: true } : headroom.admit(now(), usedMb());
    if (!verdict.ok) {
      log('refused', room, verdict.why);
      answer(ask, false, verdict.why);
      return;
    }
    const id = `fs${randomBytes(5).toString('hex')}`;
    const workerData = { bundle, relay, token, room, id, emptyS };
    const worker = new Worker(ROOM_WORKER, { workerData, resourceLimits: ROOM_LIMITS });
    rooms.set(room, worker);
    worker.on('message', (message) => heard(room, message));
    worker.on('error', (error) => log('room', room, 'failed', error.message));
    worker.on('exit', () => {
      if (rooms.get(room) === worker) rooms.delete(room);
      headroom.forget(room);
    });
    log('took', room, `(${rooms.size} rooms)`);
    // (taken once its worker is under way: it joins the room once the host has heard the yes)
    answer(ask, true);
  }

  function heard(room, message) {
    if (message.type === 'stats') headroom.record(room, now(), message.busyMs, message.p90Ms);
    else if (message.type === 'building') headroom.building(message.on ? 1 : -1);
    else if (message.type === 'ended') log('room', room, 'ended:', message.why);
  }

  function connect() {
    const socket = new WebSocket(`${relay}/fight/service`);
    ws = socket;
    socket.addEventListener('open', () => {
      socket.send(JSON.stringify({ t: 'auth', token }));
      log(`on the relay ${relay}`);
      opened();
    });
    socket.addEventListener('message', (event) => {
      let m;
      try { m = JSON.parse(String(event.data)); } catch { return; }
      if (m.t === 'open' && typeof m.room === 'string') take(m.room, m.ask);
    });
    socket.addEventListener('close', (event) => {
      if (ws !== socket || closed) return;
      // (a newer service took the relay from this one: a deploy starts the new one beside it, Dokci's start-first.
      // Trying again would take the relay back, the two pushing each other off till this one stops; it keeps its
      // rooms, whose workers have sockets of their own, and takes no new one)
      if (event.code === REPLACED.code && event.reason === REPLACED.reason) {
        replaced = true;
        log('replaced on the relay by a newer service: finishing my', rooms.size, 'rooms');
        return;
      }
      setTimeout(connect, AGAIN_MS);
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
      cores: headroom.cores,
      share: headroom.cpuShare(now()),
      admits: headroom.admit(now(), usedMb()),
    }),
    headroom,
    async close() {
      closed = true;
      ws?.close(1000, 'left');
      await Promise.all([...rooms.values()].map((worker) => worker.terminate()));
      rooms.clear();
    },
  };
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
  createServer((req, res) => {
    if (req.url !== '/health') { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    const waiting = { on: Boolean(token), relay: token ? 'not reached yet' : 'no token' };
    res.end(JSON.stringify(service ? { on: true, ...service.state() } : waiting));
  }).listen(Number(process.env.PORT ?? 8080));
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, async () => {
      await service?.close();
      process.exit(0);
    });
  }
}

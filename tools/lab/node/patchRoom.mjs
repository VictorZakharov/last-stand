// One cold room for lab patch, in a process of its own: its groups' fights played for `seconds`, then, with
// `recover`, its memory handed to a fresh process (patchResume.mjs) and both rooms' next second compared.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { unpack } from '../../../server/patch/pack.ts';
import { PatchLoad, TICK_RATE, checkpointRows, poseCounts } from './patchLoad.mjs';
import { costs, measuredRoom, pauses, pressure, timing } from './patchMeasure.mjs';

const input = process.argv[2] === '-' ? readFileSync(0, 'utf8') : process.argv[2];
const { heap, isolate, groups, seconds, active, recover, unseen, entry, poses, gear, stalls } = JSON.parse(input);
const { server, saves, captures, encodes } = await measuredRoom(entry, gear !== undefined);
/** the last seconds, over which a tick that writes the fight down is held to those that only step it */
const STEADY = 5;

// The resumed process only consumes the saved specs. Never boot the game to generate them twice.
const docker = gear !== undefined;
const aiSpecs = docker ? (_count, _wave, _level, seed) => gear[seed]
  : groups.some(group => group.ai) ? (await import('../../../server/patch/aiSpecs.ts')).aiSpecs : undefined;
const load = new PatchLoad(server, groups, { active, unseen, aiSpecs });
if (isolate) {
  const { startClients } = await import('./patchClients.mjs');
  load.clients = await startClients(groups);
}
const joins = load.join(), start = load.start();
// The lab controls Date.now and performance.now. Pace against the real monotonic clock on Linux.
const clock = () => Number(process.hrtime.bigint()) / 1e6;
const period = 1000 / TICK_RATE;
const began = clock();
const read = file => readFileSync(file, 'utf8');
let pause, windowMs;
async function step(diagnose = false) {
  const before = diagnose && pressure(read);
  const start = docker && clock();
  const ms = await load.tick();
  if (docker) windowMs = clock() - start;
  if (before) pause = pauses(before, pressure(read));
  if (docker) {
    const wait = began + load.ticks.length * period - clock();
    if (wait > 0) await sleep(wait);
  }
  return ms;
}
while (load.groups.some(group => !group.ready) && load.ticks.length < 600) await step();
assert.ok(load.groups.every((group) => group.ready), 'every arena stood within 20 seconds');
const loading = load.ticks.length;
function throttles() {
  try {
    const count = /^nr_throttled (\d+)$/m.exec(readFileSync('/sys/fs/cgroup/cpu.stat', 'utf8'));
    return count ? Number(count[1]) : null;
  } catch {
    return null;
  }
}
// Native diagnostic only. Include short-lived allocations even if a minor GC ran before the fight ended.
let sampler;
if (heap) {
  const { Session } = await import('node:inspector/promises');
  sampler = new Session();
  sampler.connect();
  await sampler.post('HeapProfiler.startSampling', {
    samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
  });
}
const prior = docker ? throttles() : null;
const fighting = clock();

const wrote = [], stepped = [];
let saved = 0, writes = 0;
const checkpoints = new Set(), deadlines = [];
const points = () => load.groups.map((group) => load.save(group)?.point?.tick).join();
for (let i = 0, before = points(); i < seconds * TICK_RATE; i++) {
  const priorSaves = saves?.length, priorCaptures = captures?.length, priorEncodes = encodes?.length;
  const ms = await step(docker && stalls);
  const current = points();
  if (docker) {
    const { input, inputWall, step: work } = load.samples.at(-1);
    const phase = captures.length > priorCaptures ? 'capture' : encodes.length > priorEncodes ? 'encode' : 'save';
    const sample = phase === 'capture' ? captures.at(-1) : phase === 'encode' ? encodes.at(-1)
      : saves.length === priorSaves ? null : saves.at(-1);
    deadlines.push({
      pause, windowMs, wall: sample?.wall, collections: sample?.collections,
      tick: i + 1, ms, inputWall, input, work, phase, save: sample?.ms ?? 0, wrote: current !== before,
    });
  }
  if (current !== before) writes++;
  if (i > (seconds - STEADY) * TICK_RATE) (current === before ? stepped : wrote).push(ms);
  if (poses && current !== before) {
    for (const group of load.groups) {
      const point = load.save(group)?.point;
      if (point) checkpoints.add(point.fight);
    }
  }
  before = current;
  if (i % 10 === 9) saved = Math.max(saved, Buffer.byteLength(JSON.stringify(load.room.memory)));
}
const elapsed = (clock() - fighting) / 1000;
if (sampler) {
  const { profile } = await sampler.post('HeapProfiler.stopSampling');
  sampler.disconnect();
  const { writeFileSync } = await import('node:fs');
  writeFileSync(heap, JSON.stringify(profile));
}
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;
const result = {
  cpu: process.threadCpuUsage ? 'thread' : 'process',
  streams: load.streams,
  joins,
  start,
  loading,
  seconds: load.ticks.length / TICK_RATE,
  setup: load.busiest(),
  combat: load.busiest(loading + TICK_RATE),
  saved,
  write: middle(wrote) - middle(stepped),
  heap: process.memoryUsage().heapUsed,
  sends: { ...load.sends, second: load.sends.count / (load.ticks.length / TICK_RATE) },
  groups: load.groups.map(group => ({
    biome: group.biome, most: group.most, worlds: group.worlds.length, held: group.held.size,
    ai: group.aiWords.length, controls: group.controls(load.samples), full: group.full,
  })),
};
if (docker) {
  const after = throttles();
  if (groups[0].full) {
    assert.equal(writes, Math.floor(seconds), 'one durable checkpoint per second of the full fight');
    assert.equal(saves.length, writes, 'instrumented every checkpoint');
  }
  const cpu = load.samples.slice(loading).map(({ input, step }) => ({ ms: input + step }));
  result.paced = {
    save: costs(saves), cpu: costs(cpu), capture: costs(captures), encode: costs(encodes),
    ...timing(deadlines, period),
    window: costs(deadlines.map(tick => ({ ms: tick.windowMs }))),
    lateWindows: deadlines.filter(tick => tick.windowMs > period).length,
    writes, throttles: prior === null || after === null ? 'unknown' : after - prior,
    elapsed, rss: process.resourceUsage().maxRSS,
  };
}
// Decode after clocking the room. The referee never runs these diagnostics.
if (poses) {
  const points = [...checkpoints].map(unpack);
  result.poses = poseCounts(points);
  result.rows = checkpointRows(points);
}
if (recover) {
  // (the worst a restart finds: a second's steps to take again since the last checkpoint)
  const [first] = load.groups;
  const { point, ticks } = load.save(first);
  // A split save publishes one tick after capture. Stop on the next capture, with the previous
  // checkpoint still durable. Older builds capture and publish together on the second boundary.
  const tail = point && 'mark' in point ? Math.max(0, point.tick + TICK_RATE - ticks)
    : TICK_RATE - 1 - ticks % TICK_RATE;
  for (let i = 0; i < tail; i++) await load.tick();
  const savedPoint = load.save(first).point;
  if (first.full && writes) {
    const fromPoint = load.save(first).ticks - savedPoint.tick;
    assert.equal(fromPoint, 'mark' in savedPoint ? TICK_RATE : TICK_RATE - 1);
    assert.ok(load.save(first).inputs.some(([, , action]) => action[0] === 'vsc'), 'tail includes player steering');
  }
  // Keep steering until just before publication, so replay must consume real input under the same quota.
  load.active = false;
  const memory = JSON.stringify(load.room.memory);
  for (const group of load.groups) group.worlds.length = group.aiWords.length = 0;
  const child = fileURLToPath(new URL('./patchResume.mjs', import.meta.url));
  const args = [child, JSON.stringify(groups), entry, docker ? 'docker' : 'local'];
  // Use the same V8 optimization limit on the cold recovery process as in the live container.
  if (docker) args.unshift(...process.execArgv);
  const resumed = JSON.parse(execFileSync(process.execPath, args, {
    input: memory, encoding: 'utf8', timeout: 30000,
  }));
  for (let i = 0; i < resumed.ticks + TICK_RATE; i++) await load.tick();
  for (const [index, group] of load.groups.entries()) {
    const same = (told, uninterrupted, what) => assert.deepEqual(told,
      JSON.parse(JSON.stringify(uninterrupted.slice(0, told.length))), `recovered ${what} changed`);
    const worlds = resumed.worlds[index], aiWords = resumed.aiWords[index];
    assert.ok(worlds.length >= 20, 'the recovered fight went on');
    assert.ok(aiWords.length >= 20 * Math.min(1, group.ai), 'the recovered AI heroes played on');
    same(worlds, group.worlds, 'worlds');
    same(aiWords, group.aiWords, 'AI heroes');
  }
  if (docker && savedPoint) assert.ok(resumed.restore.count, 'measured cold restore');
  result.recovery = { bytes: Buffer.byteLength(memory), ...resumed, worlds: resumed.worlds.map((list) => list.length) };
}
await load.clients?.close();
console.log(JSON.stringify(result));

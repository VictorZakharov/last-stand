// One cold room for lab patch, in a process of its own: its groups' fights played for `seconds`, then, with
// `recover`, its memory handed to a fresh process (patchResume.mjs) and both rooms' next second compared.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { unpack } from '../../../server/patch/pack.ts';
import { PatchLoad, TICK_RATE, poseCounts } from './patchLoad.mjs';

const { groups, seconds, active, recover, unseen, entry, poses } = JSON.parse(process.argv[2]);
const { default: server } = await import(entry);
/** the last seconds, over which a tick that writes the fight down is held to those that only step it */
const STEADY = 5;

// The resumed process only consumes the saved specs. Never boot the game to generate them twice.
const aiSpecs = groups.some(group => group.ai) ? (await import('../../../server/patch/aiSpecs.ts')).aiSpecs : undefined;
const load = new PatchLoad(server, groups, { active, unseen, aiSpecs });
const joins = load.join(), start = load.start();
while (load.groups.some((group) => !group.ready) && load.ticks.length < 600) await load.tick();
assert.ok(load.groups.every((group) => group.ready), 'every arena stood within 20 seconds');
const loading = load.ticks.length;

const wrote = [], stepped = [];
let saved = 0;
const checkpoints = new Set();
const points = () => load.groups.map((group) => load.save(group)?.point?.tick).join();
for (let i = 0, before; i < seconds * TICK_RATE; i++) {
  const ms = await load.tick();
  if (i > (seconds - STEADY) * TICK_RATE) (points() === before ? stepped : wrote).push(ms);
  if (poses && points() !== before) {
    for (const group of load.groups) {
      const point = load.save(group)?.point;
      if (point) checkpoints.add(point.fight);
    }
  }
  before = points();
  if (i % 10 === 9) saved = Math.max(saved, Buffer.byteLength(JSON.stringify(load.room.memory)));
}
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;
const result = {
  cpu: process.threadCpuUsage ? 'thread' : 'process', streams: load.streams,
  joins, start, loading, seconds: load.ticks.length / TICK_RATE, setup: load.busiest(), combat: load.busiest(loading + TICK_RATE), saved,
  write: middle(wrote) - middle(stepped), heap: process.memoryUsage().heapUsed,
  sends: { ...load.sends, second: load.sends.count / (load.ticks.length / TICK_RATE) },
  groups: load.groups.map(group => ({
    biome: group.biome, most: group.most, worlds: group.worlds.length, held: group.held.size,
    ai: group.aiWords.length, controls: group.controls(load.samples), full: group.full,
  })),
};
// Decode after clocking the room. The referee never runs these diagnostics.
if (poses) result.poses = poseCounts([...checkpoints].map(unpack));
if (recover) {
  load.active = false;
  // (the worst a restart finds: a second's steps to take again since the last checkpoint)
  const [first] = load.groups;
  while (load.save(first).ticks % TICK_RATE !== TICK_RATE - 1) await load.tick();
  const memory = JSON.stringify(load.room.memory);
  for (const group of load.groups) group.worlds.length = group.aiWords.length = 0;
  const child = fileURLToPath(new URL('./patchResume.mjs', import.meta.url));
  const resumed = JSON.parse(execFileSync(process.execPath, [child, JSON.stringify(groups), entry], {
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
  result.recovery = { bytes: Buffer.byteLength(memory), ...resumed, worlds: resumed.worlds.map((list) => list.length) };
}
console.log(JSON.stringify(result));

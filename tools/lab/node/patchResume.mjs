// The cold half of lab patch --recover. Start with only what survived JSON serialization.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PatchLoad, TICK_RATE } from './patchLoad.mjs';
import { costs, measuredRoom } from './patchMeasure.mjs';

const { server, restores } = await measuredRoom(process.argv[3], process.argv[4] === 'docker');
const load = new PatchLoad(server, JSON.parse(process.argv[2]), { memory: JSON.parse(readFileSync(0, 'utf8')) });
load.room.players.push(...load.players);
const back = load.groups.map(() => 0);
while (back.includes(0) && load.ticks.length < 900 && load.room.memory.fights) {
  await load.tick();
  for (const [i, group] of load.groups.entries()) {
    if (group.ready && !back[i]) back[i] = load.ticks.length;
    if (!group.ready)
      assert.equal(group.worlds.length + group.aiWords.length, 0, 'recovery leaked historical combat events');
  }
}
for (const group of load.groups) assert.deepEqual(group.notices, ['fight-recovering', 'fight-resumed']);
const ticks = load.ticks.length, busiest = load.busiest();
const cpu = costs(load.samples.map(({ step }) => ({ ms: step })));
const restore = restores && costs(restores);
for (let i = 0; i < TICK_RATE; i++) await load.tick();
const [worlds, aiWords] = ['worlds', 'aiWords'].map((kind) => load.groups.map((group) => group[kind]));
console.log(JSON.stringify({ ticks, back, ...busiest, cpu, restore, worlds, aiWords }));

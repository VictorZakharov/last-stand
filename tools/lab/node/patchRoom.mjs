// One cold room for lab patch. Keep module loading and build work outside the handlers' CPU time.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import server from '../../../server/patch/dist/server/room.js';

const biome = process.argv[2], wave = Number(process.argv[3]), fought = Number(process.argv[4]) * 30;
const expected = fought * 2 / 3;
// Match the SDK's stationary clock inside a synchronous handler. Charge with the OS clock outside it.
let now = 0;
performance.now = () => now;
const epoch = Date.now();
Date.now = () => epoch + Math.floor(now);
const players = Array.from({ length: 64 }, (_, i) => ({ id: 'p' + i }));
const [host, ...mobs] = players;
const greeted = new Set();
let loaded = false;
const after = [];
let worlds = 0, foes = 0, largest = 0;
const room = {
  code: 'trial', host: host.id, players: [], memory: {},
  send({ ch, data }, options) {
    largest = Math.max(largest, Buffer.byteLength(JSON.stringify({ ch, data })));
    if (ch === 'ctl' && data.t === 'fight-ready' && !options?.to) loaded = true;
    if (ch === 'hello') greeted.add(options?.to);
    if (ch !== 'w' || !data.s || options?.to != null) return;
    assert.equal(data.s.p.length, 1);
    worlds++;
    if (worlds > expected) after.push(data.s);
    foes = Math.max(foes, data.s.e.length);
  },
};
const say = (player, data) => server.message(room, player, { ch: 'ctl', data });
const cpu = () => {
  const { user, system } = process.cpuUsage();
  return (user + system) / 1000;
};
const elapsed = since => Math.round(cpu() - since);
const ready = () => !!room.memory.running && loaded && players.every(p => greeted.has(p.id)) && worlds === expected && foes > 0;

const begin = cpu();
for (const player of players) {
  room.players.push(player);
  server.join(room, player);
}
const joins = elapsed(begin);
const fight = {
  t: 'fight', seed: 42, biome, wave, party: [[host.id, 0, 'mage']],
  versus: { key: 'trial', mobs: mobs.map(p => [p.id, p.id]) },
};
// A guest's start must leave the measure unable to report a fight.
say(mobs[0], fight);
assert.ok(!room.memory.running && !ready(), 'guest started a fight');
const before = cpu();
say(host, fight);
const start = elapsed(before);
for (const player of players) say(player, { t: 'inrun' });

// Every rolling second. Charge the joins and start to the first second, include the transition
// into the fight, and report pure combat separately so expensive setup cannot hide the wave.
const times = [begin];
let first, peak = 0, combat = 0, ticks = 0, loading = 0, cost = 0, worst = 0, saved = 0;
// (a tick that wrote the fight down, and one that only stepped it: ms each, by the median)
const wrote = [], stepped = [];
const middle = list => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;
let written;
while (ticks < fought && (loaded || loading < 300)) {
  if (loaded) ticks++;
  else loading++;
  now += 1000 / 30;
  const at = cpu(), began = process.hrtime.bigint();
  await server.tick(room);
  const ms = Number(process.hrtime.bigint() - began) / 1e6;
  const i = times.length;
  times.push(cpu());
  worst = Math.max(worst, Math.round(times[i] - at));
  const point = room.memory.fight?.point;
  if (ticks > fought - 150) (point === written ? stepped : wrote).push(ms);
  written = point;
  if (point && ticks % 30 === 0) saved = Math.max(saved, Buffer.byteLength(JSON.stringify(room.memory)));
  if (i === 30) first = elapsed(begin);
  if (ticks === 0) cost = elapsed(begin);
  if (i >= 30) {
    const window = Math.round(times[i] - times[i - 30]);
    peak = Math.max(peak, window);
    if (ticks >= 30) combat = Math.max(combat, window);
  }
}
const result = { joins, start, first, peak, combat, loading, cost, worst, worlds, foes, largest, saved, ready: ready(),
  save: Math.round((middle(wrote) - middle(stepped)) * 10) / 10 };
if (process.argv.includes('--recover') && result.ready) {
  // (the worst a restart finds: a second's steps to take again since the last checkpoint)
  for (let i = 0; i < 29; i++) await server.tick(room);
  after.length = 0;
  const input = JSON.stringify(room.memory);
  const child = fileURLToPath(new URL('./patchResume.mjs', import.meta.url));
  const { ticks, peak, worst, snapshots } = JSON.parse(execFileSync(process.execPath, [child], {
    input, encoding: 'utf8', timeout: 10000,
  }));
  for (let i = 0; i < 30; i++) await server.tick(room);
  assert.equal(after.length, 20);
  assert.deepEqual(snapshots, JSON.parse(JSON.stringify(after)), 'recovered worlds changed');
  result.recovery = { bytes: Buffer.byteLength(input), ticks, peak, worst };
}
console.log(JSON.stringify(result));

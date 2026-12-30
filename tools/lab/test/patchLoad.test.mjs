import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PatchLoad, poseCounts, TICK_RATE } from '../node/patchLoad.mjs';

function room(t) {
  const date = Date.now, now = performance.now;
  t.after(() => {
    Date.now = date;
    performance.now = now;
  });
  return new PatchLoad({}, [{ biome: 'crypt', heroes: 1, mobs: 63, wave: 39, seed: 42 }]);
}

test('the busiest CPU second includes the first tick and separates delivery from handlers', t => {
  const load = room(t);
  for (let i = 0; i <= TICK_RATE; i++) {
    load.ticks.push(i === TICK_RATE ? 1000 : 1);
    load.cpus.push(load.cpus.at(-1) + 1);
    load.samples.push({ input: i ? 0 : 20, step: 1, delivery: i === TICK_RATE ? 500 : 1 });
  }
  assert.deepEqual(load.busiest(), {
    handlers: 50, input: 20, step: 30, delivery: 30, end: 30, second: 1029, process: 30, tick: 1000,
  });
  assert.equal(load.busiest(1).handlers, 30);
});

test('hidden players still steer on every report, visible players still send both state packets', t => {
  const load = room(t), [group] = load.groups;
  group.held.set(group.players[1].id, 17);
  const counts = (tick, unseen = true) => group.packets(tick, unseen).map(([, packets]) => packets.length);
  assert.deepEqual(counts(1).slice(0, 3), [2, 3, 2]);
  assert.deepEqual(counts(2).slice(0, 3), [2, 1, 0]);
  assert.deepEqual(counts(3, false).slice(0, 3), [2, 3, 2]);
  assert.deepEqual(counts(TICK_RATE + 1).slice(0, 3), [2, 3, 2]);
  const update = { ch: 'ctl', data: { t: 'aip' } };
  load.timed(() => {
    load.room.send([update, update], { to: group.players[0].id });
    assert.equal(group.aiWords.length, 0);
  });
  assert.equal(group.aiWords.length, 2);
  assert.equal(load.sends.count, 1);
  assert.throws(() => load.sent([update], 'stranger'), /other's fight/);
});

test('a 63-player address list falls back without taking the controls off the stream', t => {
  const load = room(t), [group] = load.groups;
  group.held.set(group.players[1].id, 17);
  const fast = [], slow = [];
  load.server.stream = (_, player, data) => {
    assert.ok(data.byteLength <= 1024);
    fast.push(...JSON.parse(new TextDecoder().decode(data)));
  };
  load.server.message = (_, player, packets) => slow.push(...packets);
  load.report(group);
  assert.equal(fast.filter(p => p.ch === 'pl').length, 64);
  assert.equal(fast.filter(p => p.data.t === 'vsc').length, 1);
  assert.equal(slow.filter(p => p.to.length === 63).length, 64);
});

test('checkpoint pose counts catch an old script snapshot and ignore hero bodies', () => {
  const shapes = [[0, 'type', 'ownModel']];
  const rows = [
    [0, 'husk', [2]], [0, 'husk', [3]], ['b', 'husk', 0, [], [], [0]], ['b', 'husk', 0, [], []],
    ['b', 'mage', 0, [], []],
  ];
  assert.equal(poseCounts([[shapes, rows]]), 'husk 1/2');
  assert.equal(poseCounts([]), 'no foes');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startClients } from '../node/patchClients.mjs';
import { PatchLoad, checkpointRows, poseCounts, TICK_RATE } from '../node/patchLoad.mjs';

function room(t, party = { heroes: 1, mobs: 63 }) {
  const date = Date.now, now = performance.now;
  t.after(() => {
    Date.now = date;
    performance.now = now;
  });
  return new PatchLoad({}, [{ biome: 'crypt', wave: 39, seed: 42, ...party }]);
}

test('the busiest CPU second includes the first tick and separates delivery from handlers', t => {
  const load = room(t);
  // (counted from nothing: begun at this process's own CPU time, a fraction of a ms, the sum came out a hair off 30
  // in some runs)
  load.cpus = [0];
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

test('isolated clients send the same bytes and reliable packets in order as the inline clients', async t => {
  const party = { heroes: 0, mobs: 64, ai: 4, full: true };
  const load = room(t, party);
  const clients = await startClients([{ ...party, biome: 'crypt', wave: 39, seed: 42 }]);
  t.after(() => clients.close());
  const [group] = load.groups;
  group.worlds.push({ e: group.players.map((_, i) => [i + 1]) });
  load.unseen = true;
  const sent = [];
  load.server.message = (_, player, packets) => sent.push([player.id, packets]);
  load.server.stream = (_, player, bytes) => sent.push([player.id, bytes]);
  const report = async worker => {
    load.clients = worker;
    await load.report(group);
    return { packets: sent.splice(0), steered: group.steered };
  };
  for (const tick of [1, 2, 4, 31]) {
    load.ticks.length = tick;
    if (tick === 2) for (const [i, player] of group.players.entries()) group.held.set(player.id, i + 1);
    if (tick === 4) group.targets.set(1, { x: 1, z: 4 });
    if (tick === 31) group.held.delete(group.players[5].id);
    const inline = await report();
    assert.ok(inline.packets.length);
    assert.deepEqual(await report(clients), inline);
  }
});

test('all 64 mob players get a turn on the actual 20 Hz report ticks', async t => {
  const load = room(t, { heroes: 0, mobs: 64, ai: 4, full: true });
  const [group] = load.groups;
  const start = group.command(count => Array.from({ length: count }, (_, i) => i));
  assert.equal(start.versus.mobs.length, 64);
  assert.equal(start.party.length, 0);
  assert.equal(start.ai.length, 4);
  assert.equal(start.aiLevel, 'expert');
  group.ready = true;
  load.active = true;
  group.worlds.push({ e: group.players.map((_, i) => [i + 1]) });
  const asked = new Set();
  load.server.tick = () => {};
  load.server.stream = () => {};
  load.server.message = (_, player, packets) => {
    for (const { data } of packets) {
      if (data.t !== 'vs?') continue;
      assert.ok(!asked.has(player.id), 'one turn a second');
      asked.add(player.id);
      group.hear({ ch: 'ctl', data: { t: 'vsy', by: player.id, id: data.id } });
    }
  };
  for (let tick = 0; tick < TICK_RATE; tick++) await load.tick();
  assert.equal(asked.size, 64);
  assert.equal(new Set(group.held.values()).size, 64);
  assert.equal(group.longest, 0, 'possession alone proves no combat');
});

test('64 vs 4 requires 64 moves, distinct controls and fresh, live hero reports on the same ticks', t => {
  const load = room(t, { heroes: 0, mobs: 64, ai: 4, full: true });
  const [group] = load.groups;
  const say = (data, to) => load.sent({ ch: 'ctl', data }, to);
  const state = (i, life) => say({ t: 'aip', i, s: { x: i + 1, z: 2, l: life } });
  group.ready = true;
  load.server.message = () => {};
  load.server.stream = (_, player, bytes) => {
    const commands = JSON.parse(new TextDecoder().decode(bytes));
    const move = commands.find(packet => packet.data.t === 'vsc').data;
    assert.equal(move.id, group.held.get(player.id));
    assert.equal(move.m, 0);
    assert.ok(move.ax > 0 && move.ax <= 4);
  };
  for (const [i, player] of group.players.entries()) {
    say({ t: 'vsy', id: i + 1, by: player.id });
    if (i < 63) say({ t: 'vsm', id: i + 1 }, player.id);
  }
  for (let i = 0; i < 4; i++) state(i, 100);
  load.report(group);
  group.checkFull(0);
  assert.equal(group.longest, 0, 'one player got no move confirmed');
  const last = group.players.at(-1).id;
  say({ t: 'vsm', id: 64 }, last);
  say({ t: 'vsy', id: 1, by: last });
  load.report(group);
  group.checkFull(0);
  assert.equal(group.longest, 0, 'two players steered the same foe');
  say({ t: 'vsy', id: 64, by: last });
  load.report(group);
  state(3, 0);
  group.checkFull(0);
  assert.equal(group.longest, 0, 'one hero is down');
  state(3, 100);
  for (let tick = 0; tick < 5; tick++) group.checkFull(tick);
  assert.equal(group.streak, 0, 'a silent hero breaks the streak');
  const samples = [1, 2, 3, 1000].map(step => ({ input: 1, step }));
  assert.deepEqual(group.controls(samples), { peak: 64, heroes: 4, moved: 64, seconds: 0.1, average: 90 });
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

test('a large checkpoint is ranked by cell count, including its foes and ordinary lists', () => {
  const small = [[], [['a'], ['a'], ['a'], ['a']]];
  const shapes = [[0, 'ownModel', 'type'], [0, 'x']];
  const largest = [shapes, [[0, [1], 'imp'], [0, [2], 'imp'], ['a', 8, 9, 10], [1, 0]]];
  assert.equal(checkpointRows([largest, small]),
    '4 rows, 8 cells. Largest layouts (rows/cells): foe 2/4, a 1/3, x 1/1');
  assert.equal(checkpointRows([]), undefined);
});

// A weapons rack duel whose server is lost: its countdown, falls, score and seats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COOP, PVP } from '../../src/data/balance.ts';
import { makeRoom, restart } from './rooms.mjs';

test('duel countdown and falls are replayed silently, the match ends once', async () => {
  const game = makeRoom('duel-restart');
  game.start(15, { ground: 'crypt', aSide: 1, wins: 3, gear: true, parts: [[0, 0], [1, 1]] });
  await game.ready();
  await game.step(150);
  game.say(1, { a: [{ t: 'died' }] }, 'ev');
  await game.step(30);
  assert.ok(game.sent.some(m => m.data.t === 'dwon'));
  const fresh = await restart(game);
  await fresh.resume();
  game.sent.length = 0;
  await fresh.step(240);
  await game.step(240);
  assert.ok(fresh.sent.some(m => m.data.t === 'dfight'));
  assert.deepEqual(fresh.sent, game.sent);
  fresh.say(1, { t: 'dquit' });
  await fresh.step(3);
  assert.equal(fresh.sent.filter(m => m.data.t === 'dend').length, 1);
  assert.deepEqual(fresh.room.memory, { running: false });
  fresh.close();
  game.close();
});

test('a full 2v2 round recovers the life tiebreak, then a pending fall and the score', { timeout: 12000 }, async t => {
  const game = makeRoom('long-duel', ['host', 'two', 'three', 'four']);
  const duel = { ground: 'crypt', aSide: 2, wins: 3, gear: true, parts: [[0, 0], [1, 0], [2, 1], [3, 1]] };
  const party = game.room.players.map(({ id }, i) => [id, i, 'mage']);
  game.say(0, { t: 'fight', seed: 13, biome: 'crypt', wave: 1, party, duel });
  party.forEach((_, i) => game.say(i, { t: 'inrun' }));
  await game.ready();
  const seconds = PVP.roundTime + PVP.countdown - 1;
  let peak = 0, reports = 0;
  for (let tick = 0; tick < seconds * 30; tick++) {
    if (tick % 3 !== 2) party.forEach((_, i) => {
      game.say(i, { t: tick, x: i + tick / 100, z: -1, run: 1, duelLife: i === 3 ? 0.2 : 0.9 }, 'pl');
      reports++;
    });
    if (tick % 30 === 29) peak = Math.max(peak, Buffer.byteLength(JSON.stringify(game.room.memory)));
    await game.step(1);
    if (!game.room.memory.fight) assert.fail('lost recovery after ' + (tick + 1) + ' ticks');
  }
  assert.equal(game.sent.at(-1).data.t, 'dfight');
  const size = Buffer.byteLength(JSON.stringify(game.room.memory));
  assert.equal(reports, seconds * COOP.sendRate * 4);
  t.diagnostic(`${reports} reports in ${seconds}s, ${size} saved bytes, ${peak} peak before checkpoints`);
  assert.ok(size < 12000 && peak < 12000);
  const fresh = await restart(game);
  await fresh.resume();
  game.sent.length = 0;
  for (const run of [game, fresh]) {
    await run.step(300);
    assert.deepEqual(run.sent.find(m => m.data.t === 'dwon').data.score, [1, 0]);
    assert.equal(run.sent.at(-1).data.t, 'dfight');
    run.say(0, { a: [{ t: 'died' }] }, 'ev');
    await run.step(3);
    run.say(1, { a: [{ t: 'died' }] }, 'ev'); // between ticks
  }
  assert.deepEqual(fresh.sent, game.sent);
  const again = await restart(fresh);
  await again.resume();
  game.sent.length = 0;
  await game.step(30);
  await again.step(30);
  assert.deepEqual(again.sent, game.sent);
  assert.deepEqual(again.sent.map(m => m.data.score), [[1, 1]]);
  for (const run of [game, again]) {
    for (let round = 3; round <= 4; round++) {
      await run.step(210);
      assert.equal(run.sent.at(-1).data.t, 'dfight');
      for (const i of [2, 3]) run.say(i, { a: [{ t: 'died' }] }, 'ev');
      await run.step(30);
    }
    await run.step(120);
    assert.deepEqual(run.sent.filter(m => m.data.t === 'dend').map(m => m.data.score), [[3, 1]]);
    assert.deepEqual(run.room.memory, { running: false });
  }
  assert.deepEqual(again.sent, game.sent);
  for (const run of [game, fresh, again]) run.close();
});

test('a duel checkpoint keeps a departure and rejects a damaged save', async () => {
  const game = makeRoom('seats', ['host', 'guest', 'watcher']);
  const parts = [[0, 0], [1, 1], [2, 'watch']];
  game.say(0, { t: 'fight', seed: 19, biome: 'crypt', wave: 1,
    party: game.room.players.map(({ id }, i) => [id, i, 'mage']),
    duel: { ground: 'crypt', aSide: 1, wins: 3, gear: true, parts } });
  game.say(1, { t: 'inrun' });
  await game.ready();
  game.handlers.leave(game.room, game.room.players.pop());
  await game.step(150);
  const fresh = await restart(game);
  fresh.say(1, { a: [{ t: 'died' }] }, 'ev'); // on the way when the server paused
  await fresh.resume();
  await fresh.step(30);
  assert.deepEqual(fresh.sent.map(m => m.data.score), [[1, 0]]);
  const memory = structuredClone(game.room.memory), { point } = memory.fight;
  point.fight = point.fight.slice(0, point.fight.length / 2);
  const broken = await restart(game, memory);
  await broken.step(300);
  assert.deepEqual(broken.sent.map(m => m.data.t), ['fight-recovering', 'restart-required']);
  assert.deepEqual(broken.room.memory, { running: false });
  for (const run of [game, fresh, broken]) run.close();
});

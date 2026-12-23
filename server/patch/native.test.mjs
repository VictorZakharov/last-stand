// The emitted room beside the native fight worker, snapshot by snapshot.
import { test } from 'node:test';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { build } from 'vite';
import { makeRoom } from './rooms.mjs';

// Each run starts with a fresh fight, including its foe ids and module clock. (A whole build and two fights: 31 s on a
// PC busy with other work, where 30 s failed it with nothing wrong.)
test('both arenas match a fresh native worker through spawns, damage and a kill', { timeout: 90_000 }, async t => {
  await build({ configFile: 'server/fight/whole.config.ts', build: { outDir: 'server/fight/dist/whole' } });
  const game = makeRoom('comparison', ['host']);
  for (const biome of ['forest', 'crypt']) await t.test(biome, async () => {
    game.sent.length = 0;
    const messages = [
      ['ctl', { t: 'fight', biome, seed: 42, wave: 1, party: [['host', 0, 'mage']] }],
      ['ctl', { t: 'inrun' }], ['pl', { x: 12, z: 5, run: 1 }],
    ];
    for (const [ch, data] of messages) game.say(0, data, ch);
    await game.ready();
    await game.step(300);
    const latest = () => game.sent.findLast(m => m.data.s).data.s;
    const [id, , , , life] = latest().e[0];
    const hits = [[[1, id, 3, 0, 0]], [[2, id, 1000, 0, 0]]];
    game.say(0, hits[0], 'dmg');
    await game.step(30);
    assert.equal(latest().e.find(e => e[0] === id)?.[4], life - 3, 'the health bar changed');
    game.say(0, hits[1], 'dmg');
    await game.step(30);
    assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'die' && e.id === id)), 'the foe died');
    const worker = new Worker(new URL('./native.worker.mjs', import.meta.url), { workerData: { messages, hits } });
    let reference;
    try { [reference] = await once(worker, 'message'); }
    finally { await worker.terminate(); }
    const worlds = game.sent.filter(m => m.data.s).map(m => m.data.s);
    assert.ok(reference.at(-1).e.length > 0);
    assert.equal(worlds.length, 240);
    assert.equal(worlds.length, reference.length);
    worlds.forEach((s, i) => assert.deepEqual(s, reference[i], 'snapshot ' + i));
    game.say(0, { t: 'abandon' });
    await game.step(1);
    assert.deepEqual(game.room.memory, {});
  });
  game.close();
});

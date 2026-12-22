// A room whose server is lost and starts again from the JSON it saved: a wave, its choices, its seats. The duels'
// are duels.test.mjs's, the whole state compared in every kind of fight saves.*.test.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTS } from './frames.ts';
import { clearFirstWave, clearWave, fightOf, makeRoom, restart } from './rooms.mjs';

test('losing a sandbox during setup preserves readiness and the latest early report', async () => {
  const game = makeRoom('setup');
  game.start(13);
  game.say(1, { x: 8, z: 2, run: 1 }, 'pl');
  await game.step(8);
  const fresh = await restart(game);
  await fresh.ready();
  assert.deepEqual(fresh.sent.map(m => m.data.t), ['fight-recovering', 'fight-ready']);
  await game.ready();
  await fresh.step(120);
  await game.step(120);
  assert.deepEqual(fresh.sent.slice(1), game.sent);
  assert.equal(fightOf(fresh.room).ticks, 120);
  fresh.close();
  game.close();
});

test('a missed departure is reconciled on restart and a bystander receives no recovery messages', async () => {
  const game = makeRoom('members', ['host', 'guest', 'watcher']);
  game.start(10);
  await game.ready();
  await game.step(30);
  // The membership service lost the guest since the last JSON save.
  game.room.players.splice(1, 1);
  const fresh = await restart(game);
  fresh.say(1, { x: 3, z: 2, run: 1 }, 'pl');
  await fresh.step(250);
  assert.ok(fresh.sent.some(m => m.data.t === 'fight-resumed'));
  assert.ok(fresh.sent.every(m => m.to === 'host'));
  assert.deepEqual(fresh.sent.find(m => m.data.s).data.s.p.map(row => row[0]), [0]);
  fresh.close();
  game.close();
});

test('a replay keeps hits, motion and inputs between ticks without repeating events', async () => {
  const game = makeRoom('moving');
  game.start(12);
  await game.ready();
  for (let i = 0; i < 270; i++) {
    if (!(i % 2)) game.say(0, { x: i / 28, z: -4, run: 1, cs: 4, pose: 'ignored'.repeat(100) }, 'pl');
    await game.step(1);
  }
  const foe = game.sent.findLast(m => m.data.s).data.s.e[0];
  game.say(0, [[1, foe[0], 10, 0, 0]], 'dmg');
  await game.step(30);
  game.say(1, { x: 2, z: -3, run: 1 }, 'pl');
  assert.ok(!JSON.stringify(game.room.memory).includes('ignored'));
  const fresh = await restart(game);
  const update = { x: 1, z: 0, run: 1 };
  fresh.say(0, update, 'pl'); // message, rather than tick, is the first callback after a restart
  fresh.say(0, { t: 'fight', wave: 8, seed: 4, biome: 'forest', party: [['host', 0, 'mage']] });
  await fresh.resume();
  game.say(0, update, 'pl');
  game.sent.length = 0;
  await fresh.step(120);
  await game.step(120);
  assert.equal(fresh.sent.filter(m => m.data.s).length, 80);
  assert.deepEqual(fresh.sent, game.sent);
  assert.deepEqual(fresh.sent.find(m => m.data.s).data.s.a, [[0, 1]]);
  assert.deepEqual(fresh.room.memory, game.room.memory);
  fresh.close();
  game.close();
});

test('a cleared wave retains votes without replaying the loot or issuing another result', async () => {
  const game = makeRoom('cleared');
  await clearFirstWave(game);
  game.say(0, { t: 'vote' });
  await game.step(3);
  assert.deepEqual(game.sent.findLast(m => m.data.s).data.s.v, [0]);
  const fresh = await restart(game);
  await fresh.resume();
  game.sent.length = 0;
  for (const run of [game, fresh]) {
    run.say(1, { t: 'vote' });
    await run.step(180);
    assert.equal(run.sent.findLast(m => m.data.s).data.s.r[0], 2);
    run.close();
  }
  assert.deepEqual(fresh.sent, game.sent);
});

test('a bank and a Continue received during a restart settle once and never repeat loot', async () => {
  const game = makeRoom('bank');
  await clearFirstWave(game);
  await game.step(90);
  assert.equal(game.sent.findLast(m => m.data.s).data.s.r[1], 2);
  const fresh = await restart(game);
  for (const run of [fresh, game]) {
    run.say(0, { t: 'bank' });
    run.say(1, { t: 'vote' });
  }
  fresh.say(0, { t: 'bank' });
  await fresh.resume();
  game.sent.length = 0;
  await game.step(45);
  await fresh.step(45);
  const events = fresh.sent.flatMap(m => m.data.x ?? []);
  assert.deepEqual(events.filter(e => e.k === 'out'), [{ k: 'out', s: 0, o: 'banked' }]);
  assert.deepEqual(events.filter(e => e.k === 'next').map(e => e.w), [2]);
  assert.ok(!events.some(e => e.k === 'loot' || e.k === 'over'));
  assert.deepEqual(fresh.sent, game.sent);
  const later = await restart(fresh);
  await later.resume();
  fresh.sent.length = 0;
  await fresh.step(90);
  await later.step(90);
  assert.deepEqual(later.sent, fresh.sent);
  assert.ok(later.sent.every(m => !m.data.x?.some(e => e.k === 'out' || e.k === 'loot' || e.k === 'next')));
  for (const run of [game, fresh, later]) run.close();
});

test('a hero who banked a wave its server forgot is let go at once, and the rest win it again', async () => {
  const game = makeRoom('bank-ahead');
  game.start(17);
  await game.ready();
  const { run } = game.sent.find(m => m.data.t === 'fight-ready').data;
  await game.step(240);
  game.say(1, { a: [{ t: 'died' }] }, 'ev');
  await game.step(3);
  const saved = structuredClone(game.room.memory);
  await clearWave(game);
  game.say(0, { t: 'bank' });
  await game.step(3);
  assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'out' && e.o === 'banked')));
  const fresh = await restart(game, saved);
  const resumed = await fresh.resume();
  assert.deepEqual(resumed, { t: 'fight-resumed', run, down: [1] }, 'the same run, its wave on, who lies down in it');
  // His page has him out already, and says so again. A Continue of his has no place in a wave still on.
  fresh.say(0, { t: 'vote', decision: 1 });
  fresh.say(0, { t: 'bank' });
  await fresh.step(3);
  const events = () => fresh.sent.flatMap(m => m.data.x ?? []);
  assert.deepEqual(events().filter(e => e.k === 'out').map(e => [e.s, e.o]), [[0, 'banked']]);
  assert.equal(fresh.sent.findLast(m => m.data.s).data.s.r[1], 1);
  assert.ok(!events().some(e => e.k === 'clear' || e.k === 'over'));
  game.close();
  fresh.close();
});

test('one hero\'s Bank and Continue pressed together end his run once, in either order', async () => {
  for (const choices of [['vote', 'bank'], ['bank', 'vote']]) {
    const game = makeRoom('both-' + choices[0]);
    await clearFirstWave(game);
    game.say(1, { t: 'abandon' });
    game.sent.length = 0;
    for (const t of choices) game.say(0, { t });
    await game.step(5);
    const events = game.sent.flatMap(m => m.data.x ?? []);
    assert.deepEqual(events.filter(e => e.k === 'out' && !e.s).map(e => e.o), ['banked']);
    assert.equal(events.filter(e => e.k === 'over').length, 1);
    assert.deepEqual(game.room.memory, {});
    game.close();
  }
});

test('Versus recovers possession, denies a second claim and releases a disconnected mob', async () => {
  const mobs = Array.from({ length: 63 }, (_, i) => ['m' + i, 'Mob ' + i]);
  const ids = ['host', ...mobs.map(([id]) => id)];
  const game = makeRoom('mob-restart', ids);
  game.say(0, { t: 'fight', biome: 'forest', seed: 42, wave: 1, party: [['host', 0, 'mage']], versus: { key: 'k', mobs } });
  ids.forEach((_, i) => game.say(i, { t: 'inrun' }));
  await game.ready();
  await game.step(300);
  const id = game.sent.findLast(m => m.data.s).data.s.e[0][0];
  const pick = { t: 'vs?', k: 'k', id };
  game.say(63, pick);
  assert.equal(game.sent.at(-1).data.t, 'vsy');
  game.say(63, { t: 'vsc', k: 'k', id, mx: 1, mz: 0, ax: 3, az: 2, m: -1 });
  await game.step(3);
  const fresh = await restart(game);
  await fresh.resume();
  fresh.say(1, pick);
  assert.equal(fresh.sent.at(-1).data.t, 'vsn');
  fresh.handlers.leave(fresh.room, fresh.room.players.pop());
  assert.equal(fresh.sent.at(-1).data.t, 'vsx');
  fresh.say(1, pick);
  assert.equal(fresh.sent.at(-1).data.by, 'm0');
  fresh.close();
  game.close();
});

test('both sides of a restart load the boss before the same simulation step', async () => {
  const game = makeRoom('boss', ['host']);
  game.say(0, { t: 'fight', biome: 'crypt', seed: 42, wave: 5, party: [['host', 0, 'mage']] });
  game.say(0, { t: 'inrun' });
  const tick = run => run.handlers.tick(run.room);
  const seen = (run, t) => run.sent.some(m => m.data.t === t);
  const spawned = () => game.sent.some(m => m.data.x?.some(e => e.k === 'spawn' && e.ty === 'colossus'));
  for (let i = 0; i < 900 && !spawned(); i++) await tick(game);
  assert.ok(spawned(), 'the boss must actually spawn');
  for (let i = 0; i < 60; i++) await tick(game);
  const fresh = await restart(game);
  for (let i = 0; i < 550 && !seen(fresh, 'fight-resumed'); i++) await tick(fresh);
  assert.deepEqual(fresh.sent.map(m => m.data.t), ['fight-recovering', 'fight-resumed']);
  fresh.sent.length = game.sent.length = 0;
  for (let i = 0; i < 90; i++) { await tick(game); await tick(fresh); }
  assert.equal(fresh.sent.filter(m => m.data.s).length, 60);
  assert.deepEqual(fresh.sent, game.sent);
  fresh.close();
  game.close();
});

test('missing, stale, divergent and oversized histories cancel once without granting a result', async () => {
  const game = makeRoom('cold');
  game.start(12);
  await game.ready();
  await game.step(60);
  const save = fightOf(game.room);
  for (const fight of [null, { ...save, buildId: 'old' }, { ...save, ticks: 999999 }, { ...save, mark: 'wrong' }, { ...save, mark: 12 },
    { ...save, inputs: [[0, 0, ['fight']]] }, { ...save, attempts: 2 }]) {
    const fresh = await restart(game, { fights: { [FIGHTS[0]]: fight } });
    await fresh.step(400);
    assert.deepEqual(fresh.sent.filter(m => m.data.t !== 'fight-recovering').map(m => m.data.t), ['restart-required']);
    assert.deepEqual(fresh.room.memory, {});
    fresh.close();
  }
  // The live fight continues when a second's inputs are too many to keep. It cannot replay a part of them.
  const hit = [1, -1, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 240 && !fightOf(game.room).lost; i++) game.say(0, Array(120).fill(hit), 'dmg');
  await game.step(2);
  assert.ok(fightOf(game.room));
  assert.ok(fightOf(game.room).lost, 'the room drops a full tail while play continues');
  const fresh = await restart(game);
  await fresh.step(3);
  assert.deepEqual(fresh.sent.map(m => m.data.t), ['restart-required']);
  await game.step(28);
  assert.ok(!fightOf(game.room).lost, 'the next checkpoint needs none of them');
  const again = await restart(game);
  await again.resume();
  again.close();
  fresh.say(0, { t: 'fight', biome: 'crypt', seed: 13, wave: 1, party: [['host', 0, 'mage']] });
  await fresh.ready();
  await fresh.step(1);
  assert.equal(fresh.sent.at(-1).to, 'host', 'a bystander receives no private world');
  fresh.close();
  game.close();
});

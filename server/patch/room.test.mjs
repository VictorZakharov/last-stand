// Local contract tests for the emitted server. No SDK connection, token or publication.
import { test } from 'node:test';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { build } from 'vite';
import { COOP, PVP } from '../../src/data/balance.ts';
import { PROTOCOL } from '../../src/net/protocol.ts';
import server from './dist/server/room.js';
import { shareKeys } from './keys.ts';

const folder = new URL('./dist/server/', import.meta.url);
test('the upload contains only the game and SDK handlers', t => {
  const files = readdirSync(folder).sort();
  assert.deepEqual(files, ['fight.js', 'frames.js', 'recovery.js', 'room.js', 'route.js']);
  const bytes = files.reduce((n, f) => n + statSync(new URL(f, folder)).size, 0);
  t.diagnostic(`${bytes} bytes, ${1_000_000 - bytes} bytes spare`);
  assert.ok(bytes <= 1_000_000, 'combined server source must fit one decimal MB');
});

test('shared keys preserve methods, local bindings, optional chains and serialized field names', async () => {
  const source = `
    export function run($00) {
      const o = { longFieldName: 1, nestedValue: { longFieldName: 2 },
        incrementValue() { this.longFieldName += $00; } };
      o.incrementValue();
      o.incrementValue();
      o.incrementValue();
      o.nestedValue.longFieldName += o.longFieldName;
      o.nestedValue.longFieldName += o.nestedValue.longFieldName;
      return [JSON.stringify(o), o['longFieldName'], o?.longFieldName, '.longFieldName'];
    }
  `;
  const packed = shareKeys(source);
  assert.ok(packed.length < source.length);
  const { run } = await import('data:text/javascript,' + encodeURIComponent(packed));
  assert.deepEqual(run(3), ['{"longFieldName":10,"nestedValue":{"longFieldName":24}}', 10, 10, '.longFieldName']);
  assert.equal(shareKeys('o.onlyUsedOnce()'), 'o.onlyUsedOnce()');
});

function makeRoom(code, ids = ['host', 'guest'], handlers = server, memory = {}) {
  const sent = [];
  const players = ids.map(id => ({ id }));
  const room = {
    code, host: players[0].id, players, memory,
    send(packet, options) { sent.push(structuredClone({ ...packet, to: options?.to })); },
  };
  if (!memory.running) {
    for (const p of players) handlers.join(room, p);
    assert.deepEqual(sent.map(m => [m.ch, m.to, m.data.v]), ids.map(id => ['hello', id, PROTOCOL]));
    sent.length = 0;
  }
  const say = (i, data, ch = 'ctl') => handlers.message(room, players[i], { ch, data });
  return {
    room, sent, say, handlers,
    start(seed, duel, who = 0) {
      say(who, { t: 'fight', seed, biome: 'crypt', wave: 1, training: false,
        party: [['host', 0, 'mage'], ['guest', 1, 'ranger']], duel });
      for (const i of [0, 1]) say(i, { t: 'inrun' });
    },
    async ready() {
      assert.equal(room.memory.running, true);
      const ready = () => sent.some(m => m.data.t === 'fight-ready');
      for (let i = 0; i < 300 && !ready(); i++) await handlers.tick(room);
      assert.ok(ready(), 'the arena finished loading within 10 seconds');
      assert.ok(!sent.some(m => m.ch === 'w'), 'no world before the first combat tick');
    },
    async step(n) { for (let i = 0; i < n; i++) await handlers.tick(room); },
    async resume() {
      for (let i = 0; i < 800 && !sent.some(m => m.data.t === 'fight-resumed') && room.memory.running; i++) await handlers.tick(room);
      assert.deepEqual(sent.map(m => m.data.t), ['fight-recovering', 'fight-resumed'], 'no historical messages');
      sent.length = 0;
    },
    close() {
      while (players.length) handlers.leave(room, players.pop());
    },
  };
}

let cold = 0;
async function restart({ room }, memory = room.memory) {
  const fresh = (await import('./dist/server/room.js?restart=' + ++cold)).default;
  const copy = JSON.stringify(memory);
  assert.ok(Buffer.byteLength(copy) < 512_000);
  return makeRoom(room.code, room.players.map(p => p.id), fresh, JSON.parse(copy));
}

test('a duel can end without stopping the other room with the same players', async () => {
  const random = Math.random;
  const page = globalThis.document;
  const a = makeRoom('first'), b = makeRoom('second');
  const duel = { ground: 'crypt', aSide: 1, wins: 1, gear: true, parts: [[0, 0], [1, 1]] };
  a.start(10, duel, 1);
  assert.equal(a.room.memory.running, undefined, 'a guest cannot start the match');
  a.start(10, duel);
  b.start(17);
  await a.ready();
  await b.ready();
  for (let i = 0; i < 150; i++) { await a.step(1); await b.step(1); }
  assert.ok(a.sent.some(m => m.data.t === 'dfight'));
  assert.ok(a.sent.every(m => m.ch === 'ctl'));
  assert.ok(b.sent.some(m => m.ch === 'w' && m.data.s));
  assert.ok(b.sent.every(m => m.ch === 'w' || m.data.t === 'fight-ready'));
  a.say(0, { t: 'dquit' });
  await a.step(1);
  assert.equal(a.sent.at(-1).data.side, 1);
  assert.equal(a.room.memory.running, false);
  assert.equal(b.room.memory.running, true);
  assert.equal(Math.random, random);
  assert.equal(globalThis.document, page);
  a.close();
  b.close();
});

test('interleaving two seeds preserves every snapshot of the same run in isolation', async () => {
  const snapshots = game => game.sent.filter(m => m.data.s).map(m => m.data.s);
  const a = makeRoom('a'), b = makeRoom('b');
  a.start(12);
  b.start(23);
  await a.ready();
  await b.ready();
  for (let i = 0; i < 300; i++) { await a.step(1); await b.step(1); }
  const first = snapshots(a), second = snapshots(b);
  assert.ok(first.at(-1).e.length > 0);
  assert.notDeepEqual(first.at(-1).e, second.at(-1).e);
  a.close();
  b.close();
  const again = makeRoom('a');
  again.start(12);
  await again.ready();
  await again.step(300);
  assert.deepEqual(snapshots(again), first);
  again.close();
});

test('64 members in Versus, one hero, exclusive possession and handoff on disconnect', async () => {
  const mobs = Array.from({ length: 63 }, (_, i) => ['m' + i, 'Mob ' + i]);
  const ids = ['host', ...mobs.map(([id]) => id)];
  const game = makeRoom('versus', ids);
  const { room, sent, say } = game;
  const start = { t: 'fight', biome: 'crypt', seed: 12, wave: 1, party: [['host', 0, 'mage']] };
  say(0, { ...start, versus: { key: 'run', mobs: [['absent', 'Unknown']] } });
  assert.ok(!room.memory.running);
  say(0, { ...start, versus: { key: 'run', mobs } });
  ids.forEach((_, i) => say(i, { t: 'inrun' }));
  await game.ready();
  await game.step(300);
  const world = sent.findLast(m => m.data.s);
  assert.equal(world.to, undefined, 'one broadcast to all 64');
  assert.equal(world.data.s.p.length, 1);
  const pick = { t: 'vs?', k: 'run', id: world.data.s.e[0][0] };
  say(63, pick);
  assert.equal(sent.at(-1).data.t, 'vsy');
  assert.equal(sent.at(-1).data.by, 'm62');
  say(1, pick);
  assert.equal(sent.at(-1).data.t, 'vsn');
  assert.equal(sent.at(-1).to, 'm0');
  server.leave(room, room.players.pop());
  assert.equal(sent.at(-1).data.t, 'vsx');
  say(1, pick);
  assert.equal(sent.at(-1).data.by, 'm0');
  game.close();
});

test('a guest leaving during setup drops just that seat and a second start cannot replace the first', async () => {
  const game = makeRoom('leaving');
  game.start(11);
  await game.step(8);
  assert.deepEqual(game.sent, []);
  game.say(0, { t: 'fight', wave: 8, seed: 9, biome: 'forest', party: [['host', 0, 'mage']] });
  server.leave(game.room, game.room.players.pop());
  await game.ready();
  await game.step(1);
  const world = game.sent.at(-1).data.s;
  assert.equal(world.p.length, 1);
  assert.equal(world.r[0], 1);
  game.close();
});

test('rejected starts cannot reserve the room and losing the host cancels setup once', async () => {
  const game = makeRoom('cancel');
  game.say(0, { t: 'fight', wave: 1, seed: 17, biome: 'bad', party: [['host', 0, 'mage']] });
  assert.ok(!game.room.memory.running);
  game.start(11);
  await game.step(5);
  game.room.host = 'guest';
  server.leave(game.room, game.room.players.shift());
  await game.step(200);
  assert.deepEqual(game.sent.map(m => m.data.t), ['restart-required']);
  assert.equal(game.room.memory.running, false);
  game.say(0, { t: 'fight', wave: 1, seed: 17, biome: 'crypt', party: [['guest', 0, 'mage']] });
  await game.ready();
  game.close();
});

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
  assert.equal(fresh.room.memory.fight.ticks, 120);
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

async function clearFirstWave(game) {
  game.start(17);
  await game.ready();
  let seq = 0;
  for (let i = 0; i < 80 && !game.sent.some(m => m.data.x?.some(e => e.k === 'clear')); i++) {
    await game.step(8);
    const foes = game.sent.findLast(m => m.data.s)?.data.s.e ?? [];
    if (foes.length) game.say(0, foes.map(([id]) => [++seq, id, 1000, 0, 0]), 'dmg');
  }
  assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'loot')));
  assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'clear')));
}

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
  assert.ok(size < 10000 && peak < 10000);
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

test('a duel checkpoint keeps a departure and rejects a changed life share', async () => {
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
  const memory = structuredClone(game.room.memory);
  memory.fight.point.duel.heroes[0].life = 0.125;
  const broken = await restart(game, memory);
  await broken.step(300);
  assert.deepEqual(broken.sent.map(m => m.data.t), ['fight-recovering', 'restart-required']);
  assert.deepEqual(broken.room.memory, { running: false });
  for (const run of [game, fresh, broken]) run.close();
});

test('missing, stale, divergent and oversized histories cancel once without granting a result', async () => {
  const game = makeRoom('cold');
  game.start(12);
  await game.ready();
  await game.step(60);
  const save = game.room.memory.fight;
  for (const fight of [undefined, { ...save, buildId: 'old' }, { ...save, ticks: 999999 }, { ...save, mark: 'wrong' },
    { ...save, inputs: [[0, 0, ['fight']]] }, { ...save, attempts: 2 }]) {
    const fresh = await restart(game, { running: true, fight });
    await fresh.step(400);
    assert.deepEqual(fresh.sent.filter(m => m.data.t !== 'fight-recovering').map(m => m.data.t), ['restart-required']);
    assert.deepEqual(fresh.room.memory, { running: false });
    fresh.close();
  }
  // The live fight continues when the JSON budget is gone. It cannot replay a truncated history.
  const hit = [1, -1, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 240 && game.room.memory.fight; i++) game.say(0, Array(120).fill(hit), 'dmg');
  await game.step(2);
  assert.equal(game.room.memory.running, true);
  assert.ok(!game.room.memory.fight, 'the room drops a full journal while play continues');
  const fresh = await restart(game);
  await fresh.step(3);
  assert.deepEqual(fresh.sent.map(m => m.data.t), ['restart-required']);
  fresh.say(0, { t: 'fight', biome: 'crypt', seed: 13, wave: 1, party: [['host', 0, 'mage']] });
  await fresh.ready();
  await fresh.step(1);
  assert.equal(fresh.sent.at(-1).to, 'host', 'a bystander receives no private world');
  fresh.close();
  game.close();
});

// Each run starts with a fresh fight, including its foe ids and module clock.
test('both arenas match a fresh native worker through spawns, damage and a kill', { timeout: 30000 }, async t => {
  await build({ configFile: 'server/fight/vite.config.ts' });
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
    assert.deepEqual(game.room.memory, { running: false });
  });
  game.close();
});

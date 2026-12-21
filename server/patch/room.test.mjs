// Local contract tests for the emitted server. No SDK connection, token or publication.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { build } from 'vite';
import { PROTOCOL } from '../../src/net/protocol.ts';
import server from './dist/server/room.js';

const folder = new URL('./dist/server/', import.meta.url);
test('the upload contains only the game and SDK handlers', t => {
  const files = readdirSync(folder).sort();
  assert.deepEqual(files, ['fight.js', 'room.js']);
  const bytes = files.reduce((n, f) => n + statSync(new URL(f, folder)).size, 0);
  t.diagnostic(`${bytes} bytes, ${1_000_000 - bytes} bytes spare`);
  assert.ok(bytes <= 1_000_000, 'combined server source must fit one decimal MB');
});

function makeRoom(code, ids = ['host', 'guest']) {
  const sent = [];
  const players = ids.map(id => ({ id }));
  const room = {
    code, host: players[0].id, players, memory: {},
    send(packet, options) { sent.push(structuredClone({ ...packet, to: options?.to })); },
  };
  for (const p of players) server.join(room, p);
  assert.deepEqual(sent.map(m => [m.ch, m.to, m.data.v]), ids.map(id => ['hello', id, PROTOCOL]));
  sent.length = 0;
  const say = (i, data, ch = 'ctl') => server.message(room, players[i], { ch, data });
  return {
    room, sent, say,
    start(seed, duel, who = 0) {
      say(who, { t: 'fight', seed, biome: 'crypt', wave: 1, training: false,
        party: [['host', 0, 'mage'], ['guest', 1, 'ranger']], duel });
      for (const i of [0, 1]) say(i, { t: 'inrun' });
    },
    ready(handlers = server) {
      assert.equal(room.memory.running, true);
      const ready = () => sent.some(m => m.data.t === 'fight-ready');
      for (let i = 0; i < 300 && !ready(); i++) handlers.tick(room);
      assert.ok(ready(), 'the arena finished loading within 10 seconds');
      assert.ok(!sent.some(m => m.ch === 'w'), 'no world before the first combat tick');
    },
    step(n) { for (let i = 0; i < n; i++) server.tick(room); },
    close(handlers = server) {
      while (players.length) handlers.leave(room, players.pop());
    },
  };
}

test('a duel can end without stopping the other room with the same players', () => {
  const random = Math.random;
  const page = globalThis.document;
  const a = makeRoom('first'), b = makeRoom('second');
  const duel = { ground: 'crypt', aSide: 1, wins: 1, gear: true, parts: [[0, 0], [1, 1]] };
  a.start(10, duel, 1);
  assert.equal(a.room.memory.running, undefined, 'a guest cannot start the match');
  a.start(10, duel);
  b.start(17);
  a.ready();
  b.ready();
  for (let i = 0; i < 150; i++) { a.step(1); b.step(1); }
  assert.ok(a.sent.some(m => m.data.t === 'dfight'));
  assert.ok(a.sent.every(m => m.ch === 'ctl'));
  assert.ok(b.sent.some(m => m.ch === 'w' && m.data.s));
  assert.ok(b.sent.every(m => m.ch === 'w' || m.data.t === 'fight-ready'));
  a.say(0, { t: 'dquit' });
  a.step(1);
  assert.equal(a.sent.at(-1).data.side, 1);
  assert.equal(a.room.memory.running, false);
  assert.equal(b.room.memory.running, true);
  assert.equal(Math.random, random);
  assert.equal(globalThis.document, page);
  a.close();
  b.close();
});

test('interleaving two seeds preserves every snapshot of the same run in isolation', () => {
  const snapshots = game => game.sent.filter(m => m.data.s).map(m => m.data.s);
  const a = makeRoom('a'), b = makeRoom('b');
  a.start(12);
  b.start(23);
  a.ready();
  b.ready();
  for (let i = 0; i < 300; i++) { a.step(1); b.step(1); }
  const first = snapshots(a), second = snapshots(b);
  assert.ok(first.at(-1).e.length > 0);
  assert.notDeepEqual(first.at(-1).e, second.at(-1).e);
  a.close();
  b.close();
  const again = makeRoom('a');
  again.start(12);
  again.ready();
  again.step(300);
  assert.deepEqual(snapshots(again), first);
  again.close();
});

test('64 members in Versus, one hero, exclusive possession and handoff on disconnect', () => {
  const mobs = Array.from({ length: 63 }, (_, i) => ['m' + i, 'Mob ' + i]);
  const ids = ['host', ...mobs.map(([id]) => id)];
  const game = makeRoom('versus', ids);
  const { room, sent, say } = game;
  const start = { t: 'fight', biome: 'crypt', seed: 12, wave: 1, party: [['host', 0, 'mage']] };
  say(0, { ...start, versus: { key: 'run', mobs: [['absent', 'Unknown']] } });
  assert.ok(!room.memory.running);
  say(0, { ...start, versus: { key: 'run', mobs } });
  ids.forEach((_, i) => say(i, { t: 'inrun' }));
  game.ready();
  game.step(300);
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

test('a guest leaving during setup drops just that seat and a second start cannot replace the first', () => {
  const game = makeRoom('leaving');
  game.start(11);
  game.step(8);
  assert.deepEqual(game.sent, []);
  game.say(0, { t: 'fight', wave: 8, seed: 9, biome: 'forest', party: [['host', 0, 'mage']] });
  server.leave(game.room, game.room.players.pop());
  game.ready();
  game.step(1);
  const world = game.sent.at(-1).data.s;
  assert.equal(world.p.length, 1);
  assert.equal(world.r[0], 1);
  game.close();
});

test('rejected starts cannot reserve the room and losing the host cancels setup once', () => {
  const game = makeRoom('cancel');
  game.say(0, { t: 'fight', wave: 1, seed: 17, biome: 'bad', party: [['host', 0, 'mage']] });
  assert.ok(!game.room.memory.running);
  game.start(11);
  game.step(5);
  game.room.host = 'guest';
  server.leave(game.room, game.room.players.shift());
  game.step(200);
  assert.deepEqual(game.sent.map(m => m.data.t), ['restart-required']);
  assert.equal(game.room.memory.running, false);
  game.say(0, { t: 'fight', wave: 1, seed: 17, biome: 'crypt', party: [['guest', 0, 'mage']] });
  game.ready();
  game.close();
});

test('cold restart aborts once, without awarding a result, and a fresh fight can start', async () => {
  const game = makeRoom('cold');
  game.start(12);
  game.ready();
  game.step(60);
  const fresh = (await import('./dist/server/room.js?restart')).default;
  game.sent.length = 0;
  fresh.tick(game.room);
  fresh.tick(game.room);
  assert.deepEqual(game.sent.map(m => m.data.t), ['restart-required']);
  fresh.message(game.room, game.room.players[0], { ch: 'ctl', data: {
    t: 'fight', biome: 'crypt', seed: 13, wave: 1, party: [['host', 0, 'mage']],
  } });
  game.ready(fresh);
  fresh.tick(game.room);
  assert.equal(game.room.memory.running, true);
  assert.equal(game.sent.at(-1).to, 'host', 'a bystander receives no private world');
  game.close(fresh);
});

// Load the native module last. It installs a page shim in this test process like in its own worker.
test('both arenas match the native worker through the first spawns', { timeout: 30000 }, async t => {
  await build({ configFile: 'server/fight/vite.config.ts' });
  const { openPeer } = await import('../fight/dist/fight.js');
  const game = makeRoom('comparison', ['host']);
  const reference = [];
  const native = openPeer({
    self: 'fight',
    send(ch, data) { if (ch === 'w' && data.s) reference.push(structuredClone(data.s)); },
  });
  for (const biome of ['forest', 'crypt']) await t.test(biome, async () => {
    game.sent.length = reference.length = 0;
    const start = { t: 'fight', biome, seed: 42, wave: 1, party: [['host', 0, 'mage']] };
    game.say(0, structuredClone(start));
    native.hear('ctl', start, 'host');
    // Load the client first. The last reported position has to survive the rest of setup.
    game.say(0, { x: -20, z: -10, run: 1 }, 'pl');
    for (const [ch, data] of [['ctl', { t: 'inrun' }], ['pl', { x: 12, z: 5, run: 1 }]]) {
      game.say(0, structuredClone(data), ch);
      native.hear(ch, data, 'host');
    }
    game.ready();
    for (let i = 0; i < 300; i++) {
      native.step(1 / 30);
      game.step(1);
    }
    const worlds = game.sent.filter(m => m.data.s).map(m => m.data.s);
    assert.ok(reference.at(-1).e.length > 0);
    assert.equal(worlds.length, 200);
    assert.equal(worlds.length, reference.length);
    worlds.forEach((s, i) => assert.deepEqual(s, reference[i], 'snapshot ' + i));
    game.say(0, { t: 'abandon' });
    native.hear('ctl', { t: 'abandon' }, 'host');
    native.step(1 / 30);
    game.step(1);
    assert.equal(game.room.memory.running, false);
  });
  game.close();
});

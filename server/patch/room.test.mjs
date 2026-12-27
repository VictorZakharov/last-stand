// Local contract tests for the emitted server's rooms, played straight through. The restarts are recovery.test.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import server from './dist/server/room.js';
import { shareKeys } from './keys.ts';
import { dropUnnamed } from './unnamed.ts';
import { fightOf, makeRoom } from './rooms.mjs';

const folder = new URL('./dist/server/', import.meta.url);

test('the upload contains only the game and SDK handlers', t => {
  const files = readdirSync(folder).sort();
  assert.deepEqual(files, ['fight.js', 'frames.js', 'match.js', 'recovery.js', 'room.js', 'route.js']);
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

test('Math and whole strings are named once, a tag\'s own text left to it', async () => {
  const text = 'a string said over and over', times = 6;
  const source = `export function run(a) {
    const tag = (parts) => parts.raw.length, said = [];
    ${('said.push(Math.max(a, 2), Math.hypot(a, 4), `' + text + '`, tag`' + text + '`);').repeat(times)}
    return typeof\`${text}\`+said.join();
  }`;
  const packed = shareKeys(source);
  assert.equal(packed.split('Math.hypot').length, 2);
  const [was, is] = await Promise.all([source, packed].map((code) => import('data:text/javascript,' + encodeURIComponent(code))));
  assert.equal(is.run(3), was.run(3));
});

test('a method goes only where nothing could name it', () => {
  const { code, dropped } = dropUnnamed(`class A {
    called() { return 1; } unnamed() { return this.onlyFromUnnamed(); } onlyFromUnnamed() {}
    byString() {} inText() {} picked() {} toJSON() {} get read() { return 2; } get unread() { return 3; }
  }
  const a = new A(), { picked } = a;
  a.called(); a['byString'](); a[\`some inText\`.slice(5)](); a.read;`);
  assert.deepEqual(dropped.sort(), ['onlyFromUnnamed', 'unnamed', 'unread']);
  for (const kept of ['called()', 'byString()', 'inText()', 'picked()', 'toJSON()', 'get read()']) assert.ok(code.includes(kept), kept);
});

test('a duel can end without stopping the other room with the same players', async () => {
  const random = Math.random;
  const page = globalThis.document;
  const a = makeRoom('first'), b = makeRoom('second');
  const duel = { ground: 'crypt', aSide: 1, wins: 1, gear: true, parts: [[0, 0], [1, 1]] };
  a.start(10, duel, 1);
  assert.equal(fightOf(a.room), undefined, 'a guest cannot start the match');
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
  assert.equal(fightOf(a.room), undefined);
  assert.ok(fightOf(b.room));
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
  assert.ok(!fightOf(room));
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

test('rejected starts cannot reserve the room and a leader lost during setup leaves the fight to the rest', async () => {
  const game = makeRoom('cancel');
  game.say(0, { t: 'fight', wave: 1, seed: 17, biome: 'bad', party: [['host', 0, 'mage']] });
  assert.ok(!fightOf(game.room));
  game.start(11);
  await game.step(5);
  game.room.host = 'guest';
  server.leave(game.room, game.room.players.shift());
  await game.ready();
  await game.step(1);
  assert.deepEqual(game.sent.map(m => m.ch), ['ctl', 'w']);
  assert.deepEqual(game.sent.at(-1).data.s.p.map(row => row[0]), [1]);
  game.close();
});

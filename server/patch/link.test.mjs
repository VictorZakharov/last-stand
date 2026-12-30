// The SDK boundary in memory, with the real emitted game server behind it. Each page has its own
// seat and listeners. A join-time greeting deliberately arrives before the page can listen.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { runnerImport } from 'vite';
import { COOP, RUN } from '../../src/data/balance.ts';
import { LOOT } from '../../src/data/waves.ts';
import { SLOTS } from '../../src/data/items.ts';
import { awayTold, Departures } from '../../src/net/expeditions.ts';
import { flush } from './dist/server/match.js';
import { sendReliable } from './dist/server/route.js';
import { FIGHTS, MAX_PACKET, MAX_WAIT, split } from './frames.ts';
import { openPatchLink } from './link.ts';
import server from './dist/server/room.js';
import { fightOf } from './rooms.mjs';

const copy = value => JSON.parse(JSON.stringify(value));
let serial = 0;
function sandbox(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let time = 0;
  let handlers = server;
  const pages = new Map();
  const code = 'ROOM' + String(++serial).padStart(2, '0');
  const room = {
    code, memory: {}, players: [], broadcasts: 0, now: () => time,
    get host() { return this.players[0]?.id; },
    send(value, { to } = {}) {
      assert.ok(Buffer.byteLength(JSON.stringify(value)) <= 15000);
      for (const [id, p] of pages) if (!to || to === id) p.emit('message', copy(value), null, Date.now());
    },
    stream(value, { from, to }) {
      assert.ok(value.byteLength <= 1024);
      if (!to) this.broadcasts++;
      for (const [id, p] of pages) if (id !== from && (!to || to === id)) p.emit('stream', value.slice(), from);
    },
  };
  function connect(id) {
    const me = { id };
    const page = Object.assign(new EventEmitter(), {
      me, code, players: room.players, sent: [], streamed: [], status: 'connected',
      send(value) {
        assert.ok(Buffer.byteLength(JSON.stringify(value)) <= 15000);
        page.sent.push(copy(value));
        handlers.message(room, me, copy(value));
      },
      stream(value) {
        assert.ok(value.byteLength <= 1024);
        page.streamed.push(value.slice());
        if (page.slow) return false;
        handlers.stream(room, me, value.slice());
        return true;
      },
      leave() {
        if (!pages.delete(id)) return;
        room.players.splice(room.players.indexOf(me), 1);
        handlers.leave(room, me);
        for (const p of pages.values()) p.emit('leave', me);
        page.emit('close', { code: 'left' });
      },
    });
    Object.defineProperty(page, 'host', { get: () => room.host });
    for (const p of pages.values()) p.emit('join', me);
    room.players.push(me);
    pages.set(id, page);
    handlers.join(room, me);
    return page;
  }
  async function open(id, max) {
    const sdk = { rooms: {
      async create(options) { assert.deepEqual(options, { max }); return connect(id); },
      async join(asked) { assert.equal(asked, code); return connect(id); },
    } };
    const closed = [], hosts = [], joined = [], gone = [], heard = [];
    const link = await openPatchLink(sdk, max ? { max } : { code }, {
      closed: reason => closed.push(reason), hostChanged: peer => hosts.push(peer),
    });
    link.onJoin(peer => joined.push(peer));
    link.onLeave((peer, heir) => gone.push([peer, heir]));
    link.onMessage((ch, data, from, at) => {
      assert.ok(Number.isFinite(at));
      heard.push({ ch, data, from });
    });
    const greetings = heard.splice(0);
    assert.deepEqual(greetings.map(m => m.from), FIGHTS);
    assert.ok(greetings.every(m => m.ch === 'hello' && m.data.fs === 1 && link.isServer(m.from)));
    return { link, fs: FIGHTS[0], heard, joined, gone, closed, hosts, page: pages.get(id) };
  }
  t.after(() => { for (const p of pages.values()) p.leave(); });
  return {
    room, connect, open, advance(ms = 40) { time += ms; t.mock.timers.tick(ms); },
    async step(n) { for (let i = 0; i < n; i++) await handlers.tick(room); },
    async restart(memory) {
      handlers.leave({ ...room, players: [], memory: {} }, room.players[0]);
      handlers = (await import('./dist/server/room.js?stale=' + code)).default;
      room.memory = copy(memory);
    },
  };
}

test('group deliveries combine only adjacent messages for the exact same seats', async t => {
  const game = sandbox(t);
  const a = await game.open('one', 4), b = await game.open('two'), outside = await game.open('other');
  const sent = [], send = game.room.send;
  game.room.send = (packet, options) => { sent.push(options?.to); send(packet, options); };
  const party = ['one', 'two'];
  const report = (n, to = [...party], text = '') => ({ ch: 'ctl', data: { t: 'aip', n, text }, to });
  const fs = FIGHTS[1];
  flush(game.room, { fs, out: [report(1), report(2), report(3, 'one'), report(4), report(5), report(6, [])] });
  assert.deepEqual(sent, ['one', 'two', 'one', 'one', 'two']);
  assert.deepEqual(a.heard.map(m => m.data.n), [1, 2, 3, 4, 5]);
  assert.deepEqual(b.heard.map(m => m.data.n), [1, 2, 4, 5]);
  assert.ok(a.heard.every(m => m.from === fs));
  const large = '星'.repeat(6000);
  flush(game.room, { fs, out: [report(7), report(8, party, large), report(9)] });
  assert.equal(b.heard.at(-2).data.text, large);
  assert.deepEqual(b.heard.slice(-3).map(m => m.data.n), [7, 8, 9]);
  assert.deepEqual(outside.heard, []);
});

test('private create, join, late peers, message targets, host changes and cleanup', async t => {
  const game = sandbox(t);
  const a = await game.open('host', 4), b = await game.open('guest'), c = await game.open('other');
  assert.equal(a.link.code, b.link.code);
  assert.equal(b.link.host, 'host');
  assert.deepEqual(a.joined, ['guest', 'other']);
  assert.deepEqual(c.joined, ['host', 'guest']);
  assert.ok((await a.link.askFight()).ok);
  assert.ok((await a.link.askFight(1)).ok);
  assert.equal((await a.link.askFight(2)).ok, false);
  const data = { t: 'chat', text: 'private' };
  b.link.send('ctl', data, ['host', 'host', 'unknown']);
  data.text = 'changed later';
  b.link.send('ctl', data, []);
  a.link.send('hello', { host: true, slot: 0 }, 'guest');
  b.link.send('ev', { t: 0, a: [] });
  game.advance();
  assert.deepEqual(a.heard.map(m => [m.ch, m.from, m.data.text]), [['ctl', 'guest', 'private'], ['ev', 'guest', undefined]]);
  assert.deepEqual(b.heard.map(m => m.ch), ['hello']);
  assert.deepEqual(c.heard.map(m => m.ch), ['ev']);
  const sentBeforeLeaving = a.page.sent.length;
  a.link.send('ctl', { t: 'chat' });
  a.link.leave();
  game.advance();
  assert.deepEqual(b.gone, [['host', 'guest']]);
  assert.equal(a.page.eventNames().length, 0);
  assert.equal(a.page.sent.length, sentBeforeLeaving, 'no queued sends after leave');
  b.page.emit('host', 'guest');
  assert.deepEqual(b.hosts, ['guest']);
  c.page.emit('error', { code: 'too_fast' });
  assert.deepEqual(c.closed, ['too_fast']);
  assert.equal(c.page.eventNames().length, 0);
});

test('a server must answer with the matching protocol, even if a player claims to be it', async t => {
  const game = sandbox(t);
  const page = game.connect('a');
  page.send = () => page.emit('message', { ch: 'hello', data: { fs: 1 } }, 'imposter');
  const opening = openPatchLink({ rooms: { join: async () => page } }, { code: page.code }, {});
  await Promise.resolve();
  page.emit('message', { ch: 'hello', data: { fs: 1, v: -1 } }, null);
  await assert.rejects(opening, /protocol mismatch/);
  assert.equal(page.eventNames().length, 0);
  await assert.rejects(openPatchLink({}, { max: 65 }, {}), /room size/);
});

test('only the room server can identify a sender or issue a world and a possession grant', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b');
  b.page.send([
    { ch: 'hello', data: { fs: 1 } }, { ch: 'hello', data: { host: true } },
    { ch: 'ctl', data: { t: 'welcome', slot: 3 } }, { ch: 'ctl', data: { t: 'refuse' } },
    { ch: 'w', data: { s: {} } }, { ch: 'ctl', data: { t: 'vsy' } },
    { ch: 'ctl', data: { t: 'fight-ready' } },
    { ch: 'ctl', data: { t: 'chat' }, from: a.fs },
  ]);
  a.page.emit('message', { ch: 'w', data: {} }, 'b');
  b.page.stream(new TextEncoder().encode(JSON.stringify([{ ch: 'ctl', data: { t: 'vsy' } }])));
  b.page.stream(Uint8Array.of(255));
  assert.deepEqual(a.heard, [{ ch: 'ctl', data: { t: 'chat' }, from: 'b' }]);
});

test('fast movement coalesces, reliable messages keep their order within the player budget', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b'), c = await game.open('c');
  for (let i = 0; i < 120; i++) {
    a.link.send('pl', { t: i, x: i, z: 1 }, 'b');
    a.link.send('ctl', { t: 'chat', i }, 'b');
    game.advance(8);
  }
  game.advance();
  assert.ok(a.page.sent.length <= 30);
  assert.ok(a.page.streamed.length > 0 && a.page.streamed.length <= 25);
  assert.deepEqual(b.heard.filter(m => m.ch === 'ctl').map(m => m.data.i), Array.from({ length: 120 }, (_, i) => i));
  assert.equal(b.heard.filter(m => m.ch === 'pl').at(-1).data.x, 119);
  assert.equal(c.heard.length, 0);
  a.page.slow = true;
  a.link.send('pl', { t: 120, x: 120, z: 1 });
  game.advance();
  a.page.slow = false;
  a.page.status = 'reconnecting';
  a.link.send('ctl', { t: 'chat', i: 120 });
  game.advance();
  assert.equal(c.heard.length, 0);
  a.page.status = 'connected';
  game.advance();
  assert.deepEqual(c.heard.map(m => m.data.i), [120]);
  a.link.send('ctl', { t: 'chat', text: '雪'.repeat(40000) });
  assert.equal(a.closed.length, 1, 'an oversized reliable packet must not silently disappear');
});

test('large private messages survive UTF-8 boundaries, escaping and a pause between sends', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b'), c = await game.open('c');
  const text = '雪🌊\uFEFF"\\\n'.repeat(3000);
  for (const value of ['first', text, 'last']) a.link.send('ctl', { t: 'chat', text: value }, ['b']);
  game.advance();
  a.page.status = 'reconnecting';
  game.advance(1000);
  assert.deepEqual(b.heard.map(m => m.data.text), ['first']);
  a.page.status = 'connected';
  for (let i = 0; i < 10; i++) game.advance();
  assert.deepEqual(b.heard.map(m => m.data.text), ['first', text, 'last']);
  assert.ok(b.heard.every(m => m.from === 'a'));
  assert.deepEqual(c.heard, []);
  assert.deepEqual(a.closed, []);
  assert.deepEqual(b.closed, []);
});

test('reassembled player commands still pass the sender and channel checks', async t => {
  const game = sandbox(t);
  const a = await game.open('host', 4), b = await game.open('guest');
  for (const [ch, t] of [['ctl', 'welcome'], ['ctl', 'fight-ready'], ['w', 'world'], ['ctl', 'chat']]) {
    for (const piece of split(JSON.stringify({ ch, from: a.fs, data: { t, body: 'a'.repeat(16000) } }))) {
      b.page.send([piece]);
    }
  }
  assert.deepEqual(a.heard.map(m => [m.from, m.data.t]), [['guest', 'chat']]);
});

test('a forwarded packet exceeding the limit after adding its sender cannot close the other seats', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b');
  const data = { t: 'chat', text: '' };
  data.text = 'x'.repeat(MAX_PACKET - JSON.stringify({ ch: 'ctl', data }).length);
  b.link.send('ctl', data);
  for (let i = 0; i < 18; i++) game.advance();
  assert.deepEqual(b.closed, ['Incomplete Patch message']);
  assert.deepEqual(a.heard, []);
  assert.deepEqual(a.closed, []);
});

test('an out-of-order, interrupted or expired packet closes only its sender, even in an idle village', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 5), b = await game.open('b'), c = await game.open('c'), d = await game.open('d');
  const msg = { ch: 'ctl', data: { t: 'chat', text: 'a'.repeat(19000) }, to: 'a' };
  const parts = split(JSON.stringify(msg));
  for (const p of [b, c, d]) p.page.send([parts[0]]);
  b.page.send([parts[2], { ch: 'ctl', data: { t: 'chat' } }]);
  c.page.send([{ ch: 'ctl', data: { t: 'chat' } }]);
  assert.equal(b.closed.length, 1);
  assert.equal(c.closed.length, 1);
  game.advance(MAX_WAIT);
  await game.step(1);
  assert.equal(d.closed.length, 1);
  assert.deepEqual(game.room.memory, {});
  assert.deepEqual(a.heard, []);
  const again = await game.open('d');
  again.link.send('ctl', { t: 'chat' }, 'a');
  game.advance();
  assert.deepEqual(a.heard, [{ from: 'd', ch: 'ctl', data: { t: 'chat' } }]);
  a.page.emit('message', parts[0], null);
  game.advance(MAX_WAIT);
  assert.equal(a.closed.length, 1);
  assert.deepEqual(again.closed, []);
});

test('two pages start a real fight, move, land a hit and restart with the same seats', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b'), outside = await game.open('c');
  const start = { t: 'fight', seed: 42, wave: 1, biome: 'crypt', party: [['a', 0, 'mage'], ['b', 1, 'ranger']] };
  b.link.send('ctl', start, b.fs);
  game.advance();
  assert.ok(!fightOf(game.room));
  a.link.send('ctl', start, a.fs);
  a.link.send('ctl', { t: 'inrun' }, a.fs);
  b.link.send('ctl', { t: 'inrun' }, b.fs);
  b.link.send('pl', { t: 0, x: 5, z: -1, run: 1 });
  game.advance();
  assert.equal(fightOf(game.room).waiting[1].placed[1], 5);
  await game.step(400);
  const snapshots = p => p.heard.filter(m => m.ch === 'w' && m.data.s);
  const worlds = snapshots(a);
  assert.ok(worlds.length > 150);
  assert.deepEqual(worlds, snapshots(b));
  assert.ok(worlds.every(m => m.from === a.fs));
  assert.equal(snapshots(outside).length, 0);
  const [id, , , , life] = worlds.at(-1).data.s.e[0];
  b.link.send('dmg', [[1, id, 3, 0, 0]], b.fs);
  game.advance();
  await game.step(3);
  assert.equal(snapshots(a).at(-1).data.s.e.find(row => row[0] === id)[4], life - 3);
  assert.ok(!a.heard.some(m => m.ch === 'dmg'));

  const cold = (await import('./dist/server/room.js?link-restart')).default;
  game.room.memory = copy(game.room.memory);
  for (let i = 0; i < 400 && !a.heard.some(m => m.data.t === 'fight-resumed'); i++) await cold.tick(game.room);
  assert.deepEqual(b.heard.filter(m => m.data.t?.startsWith?.('fight-')).map(m => m.data.t),
    ['fight-ready', 'fight-recovering', 'fight-resumed']);
  assert.ok(!outside.heard.some(m => m.data.t === 'fight-resumed'));
  cold.leave({ ...game.room, players: [] }, game.room.players[0]);
});

test('a stale save repeats the missing decisions without granting the same wave rewards twice', { timeout: 12000 }, async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b');
  const start = { t: 'fight', seed: 17, wave: 1, biome: 'crypt', party: [['a', 0, 'mage'], ['b', 1, 'ranger']] };
  a.link.send('ctl', start, a.fs);
  for (const p of [a, b]) p.link.send('ctl', { t: 'inrun' }, p.fs);
  game.advance();
  const events = p => p.heard.flatMap(m => m.data.x ?? []);
  const world = () => a.heard.findLast(m => m.data.s)?.data.s;
  const rewards = p => events(p).filter(e => e.k === 'loot' && e.w);
  let seq = 0;
  async function clearWave(player, wave) {
    // Stop on the clear tick, before any reward timers fire.
    for (let i = 0; i < 850; i++) {
      const foes = world()?.e;
      if (i % 8 === 0 && foes?.length) {
        player.link.send('dmg', foes.map(([id]) => [++seq, id, 1000, 0, 0]), player.fs);
        game.advance();
      }
      await game.step(1);
      if (events(a).filter(e => e.k === 'clear').length === wave) return;
    }
    assert.fail('wave ' + wave + ' did not clear');
  }
  await clearWave(a, 1);
  const saved = copy(game.room.memory);
  await game.step(20);
  const items = rewards(a);
  assert.equal(items.length, LOOT.waveRewards(1) * 2);
  a.link.send('ctl', { t: 'bank' }, a.fs);
  b.link.send('ctl', { t: 'vote' }, b.fs);
  game.advance();
  await game.step(4);
  assert.equal(world().r[0], 2, 'the players already saw the next wave');
  await game.restart(saved);
  for (let i = 0; i < 600 && !a.heard.some(m => m.data.t === 'fight-resumed'); i++) {
    await game.step(1);
    game.advance();
  }
  assert.ok(a.heard.some(m => m.data.t === 'fight-resumed'));
  const heard = new Set();
  for (let i = 0; i < 50; i++) {
    for (const [, seat, [cmd]] of fightOf(game.room).inputs) heard.add(seat + cmd);
    await game.step(1);
    game.advance();
  }
  for (const p of [a, b]) {
    assert.deepEqual(rewards(p), items, 'each reward reaches the player once');
    assert.equal(events(p).filter(e => e.k === 'next').length, 1, 'one heal on Continue');
    assert.deepEqual(p.closed, []);
  }
  assert.equal(world().r[0], 2);
  assert.ok(heard.has('0bank') && heard.has('1vote'), 'both choices were asked again');
  await clearWave(b, 2);
  // A delayed retry from the previous wave cannot bank the remaining hero.
  b.page.send([{ ch: 'ctl', data: { t: 'bank', decision: 1 }, to: b.fs }]);
  await game.step(30);
  assert.ok(fightOf(game.room));
  assert.equal(rewards(b).length, items.length + LOOT.waveRewards(2));
  b.link.send('ctl', { t: 'bank' }, b.fs);
  game.advance();
  await game.step(1);
  assert.equal(fightOf(game.room), undefined);
});

test('a wave its server forgot: a Continue is asked for again as it is won, a Bank is said again', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b');
  const start = { t: 'fight', seed: 17, wave: 1, biome: 'crypt', party: [['a', 0, 'mage'], ['b', 1, 'ranger']] };
  a.link.send('ctl', start, a.fs);
  for (const p of [a, b]) p.link.send('ctl', { t: 'inrun' }, p.fs);
  game.advance();
  const world = () => b.heard.findLast(m => m.data.s)?.data.s;
  let seq = 0, saved;
  async function winWave() {
    for (let i = 0; i < 850 && world()?.r[1] !== 2; i++) {
      const foes = world()?.e;
      if (i % 8 === 0 && foes?.length) {
        // (before a blow, never after one: the memory can hold the last kill a tick or two before a world says so)
        saved = copy(game.room.memory);
        b.link.send('dmg', foes.map(([id]) => [++seq, id, 1000, 0, 0]), b.fs);
        game.advance();
      }
      await game.step(1);
    }
    assert.equal(world().r[1], 2);
  }
  await winWave();
  a.link.send('ctl', { t: 'bank' }, a.fs);
  b.link.send('ctl', { t: 'vote' }, b.fs);
  game.advance();
  await game.step(4);
  assert.equal(world().r[0], 2);
  const earlier = b.heard.length;
  await game.restart(saved);
  for (let i = 0; i < 600 && !b.heard.some(m => m.data.t === 'fight-resumed'); i++) {
    await game.step(1);
    game.advance();
  }
  await game.step(4);
  assert.deepEqual(world().r.slice(0, 2), [1, 1], 'back in the first wave');
  await winWave();
  for (let i = 0; i < 40; i++) {
    game.advance();
    await game.step(1);
  }
  assert.deepEqual(world().r.slice(0, 2), [1, 2], 'nobody continued for him');
  const outs = b.heard.slice(earlier).flatMap(m => m.data.x ?? []).filter(e => e.k === 'out');
  assert.deepEqual(outs.map(e => [e.s, e.o]), [[0, 'banked']]);
  b.link.send('ctl', { t: 'vote' }, b.fs);
  game.advance();
  await game.step(4);
  assert.equal(world().r[0], 2);
});

test('duel hits go to the opponent while the room announces the winner', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b'), outside = await game.open('observer');
  const duel = { ground: 'crypt', aSide: 1, wins: 1, gear: true, parts: [[0, 0], [1, 1]] };
  a.link.send('ctl', { t: 'fight', seed: 10, wave: 1, biome: 'crypt', party: [['a', 0, 'mage'], ['b', 1, 'ranger']], duel }, a.fs);
  for (const p of [a, b]) p.link.send('ctl', { t: 'inrun' }, p.fs);
  game.advance();
  await game.step(270);
  assert.ok(b.heard.some(m => m.from === b.fs && m.data.t === 'dfight'));
  const hit = { t: 'pvp', n: 1, rows: [[1]] };
  a.link.send('ctl', hit, 'b');
  game.advance();
  assert.deepEqual(b.heard.at(-1), { ch: 'ctl', data: hit, from: 'a' });
  a.link.send('ctl', { t: 'dquit' }, a.fs);
  game.advance();
  await game.step(1);
  const end = b.heard.at(-1);
  assert.equal(end.from, b.fs);
  assert.equal(end.data.t, 'dend');
  assert.equal(end.data.side, 1);
  assert.deepEqual(outside.heard, []);
});

// Use the game's item generator and room reservations. Give every item a full receipt id,
// every member a UUID-sized seat and every mob a full-length multibyte tag.
async function fullRoom(t) {
  const { module: { makeItem } } = await runnerImport('src/loot/items.ts');
  const ids = Array.from({ length: 64 }, (_, i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0'));
  const random = t.mock.method(Math, 'random', () => 0.42);
  let serial = 0;
  function item(slot) {
    const gear = makeItem({ slot, rarity: 'ultimate', ilvl: 100, best: true });
    return { ...gear, id: 'o' + String(++serial).padStart(32, '0') };
  }
  const party = ids.slice(0, 4).map((id, slot) => [id, slot, 'mage',
    Object.fromEntries(SLOTS.map(s => [s, item(s)])), 100]);
  const loot = Array.from({ length: RUN.stores.inventory + RUN.stores.stash },
    (_, i) => ({ k: 'loot', s: 0, item: item(SLOTS[i % SLOTS.length]) }));
  random.mock.restore();
  const key = '10000000-0000-4000-8000-000000000000';
  const mobs = ids.slice(4).map((id, i) => [id, '雪'.repeat(14) + String(i).padStart(2, '0')]);
  const start = { t: 'fight', wave: 1, seed: 12, biome: 'crypt', party, versus: { key, mobs } };
  const runs = new Departures();
  assert(runs.reserve({ key, biome: 'crypt', seed: 12, wave: 1, party: ids.slice(0, 4), mobs: ids.slice(4), fs: '$fight' }, () => true));
  assert(runs.release(ids.at(-1), key));
  const welcome = { t: 'welcome', slot: 63, max: 64, ...awayTold(runs.occupied) };
  const world = { ch: 'w', data: { t: 100, x: loot } };
  const size = value => Buffer.byteLength(JSON.stringify(value));
  t.diagnostic(`UTF-8 bytes: late welcome ${size([{ ch: 'ctl', data: welcome, to: ids[63] }])}, `
    + `equipped Versus start ${size([{ ch: 'ctl', data: start, to: '$fight' }])}, ${loot.length} loot events ${size(world)}`);
  return { ids, welcome, start, world };
}

test('a late welcome keeps all 63 reservations in a single send', async t => {
  const { ids, welcome } = await fullRoom(t);
  const game = sandbox(t);
  const host = await game.open(ids[0], 64), guest = await game.open(ids[63]);
  const before = host.page.sent.length;
  host.link.send('ctl', welcome, guest.link.self);
  game.advance();
  assert.deepEqual(host.closed, []);
  assert.deepEqual(guest.heard, [{ ch: 'ctl', data: welcome, from: host.link.self }]);
  assert.equal(host.page.sent.length - before, 1);
});

test('a split 64-seat start finishes before ready, and a large private world reaches only its hero', async t => {
  const { ids, start, world } = await fullRoom(t);
  // Stretch the synthetic seat ids to take this start just beyond a single batch.
  const game = sandbox(t);
  const seats = ids.map(id => id + 'x'.repeat(28));
  const pages = [];
  for (const id of seats) pages.push(await game.open(id, pages.length ? undefined : 64));
  const [a] = pages;
  for (const row of [...start.party, ...start.versus.mobs]) row[0] = seats[ids.indexOf(row[0])];
  a.link.send('ctl', start, a.fs);
  a.link.send('ctl', { t: 'inrun' }, a.fs);
  game.advance();
  assert.equal(fightOf(game.room), undefined);
  game.advance();
  assert.deepEqual(fightOf(game.room).start, start);
  assert.ok(fightOf(game.room).waiting[0].ready);
  assert.ok(Buffer.byteLength(JSON.stringify(world)) > 15000);
  sendReliable(game.room, world, [a.link.self]);
  assert.deepEqual(a.heard, [{ ...world, from: a.fs }]);
  assert.ok(pages.slice(1).every(p => !p.heard.length));
  assert.ok(pages.every(p => !p.closed.length));
});

test('64-seat Versus keeps mob controls and partner placement through ten seconds of traffic', { timeout: 18000 }, async t => {
  const game = sandbox(t);
  const a = await game.open('hero', 64);
  const mobs = [];
  for (let i = 0; i < 63; i++) mobs.push(await game.open('mob-' + String(i).padStart(32, '0')));
  const b = mobs.at(-1);
  a.link.send('ctl', { t: 'fight', seed: 12, wave: 1, biome: 'crypt', party: [['hero', 0, 'mage']],
    versus: { key: 'run', mobs: mobs.map(m => [m.link.self, m.link.self]) } }, a.fs);
  for (const p of [a, ...mobs]) p.link.send('ctl', { t: 'inrun' }, p.fs);
  game.advance();
  await game.step(415);
  const id = b.heard.findLast(m => m.data.s).data.s.e[0][0];
  b.link.send('ctl', { t: 'vs?', k: 'run', id }, b.fs);
  game.advance();
  assert.ok(a.heard.some(m => m.data.t === 'vsy' && m.data.by === b.link.self));
  const report = { t: 1, run: 1, x: 4, z: 2 };
  b.link.send('pl', report, b.fs);
  b.link.send('pl', { expedition: 'run', packet: report }, ['hero']);
  b.link.send('ctl', { t: 'vsc', k: 'run', id, mx: 1, mz: 0, ax: 3, az: 2, m: -1 }, b.fs);
  game.advance();
  assert.equal(b.page.streamed.length, 1);
  assert.deepEqual(a.heard.at(-1), { ch: 'pl', from: b.link.self, data: { expedition: 'run', packet: report } });
  assert.equal(fightOf(game.room).inputs.at(-1)[2][0], 'vsc');
  // Exercise both copies sent by a group member. A list of 63 full seat ids alone exceeds
  // the stream budget. The room can still relay the position once over the stream.
  const players = [a, ...mobs];
  const others = players.map(p => players.filter(q => p !== q).map(q => q.link.self));
  const rounds = 10 * COOP.sendRate;
  const start = game.room.broadcasts;
  for (const p of players) {
    p.page.sent.length = p.page.streamed.length = 0;
  }
  for (let i = 0; i < rounds; i++) {
    const time = i * 1000 / COOP.sendRate;
    for (const [index, p] of players.entries()) {
      p.heard.length = 0;
      const state = { t: time, x: index / 10, z: i / 100, vx: 0, vz: 1, f: 1.57, ax: 1, az: 0, run: 1,
        e: 0.9, l: 100, av: 1, rm: 0, sw: 0, sh: 0, sf: 0, sb: 0, sa: 0, ...(index ? { vm: 1 } : {}) };
      p.link.send('pl', state, p.fs);
      p.link.send('pl', { expedition: 'run', packet: state }, others[index]);
    }
    b.link.send('ctl', { t: 'vsc', k: 'run', id, mx: 1, mz: 0, ax: 3, az: 2, m: -1 }, b.fs);
    game.advance(1000 / COOP.sendRate);
    assert.ok(fightOf(game.room).inputs.some(row => row[2][0] === 'vsc'), 'the possessed foe is steered');
    await game.step(Math.floor((i + 1) * 30 / COOP.sendRate) - Math.floor(i * 30 / COOP.sendRate));
    for (const p of players) {
      const heard = p.heard.filter(m => m.ch === 'pl');
      assert.equal(heard.length, 63);
      assert.equal(new Set(heard.map(m => m.from)).size, 63);
      assert.ok(heard.every(m => m.from !== p.link.self && m.data.packet.t === time));
      if ((i + 1) % COOP.sendRate === 0) {
        assert.equal(p.page.sent.length, COOP.sendRate);
        assert.equal(p.page.streamed.length, COOP.sendRate);
        p.page.sent.length = p.page.streamed.length = 0;
      }
    }
  }
  assert.equal(game.room.broadcasts - start, rounds * 64);
  assert.ok(players.every(p => !p.closed.length));
  assert.ok(fightOf(game.room));
  t.diagnostic(`${rounds * 64 * 63} partner reports at ${COOP.sendRate} Hz over 300 fight ticks`);
  b.link.leave();
  assert.equal(a.heard.at(-1).data.t, 'vsx');
});

// The SDK boundary in memory, with the real emitted game server behind it. Each page has its own
// seat and listeners. A join-time greeting deliberately arrives before the page can listen.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { openPatchLink } from './link.ts';
import server from './dist/server/room.js';

const copy = value => JSON.parse(JSON.stringify(value));
let serial = 0;
function sandbox(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pages = new Map();
  const code = 'ROOM' + String(++serial).padStart(2, '0');
  const room = {
    code, memory: {}, players: [], broadcasts: 0,
    get host() { return this.players[0]?.id; },
    send(value, { to } = {}) {
      for (const [id, p] of pages) if (!to || to === id) p.emit('message', copy(value), null, Date.now());
    },
    stream(value, { from, to }) {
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
        server.message(room, me, copy(value));
      },
      stream(value) {
        assert.ok(value.byteLength <= 1024);
        page.streamed.push(value.slice());
        if (page.slow) return false;
        server.stream(room, me, value.slice());
        return true;
      },
      leave() {
        if (!pages.delete(id)) return;
        room.players.splice(room.players.indexOf(me), 1);
        server.leave(room, me);
        for (const p of pages.values()) p.emit('leave', me);
        page.emit('close', { code: 'left' });
      },
    });
    Object.defineProperty(page, 'host', { get: () => room.host });
    for (const p of pages.values()) p.emit('join', me);
    room.players.push(me);
    pages.set(id, page);
    server.join(room, me);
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
    assert.equal(heard.length, 1);
    const greeting = heard.pop();
    assert.equal(greeting.ch, 'hello');
    assert.equal(greeting.data.fs, 1);
    assert.ok(link.isServer(greeting.from));
    return { link, fs: greeting.from, heard, joined, gone, closed, hosts, page: pages.get(id) };
  }
  t.after(() => { for (const p of pages.values()) p.leave(); });
  return {
    room, connect, open, advance: (ms = 40) => t.mock.timers.tick(ms),
    async step(n) { for (let i = 0; i < n; i++) await server.tick(room); },
  };
}

test('private create, join, late peers, message targets, host changes and cleanup', async t => {
  const game = sandbox(t);
  const a = await game.open('host', 4), b = await game.open('guest'), c = await game.open('other');
  assert.equal(a.link.code, b.link.code);
  assert.equal(b.link.host, 'host');
  assert.deepEqual(a.joined, ['guest', 'other']);
  assert.deepEqual(c.joined, ['host', 'guest']);
  assert.ok((await a.link.askFight()).ok);
  assert.equal((await a.link.askFight(1)).ok, false);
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
  a.link.send('ctl', { t: 'chat', text: '雪'.repeat(5000) });
  assert.equal(a.closed.length, 1, 'an oversized reliable packet must not silently disappear');
});

test('two pages start a real fight, move, land a hit and restart with the same seats', async t => {
  const game = sandbox(t);
  const a = await game.open('a', 4), b = await game.open('b'), outside = await game.open('c');
  const start = { t: 'fight', seed: 42, wave: 1, biome: 'crypt', party: [['a', 0, 'mage'], ['b', 1, 'ranger']] };
  b.link.send('ctl', start, b.fs);
  game.advance();
  assert.ok(!game.room.memory.running);
  a.link.send('ctl', start, a.fs);
  a.link.send('ctl', { t: 'inrun' }, a.fs);
  b.link.send('ctl', { t: 'inrun' }, b.fs);
  b.link.send('pl', { t: 0, x: 5, z: -1, run: 1 });
  game.advance();
  assert.equal(game.room.memory.waiting[1].placed[1], 5);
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

test('64-seat Versus keeps mob controls and partner placement in one fast update', async t => {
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
  assert.equal(game.room.memory.fight.inputs.at(-1)[2][0], 'vsc');
  // With realistic id lengths the 63 recipients alone exceed 1 KB. All 64 pages send one
  // position each. Each other page gets one copy, even with a full party list.
  const players = [a, ...mobs];
  for (const p of players) {
    p.heard.length = 0;
    const others = players.filter(q => q !== p).map(q => q.link.self);
    p.link.send('pl', { expedition: 'run', packet: report }, others);
  }
  game.advance();
  assert.equal(game.room.broadcasts, 64);
  for (const p of players) {
    assert.equal(p.heard.length, 63);
    assert.equal(new Set(p.heard.map(m => m.from)).size, 63);
    assert.ok(p.heard.every(m => m.ch === 'pl' && m.from !== p.link.self));
  }
  b.link.leave();
  assert.equal(a.heard.at(-1).data.t, 'vsx');
});

// A deploy replacing the relay (siblings.mjs), through real relays and sockets: the old one keeps its rooms until the
// last is left, and whoever comes for them by the new one reaches them. `alone` starts the new relay with no link to
// the old, as before there was one: what each test guards is shown to fail so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { startRelay } from '../relay.mjs';

const ORIGIN = 'https://last-stand.cc';
const APP = 'last-stand-coop-1';
const TOKEN = 'the-relays-token';
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** A socket whose messages are kept in order, with a wait for the next of a kind. */
function listen(ws) {
  const got = [], waiting = [];
  const socket = {
    ws, got, open: true,
    send: (m) => ws.send(JSON.stringify(m)),
    next(kind, ms = 3000) {
      const at = got.findIndex(kind);
      if (at >= 0) return Promise.resolve(got.splice(at, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no such message came')), ms);
        waiting.push({ kind, resolve: (m) => { clearTimeout(timer); resolve(m); } });
      });
    },
    t: (t) => socket.next((m) => m.t === t),
    ch: (ch) => socket.next((m) => m.ch === ch),
  };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    const at = waiting.findIndex((one) => one.kind(m));
    if (at >= 0) waiting.splice(at, 1)[0].resolve(m); else got.push(m);
  });
  ws.on('error', () => {});
  ws.on('close', () => { socket.open = false; });
  return socket;
}
const portOf = (relay) => relay.address().port;
const game = (relay, code, id, flags = '') => listen(new WebSocket(
  `ws://127.0.0.1:${portOf(relay)}/room/${APP}/${code}?id=${id}${flags}`, { origin: ORIGIN }));
const get = (relay, path) => fetch(`http://127.0.0.1:${portOf(relay)}${path}`, { headers: { origin: ORIGIN } });
async function healthy(relay) {
  for (let left = 60; left; left--) {
    if ((await get(relay, '/health')).ok) return;
    await wait(50);
  }
  throw new Error('never healthy');
}

/** The old relay and the one a deploy starts beside it. */
async function deploy(t, { alone = false, token = TOKEN } = {}) {
  const settings = { origins: ORIGIN, grace: 400, log: () => {} };
  const relays = [];
  t.after(() => Promise.all(relays.map((relay) => new Promise((resolve) => { relay.close(resolve); }))));
  const start = async (more) => {
    const relay = await startRelay({ ...settings, fightToken: TOKEN, ...more });
    relays.push(relay);
    return relay;
  };
  const old = await start({});
  const beside = async () => {
    const fresh = await start({
      fightToken: token, siblings: alone ? undefined : async () => [{ host: '127.0.0.1', port: portOf(old) }],
    });
    await healthy(fresh);
    return fresh;
  };
  return { old, beside, start };
}

for (const alone of [false, true]) {
  const reaches = alone ? 'misses the old one\'s room with no link (canary)' : 'reaches the old one\'s room';
  test(`a joiner by the new relay ${reaches}`, async (t) => {
    const { old, beside } = await deploy(t, { alone });
    const host = game(old, 'JOIN', 'host', '&host=1');
    await host.t('hi');
    const fresh = await beside();
    const guest = game(fresh, 'JOIN', 'guest');
    const hi = await guest.t('hi');
    assert.deepEqual(hi.peers, alone ? [] : ['host']);
    if (alone) return;
    assert.equal((await host.t('join')).p, 'guest');
    guest.send({ ch: 'ctl', d: 'from the guest' });
    assert.equal((await host.ch('ctl')).d, 'from the guest');
    host.send({ ch: 'ctl', d: 'from the host', to: 'guest' });
    assert.equal((await guest.ch('ctl')).d, 'from the host');
  });
}

test('a dropped connection comes back by the new relay as the same peer, nobody told', async (t) => {
  const { old, beside } = await deploy(t);
  const host = game(old, 'DROP', 'host', '&host=1');
  await host.t('hi');
  const guest = game(old, 'DROP', 'guest');
  await guest.t('hi');
  await host.t('join');
  const fresh = await beside();
  void old.finish();
  guest.ws.terminate();
  const back = game(fresh, 'DROP', 'guest');
  assert.deepEqual((await back.t('hi')).peers, ['host']);
  await wait(600);
  assert.equal(host.got.some((m) => m.t === 'leave' || m.t === 'join'), false);
  back.send({ ch: 'st', d: 1 });
  await host.ch('st');
});

test('a stopped relay keeps its room\'s sockets, opens no new room, and ends once the last is left', async (t) => {
  const { old, beside } = await deploy(t);
  const host = game(old, 'LAST', 'host', '&host=1');
  await host.t('hi');
  const guest = game(old, 'LAST', 'guest');
  await guest.t('hi');
  const fresh = await beside();
  let ended = false;
  const finish = old.finish().then(() => { ended = true; });
  // messages a hundredth of a second apart across the stop: every one arrives, in order
  for (let n = 0; n < 40; n++) { host.send({ ch: 'st', d: n }); await wait(10); }
  for (let n = 0; n < 40; n++) assert.equal((await guest.ch('st')).d, n);
  assert.match(await (await get(old, '/health')).text(), /^ok\ndokci-finishing: 1 rooms\n$/);
  // a new room asked of the old relay is the new one's: a joiner there finds it
  const other = game(old, 'NEW', 'other', '&host=1');
  await other.t('hi');
  assert.deepEqual((await game(fresh, 'NEW', 'friend').t('hi')).peers, ['other']);
  host.ws.close(1000);
  guest.ws.close(1000);
  await wait(200);
  assert.equal(ended, false, 'a socket still goes through it to the new relay');
  other.ws.close(1000);
  await finish;
});

test('with no room, or no link, a stop still settles', async (t) => {
  const { old, beside } = await deploy(t, { alone: true });
  await beside();
  await old.finish();
});

test('a locked room asks for its password by either relay', async (t) => {
  const { old, beside } = await deploy(t);
  const host = game(old, 'LOCK', 'host', '&host=1&lock=1');
  await host.t('hi');
  host.send({ t: 'lock', pw: 'swordfish' });
  const fresh = await beside();
  // The new relay can be healthy while the old one is still setting the lock. A 'wait' closes that socket.
  const until = performance.now() + 3000;
  for (;;) {
    const wrong = game(fresh, 'LOCK', 'wrong');
    await wrong.t('locked');
    wrong.send({ t: 'pass', pw: 'cod' });
    const { why } = await wrong.t('denied');
    if (why !== 'wait') {
      assert.equal(why, 'password');
      break;
    }
    assert.ok(performance.now() < until, 'the host never finished locking the room');
    await wait(50);
  }
  const right = game(fresh, 'LOCK', 'right');
  await right.t('locked');
  right.send({ t: 'pass', pw: 'swordfish' });
  assert.deepEqual((await right.t('hi')).peers, ['host']);
});

test('the public list by either relay holds both relays\' rooms, once each', async (t) => {
  const { old, beside } = await deploy(t);
  const card = (name) => ({ t: 'card', c: { name, tag: 'x', cls: 'mage', map: 'forest' } });
  const first = game(old, 'ONE', 'a', '&host=1&pub=1');
  await first.t('hi');
  first.send(card('one'));
  const fresh = await beside();
  const second = game(fresh, 'TWO', 'b', '&host=1&pub=1');
  await second.t('hi');
  second.send(card('two'));
  await wait(50);
  for (const relay of [old, fresh]) {
    const { rooms } = await (await get(relay, `/rooms?app=${APP}`)).json();
    assert.deepEqual(rooms.map((room) => room.name).sort(), ['one', 'two']);
  }
});

test('the fight service moves to the new relay, and an old room\'s ask still reaches it', async (t) => {
  const { old, beside } = await deploy(t);
  const service = (relay) => {
    const socket = listen(new WebSocket(`ws://127.0.0.1:${portOf(relay)}/fight/service`));
    socket.ws.on('open', () => socket.send({ t: 'auth', token: TOKEN }));
    return socket;
  };
  const before = service(old);
  const closed = new Promise((resolve) => { before.ws.on('close', (code) => resolve(code)); });
  const host = game(old, 'FIGHT', 'host', '&host=1');
  await host.t('hi');
  const fresh = await beside();
  void old.finish();
  assert.equal(await closed, 1012);
  // (it dials the relays' one name, which may still give it the old one: passed on)
  const after = service(old);
  await wait(100);
  host.send({ t: 'fight?' });
  const asked = await after.t('open');
  assert.equal(asked.room, `${APP}/FIGHT`);
  after.send({ t: 'answer', ask: asked.ask, ok: true });
  assert.equal((await host.t('fight')).ok, true);
  const server = listen(new WebSocket(`ws://127.0.0.1:${portOf(fresh)}/room/${asked.room}?id=fs1&fs=1`));
  server.ws.on('open', () => server.send({ t: 'auth', token: TOKEN }));
  assert.deepEqual((await server.t('hi')).peers, ['host']);
  assert.deepEqual(await host.t('join'), { t: 'join', p: 'fs1', fs: 1 });
});

test('a relay with another token is no sibling, and a forged mark passes nothing off as handed on', async (t) => {
  const { old, beside } = await deploy(t, { token: 'another' });
  await game(old, 'MINE', 'host', '&host=1').t('hi');
  const stranger = await beside();
  assert.deepEqual((await game(stranger, 'MINE', 'guest').t('hi')).peers, []);
  const { old: ours, beside: next } = await deploy(t);
  await game(ours, 'MINE', 'host', '&host=1').t('hi');
  const fresh = await next();
  const forged = listen(new WebSocket(`ws://127.0.0.1:${portOf(fresh)}/room/${APP}/MINE?id=guest`,
    { origin: ORIGIN, headers: { 'x-relay-handed': 'guess' } }));
  assert.deepEqual((await forged.t('hi')).peers, ['host']);
});

test('a page of another site is turned away by the relay its socket is passed to', async (t) => {
  const { old, beside } = await deploy(t);
  await game(old, 'SITE', 'host', '&host=1').t('hi');
  const fresh = await beside();
  const status = await new Promise((resolve) => {
    const url = `ws://127.0.0.1:${portOf(fresh)}/room/${APP}/SITE?id=x`;
    const ws = new WebSocket(url, { origin: 'https://evil.example' });
    ws.on('unexpected-response', (_, res) => resolve(res.statusCode));
    ws.on('error', () => {});
  });
  assert.equal(status, 403);
});

test('two deploys in a row: the newest relay reaches the rooms of both before it', async (t) => {
  const { old, start } = await deploy(t);
  const at = (...relays) => async () => relays.map((relay) => ({ host: '127.0.0.1', port: portOf(relay) }));
  await game(old, 'FIRST', 'a', '&host=1').t('hi');
  const second = await start({ siblings: at(old) });
  await healthy(second);
  void old.finish();
  await game(second, 'SECOND', 'b', '&host=1').t('hi');
  const third = await start({ siblings: at(old, second) });
  await healthy(third);
  void second.finish();
  assert.deepEqual((await game(third, 'FIRST', 'x').t('hi')).peers, ['a']);
  assert.deepEqual((await game(third, 'SECOND', 'y').t('hi')).peers, ['b']);
  // a new room asked of the oldest goes to the one that isn't finishing
  await wait(50);
  await game(old, 'THIRD', 'c', '&host=1').t('hi');
  assert.deepEqual((await game(third, 'THIRD', 'z').t('hi')).peers, ['c']);
});

test('the deployed relay accepts a host on its listening port', { timeout: 12000 }, async (t) => {
  const relay = fileURLToPath(new URL('../relay.mjs', import.meta.url));
  // Let the OS reserve the port. Guessing one could exhaust the health checks and still try to join a room.
  const child = spawn(process.execPath, [relay], {
    env: { ...process.env, PORT: '0', ORIGINS: ORIGIN, FIGHT_TOKEN: TOKEN, SIBLINGS: 'localhost' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill('SIGKILL'));
  const exited = once(child, 'exit');
  const log = createInterface({ input: child.stdout });
  const [line] = await Promise.race([
    once(log, 'line', { signal: AbortSignal.timeout(6000) }),
    exited.then(([code, signal]) => { throw Error('Relay exited before listening: ' + (signal ?? code)); }),
  ]);
  const port = Number(/co-op relay on :(\d+)/.exec(line)?.[1]);
  assert.ok(port, line);
  const there = { address: () => ({ port }) };
  await healthy(there);
  const host = game(there, 'PROC', 'host', '&host=1');
  await host.t('hi');

  // Windows ends a process at once, whatever it does with SIGTERM. CI's Linux exercises the signal.
  await t.test('its first SIGTERM keeps the room, and it exits once that is left',
    { skip: process.platform === 'win32' }, async () => {
      child.kill('SIGTERM');
      await wait(500);
      assert.equal(host.open, true);
      host.ws.close(1000);
      assert.equal((await exited)[0], 0);
    });
});

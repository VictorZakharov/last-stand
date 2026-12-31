// The relay's fight server (fights.mjs) through its real sockets: the service let in by its token alone, a room's
// host's ask answered by it, its room peers marked to the games and counted among no room's players, and none let into
// a room that never asked. Each check was shown to fail with what it guards switched off (the `counted` fault, or the
// line taken out).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startRelay } from '../relay.mjs';

const ORIGIN = 'https://last-stand.cc';
const APP = 'last-stand-coop-1';
const TOKEN = 'the-fight-servers-token';
const quiet = () => {};

let server, base, codeNo = 0;
before(async () => {
  server = await startRelay({ port: 0, origins: ORIGIN, grace: 150, log: quiet, fightToken: TOKEN });
  base = `127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

const newCode = () => `F${++codeNo}X`;

/** A socket's messages kept in order, with a wait for the next of a kind. */
function listen(ws) {
  const got = [];
  const waiting = [];
  ws.on('message', (raw, binary) => {
    const m = binary ? raw : JSON.parse(raw.toString());
    const at = waiting.findIndex((wait) => wait.kind(m));
    if (at >= 0) waiting.splice(at, 1)[0].resolve(m);
    else got.push(m);
  });
  const next = (kind) => {
    const at = got.findIndex(kind);
    if (at >= 0) return Promise.resolve(got.splice(at, 1)[0]);
    return new Promise((resolve, reject) => {
      waiting.push({ kind, resolve });
      setTimeout(() => reject(new Error('no such message came')), 3000);
    });
  };
  const closed = new Promise((resolve) => ws.on('close', (code) => resolve(code)));
  const opened = new Promise((resolve, reject) => {
    ws.on('open', resolve);
    ws.on('error', reject);
  });
  return { ws, next, closed, opened, send: (m) => ws.send(JSON.stringify(m)), t: (t) => next((m) => m.t === t) };
}

/** A game's socket in room `code` as peer `id`. */
function game(code, id, flags = '') {
  return listen(new WebSocket(`ws://${base}/room/${APP}/${code}?id=${id}${flags}`, { origin: ORIGIN }));
}

/** The service's socket, proved with `token`. */
async function service(token = TOKEN) {
  const socket = listen(new WebSocket(`ws://${base}/fight/service`));
  await socket.opened;
  socket.send({ t: 'auth', token });
  return socket;
}

/** The service's peer of room `code`, proved with `token`: no origin, as a Node client sends none. */
async function serverPeer(code, id, token = TOKEN) {
  const socket = listen(new WebSocket(`ws://${base}/room/${APP}/${code}?id=${id}&fs=1`));
  await socket.opened;
  socket.send({ t: 'auth', token });
  return socket;
}

/** The service answering every ask with `answer`. */
function answering(socket, answer) {
  socket.ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.t === 'open') socket.send({ t: 'answer', ask: m.ask, ...answer });
  });
}

test('a host\'s ask with no service in is told the server is off', async () => {
  const code = newCode();
  const host = game(code, 'h', '&host=1');
  await host.t('hi');
  host.send({ t: 'fight?' });
  assert.deepEqual(await host.t('fight'), { t: 'fight', ok: false, why: 'off' });
  host.ws.close();
});

test('a service with the wrong token is turned away', async () => {
  const wrong = await service('not-the-token');
  assert.equal(await wrong.closed, 4003);
});

test('the service\'s answer reaches the host, and its peer joins marked and counted among no players', async () => {
  const fights = await service();
  answering(fights, { ok: true });
  const code = newCode();
  const host = game(code, 'h', '&host=1&max=2');
  await host.t('hi');
  host.send({ t: 'fight?' });
  assert.deepEqual(await host.t('fight'), { t: 'fight', ok: true });
  const peer = await serverPeer(code, 'srv');
  await peer.t('hi');
  assert.deepEqual(await host.t('join'), { t: 'join', p: 'srv', fs: 1 });
  // (a room for two holds its guest with the server in it)
  const guest = game(code, 'g');
  const hi = await guest.t('hi');
  assert.deepEqual(hi.fs, ['srv']);
  peer.send({ ch: 'w', d: { t: 1 } });
  assert.deepEqual(await guest.next((m) => m.ch === 'w'), { ch: 'w', d: { t: 1 }, from: 'srv' });
  for (const socket of [host, guest, peer, fights]) socket.ws.close();
});

test('one upload sends the raw report only to the referee and the expedition packet to the named party', async () => {
  const fights = await service();
  answering(fights, { ok: true });
  const code = newCode(), host = game(code, 'h', '&host=1&max=4');
  const sockets = [fights, host];
  try {
    await host.t('hi');
    host.send({ t: 'fight?' });
    await host.t('fight');
    const referee = await serverPeer(code, 'srv');
    const guest = game(code, 'g'), villager = game(code, 'v');
    sockets.push(referee, guest, villager);
    await Promise.all([referee, guest, villager].map(peer => peer.t('hi')));
    const packet = { t: 17, x: 2, z: 3 }, report = { expedition: 'one', packet };
    const word = peer => peer.next(m => m.ch);
    for (const [ch, address] of [['pl', { to: ['g'], saveTo: 1 }], ['ev', { to: [], useTo: 1 }]]) {
      host.send({ ch, d: report, ...address, referee: 'srv' });
      assert.deepEqual(await word(referee), { ch, d: packet, from: 'h' });
      assert.deepEqual(await word(guest), { ch, d: report, from: 'h' });
    }
    host.send({ ch: 'pl', d: report, to: ['g'], referee: 'v' });
    host.send({ ch: 'ctl', d: report, to: ['g'], referee: 'srv' });
    host.send({ ch: 'ev', d: report, referee: 'srv' });
    host.send({ ch: 'st', d: 'end' });
    assert.deepEqual(await word(guest), { ch: 'pl', d: report, from: 'h' });
    for (const peer of [referee, guest, villager]) assert.equal((await word(peer)).d, 'end');
  } finally { for (const peer of sockets) peer.ws.close(1000); }
});

test('only a verified worker can send binary worlds to a negotiated audience on this socket', async () => {
  const fights = await service();
  answering(fights, { ok: true });
  const code = newCode(), host = game(code, 'h', '&host=1&max=4&world=1');
  const sockets = [fights, host];
  try {
    await host.t('hi');
    host.send({ t: 'fight?' });
    await host.t('fight');
    const referee = await serverPeer(code, 'srv');
    const guest = game(code, 'g', '&world=1'), old = game(code, 'old');
    sockets.push(referee, guest, old);
    await Promise.all([referee, guest, old].map(peer => peer.t('hi')));
    const save = async (n, to, ch = 'w') => {
      referee.send({ ch, d: {}, to, saveTo: n });
      return (await referee.t('savedTo')).packed;
    };
    const frame = n => Buffer.from([n, 0, 0, 0, 8, 9, 10]);
    assert.equal(await save(1, ['h', 'old']), undefined);
    referee.ws.send(frame(1));
    assert.equal(await save(2, ['h', 'g'], 'ctl'), true);
    await Promise.all([host.next(m => m.ch === 'ctl'), guest.next(m => m.ch === 'ctl')]);
    referee.ws.send(frame(1)); // stale
    guest.send({ ch: 'w', d: {}, to: ['h'], saveTo: 2 });
    assert.equal((await guest.t('savedTo')).packed, undefined);
    guest.ws.send(frame(2));
    guest.send({ ch: 'ctl', to: 'h', d: 'fence' });
    const word = m => Buffer.isBuffer(m) || m.ch === 'ctl';
    assert.equal((await host.next(word)).d, 'fence');
    referee.ws.send(frame(2));
    referee.send({ ch: 'ctl', d: 'fence' });
    const expected = Buffer.from([3, 115, 114, 118, 8, 9, 10]);
    for (const member of [host, guest]) assert.deepEqual(await member.next(word), expected);
    assert.equal((await host.next(word)).d, 'fence');
    assert.equal((await old.next(word)).d, 'fence');
    guest.ws.terminate();
    await guest.closed;
    const back = game(code, 'g');
    sockets.push(back);
    await back.t('hi');
    await referee.t('refreshWorld');
    referee.ws.send(frame(2));
    referee.send({ ch: 'ctl', d: 'back' });
    assert.equal((await back.next(word)).d, 'back');
    assert.deepEqual(await host.next(word), expected, 'an in-flight update still reaches the other sockets');
    assert.equal(await save(3, ['h', 'g']), undefined);
  } finally { for (const peer of sockets) peer.ws.close(1000); }
});

test('the service\'s refusal reaches the host with its reason', async () => {
  const fights = await service();
  answering(fights, { ok: false, why: 'busy: its cores' });
  const code = newCode();
  const host = game(code, 'h', '&host=1');
  await host.t('hi');
  host.send({ t: 'fight?' });
  assert.deepEqual(await host.t('fight'), { t: 'fight', ok: false, why: 'busy: its cores' });
  for (const socket of [host, fights]) socket.ws.close();
});

test('no server peer gets into a room whose host never asked, nor one without the token', async () => {
  // (the service in before the host's ask, as in play: started as the host asked, the relay might read the ask first)
  const fights = await service();
  answering(fights, { ok: true });
  const code = newCode();
  const host = game(code, 'h', '&host=1');
  await host.t('hi');
  const unasked = listen(new WebSocket(`ws://${base}/room/${APP}/${code}?id=srv&fs=1`));
  await assert.rejects(unasked.opened);
  host.send({ t: 'fight?' });
  assert.equal((await host.t('fight')).ok, true, 'the service never took the room');
  const forged = await serverPeer(code, 'srv', 'a-players-guess');
  assert.equal(await forged.closed, 4003);
  for (const socket of [host, fights]) socket.ws.close();
});

test('only the room\'s host may ask for the server', async () => {
  const fights = await service();
  const asked = [];
  fights.ws.on('message', (raw) => asked.push(JSON.parse(raw.toString())));
  const code = newCode();
  const host = game(code, 'h', '&host=1');
  await host.t('hi');
  const guest = game(code, 'g');
  await guest.t('hi');
  guest.send({ t: 'fight?' });
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(asked.filter((m) => m.t === 'open').length, 0);
  for (const socket of [host, guest, fights]) socket.ws.close();
});

test('the service stays in across the relay\'s pings', async () => {
  const heard = [];
  const pinging = await startRelay({
    port: 0, origins: ORIGIN, log: (...words) => heard.push(words.join(' ')), fightToken: TOKEN, ping: 100,
  });
  const at = `127.0.0.1:${pinging.address().port}`;
  const fights = listen(new WebSocket(`ws://${at}/fight/service`));
  await fights.opened;
  fights.send({ t: 'auth', token: TOKEN });
  await new Promise((resolve) => setTimeout(resolve, 650));
  assert.equal(fights.ws.readyState, WebSocket.OPEN, 'the service\'s socket was closed by a ping');
  assert.ok(!heard.includes('fight service gone'), 'the relay let the service go');
  fights.ws.close();
  await new Promise((resolve) => pinging.close(resolve));
});

test('the canary\'s fault is caught: the server counted among a room\'s players fills a room for two', async () => {
  const faulty = await startRelay({ port: 0, origins: ORIGIN, log: quiet, fightToken: TOKEN, faults: { counted: true } });
  const at = `127.0.0.1:${faulty.address().port}`;
  const open = (path) => listen(new WebSocket(`ws://${at}${path}`, path.startsWith('/room') && !path.includes('fs=1') ? { origin: ORIGIN } : {}));
  const fights = open('/fight/service');
  await fights.opened;
  fights.send({ t: 'auth', token: TOKEN });
  answering(fights, { ok: true });
  const host = open(`/room/${APP}/CANARY?id=h&host=1&max=2`);
  await host.t('hi');
  host.send({ t: 'fight?' });
  await host.t('fight');
  const peer = open(`/room/${APP}/CANARY?id=srv&fs=1`);
  await peer.opened;
  peer.send({ t: 'auth', token: TOKEN });
  await peer.t('hi');
  const guest = open(`/room/${APP}/CANARY?id=g`);
  assert.equal((await guest.t('denied')).why, 'full');
  for (const socket of [host, peer, fights]) socket.ws.close();
  await new Promise((resolve) => faulty.close(resolve));
});

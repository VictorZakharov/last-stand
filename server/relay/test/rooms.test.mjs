// The relay's rooms (rooms.mjs) through its real sockets: hosts, the public list, passwords and their limits, a
// room's size. Each check was shown to fail with what it guards switched off (`faults`, or the line taken out).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { RELAY_VERSION, startRelay } from '../relay.mjs';
import { cardOf, openingOf, siteOf } from '../rooms.mjs';
import { ROOM_MOST } from '../relay.mjs';


test('an eight-player village lists every guest and refuses a ninth', async () => {
  const { code, host } = await openRoom({ pub: true, max: 8 });
  const peers = [host];
  try {
    for (let i = 1; i < 8; i++) {
      const peer = connect(code, 'villager' + i);
      peers.push(peer);
      await peer.t('hi');
    }
    const listed = (await list()).rooms.find(r => r.code === code);
    assert.equal(listed.max, 8);
    assert.equal(listed.players, 8);
    assert.equal((await connect(code, 'extra').t('denied')).why, 'full');
  } finally { for (const p of peers) p.ws.close(1000); }
});

test('a room of 64 delivers a Versus update to all 63 guests and refuses the 65th player', async () => {
  const { code, host } = await openRoom({ pub: true, max: ROOM_MOST });
  const peers = [host];
  try {
    for (let i = 1; i < ROOM_MOST; i++) peers.push(connect(code, 'villager' + i));
    const guests = peers.slice(1);
    const his = await Promise.all(guests.map((peer) => peer.t('hi')));
    assert.ok(his.every((hi) => hi.table === ROOM_MOST));
    const listing = await list();
    assert.equal(listing.most, ROOM_MOST);
    const listed = listing.rooms.find(r => r.code === code);
    assert.equal(listed.max, ROOM_MOST);
    assert.equal(listed.players, ROOM_MOST);
    assert.equal((await connect(code, 'extra').t('denied')).why, 'full');

    // A broadcast follows the group's update on the same sockets, so a missed update shows up without a timeout.
    host.send({ ch: 'w', d: 1, to: his.map(hi => hi.self) });
    host.send({ ch: 'w', d: 2 });
    const first = await Promise.all(guests.map(peer => peer.next(m => m.ch === 'w')));
    const missed = his.filter((_, i) => first[i].d !== 1);
    assert.equal(missed.length, 0, `${missed.length} guests missed the group update, starting at ${missed[0]?.self}`);
  } finally { for (const p of peers) p.ws.close(1000); }
});

test('saved recipients stay private, ordered and scoped to the sending socket', async () => {
  const code = newCode();
  const a = connect(code, 'a'), b = connect(code, 'b'), c = connect(code, 'c');
  const peers = [a, b, c];
  try {
    await Promise.all(peers.map(peer => peer.t('hi')));
    const next = async peer => (await peer.next(m => m.ch === 'w')).d;
    const both = async () => Promise.all([next(b), next(c)]);
    a.send({ ch: 'w', d: 1, to: ['a', 'b', 'b'], saveTo: 1 });
    assert.equal((await a.t('savedTo')).n, 1);
    a.send({ ch: 'w', d: 2, to: [], useTo: 1 });
    a.send({ ch: 'w', d: 3, to: 'c' });
    a.send({ ch: 'w', d: 4, to: ['c'], saveTo: 2 });
    assert.equal((await a.t('savedTo')).n, 2);
    a.send({ ch: 'w', d: 'stale', to: [], useTo: 1 });
    a.send({ ch: 'w', d: 'ambiguous', to: ['b'], useTo: 2 });
    a.send({ ch: 'w', d: 'missing', useTo: 2 });
    a.send({ ch: 'w', d: 5, to: [], useTo: 2 });
    a.send({ ch: 'w', d: 6 });
    assert.deepEqual(await both(), [1, 3]);
    assert.deepEqual(await both(), [2, 4]);
    assert.equal(await next(c), 5);
    assert.deepEqual(await both(), [6, 6]);
    b.send({ ch: 'w', d: 'another socket', to: [], useTo: 2 });
    b.send({ ch: 'w', d: 'fence', to: 'c' });
    assert.equal(await next(c), 'fence');

    a.ws.terminate();
    await a.closed;
    const back = connect(code, 'a');
    peers.push(back);
    await back.t('hi');
    back.send({ ch: 'w', d: 'previous socket', to: [], useTo: 2 });
    back.send({ ch: 'w', d: 7 });
    assert.deepEqual(await both(), [7, 7]);
  } finally { for (const peer of peers) peer.ws.close(1000); }
});

test('a room asked for more than the most opens for four, as one asked for none', () => {
  const asked = (max) => openingOf(new URLSearchParams({ max: String(max) }), ROOM_MOST).max;
  assert.equal(asked(64), 64);
  assert.equal(asked(16), 16);
  assert.equal(asked(65), 4);
  assert.equal(asked(1), 4);
});

const ORIGIN = 'https://last-stand.cc', PREVIEW = 'https://pr-7.ls.wellscoped.dev';
const ORIGINS = `${ORIGIN},https://www.last-stand.cc,https://pr-*.ls.wellscoped.dev`;
const APP = 'last-stand-coop-1';
const GRACE = 150;
const CARD = { name: 'Brannoch\'s room', tag: 'Brannoch', cls: 'warrior', map: 'crypt', wave: 12, run: true, lobby: 'village', v: 36 };

let server, base, codeNo = 0;
const quiet = () => {};
before(async () => {
  server = await startRelay({ port: 0, origins: ORIGINS, grace: GRACE, log: quiet });
  base = `127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

const newCode = () => `T${++codeNo}X`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A game's socket on the relay: its messages kept in order, with a wait for the next of a kind. */
function connect(code, id, { host = false, pub = false, lock = false, max, origin = ORIGIN } = {}) {
  const flags = host ? `&host=1${pub ? '&pub=1' : ''}${lock ? '&lock=1' : ''}${max ? `&max=${max}` : ''}` : '';
  const ws = new WebSocket(`ws://${base}/room/${APP}/${code}?id=${id}${flags}`, { origin });
  const got = [], waiting = [];
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    const i = waiting.findIndex((w) => w.kind(m));
    if (i >= 0) waiting.splice(i, 1)[0].resolve(m); else got.push(m);
  });
  const closed = new Promise((resolve) => ws.on('close', (code) => resolve(code)));
  const next = (kind) => {
    const i = got.findIndex(kind);
    if (i >= 0) return Promise.resolve(got.splice(i, 1)[0]);
    return new Promise((resolve, reject) => {
      waiting.push({ kind, resolve });
      setTimeout(() => reject(new Error('no such message came')), 3000);
    });
  };
  const opened = new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
  return { ws, next, closed, opened, send: (m) => ws.send(JSON.stringify(m)), t: (t) => next((m) => m.t === t) };
}

/** The list a page of `origin` gets. */
async function list(origin = ORIGIN, app = APP) {
  const answer = await fetch(`http://${base}/rooms?app=${app}`, { headers: { origin } });
  const body = answer.ok ? await answer.json() : null;
  return { status: answer.status, rooms: body?.rooms ?? null, most: body?.most, text: answer.ok ? '' : await answer.text() };
}

/** A host's room opened, its password set if `pw`, its card sent if `card`. */
async function openRoom(options = {}, pw = null, card = CARD) {
  const code = newCode(), host = connect(code, `h${code}`, { host: true, ...options });
  await host.t('hi');
  if (pw) host.send({ t: 'lock', pw });
  if (card) host.send({ t: 'card', c: card });
  await sleep(pw ? 120 : 30);
  return { code, host };
}

test('only the private host opens extra table seats, up to eight, and can close them', async () => {
  const { code, host } = await openRoom();
  const peers = [host];
  const join = async (n) => {
    const peer = connect(code, 'guest' + n);
    peers.push(peer);
    await peer.t('hi');
  };
  const full = async () => assert.equal((await connect(code, 'extra').t('denied')).why, 'full');
  try {
    for (let i = 1; i < 4; i++) await join(i);
    peers[1].send({ t: 'table', seats: 8 });
    await full();
    host.send({ t: 'table', seats: 8 });
    for (let i = 4; i < 8; i++) await join(i);
    host.send({ t: 'table', seats: 9 });
    await full();
    host.send({ t: 'table', seats: 4 });
    peers.pop().ws.close(1000);
    await host.t('leave');
    await full();
  } finally { for (const p of peers) p.ws.close(1000); }
});

test('a public room is listed with its card, for its own site alone', async () => {
  const { code, host } = await openRoom({ pub: true });
  const { rooms } = await list();
  const mine = rooms.find((r) => r.code === code);
  assert.ok(mine, 'the public room is listed');
  assert.deepEqual({ ...mine, since: 0 }, { code, ...CARD, players: 1, max: 4, locked: false, since: 0 });
  assert.ok((await list('https://www.last-stand.cc')).rooms.some((r) => r.code === code), 'www. is the same site');
  assert.ok(!(await list(PREVIEW)).rooms.some((r) => r.code === code), 'a preview never sees production\'s rooms');
  assert.ok(!(await list(ORIGIN, 'last-stand-coop-0')).rooms.some((r) => r.code === code), 'nor another app\'s');
  assert.equal((await list('https://evil.example')).status, 403, 'a page off the list reads nothing');
  host.ws.close();
});

test('a private room is never listed, nor one whose host sent no card', async () => {
  const priv = await openRoom({ pub: false });
  const bare = await openRoom({ pub: true }, null, null);
  const { rooms } = await list();
  assert.ok(!rooms.some((r) => r.code === priv.code), 'the private room is listed');
  assert.ok(!rooms.some((r) => r.code === bare.code), 'a room with no card is listed');
  priv.host.ws.close();
  bare.host.ws.close();
});

test('only the host says what its room is', async () => {
  const { code, host } = await openRoom({ pub: true });
  const guest = connect(code, 'g1');
  await guest.t('hi');
  guest.send({ t: 'card', c: { ...CARD, name: 'Not yours' } });
  await sleep(30);
  const mine = (await list()).rooms.find((r) => r.code === code);
  assert.equal(mine.name, CARD.name, 'a guest changed the card');
  assert.equal(mine.players, 2, 'the list counts the players in the room');
  guest.ws.close();
  host.ws.close();
});

test('a card is cleaned: no markup or control characters, each part held to its size', () => {
  const card = cardOf({ name: `  <b>x</b>‮${'y'.repeat(60)}`, tag: 'a\u0000b', cls: 'Mage!', map: 'crypt', wave: -3, v: 'x' });
  assert.equal([...card.name].length, 32);
  assert.ok(!card.name.includes('‮'));
  assert.equal(card.tag, 'ab');
  assert.equal(card.cls, '');
  assert.equal(card.wave, 0);
  assert.equal(siteOf('https://www.last-stand.cc'), 'https://last-stand.cc');
});

test('a password room asks for its password, lets the right one in and turns a wrong one away', async () => {
  const { code, host } = await openRoom({ pub: true, lock: true }, 'open sesame');
  const listed = (await list()).rooms.find((r) => r.code === code);
  assert.equal(listed.locked, true, 'the list says it is locked');
  const raw = JSON.stringify(await list());
  assert.ok(!raw.includes('open sesame') && !raw.includes('salt') && !raw.includes('key'), 'the list gives away the password');
  const wrong = connect(code, 'w1');
  await wrong.t('locked');
  wrong.send({ t: 'pass', pw: 'open sesam' });
  assert.equal((await wrong.t('denied')).why, 'password');
  assert.equal(await wrong.closed, 4003);
  const right = connect(code, 'r1');
  await right.t('locked');
  right.send({ t: 'pass', pw: 'open sesame' });
  const hi = await right.t('hi');
  assert.deepEqual(hi.peers, [`h${code}`]);
  assert.equal((await host.t('join')).p, 'r1', 'the host never heard the joiner come');
  right.ws.close();
  host.ws.close();
});

test('a joiner back within the grace needs no password again', async () => {
  const { code, host } = await openRoom({ lock: true }, 'pw');
  const first = connect(code, 'back1');
  await first.t('locked');
  first.send({ t: 'pass', pw: 'pw' });
  await first.t('hi');
  first.ws.terminate();
  await sleep(20);
  const again = connect(code, 'back1');
  assert.ok((await again.t('hi')).peers.includes(`h${code}`));
  again.ws.close();
  host.ws.close();
});

test('wrong passwords from one address are held to a few a minute', async () => {
  // (a relay of its own: the other checks' wrong passwords came from this address too)
  const shared = base;
  const own = await startRelay({ port: 0, origins: ORIGINS, grace: GRACE, log: quiet });
  base = `127.0.0.1:${own.address().port}`;
  const { code, host } = await openRoom({ lock: true }, 'right');
  const whys = [];
  for (let i = 0; i < 7; i++) {
    const guess = connect(code, `guess${i}`);
    const first = await guess.next((m) => m.t === 'locked' || m.t === 'denied');
    if (first.t === 'denied') { whys.push(first.why); continue; }
    guess.send({ t: 'pass', pw: `wrong${i}` });
    whys.push((await guess.t('denied')).why);
  }
  assert.deepEqual(whys, ['password', 'password', 'password', 'password', 'password', 'tries', 'tries']);
  host.ws.close();
  base = shared;
  await new Promise((resolve) => own.close(resolve));
});

test('a message to a list of peers reaches each named once, and no other', async () => {
  const { code, host } = await openRoom({ max: 4 });
  const ids = ['ta', 'tb', 'tc'];
  const peers = ids.map((id) => connect(code, id));
  try {
    for (const peer of peers) await peer.t('hi');
    const said = (m) => m.ch === 'w';
    host.send({ ch: 'w', d: { n: 1 }, to: ['ta', 'tc', 'ta', `h${code}`, 7] });
    for (const peer of [peers[0], peers[2]]) assert.deepEqual((await peer.next(said)).d, { n: 1 });
    await assert.rejects(peers[1].next(said));
    await assert.rejects(peers[0].next(said));
    await assert.rejects(host.next(said));
  } finally {
    for (const peer of peers) peer.ws.close(1000);
    host.ws.close(1000);
  }
});

test('a room holds as many as its host said, and no more', async () => {
  const { code, host } = await openRoom({ max: 2 });
  const second = connect(code, 's2');
  await second.t('hi');
  const third = connect(code, 's3');
  assert.equal((await third.t('denied')).why, 'full');
  second.ws.close();
  host.ws.close();
});

test('a joiner who left on purpose frees its place at once', async () => {
  // (from play, two tabs of one PC: the second's name tag was the first's, the host refused it, and joining again as
  // another tag at once said "That room is full": the one turned away still held its place for the grace. A relay of
  // its own with a long grace, so the next joiner comes well within it)
  await withGrace(LONG_GRACE, async () => {
    const closes = [['left', (ws) => ws.close(1000, 'left')], ['an older game\'s close', (ws) => ws.close()]];
    for (const [why, close] of closes) {
      const { code, host } = await openRoom({ max: 2 });
      const first = connect(code, 'f1');
      await first.t('hi');
      await host.t('join');
      close(first.ws);
      await first.closed;
      assert.equal((await host.t('leave')).p, 'f1', `${why}: the host never heard the joiner leave`);
      const again = connect(code, 'f2');
      assert.deepEqual((await again.t('hi')).peers, [`h${code}`], `${why}: the next joiner was turned away`);
      again.ws.close();
      host.ws.close();
    }
  });
});

test('a host who leaves hands the room to the player in it longest', async () => {
  const { code, host } = await openRoom({ max: 3 });
  const first = connect(code, 'e1');
  await first.t('hi');
  await sleep(20);
  const second = connect(code, 'e2');
  await second.t('hi');
  await first.t('join');
  host.ws.close(1000, 'left');
  const toFirst = await first.t('leave');
  const toSecond = await second.t('leave');
  assert.equal(toFirst.host, 'e1', 'the room went to nobody, or to the later joiner');
  assert.equal(toSecond.host, 'e1', 'the other player wasn\'t told who holds the room');
  // (the new host alone may now ask for the room's fights on our server or say its card: the old one's word is gone)
  first.send({ t: 'fight?' });
  assert.equal((await first.t('fight')).why, 'off', 'the new host\'s ask was passed over');
  second.send({ t: 'fight?' });
  await assert.rejects(second.t('fight'), 'a guest\'s ask was answered');
  // (a guest leaving hands nothing on)
  second.ws.close(1000, 'left');
  assert.equal((await first.t('leave')).host, undefined, 'a guest\'s leaving named a host');
  first.ws.close();
});

test('a host who leaves hands the room to a player whose machine runs its fight, not one too slow', async () => {
  const { code, host } = await openRoom({ max: 3 });
  const slow = connect(code, 'p1');
  await slow.t('hi');
  await sleep(20);
  const fast = connect(code, 'p2');
  await fast.t('hi');
  await slow.t('join');
  // (each game's measure of its machine: the one in the room longest five times slower)
  slow.send({ t: 'power', ms: 50 });
  fast.send({ t: 'power', ms: 10 });
  await sleep(20);
  host.ws.close(1000, 'left');
  assert.equal((await slow.t('leave')).host, 'p2', 'the room went to the slow machine, by the order joined');
  assert.equal((await fast.t('leave')).host, 'p2');
  slow.ws.close();
  fast.ws.close();
});

test('a joiner whose socket dropped keeps its place for the grace', async () => {
  await withGrace(LONG_GRACE, async () => {
    const { code, host } = await openRoom({ max: 2 });
    const first = connect(code, 'd1');
    await first.t('hi');
    first.ws.terminate();
    await sleep(20);
    const other = connect(code, 'd2');
    assert.equal((await other.t('denied')).why, 'full', 'a dropped peer lost its place before the grace was out');
    const back = connect(code, 'd1');
    assert.deepEqual((await back.t('hi')).peers, [`h${code}`]);
    back.ws.close();
    host.ws.close();
  });
});

/** a grace far longer than a check's waits: what happens within it can't be the grace running out */
const LONG_GRACE = 10_000;

/** `check` run against a relay of its own holding a dropped peer for `grace` (ms). */
async function withGrace(grace, check) {
  const shared = base;
  const own = await startRelay({ port: 0, origins: ORIGINS, grace, log: quiet });
  base = `127.0.0.1:${own.address().port}`;
  try {
    await check();
  } finally {
    base = shared;
    own.closeAllConnections?.();
    for (const client of own.clients ?? []) client.terminate();
    await new Promise((resolve) => own.close(resolve));
  }
}

test('a host can\'t open a room another host holds', async () => {
  const { code, host } = await openRoom({ pub: true });
  const other = connect(code, 'other', { host: true, pub: true });
  assert.equal((await other.t('denied')).why, 'taken');
  host.ws.close();
});

test('a room drops off the list as its host goes, till the new host sends its card', async () => {
  const { code, host } = await openRoom({ pub: true });
  const guest = connect(code, 'stay');
  await guest.t('hi');
  host.ws.close();
  await sleep(40);
  assert.ok(!(await list()).rooms.some((r) => r.code === code), 'a room with its host gone is listed');
  // (the room the guest's now: listed again with the card it sends)
  guest.send({ t: 'card', c: { ...CARD, tag: 'Stay' } });
  await sleep(30);
  const listed = (await list()).rooms.find((r) => r.code === code);
  assert.equal(listed?.tag, 'Stay', 'the new host\'s card never listed the room');
  guest.ws.close();
});

test('a game of the relay before rooms still meets in a room by its code', async () => {
  const code = newCode();
  const a = connect(code, 'a'), b = connect(code, 'b');
  assert.equal((await a.t('hi')).v, RELAY_VERSION);
  await b.t('hi');
  a.send({ ch: 'hello', d: { x: 1 } });
  assert.deepEqual(await b.next((m) => m.ch === 'hello'), { ch: 'hello', d: { x: 1 }, from: 'a' });
  a.ws.close();
  b.ws.close();
});

test('the canaries\' faults are caught: any password, private rooms listed', async () => {
  const faulty = await startRelay({ port: 0, origins: ORIGINS, grace: GRACE, log: quiet, faults: { anyPassword: true, listPrivate: true } });
  const at = `127.0.0.1:${faulty.address().port}`;
  const host = new WebSocket(`ws://${at}/room/${APP}/FAULT?id=h&host=1&lock=1`, { origin: ORIGIN });
  await new Promise((resolve) => host.on('message', resolve));
  host.send(JSON.stringify({ t: 'lock', pw: 'right' }));
  host.send(JSON.stringify({ t: 'card', c: CARD }));
  await sleep(120);
  const answer = await fetch(`http://${at}/rooms?app=${APP}`, { headers: { origin: ORIGIN } });
  assert.equal((await answer.json()).rooms.length, 1, 'the fault listed no private room');
  const guest = new WebSocket(`ws://${at}/room/${APP}/FAULT?id=g`, { origin: ORIGIN });
  const said = await new Promise((resolve) => {
    guest.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.t === 'locked') guest.send(JSON.stringify({ t: 'pass', pw: 'wrong' })); else resolve(m.t);
    });
  });
  assert.equal(said, 'hi', 'the fault turned a wrong password away');
  host.close();
  guest.close();
  await new Promise((resolve) => faulty.close(resolve));
});

// The actual Node fight and its swaps, with the room's wire held here. Each test reuses the worker as a room does.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { on } from 'node:events';
import { createRequire } from 'node:module';
import { build } from 'vite';
import { startRelay } from '../../relay/relay.mjs';
import { startService } from '../service.mjs';

let fight, peer;
const sent = [];
const turn = t => sent.findLast(row => row.data.t === t);
const ctl = (from, t, extra) => peer.hear('ctl', { t, ...extra }, from);
const hero = ['host', 0, 'mage'];
const start = extra => {
  sent.length = 0;
  ctl('host', 'fight', { biome: 'crypt', wave: 1, training: false, seed: 117, ...extra });
};
function step(n = 1) {
  for (let i = 0; i < n; ++i) peer.step(1 / 30);
}
before(async () => {
  await build({ configFile: 'server/fight/vite.config.ts' });
  fight = await import('../dist/fight.js');
  peer = fight.openPeer({ self: 'referee', send: (ch, data, to) => sent.push({ ch, data, to }) });
});

const duel = { ground: 'crypt', aSide: 1, wins: 1, gear: false, parts: [[0, 0], [1, 1]] };
const fall = id => peer.hear('ev', { a: [{ t: 'died' }] }, id);

test('both workers survive a 64-player room and every player receives its Versus world', { timeout: 8000 }, async () => {
  const WebSocket = createRequire(new URL('../../relay/relay.mjs', import.meta.url))('ws');
  const origin = 'https://last-stand.cc', token = 'pvp-test';
  const failures = [];
  const relay = await startRelay({ port: 0, origins: origin, fightToken: token, log() {} });
  const url = `ws://127.0.0.1:${relay.address().port}`;
  const service = await startService({ relay: url, token, faults: { admitAll: true },
    log: (...args) => { if (args.includes('failed')) failures.push(args.join(' ')); } });
  const room = `${url}/room/last-stand-coop-1/DUEL64`;
  const host = new WebSocket(`${room}?id=host&host=1&max=64`, { origin });
  const guests = [];
  const signal = AbortSignal.timeout(6000);
  const messages = on(host, 'message', { signal, close: ['close'] });
  async function next(want) {
    for (;;) {
      const { value, done } = await messages.next();
      assert.ok(!done, 'host disconnected');
      const m = JSON.parse(value[0]);
      assert.notEqual(m.t, 'leave', 'a server left the room');
      if (want(m)) return m;
    }
  }
  try {
    await next(m => m.t === 'hi');
    const workers = [];
    for (const n of [0, 1]) {
      host.send(JSON.stringify({ t: 'fight?', n }));
      workers.push((await next(m => m.ch === 'hello' && m.d.fs === 1)).from);
    }
    assert.notEqual(workers[0], workers[1]);
    // A missing side forfeits immediately. Only the worker asked should answer.
    host.send(JSON.stringify({ ch: 'ctl', to: workers[0], d: {
      t: 'fight', biome: 'crypt', wave: 1, seed: 117, training: false, duel, party: [hero],
    } }));
    assert.equal((await next(m => m.d?.t === 'dend')).from, workers[0]);
    // Run the same worker again, this time with a full roster and targeted world packets.
    const mobs = Array.from({ length: 63 }, (_, i) => ['mob' + i, 'Mob ' + i]);
    const worlds = mobs.map(([id]) => {
      const ws = new WebSocket(`${room}?id=${id}`, { origin });
      guests.push(ws);
      return new Promise(resolve => ws.on('message', raw => {
        const m = JSON.parse(raw);
        if (m.ch === 'w') resolve(m.from);
      }));
    });
    for (let i = 0; i < mobs.length; ++i) await next(m => m.t === 'join' && !m.fs);
    host.send(JSON.stringify({ ch: 'ctl', to: workers[0], d: {
      t: 'fight', biome: 'crypt', wave: 1, seed: 118, training: false, party: [hero], versus: { key: 'full', mobs },
    } }));
    const first = await next(m => m.ch === 'w' && m.d?.s);
    assert.equal(first.from, workers[0]);
    assert.equal(first.d.hz, 30);
    const expired = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    assert.deepEqual(await Promise.race([Promise.all(worlds), expired]), Array(63).fill(workers[0]));
  } finally {
    await messages.return();
    for (const ws of guests) ws.close(1000);
    host.close(1000);
    await service.close();
    await new Promise(resolve => relay.close(resolve));
    assert.deepEqual(failures, []);
  }
});

test('the server holds the round for the second fighter, then scores the fall without waves or loot', () => {
  start({ duel, party: [hero, ['guest', 1, 'ranger']] });
  step(20);
  assert.equal(turn('dround'), undefined);
  ctl('guest', 'inrun');
  step();
  assert.deepEqual(turn('dround').to, ['host', 'guest']);
  fall('host'); // still counting down
  step(150);
  assert.equal(turn('dfight').data.n, 1);
  fall('guest');
  step(180);
  assert.deepEqual(turn('dwon').data.score, [1, 0]);
  assert.equal(turn('dend').data.side, 0);
  assert.equal(peer.state().foes, 0);
  assert.equal(sent.some(row => row.ch === 'w'), false);
});

test('watchers cannot forfeit, and either fighter can', () => {
  const party = [hero, ['p1', 1, 'mage'], ['p2', 2, 'mage']];
  start({ duel: { ...duel, parts: [[0, 0], [2, 1]] }, party });
  ctl('p1', 'dquit');
  step();
  assert.equal(turn('dend'), undefined);
  ctl('p2', 'dquit');
  assert.equal(turn('dend').data.side, 0);
  assert.equal(turn('dend').to.length, 3);
  start({ duel, party });
  ctl('host', 'dquit');
  assert.equal(turn('dend').data.side, 1);
});

test('a fighter disconnecting leaves the other side the match', () => {
  start({ duel, party: [hero, ['guest', 1, 'ranger']] });
  peer.left('host');
  step();
  assert.equal(turn('dend').data.side, 1);
  assert.deepEqual(turn('dend').to, ['guest']);
});

test('2v2 counts standing teammates and judges the time limit by life remaining', () => {
  const party = [hero, ['p1', 1, 'mage'], ['p2', 2, 'mage'], ['p3', 3, 'mage']];
  start({ duel: { ...duel, aSide: 2, parts: [[0, 0], [1, 1], [2, 0], [3, 1]] }, party });
  for (const [id] of party) ctl(id, 'inrun');
  step(150);
  fall('host');
  step(20);
  assert.equal(turn('dwon'), undefined);
  for (const id of ['p1', 'p3']) peer.hear('pl', { run: 1, duelLife: 0.2 }, id);
  fight.fightState().run.duel.timer = 0;
  step();
  assert.equal(turn('dwon').data.side, 0);
});

test('64-player Versus gives one mob player control at a time and never a hero seat', () => {
  const mobs = Array.from({ length: 63 }, (_, i) => ['m' + i, 'Mob ' + i]);
  start({ party: [hero], versus: { key: 'run', mobs } });
  for (const id of ['host', ...mobs.map(row => row[0])]) ctl(id, 'inrun');
  fight.spawnFoes('husk', 1);
  const foe = fight.fightState().enemies[0];
  foe.spawning = 0;
  const pick = { k: 'run', id: foe.id };
  ctl('m0', 'vs?', { ...pick, k: 'old' });
  ctl('host', 'vs?', pick);
  ctl('outside', 'vs?', pick);
  assert.equal(turn('vsy'), undefined);
  ctl('m62', 'vs?', pick);
  assert.equal(turn('vsy').data.by, 'm62');
  assert.equal(turn('vsy').to.length, 64);
  ctl('m0', 'vsx', pick);
  ctl('m0', 'vs?', pick);
  assert.equal(turn('vsn').to, 'm0');
  assert.equal(turn('vsx'), undefined);
  peer.hear('dmg', [{}], 'm62');
  fall('m62');
  step();
  assert.equal(sent.find(row => row.ch === 'w').to.length, 64);
  assert.equal(peer.state().heroes.length, 1);
  assert.equal(peer.state().heroes[0].alive, true);
  assert.equal(peer.state().hits, 0);
  peer.left('m62');
  assert.equal(turn('vsx').to.length, 63);
  ctl('m0', 'vs?', pick);
  assert.equal(turn('vsy').data.by, 'm0');
  step(100);
  assert.equal(sent.filter(row => row.data.t === 'vsx').length, 2);
  ctl('m1', 'vs?', pick);
  assert.equal(turn('vsy').data.by, 'm1');
  ctl('m1', 'returned', { key: 'run' });
  assert.equal(turn('vsx').to.includes('m1'), false);
});

test('a hero goes through a foe as he casts Bloodrush, and pushes it off him otherwise', () => {
  const apart = (cast) => {
    start({ party: [['host', 0, 'warrior']] });
    ctl('host', 'inrun');
    const place = (x, z) => peer.hear('pl', { x, z, run: 1 }, 'host');
    const foes = () => sent.findLast(row => row.ch === 'w' && row.data.s).data.s.e;
    place(0, 0);
    step(200);
    // (the one that comes from the arena's near end, alone: ids run on from one fight to the next)
    const [id, x, z] = foes().reduce((least, row) => (row[2] < least[2] ? row : least));
    place(x, z + 0.2);
    if (cast) peer.hear('ev', { a: [{ t: 'fire', s: 'bloodrush' }] }, 'host');
    step(3);
    const [, toX, toZ] = foes().find(row => row[0] === id);
    return Math.hypot(toX - x, toZ - z - 0.2);
  };
  const stood = apart(false), dashed = apart(true);
  assert.ok(stood > 0.7, `standing, only ${stood} m apart`);
  assert.ok(dashed < stood - 0.3, `${dashed} m apart in the dash, ${stood} m standing`);
});

test('the shared fight defaults to 20 snapshots at 30 steps a second', () => {
  start({ party: [hero, ['guest', 1, 'ranger']] });
  step(30);
  assert.equal(sent.filter(row => row.ch === 'w' && row.data.s).length, 20);
  sent.length = 0;
  for (let i = 0; i < 30; ++i) peer.step(1 / 30, true);
  assert.equal(sent.filter(row => row.ch === 'w' && row.data.s).length, 30);
  sent.length = 0;
  peer.step(0.1, false);
  peer.step(0.1, false);
  peer.step(1 / 30, true);
  assert.equal(sent.filter(row => row.ch === 'w' && row.data.s).length, 1);
});

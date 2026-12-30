// A room for the tests: the emitted handlers with the SDK's part in memory. No SDK connection, token or publication.
import assert from 'node:assert/strict';
import { PROTOCOL } from '../../src/net/protocol.ts';
import server from './dist/server/room.js';
import { FIGHTS } from './frames.ts';

/** The save of a room's fight, its first unless `fs` names another: none where nobody fights. */
export const fightOf = (room, fs = FIGHTS[0]) => room.memory.fights?.[fs];

export function makeRoom(code, ids = ['host', 'guest'], handlers = server, memory = {}) {
  const sent = [];
  const players = ids.map(id => ({ id }));
  const room = {
    code, host: players[0].id, players, memory,
    send(packet, options) {
      for (const message of Array.isArray(packet) ? packet : [packet]) {
        sent.push(structuredClone({ ...message, to: options?.to }));
      }
    },
  };
  if (!memory.fights) {
    for (const p of players) handlers.join(room, p);
    assert.deepEqual(sent.map(m => [m.ch, m.to, m.data.v]), ids.flatMap(id => FIGHTS.map(() => ['hello', id, PROTOCOL])));
    sent.length = 0;
  }
  const say = (i, data, ch = 'ctl', to) => handlers.message(room, players[i], { ch, data, to });
  return {
    room, sent, say, handlers,
    start(seed, duel, who = 0) {
      say(who, { t: 'fight', seed, biome: 'crypt', wave: 1, training: false,
        party: [['host', 0, 'mage'], ['guest', 1, 'ranger']], duel });
      for (const i of [0, 1]) say(i, { t: 'inrun' });
    },
    async ready() {
      assert.ok(fightOf(room));
      const ready = () => sent.some(m => m.data.t === 'fight-ready');
      for (let i = 0; i < 300 && !ready(); i++) await handlers.tick(room);
      assert.ok(ready(), 'the arena finished loading within 10 seconds');
      assert.ok(!sent.some(m => m.ch === 'w'), 'no world before the first combat tick');
    },
    async step(n) { for (let i = 0; i < n; i++) await handlers.tick(room); },
    async resume() {
      for (let i = 0; i < 800 && !sent.some(m => m.data.t === 'fight-resumed') && fightOf(room); i++) await handlers.tick(room);
      assert.deepEqual(sent.map(m => m.data.t), ['fight-recovering', 'fight-resumed'], 'no historical messages');
      return sent.splice(0)[1].data;
    },
    close() {
      while (players.length) handlers.leave(room, players.pop());
    },
  };
}

let cold = 0;

export async function restart({ room }, memory = room.memory) {
  const fresh = (await import('./dist/server/room.js?restart=' + ++cold)).default;
  const copy = JSON.stringify(memory);
  assert.ok(Buffer.byteLength(copy) < 512_000);
  return makeRoom(room.code, room.players.map(p => p.id), fresh, JSON.parse(copy));
}

export async function clearFirstWave(game) {
  game.start(17);
  await game.ready();
  await clearWave(game);
}

/** The wave fought to its end by the host's blows, its first rewards in. */
export async function clearWave(game) {
  let seq = 0;
  for (let i = 0; i < 80 && !game.sent.some(m => m.data.x?.some(e => e.k === 'clear')); i++) {
    await game.step(8);
    const foes = game.sent.findLast(m => m.data.s)?.data.s.e ?? [];
    if (foes.length) game.say(0, foes.map(([id]) => [++seq, id, 1000, 0, 0]), 'dmg');
  }
  assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'loot')));
  assert.ok(game.sent.some(m => m.data.x?.some(e => e.k === 'clear')));
}

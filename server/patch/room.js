// Local Patch trial. A worker's output is buffered only through the current SDK call.
import { createFight } from './fight.js';

const live = new Map();
const referee = 'fight';

function current(room) {
  const existing = live.get(room.code);
  if (existing) return existing;
  // A restarted sandbox has the room's JSON but no live graph. Until we can rehydrate it, abort
  // once, without reporting a win or awarding loot, and allow the host to start a fresh match.
  if (room.memory.running) {
    room.memory.running = false;
    room.send({ ch: 'ctl', data: { t: 'restart-required' } });
  }
  const out = [];
  const peer = createFight({
    self: referee,
    send(ch, data, to) { out.push({ ch, data, to }); },
  });
  const game = { peer, out };
  live.set(room.code, game);
  return game;
}

function flush(room, game) {
  for (const { ch, data, to } of game.out.splice(0)) {
    const msg = { ch, data };
    if (!to || (Array.isArray(to) && to.length === room.players.length && room.players.every(p => to.includes(p.id)))) {
      room.send(msg);
    } else if (typeof to === 'string') room.send(msg, { to });
    else for (const id of to) room.send(msg, { to: id });
  }
}

export default {
  join(room, player) {
    const game = current(room);
    game.peer.joined(player.id);
    flush(room, game);
  },
  leave(room, player) {
    if (!room.players.length) {
      live.delete(room.code);
      room.memory.running = false;
      return;
    }
    const game = current(room);
    game.peer.left(player.id);
    flush(room, game);
  },
  message(room, player, msg) {
    if (!msg || !room.players.some(p => p.id === player.id)) return;
    const game = current(room);
    const starting = msg.ch === 'ctl' && msg.data?.t === 'fight';
    if (starting) {
      if (player.id !== room.host || room.memory.running) return;
      const { party, versus } = msg.data;
      if (!Array.isArray(party) || (versus && !Array.isArray(versus.mobs))) return;
      const { seed, wave } = msg.data;
      if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(wave) || wave < 1 || wave > 100000) return;
      if (party.some(row => !Array.isArray(row) || !Number.isInteger(row[1]) || row[1] < 0 || row[1] >= 4)) return;
      const ids = [...party, ...(versus?.mobs ?? [])].map(row => row?.[0]);
      if (new Set(ids).size !== ids.length || ids.some(id => !room.players.some(p => p.id === id))) return;
    } else if (!room.memory.running) return;
    if (msg.ch === 'dmg' && (!Array.isArray(msg.data) || !msg.data.every(Array.isArray))) return;
    game.peer.hear(msg.ch, msg.data, player.id);
    flush(room, game);
    if (starting) {
      const phase = game.peer.state().phase;
      room.memory.running = !!phase && phase !== 'over';
    }
  },
  tick(room) {
    if (!room.memory.running) return;
    const game = live.get(room.code);
    if (!game) { current(room); return; }
    game.peer.step(1 / 30);
    flush(room, game);
    if (game.peer.state().phase === 'over') room.memory.running = false;
  },
};

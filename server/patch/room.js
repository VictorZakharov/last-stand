// Local Patch trial. A worker's output is buffered only through the current SDK call.
import { createFight } from './fight.js';

const live = new Map();
const referee = 'fight';

function current(room) {
  const existing = live.get(room.code);
  if (existing) return existing;
  // A restarted sandbox has the room's JSON but no live graph. Until we can rehydrate it, abort
  // once, without reporting a win or awarding loot, and allow the host to start a fresh match.
  if (room.memory.running) cancel(room);
  const out = [];
  const peer = createFight({
    self: referee,
    send(ch, data, to) { out.push({ ch, data, to }); },
  });
  const game = { peer, out, loading: null };
  live.set(room.code, game);
  return game;
}

// Patch's clock can stand still inside a handler. Bound the work by pieces of the arena instead.
// Give each builder piece three ticks of budget. The wall yields every twelve slices or sooner.
function load(room, game) {
  const pending = game.loading;
  if (pending.wait > 0) { pending.wait--; return; }
  for (let i = 0; i < 3; i++) {
    const piece = pending.steps.next();
    if (piece.done) {
      game.loading = null;
      for (const id of pending.left) game.peer.left(id);
      for (const id of pending.ready) game.peer.hear('ctl', { t: 'inrun' }, id);
      for (const [id, data] of pending.placed) game.peer.hear('pl', data, id);
      for (const [id, data] of pending.exits) game.peer.hear('ctl', data, id);
      game.out.push({ ch: 'ctl', data: { t: 'fight-ready' }, to: pending.ids.filter(id => !pending.left.has(id)) });
      flush(room, game);
      return;
    }
    if (piece.value !== 'wall') { pending.wait = 2; return; }
  }
}

function cancel(room) {
  live.delete(room.code);
  room.memory.running = false;
  room.send({ ch: 'ctl', data: { t: 'restart-required' } });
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
    const pending = game.loading;
    if (pending) {
      if (player.id === pending.host) cancel(room);
      else if (pending.ids.includes(player.id)) pending.left.add(player.id);
      return;
    }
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
      const steps = game.peer.startSteps(msg.data, player.id);
      if (steps.next().done) return;
      game.loading = {
        steps, ids, host: player.id, wait: 0,
        ready: new Set(), placed: new Map(), exits: new Map(), left: new Set(),
      };
      room.memory.running = true;
      return;
    }
    if (!room.memory.running) return;
    const pending = game.loading;
    if (pending) {
      if (!pending.ids.includes(player.id)) return;
      // Bound the backlog even if guests finish loading long before us. Combat hasn't begun yet.
      if (msg.ch === 'ctl' && msg.data?.t === 'inrun') pending.ready.add(player.id);
      if (msg.ch === 'pl') pending.placed.set(player.id, msg.data);
      if (msg.ch === 'ctl' && ['abandon', 'dquit', 'returned'].includes(msg.data?.t)) pending.exits.set(player.id, msg.data);
      return;
    }
    if (msg.ch === 'dmg' && (!Array.isArray(msg.data) || !msg.data.every(Array.isArray))) return;
    game.peer.hear(msg.ch, msg.data, player.id);
    flush(room, game);
  },
  tick(room) {
    if (!room.memory.running) return;
    const game = live.get(room.code);
    if (!game) { current(room); return; }
    if (game.loading) { load(room, game); return; }
    game.peer.step(1 / 30);
    flush(room, game);
    if (game.peer.state().phase === 'over') room.memory.running = false;
  },
};

// Local Patch trial. The live graph is a cache. Persist only the fight's last checkpoint, the inputs
// since and buffered controls as JSON. No callback holds an SDK room or player handle.
import { expire, FIGHT, forget, messages, sendReliable, updates } from './route.js';
import { createFight } from './fight.js';
import { catchUp, checkpoint, input, marked, play, saveStart, step, usable } from './recovery.js';

const live = new Map();

// Rebuild these counts during silent replay too. Room saves can lag behind the pages. A wave's
// timed rewards may still arrive after Continue. Count those by clear, ordinary drops by start.
function numberEvents(counts, events) {
  for (const event of events) {
    if (event.k === 'clear' || event.k === 'next') {
      event.receipt = [event.k, 0, ++counts[event.k]];
    } else if (event.k === 'loot') {
      const key = (event.w ? 'reward' : 'drop') + event.s;
      const wave = event.w ? counts.clear : counts.next;
      const prior = counts[key];
      const n = prior?.wave === wave ? prior.n + 1 : 1;
      counts[key] = { wave, n };
      event.receipt = [key, wave, n];
    }
  }
}

function create(origin) {
  const game = {
    origin, tick: 0, cursor: 0, saved: 0, mark: 0, events: { clear: 0, next: 0 }, out: [], ids: [], left: new Set(),
    loading: null, replay: false,
  };
  const now = () => game.tick * 1000 / 30;
  game.peer = createFight({
    self: FIGHT, now, date: () => origin + Math.floor(now()),
    send(ch, data, to) {
      if (ch === 'w' && data.x) numberEvents(game.events, data.x);
      // (all but the answers no input asked for: a greeting, a page's question about foes)
      if (ch !== 'hello' && data.t !== 'foes') game.mark = marked(game.mark, JSON.stringify([ch, data, to]));
      if (!game.replay || ch === 'hello') game.out.push({ ch, data, to });
    },
  });
  return game;
}

function prepare(game, host, start, players) {
  const { party, versus, seed, wave } = start;
  if (!Array.isArray(party) || (versus && !Array.isArray(versus.mobs))) return false;
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(wave) || wave < 1 || wave > 100000) return false;
  if (party.some(row => !Array.isArray(row) || !Number.isInteger(row[1]) || row[1] < 0 || row[1] >= 4)) return false;
  const ids = [...party, ...(versus?.mobs ?? [])].map(row => row?.[0]);
  if (new Set(ids).size !== ids.length) return false;
  if (players && ids.some(id => !players.some(p => p.id === id))) return false;
  const steps = game.peer.startSteps(start, host);
  if (steps.next().done) return false;
  game.ids = ids;
  game.slots = party.map(row => row[1]);
  game.key = versus?.key;
  game.host = host;
  game.loading = { steps, wait: 0, naming: null };
  return true;
}

function idle(room) {
  const game = create(Date.now());
  live.set(room.code, game);
  return game;
}

function current(room) {
  const existing = live.get(room.code);
  if (existing) return existing;
  if (room.memory.running) {
    const save = room.memory.fight;
    if (!usable(save)) return cancel(room);
    const game = create(save.origin);
    if (!prepare(game, save.host, JSON.parse(JSON.stringify(save.start)))) return cancel(room);
    save.attempts++;
    game.replay = save.loaded;
    // A departure since the last periodic save can be missing from the journal.
    for (const [i, id] of game.ids.entries()) {
      if (!room.players.some(p => p.id === id)) hold(save, i, ['left']);
    }
    if (!game.replay && !room.players.some(p => p.id === game.host)) return cancel(room);
    live.set(room.code, game);
    notify(room, game, 'fight-recovering');
    return game;
  }
  return idle(room);
}

// Patch's clock can stand still inside a handler. Bound the work by pieces of the arena instead.
// Give each builder piece three ticks of budget. The wall yields every twelve slices or sooner.
function load(room, game) {
  const pending = game.loading;
  if (pending.wait > 0) { pending.wait--; return; }
  // (the arena stands: what of it a save can name, the same in the live room and in one made again)
  if (pending.naming) {
    if (!pending.naming.next().done) return;
    game.loading = null;
    if (!game.replay) ready(room, game);
    return;
  }
  for (let i = 0; i < 3; i++) {
    const piece = pending.steps.next();
    if (piece.done) {
      pending.naming = game.peer.nameArena();
      return;
    }
    if (piece.value !== 'wall') { pending.wait = 2; return; }
  }
}

// Reliable decisions can still be in flight when players receive the pause. Keep one per seat.
// A disconnect wins. Ignore early decisions during the original arena build.
function hold(save, i, action) {
  if (!save) return;
  const row = (save.waiting ??= {})[i] ??= {};
  switch (action[0]) {
    case 'left': row.left = true; break;
    case 'inrun': row.ready = true; break;
    case 'pl': row.placed = action; break;
    case 'bank': case 'vote':
      if (save.loaded && row.choice?.[0] !== 'bank') row.choice = action;
      break;
    case 'died':
      if (save.loaded && save.start.duel) row.fell = true;
      break;
    case 'abandon': case 'dquit': case 'returned': row.exit = action; break;
  }
}

function ready(room, game) {
  const resumed = game.replay;
  game.replay = false;
  const save = room.memory.fight, { waiting } = save;
  delete save.waiting;
  save.loaded = true;
  save.attempts = 0;
  const cleared = resumed && game.peer.state().phase === 'cleared';
  for (const [i, id] of game.ids.entries()) {
    const row = waiting?.[i];
    if (!row || game.left.has(id)) continue;
    if (row.left) { play(save, game, i, ['left']); continue; }
    if (row.ready) play(save, game, i, ['inrun']);
    if (row.placed) play(save, game, i, row.placed);
    if (row.exit) play(save, game, i, row.exit);
    else if (row.fell) play(save, game, i, ['died']);
    else if (cleared && row.choice) play(save, game, i, row.choice);
  }
  notify(room, game, resumed ? 'fight-resumed' : 'fight-ready');
}

function notify(room, game, t) {
  const to = game.ids.filter(id => !game.left.has(id) && room.players.some(p => p.id === id));
  const data = { t };
  if (t === 'fight-resumed' && game.peer.state().phase === 'cleared') data.decision = game.events.clear;
  game.out.push({ ch: 'ctl', data, to });
  flush(room, game);
}

function finish(room) {
  // Start the next match with a fresh clock, item and foe ids, just as a cold restore will.
  live.delete(room.code);
  room.memory.running = false;
  delete room.memory.fight;
}

function cancel(room) {
  finish(room);
  room.send({ ch: 'ctl', data: { t: 'restart-required' } });
}

function flush(room, game) {
  for (const { ch, data, to } of game.out.splice(0)) {
    const all = Array.isArray(to) && to.length === room.players.length && room.players.every(p => to.includes(p.id));
    sendReliable(room, { ch, data }, all ? undefined : to);
  }
}

function hear(room, player, msg) {
  if (msg.probe === 1) {
    const game = current(room) ?? idle(room);
    game.peer.joined(player.id);
    flush(room, game);
    return;
  }
  const game = current(room);
  if (!game) return;
  if (msg.ch === 'ctl' && msg.data?.t === 'fight') {
    if (player.id !== room.host || room.memory.running) return;
    const save = saveStart(game.origin, player.id, msg.data);
    if (!save || !prepare(game, player.id, msg.data, room.players)) return;
    room.memory.fight = save;
    room.memory.running = true;
    return;
  }
  const i = game.ids.indexOf(player.id);
  if (!room.memory.running || i < 0 || game.left.has(player.id)) return;
  const action = input(msg.ch, msg.data, i < game.slots.length, game.key);
  // The page may have seen its choice acknowledged after the last save. A retry is valid
  // only while the same decision is still open. Never bank someone in a later wave.
  if (msg.data?.decision !== undefined && (action?.[0] === 'vote' || action?.[0] === 'bank')) {
    if (game.loading || game.replay || msg.data.decision !== game.events.clear) return;
    const state = game.peer.state();
    if (state.phase !== 'cleared' || state.heroes.find(p => p.slot === game.slots[i])?.out) return;
  }
  if (game.loading || game.replay) {
    if (action) hold(room.memory.fight, i, action);
    return;
  }
  if (action) play(room.memory.fight, game, i, action);
  else if (msg.ch === 'ctl' && msg.data?.t === 'foes?') game.peer.hear('ctl', msg.data, player.id);
  flush(room, game);
}

export default {
  join(room, player) {
    forget(room, player.id);
    const game = current(room) ?? idle(room);
    game.peer.joined(player.id);
    flush(room, game);
  },
  leave(room, player) {
    forget(room, player.id);
    if (!room.players.length) { finish(room); return; }
    const game = current(room);
    if (!game || !room.memory.running) return;
    if (game.loading && !game.replay && player.id === game.host) return cancel(room);
    const i = game.ids.indexOf(player.id);
    if (i < 0 || game.left.has(player.id)) return;
    if (game.loading || game.replay) return hold(room.memory.fight, i, ['left']);
    play(room.memory.fight, game, i, ['left']);
    flush(room, game);
  },
  message(room, player, msg) { messages(room, player, msg, hear); },
  stream(room, player, bytes) { updates(room, player, bytes, hear); },
  tick(room) {
    expire(room);
    if (!room.memory.running) return;
    const game = current(room);
    if (!game) return;
    if (game.loading) {
      load(room, game);
      // (a boss's code on its way when the arena is named would be one more thing in one room than in another)
      return game.peer.waitForBosses();
    }
    if (game.replay) {
      let done;
      try { done = catchUp(room.memory.fight, game); }
      catch (error) {
        console.warn('Fight not recovered: ' + error.message);
        cancel(room);
        return;
      }
      if (done) ready(room, game);
      return game.peer.waitForBosses();
    }
    const over = step(room.memory.fight, game);
    flush(room, game);
    if (over) finish(room);
    else checkpoint(room.memory.fight, game);
    return game.peer.waitForBosses();
  },
};

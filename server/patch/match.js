// One fight of a Patch room's: made at its start or from its save, stepped, heard and flushed. A room has one a
// fight server's id (FIGHTS), each a cache of what its save holds. No fight keeps an SDK room or player handle.
import { sendReliable } from './route.js';
import { FIGHTS } from './frames.js';
import { createFight } from './fight.js';
import { catchUp, input, marked, play, usable } from './recovery.js';

const copy = value => JSON.parse(JSON.stringify(value));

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

function create(fs, origin) {
  const game = {
    fs, origin, tick: 0, cursor: 0, saved: 0, mark: 0, events: { clear: 0, next: 0 }, out: [], ids: [], left: new Set(),
    loading: null, replay: false,
  };
  const now = () => game.tick * 1000 / 30;
  game.peer = createFight({
    self: fs, now, date: () => origin + Math.floor(now()),
    send(ch, data, to) {
      if (ch === 'w' && data.x) numberEvents(game.events, data.x);
      // (all but the answer to a page's question about foes, which no kept input asked for)
      if (data.t !== 'foes') game.mark = marked(game.mark, JSON.stringify([ch, data, to]));
      if (!game.replay) game.out.push({ ch, data, to });
    },
  });
  return game;
}

/** Every player a start names, its heroes first: none where it's no start this server takes. (Its AI heroes are the
 *  fight's to check: `aiParty.ts`.) */
export function seats(start) {
  const { party, versus, seed, wave } = start ?? {};
  if (!Array.isArray(party) || (versus && !Array.isArray(versus.mobs))) return;
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(wave) || wave < 1 || wave > 100000) return;
  if (party.some(row => !Array.isArray(row) || !Number.isInteger(row[1]) || row[1] < 0 || row[1] >= 4)) return;
  const ids = [...party, ...(versus?.mobs ?? [])].map(row => row?.[0]);
  if (new Set(ids).size === ids.length && ids.every(id => typeof id === 'string')) return ids;
}

/** A fight about to build its arena, none where the start is refused. */
export function begin(fs, origin, host, start) {
  const ids = seats(start);
  if (!ids) return;
  const game = create(fs, origin);
  const steps = game.peer.startSteps(start, host);
  if (steps.next().done) return;
  game.ids = ids;
  game.seat = new Map(ids.map((id, i) => [id, i]));
  game.slots = start.party.map(row => row[1]);
  game.key = start.versus?.key;
  game.duel = !!start.duel;
  // What a page's bank of this run is known by: the same after any restart, never another run's.
  game.run = [origin, start.seed, FIGHTS.indexOf(fs)].map(n => n.toString(36)).join('-');
  game.loading = { steps, wait: 0, naming: null };
  return game;
}

/** The fight of a save whose server was lost, none where the save is no good. */
export function revive(room, fs, save) {
  const game = usable(save) && begin(fs, save.origin, save.host, copy(save.start));
  if (!game) return;
  game.replay = save.loaded;
  game.revived = true;
  // A departure since the last periodic save can be missing from the journal.
  for (const [i, id] of game.ids.entries()) if (!room.players.some(p => p.id === id)) hold(save, i, ['left']);
  notify(room, game, 'fight-recovering');
  return game;
}

/** Whether player `id` is one of the fight's, still in it. */
export const inside = (game, id) => game.seat.has(id) && !game.left.has(id);

/** A tick's share of the arena's building, or of the replay that brings a lost fight back. Throws where it can't be. */
export function prepare(room, game, save, alone) {
  if (game.revived) {
    game.revived = false;
    save.attempts++;
    // Creating the cold peer and validating its journal already cost this tick. Start terrain on the next.
    return;
  }
  if (game.loading) load(room, game, save, alone);
  else if (catchUp(save, game, alone)) ready(room, game, save);
}

// Patch's clock can stand still inside a handler. Bound the work by pieces of the arena instead.
// Give each builder piece three ticks of budget. The wall yields every twelve slices or sooner.
// Leave space for an already running fight and its checkpoints during the second build.
function load(room, game, save, alone) {
  const pending = game.loading;
  if (pending.wait > 0) { pending.wait--; return; }
  // (the arena stands: what of it a save can name, the same in the live room and in one made again)
  if (pending.naming) {
    if (!pending.naming.next().done) return;
    game.loading = null;
    if (!game.replay) ready(room, game, save);
    return;
  }
  const pieces = alone ? 3 : 2;
  for (let i = 0; i < pieces; i++) {
    const piece = pending.steps.next();
    if (piece.done) {
      pending.naming = game.peer.nameArena(alone ? undefined : 3000, !!save.point);
      return;
    }
    if (piece.value !== 'wall') { pending.wait = 2; return; }
  }
}

// Reliable decisions can still be in flight when players receive the pause. Keep one per seat.
// A disconnect wins. Ignore early decisions during the original arena build.
function hold(save, i, action) {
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

function ready(room, game, save) {
  const resumed = game.replay;
  game.replay = false;
  const { waiting } = save;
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
  if (t !== 'fight-recovering') data.run = game.run;
  if (t === 'fight-resumed') {
    const { phase, heroes } = game.peer.state();
    if (phase === 'cleared') data.decision = game.events.clear;
    // (a page may have seen one of them raised since the save)
    data.down = game.duel ? [] : heroes.filter(p => !p.alive && !p.out).map(p => p.slot);
  }
  game.out.push({ ch: 'ctl', data, to });
  flush(room, game);
}

/** What the fight has said, sent. Each packet says which of the room's fights speaks, the first by saying nothing. */
export function flush(room, game) {
  const { out } = game, by = FIGHTS.indexOf(game.fs);
  for (let i = 0; i < out.length;) {
    const { to } = out[i];
    const messages = [];
    // AI reports and the world often address the same party in one tick. Never
    // combine across a private message, or even a different recipient order.
    do {
      const { ch, data } = out[i++];
      messages.push(by ? { ch, data, by } : { ch, data });
    } while (i < out.length && messages.length < 64 && sameSeats(to, out[i].to));
    sendReliable(room, messages.length === 1 ? messages[0] : messages, audience(room, to));
  }
  out.length = 0;
}

function sameSeats(a, b) {
  return a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((id, i) => id === b[i]));
}

function audience(room, to) {
  return Array.isArray(to) && to.length === room.players.length && room.players.every(p => to.includes(p.id)) ? undefined : to;
}

/** `data` from fight server `fs` to `to`: one player, several, or everyone. */
export function say(room, fs, ch, data, to) {
  const by = FIGHTS.indexOf(fs);
  sendReliable(room, by ? { ch, data, by } : { ch, data }, audience(room, to));
}

/** Player `id` gone from the fight: out of the room, or its host's word that he's back in the village. */
export function leave(room, game, save, id) {
  const i = game.seat.get(id);
  if (game.loading || game.replay) return hold(save, i, ['left']);
  play(save, game, i, ['left']);
  flush(room, game);
}

/** A message of player `id`, who is in the fight. */
export function hear(room, game, save, id, msg) {
  const i = game.seat.get(id), waiting = game.loading || game.replay;
  const action = input(msg.ch, msg.data, i < game.slots.length, game.key);
  // The page may have seen its choice acknowledged after the last save. A retry is valid
  // only while the same decision is still open. Never bank someone in a later wave.
  if (msg.data?.decision !== undefined && (action?.[0] === 'vote' || action?.[0] === 'bank')) {
    if (waiting || msg.data.decision !== game.events.clear) return;
    const state = game.peer.state();
    if (state.phase !== 'cleared' || state.heroes.find(p => p.slot === game.slots[i])?.out) return;
  }
  if (waiting) {
    if (action) hold(save, i, action);
    return;
  }
  if (action) play(save, game, i, action);
  else if (msg.ch === 'ctl' && msg.data?.t === 'foes?') game.peer.hear('ctl', msg.data, id);
  flush(room, game);
}

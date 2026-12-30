// Local Patch trial: a room's handlers, each player's messages handed to the fight he is in. The live fights are a
// cache. room.memory.fights keeps each one's save by its server's id: the last checkpoint, the inputs since and the
// buffered controls, all JSON. No callback holds an SDK room or player handle.
import { expire, forget, messages, updates } from './route.js';
import { FIGHTS } from './frames.js';
import { protocol } from './fight.js';
import { begin, flush, hear, inside, leave, prepare, revive, say, seats } from './match.js';
import { checkpoint, saveStart, step } from './recovery.js';

const live = new Map();

/** The room's fights by server id, any that this server lost made again from its save. */
function fights(room) {
  const saves = room.memory.fights ?? {};
  let games = live.get(room.code);
  if (!games) live.set(room.code, games = new Map());
  for (const [fs, game] of games) if (stale(game, saves[fs])) games.delete(fs);
  for (const [fs, save] of Object.entries(saves)) {
    if (games.has(fs)) continue;
    const game = revive(room, fs, save);
    if (game) games.set(fs, game);
    else cancel(room, fs);
  }
  return games;
}

/** Whether the room's memory went back to before what the live fight has done: a call the platform stopped. */
const stale = (game, save) => !save || (save.loaded && !game.loading && !game.replay && save.ticks !== game.tick);

/** The fight's place free again: its next one starts with a fresh clock, item and foe ids, just as a cold restore. */
function finish(room, fs) {
  live.get(room.code)?.delete(fs);
  delete room.memory.fights[fs];
  if (!Object.keys(room.memory.fights).length) delete room.memory.fights;
}

/** A fight that can't go on, its own players alone told (everyone, where its save doesn't say who they are). */
function cancel(room, fs) {
  const ids = seats(room.memory.fights[fs]?.start);
  finish(room, fs);
  say(room, fs, 'ctl', { t: 'restart-required' }, ids?.filter(id => room.players.some(p => p.id === id)));
}

function start(room, player, fs, command) {
  const ids = seats(command);
  if (player.id !== room.host || !FIGHTS.includes(fs) || !ids?.every(id => room.players.some(p => p.id === id))) return;
  const games = fights(room), held = games.get(fs);
  // (a server still fighting for others: the host asked for more than the room holds)
  if (held?.ids.some(id => inside(held, id) && !ids.includes(id))) {
    const waiting = ids.filter(id => ![...games.values()].some(game => inside(game, id)));
    return say(room, fs, 'ctl', { t: 'restart-required', busy: 1 }, waiting);
  }
  const origin = Date.now(), save = saveStart(origin, player.id, command);
  const game = save && begin(fs, origin, player.id, command);
  if (!game) return;
  // (nobody is in two fights: the host's word that they are back in the village)
  if (held) finish(room, fs);
  for (const [other, g] of games) for (const id of ids) if (inside(g, id)) leave(room, g, room.memory.fights[other], id);
  (room.memory.fights ??= {})[fs] = save;
  games.set(fs, game);
}

const greet = (room, player) => { for (const fs of FIGHTS) say(room, fs, 'hello', { v: protocol, fs: 1 }, player.id); };

function heard(room, player, msg, to) {
  if (msg.probe === 1) return greet(room, player);
  if (msg.ch === 'ctl' && msg.data?.t === 'fight') return start(room, player, to ?? FIGHTS[0], msg.data);
  // Steering already names a fight. Avoid walking every group and rebuilding its entry list per packet.
  // A missing or rolled-back save must still use the normal cold-start path.
  if (to !== undefined) {
    const game = live.get(room.code)?.get(to), save = room.memory.fights?.[to];
    if (game && !stale(game, save)) {
      if (inside(game, player.id)) hear(room, game, save, player.id, msg);
      return;
    }
  }
  for (const [fs, game] of fights(room)) {
    if ((to === undefined || to === fs) && inside(game, player.id)) {
      return hear(room, game, room.memory.fights[fs], player.id, msg);
    }
  }
}

export default {
  join(room, player) {
    forget(room, player.id);
    greet(room, player);
    fights(room);
  },
  leave(room, player) {
    forget(room, player.id);
    if (!room.players.length) {
      live.delete(room.code);
      delete room.memory.fights;
      return;
    }
    for (const [fs, game] of fights(room)) {
      if (inside(game, player.id)) leave(room, game, room.memory.fights[fs], player.id);
    }
  },
  message(room, player, msg) { messages(room, player, msg, heard); },
  stream(room, player, bytes) { updates(room, player, bytes, heard); },
  tick(room) {
    expire(room);
    if (!room.memory.fights) return;
    const games = fights(room);
    let building = false, wrote = false;
    for (const [fs, game] of [...games]) {
      const save = room.memory.fights[fs];
      // One group's fault never ends the other's fight.
      try {
        if (game.loading || game.replay) {
          // One arena or replay at a time, the first asked for first. Two would double the busiest second.
          if (building) continue;
          building = true;
          // The other arena waiting its turn consumes no simulation time yet.
          const alone = games.size === 1 || ![...games.values()].some(g => !g.loading && !g.replay);
          prepare(room, game, save, alone);
        } else {
          const over = step(save, game);
          flush(room, game);
          if (over) finish(room, fs);
          else if (!wrote) wrote = checkpoint(save, game);
        }
      } catch (error) {
        console.warn('Fight lost: ' + error.message);
        cancel(room, fs);
      }
    }
    // A boss's code on its way when an arena is named would be one more thing in one room than in another.
    const loads = [...games.values()].map(game => game.peer.waitForBosses()).filter(Boolean);
    if (loads.length) return Promise.all(loads).then(() => undefined);
  },
};

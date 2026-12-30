// A fight kept through a restart of the room's server: the whole fight written down once a second (`peer.save`) and
// what the players sent since, in order. Never keep a reference to the SDK's room or memory between calls.
import { buildId } from './fight.js';

/** a checkpoint's pace (ticks), and how long one may be put off before the fight can't be made again (a boss still
 *  loading, a save refused) */
export const EVERY = 30;
// At 30 steps and 20 world snapshots per second, steps 1 and 2 of each three send the world.
// Capture on the last free step that leaves room to publish within that same second.
const CAPTURE = EVERY - 3;
const dueAt = tick => Math.floor((tick + EVERY - CAPTURE) / EVERY) * EVERY;
const LONGEST_TAIL = 300;
/** one fight's whole save, half of the 512 KB the platform keeps of a room, and of it the inputs since the last
 *  checkpoint: as many as the checkpoint leaves room for, but always enough for a second of them */
export const MAX_BYTES = 250_000;
const TAIL_INPUTS = 6000, TAIL_BYTES = 150_000, TAIL_ROOM = 20_000;
/** a replay's work in one tick: by steps (alone in the room, or beside another fight) and inputs, as a handler's
 *  clock can stand still */
const STEPS_ALONE = 4, STEPS_BESIDE = 2, INPUTS_PER_TICK = 96;
const encoder = new TextEncoder();
const bytes = value => encoder.encode(JSON.stringify(value)).length;
const countIn = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

/** The save of a fight just asked for, none where even that is too long. */
export function saveStart(origin, host, start) {
  const save = { buildId, origin, host, start, loaded: false, ticks: 0, inputs: [], tail: 0, mark: 0, attempts: 0 };
  save.base = bytes(save);
  // The hero constructor can normalize gear in place. Keep the original command independent.
  if (save.base <= TAIL_BYTES) return JSON.parse(JSON.stringify(save));
}

export function usable(save) {
  if (!save || save.buildId !== buildId || save.lost || !Number.isSafeInteger(save.ticks) || save.ticks < 0) return false;
  const { point, inputs } = save;
  if (point !== undefined && !(point && Number.isSafeInteger(point.tick) && point.tick > 0 && point.tick <= save.ticks
    && Number.isSafeInteger(point.mark) && typeof point.fight === 'string' && Array.isArray(point.left)
    && point.events && typeof point.events === 'object')) return false;
  return save.ticks - (point?.tick ?? 0) <= LONGEST_TAIL
    && Number.isSafeInteger(save.origin) && typeof save.host === 'string'
    && save.start?.t === 'fight' && typeof save.loaded === 'boolean' && Number.isSafeInteger(save.mark)
    && countIn(save.attempts, 1) && countIn(save.tail, TAIL_BYTES)
    && Array.isArray(inputs) && inputs.length <= TAIL_INPUTS
    && (save.loaded || (!save.ticks && !inputs.length)) && bytes(save) <= MAX_BYTES;
}

// Compact the frequent messages. In particular a hero report contains appearance, effects and
// animation fields the referee never sees. Keep the same input vocabulary for live and replay.
export function input(ch, data, hero, key) {
  if (!data || typeof data !== 'object') return;
  if (hero) {
    if (ch === 'pl') {
      const { x, z, rs, cs, duelLife } = data;
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      return ['pl', x, z, data.run === 1 ? 1 : 0, Number.isFinite(rs) ? rs : -1,
        Number.isFinite(cs) ? cs : 0, Number.isFinite(duelLife) ? duelLife : null];
    }
    if (ch === 'dmg' && Array.isArray(data) && data.length
      && data.every(row => Array.isArray(row) && row.length >= 5 && row.every(Number.isFinite))) return ['dmg', data];
    if (ch === 'ev' && Array.isArray(data.a) && data.a.some(a => a?.t === 'died')) return ['died'];
    if (ch === 'ctl' && ['vote', 'bank', 'abandon', 'dquit'].includes(data.t)) return [data.t];
  } else if (ch === 'ctl') {
    if (data.t === 'returned' && data.key === key) return ['returned'];
    if (data.k === key && Number.isSafeInteger(data.id)) {
      if (data.t === 'vs?' || data.t === 'vsx') return [data.t, data.id];
      if (data.t === 'vsc' && [data.mx, data.mz, data.ax, data.az].every(Number.isFinite)) {
        return ['vsc', data.id, data.mx, data.mz, data.ax, data.az, Number.isInteger(data.m) ? data.m : -1];
      }
    }
  }
  if (ch === 'ctl' && data.t === 'inrun') return ['inrun'];
}

function apply(game, index, action) {
  const { peer, ids, key } = game;
  const id = ids[index];
  if (!Number.isInteger(index) || !id || !Array.isArray(action)) throw Error('Invalid fight input');
  const [t, a, b, c, d, e, f] = action;
  switch (t) {
    case 'left': game.left.add(id); peer.left(id); break;
    case 'pl': peer.hear('pl', { x: a, z: b, run: c, rs: d, cs: e, duelLife: f }, id); break;
    case 'dmg': peer.hear('dmg', a, id); break;
    case 'died': peer.hear('ev', { a: [{ t: 'died' }] }, id); break;
    case 'vsc': peer.hear('ctl', { t, k: key, id: a, mx: b, mz: c, ax: d, az: e, m: f }, id); break;
    case 'vs?': case 'vsx': peer.hear('ctl', { t, k: key, id: a }, id); break;
    case 'returned': peer.hear('ctl', { t, key }, id); break;
    case 'inrun': case 'vote': case 'bank': case 'abandon': case 'dquit': peer.hear('ctl', { t }, id); break;
    default: throw Error('Unknown fight input');
  }
}

/** A player's `action` heard by the live fight, and kept for its replay. */
export function play(save, game, index, action) {
  if (!save.lost || game.pending) {
    // Validated actions contain only fixed ASCII tags, numbers and null. The length in JSON is
    // already the byte count. Avoid a temporary UTF-8 buffer for every steering packet.
    const row = [game.tick, index, action], size = JSON.stringify(row).length + 1;
    if (game.pending) journal(game.pending, row, size, TAIL_BYTES);
    if (!save.lost) {
      const most = Math.min(TAIL_BYTES, MAX_BYTES - save.base - (save.point?.fight.length ?? 0) - 1000);
      journal(save, row, size, most);
    }
  }
  apply(game, index, action);
}

// During encoding the old checkpoint still has to survive a cold restart. Keep its full journal
// durable, and collect the same normalized rows since capture for the atomic handoff.
function journal(save, row, size, most) {
  if (save.lost) return;
  save.tail += size;
  save.inputs.push(row);
  if (save.tail > most || save.inputs.length > TAIL_INPUTS) lose(save);
}

/** The tail is too long to keep: never replay a part of it. The match plays on, and the next checkpoint, which needs
 *  nothing from before it, makes the save good again. */
function lose(save) {
  save.lost = true;
  save.inputs = [];
  save.tail = 0;
  delete save.point;
}

/** The running mark of everything said since the fight began, `text` after it (cyrb53, seeded with the mark so far). */
export function marked(mark, text) {
  let a = 0xdeadbeef ^ mark, b = 0x41c6ce57 ^ Math.floor(mark / 0x100000000);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

function advance(game) {
  game.tick++;
  game.peer.step(1 / 30);
  // (a step that says nothing still counts: a foe's place shows in what's said later)
  game.mark = marked(game.mark, JSON.stringify(game.peer.state()));
}

/** The live fight a step on; whether it's over. */
export function step(save, game) {
  advance(game);
  save.ticks = game.tick;
  save.mark = game.mark;
  if (!save.lost && game.tick - (save.point?.tick ?? 0) > LONGEST_TAIL) lose(save);
  return game.peer.state().phase === 'over';
}

// Capture one step before publication. The arena and event counters must describe exactly the same
// instant as the rows, even when someone leaves, a reward lands or a boss starts loading in between.
function capture(game) {
  const due = dueAt(game.tick);
  if (due <= game.saved || game.peer.bossesLoading()) return false;
  game.saved = due;
  const { encode, problems } = game.peer.capture();
  if (problems.length) game.refused = problems[0];
  else {
    const events = JSON.parse(JSON.stringify(game.events));
    const point = { tick: game.tick, mark: game.mark, left: [...game.left], events };
    game.pending = { point, encode, inputs: [], tail: 0 };
  }
  return true;
}

/** One checkpoint phase per room tick. A refusal or a lost worker leaves the prior checkpoint
 * and its complete input journal intact. Only the finished string enters room memory. */
export function checkpoint(save, game) {
  if (!game.pending) return capture(game);
  const { point, encode, inputs, tail, lost } = game.pending;
  delete game.pending;
  if (lost) {
    game.refused = 'checkpoint inputs';
    return true;
  }
  const fight = encode();
  if (save.base + fight.length + Math.max(TAIL_ROOM, tail + 1000) > MAX_BYTES) {
    game.refused = `${fight.length} bytes`;
    return true;
  }
  game.refused = undefined;
  save.point = { ...point, fight };
  save.inputs = inputs;
  save.tail = tail;
  delete save.lost;
  return true;
}

/** The fight made again a piece a tick: the checkpoint, then exactly the saved ticks. Inputs received after the last
 *  belong to the next step and must be applied at handoff. Never publish historical grants, deaths or loot. `alone`
 *  in the room it goes faster. Whether it's done. */
export function catchUp(save, game, alone) {
  const { point } = save;
  if (point && !game.tick) {
    game.thaw ??= game.peer.restore(point.fight);
    if (!game.thaw.next().done) return false;
    delete game.thaw;
    for (const id of point.left) {
      if (!game.ids.includes(id)) throw Error('Invalid departed seat');
      game.left.add(id);
    }
    game.tick = point.tick;
    game.saved = dueAt(point.tick);
    game.events = JSON.parse(JSON.stringify(point.events));
    game.mark = point.mark;
    if (game.tick === save.ticks) verify(save, game);
    return false;
  }
  let remaining = INPUTS_PER_TICK;
  // An AI replay also runs the brains and skills of up to four heroes. Beside a live
  // group, give it one ordinary combat step per tick, just as when both are running.
  const steps = alone ? STEPS_ALONE : STEPS_BESIDE;
  const limit = save.start.ai?.length ? steps / 2 : steps;
  for (let n = 0; n < limit; n++) {
    while (game.cursor < save.inputs.length) {
      const [tick, index, action] = save.inputs[game.cursor];
      if (!countIn(tick, save.ticks) || tick < game.tick) throw Error('Invalid replay order');
      if (tick > game.tick) break;
      if (!remaining--) return false;
      apply(game, index, action);
      game.cursor++;
    }
    if (game.tick === save.ticks) return true;
    advance(game);
    if (game.tick === save.ticks) verify(save, game);
    if (game.peer.bossesLoading()) break;
  }
  return false;
}

function verify(save, game) {
  if (game.mark !== save.mark) throw Error('Fight diverged');
  // A restart can land between capture and publication. Recreate the pending rows from verified
  // state, before catchUp applies inputs already journaled for the next step.
  if (game.tick % EVERY === CAPTURE && capture(game) && game.pending) {
    for (let i = game.cursor; i < save.inputs.length; i++) {
      const row = save.inputs[i];
      journal(game.pending, row, bytes(row) + 1, TAIL_BYTES);
    }
  }
}

// The fight owns a graph of meshes, timers and closures. Keep only what went into the seeded
// simulation, in order. Never keep a reference to the SDK's room or memory between calls.
import { buildId } from './fight.js';

// Leave room in the 512 KB JSON allowance for the last world, buffered controls and metadata.
// Bound replay work independently of bytes, even for an empty room with no inputs.
const MAX_BYTES = 400_000, MAX_TICKS = 1800, MAX_INPUTS = 12000;
const DUEL_INTERVAL = 30;
const STEPS_PER_TICK = 4, INPUTS_PER_TICK = 96;
const encoder = new TextEncoder();
const bytes = value => encoder.encode(JSON.stringify(value)).length;
const countIn = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

export function saveStart(memory, origin, host, start) {
  const save = { buildId, origin, host, start, loaded: false, ticks: 0, inputs: [], attempts: 0 };
  save.size = bytes(save);
  // The hero constructor can normalize gear in place. Keep the original command independent.
  if (save.size <= MAX_BYTES) memory.fight = JSON.parse(JSON.stringify(save));
}

export function usable(save) {
  if (!save || !Number.isSafeInteger(save.ticks) || save.ticks < 0) return false;
  if (save.start?.duel) {
    const tick = save.ticks - save.ticks % DUEL_INTERVAL;
    if (tick ? save.point?.tick !== tick : save.point !== undefined) return false;
  } else if (save.point !== undefined || save.ticks > MAX_TICKS) return false;
  return save.buildId === buildId && Number.isSafeInteger(save.origin) && typeof save.host === 'string'
    && save.start?.t === 'fight' && typeof save.loaded === 'boolean'
    && countIn(save.attempts, 1) && countIn(save.size, MAX_BYTES)
    && Array.isArray(save.inputs) && save.inputs.length <= MAX_INPUTS
    && (save.loaded || (!save.ticks && !save.inputs.length)) && bytes(save) <= 480_000;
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

export function play(memory, game, index, action) {
  const save = memory.fight;
  if (save) {
    const row = [game.tick, index, action];
    const size = save.size + bytes(row) + 1;
    // Keep the live match running. Never restore a truncated replay as if it were complete.
    if (size > MAX_BYTES || save.inputs.length >= MAX_INPUTS) delete memory.fight;
    else {
      save.inputs.push(row);
      save.size = size;
    }
  }
  apply(game, index, action);
}

function advance(game) {
  game.tick++;
  game.peer.step(1 / 30);
}

// Compare the referee's seats, hits and phase and the latest full snapshot before resuming.
const stamp = (game, state, duel) => JSON.stringify([state, game.world, duel ?? game.events]);
export function step(memory, game) {
  advance(game);
  const state = game.peer.state();
  const save = memory.fight;
  if (save) {
    save.ticks = game.tick;
    const duel = save.start.duel ? game.peer.duelCheckpoint() : undefined;
    save.mark = stamp(game, state, duel);
    // Only the duel referee can be reconstructed without stepping the world. Keep at most a
    // second of its inputs. A new journal starts exactly after this tick, including any later fall.
    if (duel && game.tick % DUEL_INTERVAL === 0) {
      save.point = { tick: game.tick, left: [...game.left], duel };
      save.inputs = [];
      save.size = bytes(save);
    }
    if ((!duel && game.tick > MAX_TICKS) || save.size > MAX_BYTES || save.mark.length > 20000) delete memory.fight;
  }
  return state.phase === 'over';
}

// Replay exactly the saved ticks. Inputs received after the last saved tick belong to the next
// step and must already be applied at handoff. Never publish historical grants, deaths or loot.
export function catchUp(save, game) {
  if (save.point && game.tick === 0) {
    const { tick, left, duel } = save.point;
    for (const id of left) {
      if (!game.ids.includes(id)) throw Error('Invalid departed seat');
      game.peer.left(id);
      game.left.add(id);
    }
    game.peer.restoreDuel(duel);
    game.tick = tick;
    if (tick === save.ticks) verify(save, game);
  }
  let remaining = INPUTS_PER_TICK;
  for (let n = 0; n < STEPS_PER_TICK; n++) {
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
  const duel = save.start.duel ? game.peer.duelCheckpoint() : undefined;
  if (stamp(game, game.peer.state(), duel) !== save.mark) throw Error('Fight diverged');
}

// A co-op host advances a wave from the worker's tick while its game frames and page timer are held.
import { holdBackgroundTicks } from '../../../src/core/backgroundTick';
import { fightHost } from '../../../src/net/role';
import { G } from '../../../src/state';
import type { Lab } from './lab';

const COUNTDOWN = 0.4;
const REAL_LIMIT_MS = 2500;
const POLL_MS = 25;
const MIN_TRAVEL = 0.15;

/** Run the real death handler and shorten only the bleed timer. The guest is the last target left. */
async function afterDeath(beforeWave: ReadonlySet<number>): Promise<number> {
  if (!G.players.some(p => !p.local && p.active)) throw Error('hidden-host needs a standing guest');
  G.player.die();
  if (!G.player.downed) throw Error('hidden-host did not go down');
  G.player.bleed = 0.1;
  const until = window.__labClock.realNow() + 4000;
  while (G.player.out !== 'dead' && window.__labClock.realNow() < until) await wait(POLL_MS);
  if (G.player.out !== 'dead') throw Error('hidden-host never bled out');
  const starts = new Map(G.enemies.filter(foe => foe.alive && !foe.ally && !foe.standIn && !beforeWave.has(foe.id))
    .map(foe => [foe, foe.pos.clone()]));
  while (window.__labClock.realNow() < until) {
    for (const [foe, start] of starts) {
      if (foe.alive && foe.pos.distanceTo(start) > MIN_TRAVEL) return foe.id;
    }
    await wait(POLL_MS);
  }
  throw Error('No foe moved 15 cm on worker ticks after the hidden host bled out');
}

/** Wait in the browser's time without calling a game frame. */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Model timer throttling and visibility independently, then observe the ordinary wave starting and spawning. */
export async function coopHiddenHost(_lab: Lab, { canary }: { canary: boolean }): Promise<{
  started: boolean;
  spawned: boolean;
  unchanged: boolean;
  moving: number | null;
}> {
  const run = G.run;
  const clock = window.__labClock;
  // The countdown can already have a companion in the enemy pool. Only count a fresh hostile network ID.
  const beforeWave = new Set(G.enemies.map(foe => foe.id));
  if (!fightHost() || G.mode !== 'run' || !run || run.phase !== 'countdown' || run.held || G.paused
    || document.hidden || clock.mode !== 'manual') {
    throw new Error('hidden-host needs a visible fight host at countdown. Got ' + JSON.stringify({
      host: fightHost(), mode: G.mode, phase: run?.phase, held: run?.held, paused: G.paused,
      hidden: document.hidden, clock: clock.mode,
    }));
  }
  const previous = Object.getOwnPropertyDescriptor(document, 'hidden');
  // Let a visible tick align the background clock with the last stepped frame before hiding the host.
  await wait(250);
  const startedWave = (): boolean => run.phase === 'fighting';
  const spawnedFoe = (): boolean => G.enemies.some(foe =>
    foe.alive && !foe.ally && !foe.standIn && !beforeWave.has(foe.id));
  const before = G.time;
  run.timer = COUNTDOWN;
  holdBackgroundTicks(canary ? 'both' : 'page');
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  clock.flow(true);
  try {
    document.dispatchEvent(new Event('visibilitychange'));
    const deadline = clock.realNow() + REAL_LIMIT_MS;
    while (!(startedWave() && spawnedFoe()) && clock.realNow() < deadline) await wait(POLL_MS);
    const moving = !canary && spawnedFoe() ? await afterDeath(beforeWave) : null;
    return {
      moving,
      started: startedWave(),
      spawned: spawnedFoe(),
      unchanged: G.time === before && run.timer === COUNTDOWN,
    };
  } finally {
    clock.t = performance.now();
    clock.flow(false);
    if (previous) Object.defineProperty(document, 'hidden', previous);
    else delete (document as { hidden?: boolean }).hidden;
    holdBackgroundTicks(null);
    document.dispatchEvent(new Event('visibilitychange'));
  }
}

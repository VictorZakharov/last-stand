// A boss readied at its wave: its code loaded (entities/bosses.ts) and its programs warmed (game/warmup.ts
// `warmFoes`) as Continue leads into the wave it holds, under the fight's loading bar, so nothing of a boss is loaded
// or compiled before a run reaches it (from the owner: "if its not boss wave, why load the boss info"), and nothing
// compiles in the fight. Every game readies its own: each player's Continue waits for it before its vote counts, and a
// game whose player isn't voting (out of the run, watching) readies it as the wave's countdown begins, the boss's spawn
// held until it's warm (game/run.ts) and a guest's copy made once it is (net/sync.ts).
import { G } from '../state';
import { on } from '../events';
import { bossOfWave, type BiomeId } from '../data/biomes';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { bossesOfWave, isLazyFoe } from '../entities/bosses';
import { sculptAhead, sculptReady } from '../entities/models/form/sculpts';
import { foeWarm, warmFoes } from './warmup';
import { sayingStep } from './readyingSteps';
import { SAYS } from './readyingWords';
import { readyingWhile } from './warm';
import { READYING } from '../ui/readying';

/** The foes wave `wave` of `biome` brings that are loaded at their wave (`bossesOfWave`, entities/bosses.ts, where the
 *  fight's server reads it with no warm-up of its own). */
export const bossesOf = bossesOfWave;

/** Whether wave `wave` of `biome` can begin with nothing of its boss to load or warm. */
export const bossReady = (biome: BiomeId, wave: number): boolean => bossesOf(biome, wave).every(foeWarm);

/** the readyings under way, by the bosses they ready */
const readying = new Map<string, Promise<void>>();

/** Wave `wave`'s bosses in `biome` loaded and warmed, under the fight's loading bar ("Readying the Ossuary Twins"). */
export function readyBoss(biome: BiomeId, wave: number): Promise<void> {
  const ids = bossesOf(biome, wave).filter((id) => !foeWarm(id));
  if (!ids.length) return Promise.resolve();
  const key = ids.join(',');
  let ready = readying.get(key);
  if (!ready) {
    const name = bossOfWave(biome, wave)?.short ?? ENEMIES[ids[0]].name;
    ready = readyingWhile(READYING.boss(name), (progress) => sayingStep(SAYS.boss, () => warmFoes(ids, progress)))
      .finally(() => readying.delete(key));
    readying.set(key, ready);
  }
  return ready;
}

/** the foes of wave `wave` still to warm */
const coldOf = (wave: number): EnemyId[] => bossesOf(G.arena.biome, wave).filter((id) => !foeWarm(id));

// The pieces of the next wave's bosses begun a worker at a time as the wave before theirs begins, and nothing else of
// them: begun as Continue is pressed, the Cantor's and its guards' took a first visit's bar 12 s on a lent RTX 3060's
// laptop. Kept across visits, they're not wasted on one who falls or banks.
on('waveStarted', (wave) => { void sculptAhead(coldOf(wave + 1)); });

/** The pieces of wave `wave`'s bosses still to make shared out among all their workers, as the choice to go on or bank
 *  shows before it: no one is fighting now. */
export function sculptNextBoss(wave: number): void {
  for (const id of coldOf(wave)) void sculptReady(id);
}

/** The run's next wave's bosses readied (`readyBoss`), where they come in the battleground it's fought in. */
export const readyNextBoss = (wave: number): Promise<void> => readyBoss(G.arena.biome, wave);

/** Every boss's code loaded and warmed, no bar (the lab's boot, which warms everything at once). */
export function readyEveryBoss(): Promise<void> {
  const ids = (Object.keys(ENEMIES) as EnemyId[]).filter(isLazyFoe);
  return warmFoes(ids, () => undefined);
}

/** Whether every boss is warm (the lab's boot waits for it with every need). */
export const everyBossWarm = (): boolean => (Object.keys(ENEMIES) as EnemyId[]).filter(isLazyFoe).every(foeWarm);

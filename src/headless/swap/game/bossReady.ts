// A boss readied at its wave, for the fight with nothing drawn: the code of what the wave brings loaded (its boss, its
// twin, its guards and what they bring: `bossesOfWave`, as the game readies it), nothing to warm. Every boss's code at
// the first boss wave was 3.6 MB of compiled code a room kept, the Twins' simplifier's wasm among it in a forest room.
import { G } from '../../../state';
import { bossesOfWave, loadFoe } from '../../../entities/bosses';
import type * as Real from '../../../game/bossReady';
import { loadingBoss } from '../../bossLoads';

/** (nothing is sculpted where nothing is drawn) */
export const sculptNextBoss: typeof Real.sculptNextBoss = () => undefined;
export const readyNextBoss: typeof Real.readyNextBoss = (wave) =>
  loadingBoss(Promise.all(bossesOfWave(G.arena.biome, wave).map(loadFoe)).then(() => undefined));

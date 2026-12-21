// The bosses' code, each a chunk of its own (entities/bosses/<file>.ts: its model, its fx, its way of fighting, its
// sounds), loaded at its wave and no sooner (from the owner: "we should lazy load mobs too, if its not boss wave, why
// load the boss info"): game/bossReady.ts loads and warms one under the fight's loading bar as Continue leads into its
// wave. The plain foes are loaded with the game (entities/allFoes.ts) and warmed behind the lobby.
import { ENEMIES, FOE_FILE, type EnemyId } from '../data/enemies';
import { bossOfWave, type BiomeId } from '../data/biomes';

/** each boss's file, to load */
const CHUNKS = import.meta.glob('./bosses/*.ts');
/** what a boss's file may export: `ready`, what its models need made before one is built (the Twins' belt skull,
 *  simplified once its simplifier has loaded), waited for as it loads */
interface BossFile { ready?: Promise<unknown> }
const chunkOf = (id: EnemyId): string => `./bosses/${FOE_FILE[id]}.ts`;

/** the boss files loading (none once here: a fight's save can't hold a promise, server/patch/freeze.ts), and loaded */
const loading = new Map<string, Promise<void>>();
const loaded = new Set<string>();

/** Whether `id` is a boss loaded at its wave (its file in entities/bosses/). */
export const isLazyFoe = (id: EnemyId): boolean => chunkOf(id) in CHUNKS;

/** The foes wave `wave` of `biome` brings that are loaded at their wave: its boss, its twin, its guards and what they
 *  bring into their fight (`EnemyDef.broughtBy`: the Rootmother's seed pods). */
export function bossesOfWave(biome: BiomeId, wave: number): EnemyId[] {
  const boss = bossOfWave(biome, wave);
  if (!boss) return [];
  const bosses: EnemyId[] = [boss.id, ...(boss.twin ? [boss.twin] : []), ...(boss.guards ? [boss.guards.id] : [])];
  const brought = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => bosses.includes(ENEMIES[id].broughtBy as EnemyId));
  return [...bosses, ...brought].filter(isLazyFoe);
}

/** Whether `id`'s code is here: a plain foe always, a boss once its file has loaded. */
export const foeLoaded = (id: EnemyId): boolean => !isLazyFoe(id) || loaded.has(chunkOf(id));

/** `id`'s code loaded (at once for a plain foe). */
export function loadFoe(id: EnemyId): Promise<void> {
  if (foeLoaded(id)) return Promise.resolve();
  const chunk = chunkOf(id);
  let load = loading.get(chunk);
  if (!load) {
    load = CHUNKS[chunk]().then(async (file) => {
      await (file as BossFile).ready;
      loaded.add(chunk);
      loading.delete(chunk);
    });
    loading.set(chunk, load);
  }
  return load;
}

/** every boss that has a file of its own (the lab's boot loads them all, as it warms every need) */
export const lazyFoes = (ids: EnemyId[]): EnemyId[] => ids.filter(isLazyFoe);

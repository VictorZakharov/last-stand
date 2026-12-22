// A fight readied as the hero walks up to its portal (from the owner: "maybe we start loading when player approaches the
// portal", "but no lags in village from that pls"): its shaders asked for (compiled off the page), then its foes and its
// battleground built behind the village a piece a frame, in the room the village's frames leave (game/behind.ts), and
// the battleground handed to the engine. What's left as he enters is finished under the portal's bar, as all of it is
// where a fight is begun from afar (game/biomeReady.ts). `npm run stalls -- --scenario boot --cold-return --walk-in` times
// the walk's frames and what's left at the press.
import { G } from '../state';
import { BIOMES, type BiomeId } from '../data/biomes';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { isLazyFoe } from '../entities/bosses';
import { sculptCome, sculptReady } from '../entities/models/form/sculpts';
import { kindAhead } from '../entities/models/rigPool';
import { stumpPreloaded } from '../world/stump';
import { RUST } from '../engine';
import { buildLater, wantedSoon } from './behind';
import { biomeReady } from './biomeReady';
import { handBiomeOver, handSkillsOver } from './warmup';
import { approach } from './warm';

/** the waves whose foes are a battleground's first built (its roster grows with the waves) */
const FIRST_WAVES = 12;

/** the biomes begun, once each */
const begun = new Set<BiomeId>();

/** The fight's regular foes, biome `id`'s own first. */
function foesFor(id: BiomeId): EnemyId[] {
  const own = new Set(BIOMES[id].pool(FIRST_WAVES).map(([foe]) => foe));
  const all = (Object.keys(ENEMIES) as EnemyId[]).filter((foe) => !ENEMIES[foe].dummy && !isLazyFoe(foe));
  return [...all.filter((foe) => own.has(foe)), ...all.filter((foe) => !own.has(foe))];
}

/** Foe `id`'s kind built, once a worker has sculpted its pieces. */
function* foeSteps(id: EnemyId): Generator<void, void, undefined> {
  void sculptReady(id);
  while (!sculptCome(id)) yield;
  yield* kindAhead(id, ENEMIES[id].model);
}

/** All a fight in biome `id` is built of, a piece a step: its own foes, its ground, the other battleground's foes (every
 *  foe is readied before a fight begins). */
function* fightSteps(id: BiomeId, seed: number): Generator<void, void, undefined> {
  const foes = foesFor(id), own = BIOMES[id].pool(FIRST_WAVES).length;
  for (const foe of foes.slice(0, own)) yield* foeSteps(foe);
  performance.mark(`fight in the ${id}: its own foes built`);
  yield* G.arena.biomeAhead(id, seed);
  performance.mark(`fight in the ${id}: its ground built`);
  for (const foe of foes.slice(own)) yield* foeSteps(foe);
}

/** The hero is near (`PORTAL_NEAR`) biome `id`'s portal: its fight readied from now on, with the next run's `seed`. */
export function fightNear(id: BiomeId, seed: number): void {
  if (begun.has(id) || biomeReady(id)) return;
  begun.add(id);
  performance.mark(`fight in the ${id} near`);
  approach('fight');
  void stumpPreloaded().then(() => {
    const job = `the ${id}'s fight`;
    buildLater(job, fightSteps(id, seed), () => {
      performance.mark(`fight in the ${id} built ahead`);
      if (RUST.backend === 'webgpu') void handBiomeOver(id).then(handSkillsOver);
    });
    wantedSoon(job);
  });
}

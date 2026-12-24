// `lab aifights --bosses`: an AI hero alone against each boss, at the wave it first comes, with its guards or its twin
// and what it brings, in the gear a Versus run gives a hero of his level. Whether he fells it is a reading, never a
// problem: a boss is a party's fight.
import { aiHeroSpecs } from '../../../src/game/aiHeroes';
import { BIOME_IDS, bossOfWave } from '../../../src/data/biomes';
import { WAVES } from '../../../src/data/waves';
import { AI_LEVELS, type AiLevelId } from '../../../src/data/aiHeroes';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { bossesOfWave, loadFoe } from '../../../src/entities/bosses';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { mulberry } from '../../../src/util';
import type { BiomeId } from '../../../src/data/biomes';
import type { Item } from '../../../src/types';
import type { Round } from '../page/aiHeroFight';
import type { MortalStage } from './aiStand';

/** A boss's fight: where, and the wave that brings it. */
export interface BossWave { biome: BiomeId; wave: number }

/** how long he has at most (s), how far off it rises (m), and how far apart what rises together does (m) */
const BOUT = { seconds: 180, far: 14, apart: 3.5 };
const FRAME_SECONDS = 1 / 60;
/** the boss waves looked through for the first of each boss */
const LADDER = 8;

/** Every boss, at the wave it first comes. */
export function bossWaves(): (BossWave & { name: string })[] {
  return BIOME_IDS.flatMap((biome) => {
    const met = new Map<string, BossWave & { name: string }>();
    for (let rung = 1; rung <= LADDER; rung++) {
      const wave = rung * WAVES.bossEvery;
      const boss = bossOfWave(biome, wave);
      if (boss && !met.has(boss.id)) met.set(boss.id, { biome, wave, name: boss.short });
    }
    return [...met.values()];
  });
}

/** The gear a Versus run gives an AI hero of `classId` at `level` for `wave`. */
export function versusGear(classId: string, level: AiLevelId, wave: number, seed: number): Partial<Record<string, Item>> {
  Math.random = mulberry(seed);
  const spec = aiHeroSpecs(CLASS_IDS.length, wave, level, seed).find(({ cls }) => cls === classId);
  if (!spec) throw new Error(`no AI hero is a ${classId}`);
  return spec.eq;
}

/** What one bout made. */
export interface Bout {
  felled: boolean;
  fell: boolean;
  seconds: number;
  /** the share of its Health (its guards' or twin's with it) he took */
  taken: number;
  draughts: number;
}

export async function bout(stage: MortalStage, { biome, wave }: BossWave, level: AiLevelId, round: Round): Promise<Bout> {
  await Promise.all(bossesOfWave(biome, wave).map(loadFoe));
  stage.holdHealth(true);
  const hero = await stage.begin();
  const brain = new HeroBrain(hero, AI_LEVELS[level], mulberry(round.seed));
  let draughts = 0;
  hero.driveBy({
    keys: brain.keys,
    tell: (action) => {
      if (action.t === 'fire' && action.s === 'potion') draughts++;
    },
  });
  hero.energy = hero.stats.maxEnergy;
  stage.seed(round.seed);
  const boss = bossOfWave(biome, wave)!;
  const beside = boss.guards?.id ?? boss.twin;
  const count = boss.guards?.count ?? (boss.twin ? 1 : 0);
  const kinds = [boss.id, ...Array.from({ length: count }, () => beside!)];
  // (towards the arena's middle from him, turned a little each round)
  const way = Math.atan2(-hero.pos.x, -hero.pos.z) + (round.turn - 0.4) * 0.5;
  const foes = kinds.map((kind, index) => {
    const aside = (index % 2 ? 1 : -1) * Math.ceil(index / 2) * BOUT.apart;
    const x = hero.pos.x + Math.sin(way) * BOUT.far + Math.cos(way) * aside;
    const z = hero.pos.z + Math.cos(way) * BOUT.far - Math.sin(way) * aside;
    return stage.spawnFoe(kind, new Vec3(x, 0, z), wave);
  });
  await stage.until(() => foes.every((foe) => !foe.spawning), 600, `the ${boss.short} never rose`);
  stage.holdHealth(false);
  let seconds = 0;
  const over = (): boolean => !hero.active || foes.every((foe) => !foe.alive);
  while (seconds < BOUT.seconds && !over()) {
    await stage.step(1, () => brain.frame(FRAME_SECONDS), () => undefined);
    seconds += FRAME_SECONDS;
  }
  const whole = foes.reduce((sum, foe) => sum + foe.maxLife, 0);
  const left = foes.reduce((sum, foe) => sum + (foe.alive ? foe.life : 0), 0);
  const made = { felled: foes.every((foe) => !foe.alive), fell: !hero.active, seconds, taken: 1 - left / whole, draughts };
  brain.letAll();
  hero.bot = null;
  stage.holdHealth(true);
  return made;
}

/** A hero's bouts with one boss at one level as a line. */
export function boutsSaid(bouts: Bout[]): string {
  const mean = (part: (one: Bout) => number): number => bouts.reduce((sum, one) => sum + part(one), 0) / bouts.length;
  const felled = bouts.filter((one) => one.felled).length;
  const fell = bouts.filter((one) => one.fell).length;
  return `felled it ${felled} of ${bouts.length}, fell ${fell}; ${mean((one) => one.seconds).toFixed(0)} s, `
    + `took ${Math.round(mean((one) => one.taken) * 100)}% of its Health, ${mean((one) => one.draughts).toFixed(1)} draughts`;
}

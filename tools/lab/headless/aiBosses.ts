// `lab aifights --bosses`: an AI hero alone against each boss, at the wave it first comes, with its guards or its twin
// and what it brings, in the gear a Versus run gives a hero of his level. Whether he fells it is a reading, never a
// problem: a boss is a party's fight.
import { aiHeroSpecs } from '../../../src/game/aiHeroes';
import { BIOME_IDS, bossOfWave } from '../../../src/data/biomes';
import { WAVES } from '../../../src/data/waves';
import type { AiLevel, AiLevelId } from '../../../src/data/aiHeroes';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { bossesOfWave, loadFoe } from '../../../src/entities/bosses';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { setLogSink } from '../../../src/combat/damage';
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
export function versusGear(
  classId: string,
  level: AiLevelId,
  wave: number,
  seed: number
): Partial<Record<string, Item>> {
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
  /** the Health he took from any foe by the skill that took it, and what he lost by the foe and attack that took it */
  dealt: Record<string, number>;
  hurt: Record<string, number>;
  /** how far off the boss stood, on the middle of the bout's frames (m), and the most Health he has */
  far: number;
  most: number;
}

/** Run one AI hero against the boss for the chosen wave and biome. */
export async function bout(
  stage: MortalStage,
  { biome, wave }: BossWave,
  played: AiLevel,
  round: Round
): Promise<Bout> {
  await Promise.all(bossesOfWave(biome, wave).map(loadFoe));
  stage.holdHealth(true);
  const hero = await stage.begin();
  const brain = new HeroBrain(hero, played, mulberry(round.seed));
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
  const dealt: Record<string, number> = {};
  const hurt: Record<string, number> = {};
  setLogSink((hit) => {
    const [sums, by, amount] = hit.dealt ? [dealt, hit.skill?.impl ?? 'other', hit.amount]
      : [hurt, `${hit.by?.foe?.type ?? ''} ${hit.by?.attack ?? 'other'}`.trim(), hit.r.taken];
    sums[by] = (sums[by] ?? 0) + amount;
  });
  const ranges: number[] = [];
  let seconds = 0;
  const over = (): boolean => !hero.active || foes.every((foe) => !foe.alive);
  while (seconds < BOUT.seconds && !over()) {
    await stage.step(1, () => brain.frame(FRAME_SECONDS), () => undefined);
    seconds += FRAME_SECONDS;
    ranges.push(Math.hypot(foes[0].pos.x - hero.pos.x, foes[0].pos.z - hero.pos.z));
  }
  const whole = foes.reduce((sum, foe) => sum + foe.maxLife, 0);
  const left = foes.reduce((sum, foe) => sum + (foe.alive ? foe.life : 0), 0);
  setLogSink(null);
  const far = ranges.sort((a, b) => a - b)[Math.floor(ranges.length / 2)] ?? 0;
  const made: Bout = {
    felled: foes.every((foe) => !foe.alive),
    fell: !hero.active,
    seconds,
    taken: 1 - left / whole,
    draughts,
    dealt,
    hurt,
    far,
    most: hero.stats.maxLife,
  };
  brain.letAll();
  hero.bot = null;
  stage.holdHealth(true);
  return made;
}

/** A hero's bouts with one boss at one level as a line. */
export function boutsSaid(bouts: Bout[]): string {
  const mean = (part: (one: Bout) => number): number =>
    bouts.reduce((sum, one) => sum + part(one), 0) / bouts.length;
  const felled = bouts.filter(one => one.felled).length;
  const fell = bouts.filter(one => one.fell).length;
  return (
    `felled it ${felled} of ${bouts.length}, fell ${fell}; ${mean(one => one.seconds).toFixed(0)} s, ` +
    `took ${Math.round(mean(one => one.taken) * 100)}% of its Health, ${mean(one => one.draughts).toFixed(1)} draughts`
  );
}

/** What a hero dealt a second by each skill in his bouts, and lost by each foe's attack, the most first. */
export function boutsDetailed(bouts: Bout[]): string {
  const seconds = bouts.reduce((sum, one) => sum + one.seconds, 0) || 1;
  const eachSecond = (part: 'dealt' | 'hurt'): string => {
    const sums = new Map<string, number>();
    for (const one of bouts) {
      for (const [by, amount] of Object.entries(one[part])) sums.set(by, (sums.get(by) ?? 0) + amount);
    }
    const most = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 7);
    return most.map(([by, amount]) => `${by} ${(amount / seconds).toFixed(0)}`).join(', ');
  };
  const far = bouts.reduce((sum, one) => sum + one.far, 0) / bouts.length;
  const most = bouts.reduce((sum, one) => sum + one.most, 0) / bouts.length;
  return `dealt a second: ${eachSecond('dealt')}; lost a second of ${most.toFixed(0)}: ${eachSecond('hurt')}; `
    + `${far.toFixed(1)} m off`;
}

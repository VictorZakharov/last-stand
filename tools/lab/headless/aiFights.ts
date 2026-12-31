// `lab aifights`' fights in Node: the AI heroes' rounds (../page/aiHeroFight.ts) on the fight the Patch server runs
// (server/patch), nothing drawn, so a level's rounds take a second where the browser takes a minute. The heroes, their
// brains and their foes are the game's own; what differs from the page is what the server's build stands in for: a
// cast leaves a hero from his body's table (server/patch/heroBodies.ts), and a shot meets a foe's circle and height.
import { fightState, openFight, stepFight, beginWaves } from '../../../src/headless/fight.ts';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { spawnEnemy } from '../../../src/entities/spawner';
import { clearProjectiles } from '../../../src/combat/projectiles';
import { clearEffects } from '../../../src/fx/effects';
import { Player } from '../../../src/entities/player';
import { CLASSES } from '../../../src/data/classes/index';
import { AI_HERO, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import { isTwoHanded, makeItem } from '../../../src/loot/items';
import { mulberry } from '../../../src/util';
import type { BiomeId } from '../../../src/data/biomes';
import type { EnemyId } from '../../../src/data/enemies';
import { fight, ringKinds, roundsOf, type FightStage, type Fought } from '../page/aiHeroFight';
import { bout, versusGear, type BossWave, type Bout } from './aiBosses';
import { covered, type Covered } from './aiCover';
import { stand, type MortalStage, type Stood } from './aiStand';
import { meet, readsSet, warnsFor, type HabitJob, type Met } from './bossHabits';
import type { Enemy } from '../../../src/entities/enemy';
import type { Item } from '../../../src/types';

/** What one worker plays: a class at a level, and which rounds. */
export interface FightJob {
  hero: string;
  level: AiLevelId;
  /** the brain he plays with (the level's own by default): another level's, or some of its settings changed */
  brain?: Partial<AiLevel>;
  /** what every level shares, changed (`AI_HERO`'s numbers) */
  shared?: Record<string, unknown>;
  deal?: number;
  rounds?: number;
  /** his Health really lost: a stand (aiStand.ts) */
  mortal?: boolean;
  /** a foe held behind a prop instead, in this battleground (aiCover.ts) */
  cover?: BiomeId;
  /** the ring's foes in turn (its usual ones by default) */
  foes?: EnemyId[];
  /** a boss instead, his Health lost and in a Versus run's gear (aiBosses.ts) */
  boss?: BossWave;
  /** a boss met by a player's habit instead (bossHabits.ts), what it reads of him changed, its warning cut */
  habit?: HabitJob;
  reads?: Record<string, number>;
  warns?: number;
}

/** where the hero stands, as on the page (../page/aiHeroes.ts) */
const START: [number, number] = [-14, 12];
const ARENA_SEED = 5;
/** the seed the hero's starting gear is rolled from, the same at every level and round */
const GEAR_SEED = 11;
const STEP_SECONDS = 1 / 60;
/** the steps he stands before the ring rises, his body settled */
const SETTLE = 30;

/** The gear a new hero of the class starts with (`fresh` in src/loot/profile.ts). */
function starterGear(classId: string): Partial<Record<string, Item>> {
  const cls = CLASSES[classId];
  const offhand = cls.starterGear.some((gear) => gear.slot === 'offhand');
  const worn: Partial<Record<string, Item>> = {};
  Math.random = mulberry(GEAR_SEED);
  for (const gear of cls.starterGear) {
    let item = makeItem({ ...gear, cls, school: cls.schools?.roll[0] });
    for (let tries = 0; tries < 20 && offhand && isTwoHanded(item, cls); tries++) item = makeItem({ ...gear, cls });
    worn[gear.slot] = item;
  }
  return worn;
}

/** The fight in Node as the rounds' stage: a hero of `classId` built afresh for each. */
function nodeStage(classId: string, gear = () => starterGear(classId)): MortalStage {
  const game = fightState();
  const kept = new Set<Enemy>();
  let hero: Player | null = null;
  let held = true;
  /** The run held before its first wave, and his Health at its most (`holdTheWave` and `keepHeroUp` in page/lab.ts),
   *  but in a stand. */
  const hold = (): void => {
    const run = game.run!;
    run.queue = [];
    run.phase = 'countdown';
    run.timer = Infinity;
    if (hero && held) hero.life = hero.stats.maxLife;
  };
  const step: FightStage['step'] = async (count, before, after) => {
    for (let frame = 0; frame < count; frame++) {
      hold();
      stepFight(STEP_SECONDS, (seconds) => {
        before();
        hero!.update(seconds, true);
      });
      after();
    }
  };
  const nothing = (): void => undefined;
  return {
    begin: async () => {
      clearProjectiles();
      clearEffects();
      for (const foe of game.enemies.splice(0)) foe.dispose();
      kept.clear();
      hero?.dispose();
      hero = new Player(classId, gear(), false);
      hero.slot = 0;
      game.players = [hero];
      hero.reset();
      hero.show(true);
      hero.place(new Vec3(START[0], 0, START[1]), 0);
      await step(SETTLE, nothing, nothing);
      return hero;
    },
    spawnFoe: (kind, at, wave, id) => spawnEnemy(kind, at, { wave, id }),
    step,
    until: async (done, limit, what) => {
      for (let frame = 0; frame < limit; frame++) {
        await step(1, nothing, nothing);
        if (done()) return;
      }
      throw new Error(`${what} (not within ${limit} steps)`);
    },
    seed: (seed) => {
      Math.random = mulberry(seed);
    },
    holdHealth: (on) => {
      held = on;
    },
  };
}

// (the command line reads the fights by the page's own rules: it can import the built file alone)
export { AI_HERO, AI_LEVEL_ORDER, AI_LEVELS } from '../../../src/data/aiHeroes';
export { bossWaves, boutsDetailed, boutsSaid } from './aiBosses';
export { coveredRead } from './aiCover';
export { standsRead, TO_THE_DEATH } from './aiStand';
export { copyMissed, habitBosses, HABITS } from './bossHabits';
export {
  evenOf, gainOf, gainSaid, lineOf, partsBetween, problemsOf, rankOf, together, tradeOf,
} from '../page/aiHeroRank';

/** what every level shares, as the game has it: put back before each job's changes */
const SHARED = { ...AI_HERO };
let opened = false;

/** A job's rounds played, one after another: ranked fights, or stands where it's `mortal`. */
export async function playJob(job: FightJob): Promise<Fought[] | Stood[] | Bout[] | Met[] | Covered[]> {
  const { hero, level, brain, shared, deal, rounds, mortal, boss, foes, habit, cover } = job;
  if (!opened) openFight(habit?.biome ?? boss?.biome ?? cover ?? 'crypt', ARENA_SEED, []);
  if (!opened) beginWaves(boss?.wave ?? 1);
  opened = true;
  Object.assign(AI_HERO, SHARED, shared);
  ringKinds(foes);
  if (habit) {
    readsSet(job.reads ?? {});
    if (job.warns) warnsFor(habit.boss, job.warns);
    return [await meet(nodeStage(hero), () => fightState().time, habit)];
  }
  if (boss) {
    // (each bout in gear rolled anew: one roll's luck told of that roll)
    let gearSeed = 0;
    const geared = nodeStage(hero, () => versusGear(hero, level, boss.wave, gearSeed));
    const bouts: Bout[] = [];
    for (const round of roundsOf(deal, rounds)) {
      gearSeed = round.seed;
      bouts.push(await bout(geared, boss, { ...AI_LEVELS[level], ...brain }, round));
    }
    return bouts;
  }
  const stage = nodeStage(hero);
  const played: AiLevel = { ...AI_LEVELS[level], ...brain };
  if (cover) {
    const stands: Covered[] = [];
    for (const [index, round] of roundsOf(deal, rounds).entries()) {
      stands.push(await covered(stage, level, played, round, index + (deal ?? 0) * roundsOf().length));
    }
    return stands;
  }
  if (mortal) {
    const stands: Stood[] = [];
    for (const round of roundsOf(deal, rounds)) stands.push(await stand(stage, START, level, played, round));
    return stands;
  }
  const fights: Fought[] = [];
  for (const round of roundsOf(deal, rounds)) {
    fights.push(await fight(stage, START, level, played, round, null));
  }
  return fights;
}

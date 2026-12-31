// One of `lab aiheroes`' and `lab aifights`' fights: an AI hero (src/entities/heroBrain.ts) driven by his brain
// alone against a ring of foes risen round him, his Health held, on whatever steps the game (`FightStage`): the
// lab's page, or the fight with nothing drawn in Node (../headless/aiFights.ts).
import { Vec3 } from './sceneApi.ts';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { Player, PlayerAction } from '../../../src/entities/player';
import type { AiLevel, AiLevelId } from '../../../src/data/aiHeroes';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { mulberry } from '../../../src/util';
import { countHits, type StruckBySkill } from './aiHeroHits';

/** What steps a fight: the lab's page, or the game's fight in Node. */
export interface FightStage {
  /** the hero set up afresh, his Health held from now on */
  begin: () => Promise<Player>;
  spawnFoe: (kind: EnemyId, at: Vec3, wave: number, id?: number) => Enemy;
  /** `count` frames: `before` ahead of each, `after` once it's done */
  step: (count: number, before: () => void, after: () => void) => Promise<unknown>;
  until: (done: () => boolean, limit: number, what: string) => Promise<unknown>;
  /** the game's random numbers started again */
  seed: (seed: number) => void;
}

/** What writes a fight down frame by frame, where it's asked for (fightTape.ts). */
export interface FightWriter {
  begin: () => void;
  risen: () => void;
  frame: (hero: Player, foes: Enemy[]) => void;
}

/** the ring round him: how many foes, how far off, as strong as which wave */
const RING = { foes: 8, far: 12, wave: 30 } as const;
/** the ring's foes in turn: husks that walk in, voidlings small and quick, which test the aim */
const KINDS: readonly EnemyId[] = ['husk', 'imp'];
let kinds = KINDS;

/** The ring made of `given` in turn from here on (its usual foes where none are given). */
export function ringKinds(given: readonly EnemyId[] = KINDS): void {
  kinds = given;
}

/** the fight's length (frames at 60 a second: 20 s) */
export const FIGHT_FRAMES = 1200;
const FRAME_SECONDS = 1 / 60;
/** One round: its brain's random numbers and how far its ring is turned (rad). */
export interface Round { seed: number; turn: number }
/** the rounds each level plays, the same for every level. One fight of 20 s was noise: a small change to the brain
 *  reordered the levels from run to run, and the same brain at four levels read 12% apart; the levels are ranked on
 *  the rounds' totals. Three rounds were still a coin's toss between two levels near each other. */
const ROUNDS: readonly Round[] = [1337, 7, 4242, 91, 2718, 555, 8080, 163]
  .map((seed, index) => ({ seed, turn: (index / RING.foes) * (Math.PI / 4) }));
/** how far a deal's seeds stand from the one before's, past the widest gap between two of `ROUNDS`' */
const DEAL_APART = 10007;
/** The first `count` rounds of `deal` (all of them where none is given). A level tuned on `ROUNDS` and ranked on
 *  them may only have learnt those eight: another deal says whether the order holds. */
export const roundsOf = (deal = 0, count?: number): readonly Round[] =>
  ROUNDS.slice(0, count).map(({ seed, turn }) => ({ seed: seed + deal * DEAL_APART, turn: turn + deal }));
/** The rounds of `deals` deals, `deal` the first of them, each its first `count`. */
export const roundsOfDeals = (deals = 1, deal = 0, count?: number): readonly Round[] =>
  Array.from({ length: deals }, (_, index) => roundsOf(deal + index, count)).flat();
/** The rounds that tell two levels near each other apart: three deals' (`rankOf` in aiHeroRank.ts). */
export const TELLING_ROUNDS = ROUNDS.length * 3;

/** The time one thing took of a fight, what the foes lost in it (a shot's as it lands) and the Health he lost. */
export interface Spent { seconds: number; dealt: number; hurt: number }

/** What one level's fight made. */
export interface Fought {
  level: AiLevelId;
  dealt: number;
  /** the foes he fought, and those he felled */
  faced: number;
  felled: number;
  blows: number;
  /** the Health the blows took, after his block and his ward */
  hurt: number;
  /** the casts by skill */
  casts: Map<string, number>;
  /** what he was doing as he fought (a skill by its name, or nothing cast): for how long (s), and what it cost him */
  doing: Map<string, Spent>;
  /** shots loosed (a drawn shot's, each as far as it was drawn) */
  shots: number[];
  /** what his skills struck, and how many hits met a head */
  struck: StruckBySkill;
  walked: number;
}

/** A ring of foes: how many, how far off, as strong as which wave. */
export interface Ring { foes: number; far: number; wave: number }

/** The ring of foes round (`x`, `z`), turned by `by`, as strong as `ring.wave`, risen, each frame of it taped. */
export async function ringOfFoes(
  stage: FightStage,
  hero: Player,
  [x, z]: [number, number],
  by: number,
  tape: FightWriter | null,
  ring: Ring = RING,
): Promise<Enemy[]> {
  const foes: Enemy[] = [];
  for (let index = 0; index < ring.foes; index++) {
    const turn = by + (index / ring.foes) * Math.PI * 2;
    const at = new Vec3(x + Math.sin(turn) * ring.far, 0, z + Math.cos(turn) * ring.far);
    // Bull Rush varies each throw by the foe's id. The ring is the whole wave.
    // Counting up across fights gave each level a different throw on the same seed.
    foes.push(stage.spawnFoe(kinds[index % kinds.length], at, ring.wave, index + 1));
  }
  await stage.until(() => {
    tape?.frame(hero, foes);
    return foes.every((foe) => !foe.spawning);
  }, 240, 'the ring never rose');
  tape?.risen();
  return foes;
}

/** The life the foes lost (a felled foe's whole). */
const lifeLost = (foes: Enemy[]): number =>
  foes.reduce((sum, foe) => sum + (foe.alive ? foe.maxLife - foe.life : foe.maxLife), 0);

/** Every blow that reaches the hero counted, and the Health it took, until `stop`. */
function countBlows(hero: Player): { count: () => number; hurt: () => number; stop: () => void } {
  const taken = hero.takeDamage;
  let blows = 0;
  let hurt = 0;
  hero.takeDamage = (...args) => {
    blows++;
    const result = taken.apply(hero, args);
    hurt += result?.taken ?? 0;
    return result;
  };
  return {
    count: () => blows,
    hurt: () => hurt,
    stop: () => {
      delete (hero as { takeDamage?: unknown }).takeDamage;
    },
  };
}

/** What he does now: the skill he holds or casts, a dash, else nothing cast. */
const doingNow = (hero: Player): string =>
  (hero.channel ?? hero.casting)?.skill.def.impl ?? (hero.dash ? 'a dash' : 'free');

/** One level's fight in a round: the hero set up afresh, driven by a brain of `brainLevel`, against a fresh ring. */
export async function fight(
  stage: FightStage,
  at: [number, number],
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
  tape: FightWriter | null,
): Promise<Fought> {
  const hero = await stage.begin();
  const brain = new HeroBrain(hero, brainLevel, mulberry(round.seed));
  const casts = new Map<string, number>();
  const shots: number[] = [];
  const begun = new Set<string>();
  const count = (skill: string): void => void casts.set(skill, (casts.get(skill) ?? 0) + 1);
  const tell = (action: PlayerAction): void => {
    if (action.t === 'cast' || action.t === 'chs') {
      begun.add(action.s);
      count(action.s);
    }
    if (action.t !== 'fire') return;
    shots.push(action.k ?? 1);
    // (a skill of no cast time is told as it fires alone: a charge and a blink went uncounted)
    if (!begun.has(action.s)) count(action.s);
  };
  hero.driveBy({ keys: brain.keys, tell });
  hero.energy = hero.stats.maxEnergy;
  tape?.begin();
  const foes = await ringOfFoes(stage, hero, at, round.turn, tape);
  // (the game's random numbers started again from the round's seed, so a level's fight is the same whatever ran before)
  stage.seed(round.seed);
  const from = hero.pos.clone();
  let walked = 0;
  const doing = new Map<string, Spent>();
  let hurtBefore = 0;
  let dealtBefore = 0;
  const blows = countBlows(hero);
  const landed = countHits();
  try {
    await stage.step(FIGHT_FRAMES, () => brain.frame(FRAME_SECONDS), () => {
      walked = Math.max(walked, Math.hypot(hero.pos.x - from.x, hero.pos.z - from.z));
      const now = doingNow(hero);
      const spent = doing.get(now) ?? { seconds: 0, dealt: 0, hurt: 0 };
      const dealtNow = lifeLost(foes);
      spent.seconds += FRAME_SECONDS;
      spent.dealt += dealtNow - dealtBefore;
      spent.hurt += blows.hurt() - hurtBefore;
      dealtBefore = dealtNow;
      hurtBefore = blows.hurt();
      doing.set(now, spent);
      tape?.frame(hero, foes);
    });
  } finally {
    blows.stop();
    landed.stop();
    brain.letAll();
    hero.bot = null;
  }
  const felled = foes.filter((foe) => !foe.alive).length;
  const dealt = lifeLost(foes);
  const faced = foes.length;
  const [taken, hurt] = [blows.count(), blows.hurt()];
  return { level, dealt, faced, felled, blows: taken, hurt, casts, doing, shots, struck: landed.hits, walked };
}


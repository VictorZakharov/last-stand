// `lab aiheroes`: a Versus room's AI heroes (src/entities/heroBrain.ts, `AI_LEVELS` in src/data/aiHeroes.ts) played
// at each level against the same foes on the same clock: the hero driven by his brain alone (`Player.driveBy`), a
// ring of husks risen round him, his Health held, the fight stepped `FIGHT_FRAMES`. Each level's line says what he
// dealt, the foes he felled, the blows he took and the Health they took (after his block and his ward: counted as
// blows alone, a guard bought nothing) and the casts he made. The levels must rank as their names do by how
// well each trades (`tradeOf`: what he dealt less the Health he lost, the exchange's balance): a bow's damage is capped by how fast it shoots,
// so a level that plays better keeps his life rather than dealing more, Easy standing among the foes and Expert
// kiting them. A level must still deal `DEALS_OF_EASY` of what Easy deals (keeping away alone is no play), and a
// hero that dealt or cast nothing is a problem. Gear is the hero's as
// the set-up rolls him, the same at every level: the level's own gear (`AiLevel.gear`, game/aiHeroes.ts) is left
// out, so the reading is the brain's play alone.
// `--canary` plays every level with Medium's brain: the ranking must fail.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { PlayerAction } from '../../../src/entities/player';
import { AI_LEVEL_ORDER, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { mulberry } from '../../../src/util';

/** What the command asks of the page. */
export interface AiHeroesOptions {
  fixture: Fixture;
  /** the levels played, in order (every one by default) */
  levels: AiLevelId[];
  /** every level played with Medium's brain, which the ranking must catch */
  canary: boolean;
}

/** where the hero stands, clear of the dais and the props (the crowd's own start, page/crowdDrag.ts) */
const START: [number, number] = [-14, 12];
/** the ring round him: its foes in turn (husks that walk in, voidlings small and quick, which test the aim), how
 *  many, how far off, as strong as which wave */
const RING = { kinds: ['husk', 'imp'] as EnemyId[], foes: 8, far: 12, wave: 30 } as const;
/** the fight's length (frames at 60 a second: 20 s) */
const FIGHT_FRAMES = 1200;
const FRAME_SECONDS = 1 / 60;
/** the rounds each level plays, the same for every level: its brain's random numbers and how far its ring is turned
 *  (rad). One fight of 20 s was noise: a small change to the brain reordered the levels from run to run, and the same
 *  brain at four levels read 12% apart; the levels are ranked on the rounds' totals. */
const ROUNDS = [
  { seed: 1337, turn: 0 },
  { seed: 7, turn: Math.PI / 8 },
  { seed: 4242, turn: Math.PI / 4 },
] as const;

/** One round of `ROUNDS`. */
type Round = (typeof ROUNDS)[number];
/** each level's trade must pass the one under it by at least this share of what that one dealt (a ratio of dealt to
 *  lost was tried first: it ranks a hero who keeps away and deals little over one who wins the exchange) */
const RANK_MARGIN = 0.03;
/** Expert may trade as Hard does, within this share of what Hard dealt: its edge over Hard is its aim and how quickly
 *  it reacts, which a warrior's crowd at arm's length hardly tests (it read 3% under Hard there, and 1% over in
 *  another run, the spread between runs) */
const TOP_TIE = 0.05;
/** the least share of Easy's damage a level above it must deal */
const DEALS_OF_EASY = 0.6;

/** What one level's fight made. */
interface Fought {
  level: AiLevelId;
  dealt: number;
  felled: number;
  blows: number;
  /** the Health the blows took, after his block and his ward */
  hurt: number;
  /** the casts by skill */
  casts: Map<string, number>;
  /** shots loosed (a drawn shot's, each as far as it was drawn) */
  shots: number[];
  walked: number;
}

/** The ring of foes round (`x`, `z`), turned by `by`, as strong as `RING.wave`, risen. */
async function ringOfFoes(lab: Lab, x: number, z: number, by: number): Promise<Enemy[]> {
  const foes: Enemy[] = [];
  for (let index = 0; index < RING.foes; index++) {
    const turn = by + (index / RING.foes) * Math.PI * 2;
    const at = new Vec3(x + Math.sin(turn) * RING.far, 0, z + Math.cos(turn) * RING.far);
    foes.push(lab.spawnFoe(RING.kinds[index % RING.kinds.length], at, { wave: RING.wave }));
  }
  await lab.until(() => foes.every((foe) => !foe.spawning), 240, 'the ring never rose');
  return foes;
}

/** The life the foes lost (a felled foe's whole). */
const lifeLost = (foes: Enemy[]): number =>
  foes.reduce((sum, foe) => sum + (foe.alive ? foe.maxLife - foe.life : foe.maxLife), 0);

/** Every blow that reaches the hero counted, and the Health it took, until `stop`. */
function countBlows(lab: Lab): { count: () => number; hurt: () => number; stop: () => void } {
  const hero = lab.player;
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

/** One level's fight in a round: the hero set up afresh, driven by a brain of `brainLevel`, against a fresh ring. */
async function fight(
  lab: Lab,
  options: AiHeroesOptions,
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
): Promise<Fought> {
  const [x, z] = options.fixture.at ?? START;
  await lab.setup({ ...options.fixture, at: [x, z] });
  const hero = lab.player;
  const brain = new HeroBrain(hero, brainLevel, mulberry(round.seed));
  const casts = new Map<string, number>();
  const shots: number[] = [];
  const tell = (action: PlayerAction): void => {
    if (action.t === 'cast' || action.t === 'chs') casts.set(action.s, (casts.get(action.s) ?? 0) + 1);
    if (action.t === 'fire') shots.push(action.k ?? 1);
  };
  hero.driveBy({ keys: brain.keys, tell });
  hero.energy = hero.stats.maxEnergy;
  const foes = await ringOfFoes(lab, x, z, round.turn);
  // (the page's random numbers started again from the round's seed, so a level's fight is the same whatever ran before)
  window.__labSeed(round.seed);
  const from = hero.pos.clone();
  let walked = 0;
  const blows = countBlows(lab);
  try {
    await lab.step(FIGHT_FRAMES, () => {
      brain.frame(FRAME_SECONDS);
      return {};
    }, () => {
      walked = Math.max(walked, Math.hypot(hero.pos.x - from.x, hero.pos.z - from.z));
    });
  } finally {
    blows.stop();
    brain.letAll();
    hero.bot = null;
  }
  const felled = foes.filter((foe) => !foe.alive).length;
  return { level, dealt: lifeLost(foes), felled, blows: blows.count(), hurt: blows.hurt(), casts, shots, walked };
}

/** A level's rounds as one: their numbers added, the casts by skill and the shots joined, the farthest walk kept. */
function together(rounds: Fought[]): Fought {
  const casts = new Map<string, number>();
  for (const round of rounds) {
    for (const [skill, count] of round.casts) casts.set(skill, (casts.get(skill) ?? 0) + count);
  }
  const sum = (part: (fought: Fought) => number): number => rounds.reduce((total, round) => total + part(round), 0);
  return {
    level: rounds[0].level,
    dealt: sum((round) => round.dealt),
    felled: sum((round) => round.felled),
    blows: sum((round) => round.blows),
    hurt: sum((round) => round.hurt),
    casts,
    shots: rounds.flatMap((round) => round.shots),
    walked: Math.max(...rounds.map((round) => round.walked)),
  };
}

/** How well a level traded: what he dealt less the Health he lost. */
const tradeOf = (fought: Fought): number => fought.dealt - fought.hurt;

/** The casts by skill, the most first. */
const castsSaid = (casts: Map<string, number>): string =>
  [...casts].sort((a, b) => b[1] - a[1]).map(([skill, count]) => `${skill} ${count}`).join(' ') || 'none';

/** The shots loosed and how far drawn on the mean. */
const shotsSaid = (shots: number[]): string => {
  const mean = shots.reduce((sum, drawn) => sum + drawn, 0) / Math.max(1, shots.length);
  return `${shots.length} shots at ${mean.toFixed(2)} drawn`;
};

const lineOf = (fought: Fought): string => `${AI_LEVELS[fought.level].label}: dealt ${Math.round(fought.dealt)}, `
  + `felled ${fought.felled} of ${RING.foes * ROUNDS.length}, ${fought.blows} blows taken (${Math.round(fought.hurt)} Health), casts ${castsSaid(fought.casts)}, ${shotsSaid(fought.shots)}, `
  + `walked up to ${fought.walked.toFixed(1)} m, traded ${Math.round(tradeOf(fought))}`;

/** What's wrong with the levels' fights: a hero who did nothing, or levels out of their order. */
function problemsOf(fights: Fought[]): string[] {
  const problems: string[] = [];
  for (const fought of fights) {
    const name = AI_LEVELS[fought.level].label;
    if (fought.dealt <= 0) problems.push(`${name}: the AI hero dealt nothing in ${FIGHT_FRAMES / 60} s`);
    if (fought.casts.size === 0) problems.push(`${name}: the AI hero cast nothing`);
  }
  const ranked = [...fights].sort((a, b) => AI_LEVEL_ORDER.indexOf(a.level) - AI_LEVEL_ORDER.indexOf(b.level));
  for (let index = 1; index < ranked.length; index++) {
    const lower = ranked[index - 1];
    const higher = ranked[index];
    const margin = higher.level === 'expert' ? -TOP_TIE : RANK_MARGIN;
    if (tradeOf(higher) >= tradeOf(lower) + lower.dealt * margin) continue;
    const said = `${Math.round(tradeOf(higher))} against ${Math.round(tradeOf(lower))}`;
    problems.push(`${AI_LEVELS[higher.level].label} traded no better than ${AI_LEVELS[lower.level].label} (${said})`);
  }
  const easy = ranked.find((fought) => fought.level === 'easy');
  for (const fought of ranked) {
    if (!easy || fought === easy || fought.dealt >= easy.dealt * DEALS_OF_EASY) continue;
    const said = `${Math.round(fought.dealt)} against Easy's ${Math.round(easy.dealt)}`;
    problems.push(`${AI_LEVELS[fought.level].label} kept away and dealt little (${said})`);
  }
  return problems;
}

/** Plays each level asked for and ranks them. */
export async function aiHeroes(lab: Lab, options: AiHeroesOptions): Promise<Report> {
  const levels = options.levels.length ? options.levels : [...AI_LEVEL_ORDER];
  const rounds = new Map<AiLevelId, Fought[]>(levels.map((level) => [level, []]));
  // (round by round, every level in each: a level's rounds spread over the run, not one after another)
  for (const round of ROUNDS) {
    for (const level of levels) {
      const brainLevel = options.canary ? AI_LEVELS.medium : AI_LEVELS[level];
      rounds.get(level)!.push(await fight(lab, options, level, brainLevel, round));
    }
  }
  const fights = levels.map((level) => together(rounds.get(level)!));
  const lines = fights.map(lineOf);
  const problems = problemsOf(fights);
  if (!options.canary) return { text: lines.join('\n'), problems };
  if (!problems.length) return { text: lines.join('\n'), problems: ['canary: the levels ranked with one brain'] };
  return { text: [...lines, `canary caught: ${problems[0]}`].join('\n'), problems: [] };
}

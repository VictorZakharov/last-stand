// `lab aiheroes`: a Versus room's AI heroes (src/entities/heroBrain.ts, `AI_LEVELS` in src/data/aiHeroes.ts) played
// at each level against the same foes on the same clock: the hero driven by his brain alone (`Player.driveBy`), a
// ring of husks risen round him, his Health held, the fight stepped `FIGHT_FRAMES`. Each level's line says what he
// dealt, the foes he felled, the blows he took and the Health they took (after his block and his ward: counted as
// blows alone, a guard bought nothing) and the casts he made. The levels must rank as their names do by how well
// each trades (`tradeOf`: what he dealt less the Health he lost, the exchange's balance): a bow's damage is capped by
// how fast it shoots, so a level that plays better keeps his life rather than dealing more, Easy standing among the
// foes and Expert kiting them. A level must still deal `DEALS_OF_EASY` of what Easy deals (keeping away alone is no
// play), and a hero that dealt or cast nothing is a problem. Gear is the hero's as the set-up rolls him, the same at
// every level: the level's own gear (`AiLevel.gear`, game/aiHeroes.ts) is left out, so the reading is the brain's
// play alone.
// `--canary` plays every level with Medium's brain: the ranking must fail.
// `--twice` plays every fight again, the last first, so each comes after another than it did before: the two playings
// are held to each other frame by frame (`fightTape.ts`, node/fightTapes.mjs). Played again at once, a fight that
// took something from the one before it took the same again. Its canary draws one random number more in the second.
import { Vec3 } from './sceneApi.ts';
import type { Fixture, Lab, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import type { EnemyId } from '../../../src/data/enemies';
import type { Player, PlayerAction } from '../../../src/entities/player';
import { AI_LEVEL_ORDER, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import { HeroBrain } from '../../../src/entities/heroBrain';
import { mulberry } from '../../../src/util';
import { TapeKeeper, type FightTape } from './fightTape';
import { undrawn } from './unposed';

/** What the command asks of the page. */
export interface AiHeroesOptions {
  fixture: Fixture;
  /** the levels played, in order (every one by default) */
  levels: AiLevelId[];
  /** every level played with Medium's brain, which the ranking must catch */
  canary: boolean;
  /** each fight's frames handed back to be written down (`FightTape`) */
  tape?: boolean;
  /** every fight played again after another than before, both playings' frames handed back */
  twice?: boolean;
  /** how many of `ROUNDS` each level plays (every one by default) */
  rounds?: number;
  /** other rounds than `ROUNDS`, as many: each deal's seeds and turns its own (0, `ROUNDS` themselves) */
  deal?: number;
}

/** where the hero stands, clear of the dais and the props (the crowd's own start, page/crowdDrag.ts) */
const START: [number, number] = [-14, 12];
/** the ring round him: its foes in turn (husks that walk in, voidlings small and quick, which test the aim), how
 *  many, how far off, as strong as which wave */
const RING = { kinds: ['husk', 'imp'] as EnemyId[], foes: 8, far: 12, wave: 30 } as const;
/** the fight's length (frames at 60 a second: 20 s) */
const FIGHT_FRAMES = 1200;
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
/** The rounds a run plays: every one, or its first `--rounds`, of the deal asked for. A level tuned on `ROUNDS` and
 *  ranked on them may only have learnt those eight: another deal says whether the order holds. */
export function roundsFor(options: AiHeroesOptions): readonly Round[] {
  const deal = options.deal ?? 0;
  return ROUNDS.slice(0, options.rounds)
    .map(({ seed, turn }) => ({ seed: seed + deal * DEAL_APART, turn: turn + deal }));
}
/** each level's trade must pass the one under it by more than this many of the mean gain's own spreads, round against
 *  the same round (a share of the damage was tried first, 3%: the mean of eight rounds wanders by more than that, so
 *  two levels a coin's toss apart passed or failed as any change to the brain fell) */
const TOLD_APART = 1;
/** Expert may trade as Hard does, down to this many spreads under it: its edge over Hard is its aim and how quickly it
 *  reacts, which a crowd at arm's length or a bolt that seeks hardly tests. Two levels alike come out a spread apart
 *  one time in six, two spreads one in forty; the faults this check found stood 2.6 to 4.5 under */
const TOP_TIE = 2;
/** the frame of a fight the canary of `--twice` draws a number more in */
const CANARY_DRAW = 300;
/** the least share of Easy's damage a level above it must deal */
const DEALS_OF_EASY = 0.6;

/** The time one thing took of a fight, what the foes lost in it (a shot's as it lands) and the Health he lost. */
interface Spent { seconds: number; dealt: number; hurt: number }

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
  walked: number;
}

/** The ring of foes round (`x`, `z`), turned by `by`, as strong as `RING.wave`, risen, each frame of it taped. */
async function ringOfFoes(lab: Lab, x: number, z: number, by: number, tape: TapeKeeper | null): Promise<Enemy[]> {
  const foes: Enemy[] = [];
  for (let index = 0; index < RING.foes; index++) {
    const turn = by + (index / RING.foes) * Math.PI * 2;
    const at = new Vec3(x + Math.sin(turn) * RING.far, 0, z + Math.cos(turn) * RING.far);
    foes.push(lab.spawnFoe(RING.kinds[index % RING.kinds.length], at, { wave: RING.wave }));
  }
  await lab.until(() => {
    tape?.frame(lab.player, foes);
    return foes.every((foe) => !foe.spawning);
  }, 240, 'the ring never rose');
  tape?.risen();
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

/** What he does now: the skill he holds or casts, a dash, else nothing cast. */
const doingNow = (hero: Player): string =>
  (hero.channel ?? hero.casting)?.skill.def.impl ?? (hero.dash ? 'a dash' : 'free');

/** One level's fight in a round: the hero set up afresh, driven by a brain of `brainLevel`, against a fresh ring. */
export async function fight(
  lab: Lab,
  options: AiHeroesOptions,
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
  tape: TapeKeeper | null,
): Promise<Fought> {
  const [x, z] = options.fixture.at ?? START;
  await lab.setup({ ...options.fixture, at: [x, z] });
  const hero = lab.player;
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
  const foes = await ringOfFoes(lab, x, z, round.turn, tape);
  // (the page's random numbers started again from the round's seed, so a level's fight is the same whatever ran before)
  window.__labSeed(round.seed);
  const from = hero.pos.clone();
  let walked = 0;
  const doing = new Map<string, Spent>();
  let hurtBefore = 0;
  let dealtBefore = 0;
  const blows = countBlows(lab);
  try {
    await lab.step(FIGHT_FRAMES, () => {
      brain.frame(FRAME_SECONDS);
      return {};
    }, () => {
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
    brain.letAll();
    hero.bot = null;
  }
  const felled = foes.filter((foe) => !foe.alive).length;
  const dealt = lifeLost(foes);
  const faced = foes.length;
  return { level, dealt, faced, felled, blows: blows.count(), hurt: blows.hurt(), casts, doing, shots, walked };
}

/** A level's rounds as one: their numbers added, the casts by skill and the shots joined, the farthest walk kept. */
export function together(rounds: Fought[]): Fought {
  const casts = new Map<string, number>();
  const doing = new Map<string, Spent>();
  for (const round of rounds) {
    for (const [skill, count] of round.casts) casts.set(skill, (casts.get(skill) ?? 0) + count);
    for (const [name, spent] of round.doing) {
      const whole = doing.get(name) ?? { seconds: 0, dealt: 0, hurt: 0 };
      doing.set(name, {
        seconds: whole.seconds + spent.seconds,
        dealt: whole.dealt + spent.dealt,
        hurt: whole.hurt + spent.hurt,
      });
    }
  }
  const sum = (part: (fought: Fought) => number): number => rounds.reduce((total, round) => total + part(round), 0);
  return {
    level: rounds[0].level,
    dealt: sum((round) => round.dealt),
    faced: sum((round) => round.faced),
    felled: sum((round) => round.felled),
    blows: sum((round) => round.blows),
    hurt: sum((round) => round.hurt),
    casts,
    doing,
    shots: rounds.flatMap((round) => round.shots),
    walked: Math.max(...rounds.map((round) => round.walked)),
  };
}

/** How well a level traded: what he dealt less the Health he lost. */
export const tradeOf = (fought: Fought): number => fought.dealt - fought.hurt;

/** The casts by skill, the most first. */
export const castsSaid = (casts: Map<string, number>): string =>
  [...casts].sort((a, b) => b[1] - a[1]).map(([skill, count]) => `${skill} ${count}`).join(' ') || 'none';

/** What he was doing, the longest first: its seconds, and the Health lost a second of it. */
export const doingSaid = (doing: Map<string, Spent>): string =>
  [...doing].sort((a, b) => b[1].seconds - a[1].seconds)
    .map(([name, { seconds, dealt, hurt }]) =>
      `${name} ${Math.round(seconds)} s (${Math.round(dealt / seconds)} less ${Math.round(hurt / seconds)})`)
    .join(', ');

/** The mean of what each round's trade gained on the first's, and that mean's spread (its standard error). */
export function gainOf(first: number[], other: number[]): { mean: number; spread: number } {
  const gains = other.map((trade, round) => trade - first[round]);
  const mean = gains.reduce((sum, gain) => sum + gain, 0) / gains.length;
  const square = gains.reduce((sum, gain) => sum + (gain - mean) ** 2, 0);
  return { mean, spread: Math.sqrt(square / Math.max(1, gains.length - 1) / gains.length) };
}

/** A gain as a report says it. */
export const gainSaid = ({ mean, spread }: { mean: number; spread: number }): string =>
  `${mean >= 0 ? '+' : ''}${Math.round(mean)} a round (± ${Math.round(spread)})`;

/** The shots loosed and how far drawn on the mean. */
const shotsSaid = (shots: number[]): string => {
  const mean = shots.reduce((sum, drawn) => sum + drawn, 0) / Math.max(1, shots.length);
  return `${shots.length} shots at ${mean.toFixed(2)} drawn`;
};

const lineOf = (fought: Fought): string => `${AI_LEVELS[fought.level].label}: dealt ${Math.round(fought.dealt)}, `
  + `felled ${fought.felled} of ${fought.faced}, ${fought.blows} blows taken (${Math.round(fought.hurt)} Health), `
  + `casts ${castsSaid(fought.casts)}, ${shotsSaid(fought.shots)}, `
  + `walked up to ${fought.walked.toFixed(1)} m, traded ${Math.round(tradeOf(fought))}`
  + `\n  dealt less lost a second: ${doingSaid(fought.doing)}`;

/** The levels played, the lowest first. */
const inOrder = (levels: Iterable<AiLevelId>): AiLevelId[] =>
  [...levels].sort((a, b) => AI_LEVEL_ORDER.indexOf(a) - AI_LEVEL_ORDER.indexOf(b));

/** What each level gained a round on the one under it, a line each, and the levels that gained too little. */
function rankOf(rounds: Map<AiLevelId, Fought[]>): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  const levels = inOrder(rounds.keys());
  for (let index = 1; index < levels.length; index++) {
    const [lower, higher] = [levels[index - 1], levels[index]];
    const gain = gainOf(rounds.get(lower)!.map(tradeOf), rounds.get(higher)!.map(tradeOf));
    const said = `${AI_LEVELS[higher].label} over ${AI_LEVELS[lower].label}: ${gainSaid(gain)}`;
    lines.push(said);
    const least = gain.spread * (higher === 'expert' ? -TOP_TIE : TOLD_APART);
    if (gain.mean < least || (gain.mean === 0 && higher !== 'expert')) problems.push(`out of order: ${said}`);
  }
  return { lines, problems };
}

/** What's wrong with the levels' fights: a hero who did nothing, or kept away. */
function problemsOf(fights: Fought[]): string[] {
  const problems: string[] = [];
  for (const fought of fights) {
    const name = AI_LEVELS[fought.level].label;
    if (fought.dealt <= 0) problems.push(`${name}: the AI hero dealt nothing in ${FIGHT_FRAMES / 60} s`);
    if (fought.casts.size === 0) problems.push(`${name}: the AI hero cast nothing`);
  }
  const easy = fights.find((fought) => fought.level === 'easy');
  for (const fought of fights) {
    if (!easy || fought === easy || fought.dealt >= easy.dealt * DEALS_OF_EASY) continue;
    const said = `${Math.round(fought.dealt)} against Easy's ${Math.round(easy.dealt)}`;
    problems.push(`${AI_LEVELS[fought.level].label} kept away and dealt little (${said})`);
  }
  return problems;
}

/** What the command is handed back: the ranking, and the fights' tapes where they were asked for (`again`: each
 *  fight's second playing). */
type Ranked = Report & { tapes?: FightTape[]; again?: FightTape[] };

/** Plays each level asked for and ranks them. */
export async function aiHeroes(lab: Lab, options: AiHeroesOptions): Promise<Ranked> {
  const levels = options.levels.length ? options.levels : [...AI_LEVEL_ORDER];
  const rounds = new Map<AiLevelId, Fought[]>(levels.map((level) => [level, []]));
  // (round by round, every level in each: a level's rounds spread over the run, not one after another)
  const tapes: FightTape[] = [];
  const again: FightTape[] = [];
  const taped = options.tape || options.twice;
  const program = roundsFor(options).flatMap((round) => levels.map((level) => ({ round, level })));
  const named = ({ round, level }: { round: Round; level: AiLevelId }): string => `${level} seed ${round.seed}`;
  for (const { round, level } of program) {
    const brainLevel = options.canary && !options.twice ? AI_LEVELS.medium : AI_LEVELS[level];
    const tape = taped ? new TapeKeeper() : null;
    rounds.get(level)!.push(await undrawn(() => fight(lab, options, level, brainLevel, round, tape)));
    if (tape) tapes.push(tape.end(named({ round, level })));
  }
  for (const { round, level } of options.twice ? [...program].reverse() : []) {
    const second = new TapeKeeper(options.canary ? CANARY_DRAW : null);
    await undrawn(() => fight(lab, options, level, AI_LEVELS[level], round, second));
    again.unshift(second.end(named({ round, level })));
  }
  const fights = levels.map((level) => together(rounds.get(level)!));
  const rank = rankOf(rounds);
  const problems = [...rank.problems, ...problemsOf(fights)];
  const text = [...fights.map(lineOf), ...rank.lines].join('\n');
  if (options.twice) return { text, problems, tapes, again };
  const kept = options.tape ? { tapes } : {};
  if (!options.canary) return { text, problems, ...kept };
  if (!problems.length) return { text, problems: ['canary: the levels ranked with one brain'], ...kept };
  return { text: `${text}\ncanary caught: ${problems[0]}`, problems: [], ...kept };
}

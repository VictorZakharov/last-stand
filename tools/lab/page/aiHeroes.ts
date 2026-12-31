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
import type { Fixture, Lab, Report } from './lab';
import type { Player } from '../../../src/entities/player';
import { AI_LEVEL_ORDER, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import { fight, roundsOfDeals, type FightStage, type Fought, type Round } from './aiHeroFight';
import { lineOf, problemsOf, rankOf, together } from './aiHeroRank';
import { TapeKeeper, type FightTape } from './fightTape';
import { mathLine } from './mathPrint';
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
  /** how many deals each level plays, `deal` the first (one by default) */
  deals?: number;
}

/** where the hero stands, clear of the dais and the props (the crowd's own start, page/crowdDrag.ts) */
const START: [number, number] = [-14, 12];
/** the frame of a fight the canary of `--twice` draws a number more in */
const CANARY_DRAW = 300;

/** The rounds a run plays: every one, or each deal's first `--rounds`, of the deals asked for. */
export const roundsFor = (options: AiHeroesOptions): readonly Round[] =>
  roundsOfDeals(options.deals, options.deal, options.rounds);

/** The lab's page as a fight's stage: the hero set up as the fixture says, before each fight. */
function pageStage(lab: Lab, options: AiHeroesOptions, at: [number, number]): FightStage {
  return {
    begin: async (): Promise<Player> => {
      await lab.setup({ ...options.fixture, at });
      return lab.player;
    },
    spawnFoe: (kind, where, wave, id) => lab.spawnFoe(kind, where, { wave, id }),
    step: (count, before, after) => lab.step(count, () => {
      before();
      return {};
    }, after),
    until: (done, limit, what) => lab.until(done, limit, what),
    seed: (seed) => window.__labSeed(seed),
  };
}

/** One level's fight in a round on the lab's page, driven by a brain of `brainLevel`. */
export function fightOnPage(
  lab: Lab,
  options: AiHeroesOptions,
  level: AiLevelId,
  brainLevel: AiLevel,
  round: Round,
  tape: TapeKeeper | null,
): Promise<Fought> {
  const at = (options.fixture.at ?? START) as [number, number];
  return fight(pageStage(lab, options, at), at, level, brainLevel, round, tape);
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
    rounds.get(level)!.push(await undrawn(() => fightOnPage(lab, options, level, brainLevel, round, tape)));
    if (tape) tapes.push(tape.end(named({ round, level })));
  }
  for (const { round, level } of options.twice ? [...program].reverse() : []) {
    const second = new TapeKeeper(options.canary ? CANARY_DRAW : null);
    await undrawn(() => fightOnPage(lab, options, level, AI_LEVELS[level], round, second));
    again.unshift(second.end(named({ round, level })));
  }
  const fights = levels.map((level) => together(rounds.get(level)!));
  const rank = rankOf(rounds);
  const problems = [...rank.problems, ...problemsOf(fights)];
  const text = [...fights.map(lineOf), ...rank.lines, mathLine(navigator.userAgent)].join('\n');
  if (options.twice) return { text, problems, tapes, again };
  const kept = options.tape ? { tapes } : {};
  if (!options.canary) return { text, problems, ...kept };
  if (!problems.length) return { text, problems: ['canary: the levels ranked with one brain'], ...kept };
  return { text: `${text}\ncanary caught: ${problems[0]}`, problems: [], ...kept };
}

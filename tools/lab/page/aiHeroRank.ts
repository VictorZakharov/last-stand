// How `lab aiheroes` and `lab aifights` read AI heroes' fights: a level's rounds as one, how well it traded, and
// whether the levels rank as their names do. Nothing here plays a fight, so both the page and Node read it.
import { AI_LEVEL_ORDER, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import { FIGHT_FRAMES, TELLING_ROUNDS, type Fought, type Spent } from './aiHeroFight';
import { hitsSaid, hitsTogether } from './aiHeroHits';

/** each level's trade must pass the one under it by more than this many of the mean gain's own spreads, round against
 *  the same round (a share of the damage was tried first, 3%: the mean of eight rounds wanders by more than that, so
 *  two levels a coin's toss apart passed or failed as any change to the brain fell) */
const TOLD_APART = 1;
/** and over fewer rounds than `TELLING_ROUNDS`, may stand this many under it: one deal of eight said the mage's Medium
 *  gained 318 a round (± 1063) on his Easy where three deals say 3400, so a deal alone only tells a level that trades
 *  worse than the one under it (one brain at both gains nothing, with no spread: still a problem) */
const TOLD_BY_A_DEAL = -1;
/** the least share of Easy's damage a level above it must deal */
const DEALS_OF_EASY = 0.6;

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
    struck: hitsTogether(rounds.map((round) => round.struck)),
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

/** Summarise one AI fight for the command report. */
export const lineOf = (fought: Fought): string =>
  `${AI_LEVELS[fought.level].label}: dealt ${Math.round(fought.dealt)}, ` +
  `felled ${fought.felled} of ${fought.faced}, ${fought.blows} blows taken (${Math.round(fought.hurt)} Health), ` +
  `casts ${castsSaid(fought.casts)}, ${shotsSaid(fought.shots)}, ` +
  `walked up to ${fought.walked.toFixed(1)} m, traded ${Math.round(tradeOf(fought))}` +
  `\n  struck: ${hitsSaid(fought.struck)}` +
  `\n  dealt less lost a second: ${doingSaid(fought.doing)}`;

/** The levels played, the lowest first. */
const inOrder = (levels: Iterable<AiLevelId>): AiLevelId[] =>
  [...levels].sort((a, b) => AI_LEVEL_ORDER.indexOf(a) - AI_LEVEL_ORDER.indexOf(b));

/** What each level gained a round on the one under it, a line each, and the levels that gained too little. */
export function rankOf(rounds: Map<AiLevelId, Fought[]>): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  const levels = inOrder(rounds.keys());
  for (let index = 1; index < levels.length; index++) {
    const [lower, higher] = [levels[index - 1], levels[index]];
    const gain = gainOf(rounds.get(lower)!.map(tradeOf), rounds.get(higher)!.map(tradeOf));
    const said = `${AI_LEVELS[higher].label} over ${AI_LEVELS[lower].label}: ${gainSaid(gain)}`;
    lines.push(said);
    const least = rounds.get(lower)!.length < TELLING_ROUNDS ? TOLD_BY_A_DEAL : TOLD_APART;
    if (gain.mean <= gain.spread * least) problems.push(`out of order: ${said}`);
  }
  return { lines, problems };
}

/** the settings that say what a level is called or wears, not how it plays */
const NOT_PLAY = new Set(['label', 'says', 'gear']);

/** The settings two levels play apart by. */
export const partsBetween = (lower: AiLevel, higher: AiLevel): (keyof AiLevel)[] =>
  (Object.keys(higher) as (keyof AiLevel)[]).filter((key) => !NOT_PLAY.has(key) && lower[key] !== higher[key]);

/** How far under the strongest hero of a level another may trade there: a
 * third of it. A ring of eight that closes in is
 *  the warrior's own fight, each of his blows striking several, so he leads here; the ranger trades 0.36 to 0.52 of
 *  his and the mage 0.65 to 0.81, Easy to Expert, over six deals. Before, the mage traded next to nothing at Easy and
 *  the ranger lost more than he dealt: which hero a player met mattered more than the level chosen. */
const LEAST_OF_STRONGEST = 1 / 3;

/** Each level's trades by hero, a line a level, and the heroes far weaker than the strongest there. */
export function evenOf(trades: Map<AiLevelId, Map<string, number>>): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const level of inOrder(trades.keys())) {
    const heroes = [...trades.get(level)!];
    const most = Math.max(...heroes.map(([, trade]) => trade));
    const shares = heroes.map(([hero, trade]) => `${hero} ${(trade / most).toFixed(2)}`);
    lines.push(`${AI_LEVELS[level].label}: ${shares.join(', ')} of the strongest`);
    for (const [hero, trade] of heroes) {
      if (trade >= most * LEAST_OF_STRONGEST) continue;
      const said = `${Math.round(trade)} against ${Math.round(most)}`;
      problems.push(`${AI_LEVELS[level].label}: the ${hero} trades far under the strongest (${said})`);
    }
  }
  return { lines, problems };
}

/** What's wrong with the levels' fights: a hero who did nothing, or kept away. */
export function problemsOf(fights: Fought[]): string[] {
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

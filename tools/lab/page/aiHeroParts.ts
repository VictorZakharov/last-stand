// `lab aiheroes --parts <level>`: what each of a level's settings (`AI_LEVELS`, src/data/aiHeroes.ts) is worth. The
// level under it plays the rounds as it is, then with one of the level's own settings at a time, then the level
// itself; `--without` the level as it is, then with one setting at a time put back to the lower level's. Each line
// says how much more he traded a round than the first, over the same rounds, and the spread of that mean: a setting
// worth less than its spread wasn't measured. It says where a level out of its order loses its trade, which tuning
// the numbers one after another didn't.
import type { Lab, Report } from './lab';
import { AI_LEVEL_ORDER, AI_LEVELS, type AiLevel, type AiLevelId } from '../../../src/data/aiHeroes';
import {
  castsSaid, fight, gainOf, gainSaid, roundsFor, together, tradeOf, type AiHeroesOptions, type Fought,
} from './aiHeroes';
import { undrawn } from './unposed';

export interface PartsOptions extends AiHeroesOptions {
  /** the level taken apart, against the one under it */
  parts: AiLevelId;
  /** the level itself first, each setting taken from it, rather than the lower one with each given to it */
  without?: boolean;
  /** the settings to try (every one the two levels differ in by default) */
  settings?: string[];
}

/** the settings that say what a level is called or wears, not how it plays */
const NOT_PLAY = new Set(['label', 'says', 'gear']);

/** The settings two levels play apart by. */
export const partsBetween = (lower: AiLevel, higher: AiLevel): (keyof AiLevel)[] =>
  (Object.keys(higher) as (keyof AiLevel)[]).filter((key) => !NOT_PLAY.has(key) && lower[key] !== higher[key]);

/** Each of a level's settings played alone against the level under it, a line each. */
export async function aiHeroParts(lab: Lab, options: PartsOptions): Promise<Report> {
  const higher = AI_LEVELS[options.parts];
  const lower = AI_LEVELS[AI_LEVEL_ORDER[AI_LEVEL_ORDER.indexOf(options.parts) - 1]];
  const settings = partsBetween(lower, higher).filter((key) => options.settings?.includes(key) ?? true);
  const [from, to] = options.without ? [higher, lower] : [lower, higher];
  const brains: [string, AiLevel][] = [
    [from.label, from],
    ...settings.map((key): [string, AiLevel] => [`${from.label}, its ${key} ${to[key]}`, { ...from, [key]: to[key] }]),
    [to.label, to],
  ];
  const played = new Map<string, Fought[]>(brains.map(([name]) => [name, []]));
  for (const round of roundsFor(options)) {
    for (const [name, brain] of brains) {
      played.get(name)!.push(await undrawn(() => fight(lab, options, options.parts, brain, round, null)));
    }
  }
  const trades = (name: string): number[] => played.get(name)!.map(tradeOf);
  const lines = brains.map(([name]) => {
    const whole = together(played.get(name)!);
    return `${name}: ${gainSaid(gainOf(trades(from.label), trades(name)))}, `
      + `dealt ${Math.round(whole.dealt)}, lost ${Math.round(whole.hurt)}, casts ${castsSaid(whole.casts)}`;
  });
  return { text: lines.join('\n'), problems: [] };
}

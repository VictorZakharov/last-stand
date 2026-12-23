// What an AI hero's casts struck, for `lab aiheroes`: each skill's hits, how many met a head and what they dealt, as
// the game's own log is told of them (`setLogSink`). The casts alone said nothing of the aim: a ranger who loosed as
// often at every level dealt a third of the warrior's damage, his arrows in the ground before his foes' feet.
import { setLogSink } from '../../../src/combat/damage';

/** What one skill struck. */
export interface Struck { hits: number; heads: number; dealt: number }

/** The hits by skill. */
export type StruckBySkill = Map<string, Struck>;

/** Every hit told of from now on, by its skill, until `stop`. */
export function countHits(): { hits: StruckBySkill; stop: () => void } {
  const hits: StruckBySkill = new Map();
  setLogSink((hit) => {
    if (!hit.dealt) return;
    const skill = hit.skill.impl;
    const struck = hits.get(skill) ?? { hits: 0, heads: 0, dealt: 0 };
    struck.hits++;
    struck.heads += hit.head ? 1 : 0;
    struck.dealt += hit.amount;
    hits.set(skill, struck);
  });
  return { hits, stop: () => setLogSink(null) };
}

/** Several rounds' hits as one. */
export function hitsTogether(rounds: StruckBySkill[]): StruckBySkill {
  const whole: StruckBySkill = new Map();
  for (const round of rounds) {
    for (const [skill, struck] of round) {
      const sum = whole.get(skill) ?? { hits: 0, heads: 0, dealt: 0 };
      sum.hits += struck.hits;
      sum.heads += struck.heads;
      sum.dealt += struck.dealt;
      whole.set(skill, sum);
    }
  }
  return whole;
}

/** The hits by skill as a report says them, the most damage first. */
export const hitsSaid = (hits: StruckBySkill): string =>
  [...hits].sort((a, b) => b[1].dealt - a[1].dealt)
    .map(([skill, { hits: count, heads, dealt }]) =>
      `${skill} ${count} hits${heads ? `, ${heads} on heads` : ''} (${Math.round(dealt)})`)
    .join('; ') || 'none';

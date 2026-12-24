// What an AI hero's brain (entities/heroBrain.ts) makes of a skill by its data alone: how far it strikes, what it's
// for, and how long its key is held.
import { AI_HERO, type AiLevel } from '../data/aiHeroes';
import type { SkillDef } from '../types';

/** how far off a brain casts what its data sets no range to: a shot, or an area put down wherever it's aimed (m) */
const FAR = 18;

/** How far a skill strikes from the hero (m): its own range, a shot's flight, where an area is put down, else a blow's
 *  reach. */
export function rangeOf(def: SkillDef): number {
  if (def.range) return def.range;
  if (def.speed || (def.aimed && def.radius)) return FAR;
  return Math.max(2.6, (def.radius ?? 0) + 1.2, def.length ?? 0);
}

/** What a brain does with a skill as it decides: when it's of use, it's pressed. */
export type SkillUse = 'attack' | 'drink' | 'heal' | 'guard' | 'buff' | 'dash';

/** The use a skill is put to, by what its data says it is. */
export function useOf(def: SkillDef): SkillUse {
  if (def.tags.includes('consumable')) return 'drink';
  if (def.tags.includes('healing') || def.heal || def.healPct) return 'heal';
  if (def.tags.includes('defense')) return 'guard';
  if (def.tags.includes('buff')) return 'buff';
  if (def.tags.includes('movement')) return 'dash';
  return 'attack';
}

/** How long a skill's key is held when the brain uses it (s): a bow drawn to near its full, a channel a while, a
 *  press a moment. */
export function holdFor(def: SkillDef, haste: number, rand: () => number, { timing, lines, track }: AiLevel): number {
  if (def.draw) return (def.draw / haste) * Math.max(0.35, 1 + (rand() * 2 - 1) * timing);
  // (one that lands where its key is let go: held till his aim has come to the pack it's for)
  // (never a blink's: held past the time its aim is kept away from the foes, it set him down among them)
  if (lines && def.aimed && def.radius && useOf(def) !== 'dash') return Math.min(AI_HERO.aimFor.most, AI_HERO.aimFor.eased / track);
  // (a channel held past its opening, which deals nothing: Void Lance's beam comes 0.75 s in, and held 1 to 2 s it
  // dealt a fraction of a bolt's)
  if (def.channel) return (def.opening ?? 0) + AI_HERO.channelFor * (0.8 + rand() * 0.4);
  return 0.12;
}

/** Whether a skill is an area put down away from him. (Told by its range alone, Starfall, which has none and lands
 *  wherever it's aimed, was taken for a burst round himself: he called it down only among foes at his elbows.) */
export const isArea = (def: SkillDef): def is SkillDef & { radius: number } =>
  !!def.radius && (!!def.range || !!def.aimed) && !def.length;

/** How far an area that rolls out from him along his aim goes (Maelstrom; 0: it's none). */
export const rollOf = (def: SkillDef): number =>
  (def.radius && def.speed && def.duration && !def.range ? def.speed * def.duration : 0);

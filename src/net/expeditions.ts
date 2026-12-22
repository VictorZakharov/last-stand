// A village owns the roster. Each portal departure gets a fresh key and dense
// combat slots. A late return can release only its own reservation.
import type { BiomeId } from '../data/biomes';
import type { TrainingOpts } from '../types';
import type { AiHeroSpec } from '../game/aiHeroes';

export interface Departure {
  key: string;
  party: string[];
  biome: BiomeId;
  wave: number;
  seed: number;
  /** the fight server the group's fight runs on, the room's host handing it a free one of the room's ('' or none: its
   *  leader's game runs it) */
  fs?: string;
  soloTable?: TrainingOpts;
  /** a Versus room's mob team going along (net/versus.ts): players who play the foes, never in the party's slots */
  mobs?: string[];
  /** a Versus run's AI heroes (game/aiHeroes.ts), in the slots after the party's, and the level they play at */
  ai?: AiHeroSpec[];
  aiLevel?: string;
}

/** Who leads a departure, its game simulating the fight where no server takes it: its first hero, or with AI heroes
 *  and no human one, its first mob player. */
export const leaderOf = (d: Departure): string => d.party[0] ?? d.mobs?.[0] ?? '';
/** The heroes a departure fights with: its party and its AI heroes. */
export const heroCount = (d: Departure): number => d.party.length + (Array.isArray(d.ai) ? d.ai.length : 0);

/** Who is away in which group's fight, as the welcome tells a newcomer: each group once, and each player by his
 *  group's place among them. With every player's group told whole, 63 away made a welcome of 167 KB, and the relay
 *  closes the socket of whoever sends more than 64 KB at once: the room's host's. */
export function awayTold(occupied: ReadonlyMap<string, Departure>): { groups: Departure[]; away: [string, number][] } {
  const groups = [...new Set(occupied.values())];
  return { groups, away: [...occupied].map(([id, departure]) => [id, groups.indexOf(departure)]) };
}

/** `awayTold` as it came: whom it names, up to `most` of them, each with his group. */
export function awayHeard(groups: unknown, away: unknown, most: number): [string, Departure][] {
  if (!Array.isArray(groups) || !Array.isArray(away)) return [];
  return away.slice(0, most).flatMap((told: unknown): [string, Departure][] => {
    if (!Array.isArray(told) || typeof told[0] !== 'string') return [];
    const departure = groups[told[1]] as Departure | undefined;
    return typeof departure?.key === 'string' ? [[told[0], departure]] : [];
  });
}

export class Departures {
  readonly occupied = new Map<string, Departure>();

  reserve(d: Departure, available: (id: string) => boolean): boolean {
    if (d.ai !== undefined && (!Array.isArray(d.ai) || d.ai.length > 4)) return false;
    if (!Array.isArray(d.party) || d.party.length > 4 || heroCount(d) < 1 || heroCount(d) > 4 ||
        new Set(d.party).size !== d.party.length ||
        !d.party.every(id => typeof id === 'string' && !this.occupied.has(id) && available(id))) return false;
    // (a mob player taken already, or gone, is left out of the mob team rather than holding the party back)
    if (d.mobs !== undefined) {
      if (!Array.isArray(d.mobs) || d.mobs.length > 64) return false;
      d.mobs = d.mobs.filter((id, i) => typeof id === 'string' && d.mobs!.indexOf(id) === i && !d.party.includes(id)
        && !this.occupied.has(id) && available(id));
    }
    // (heroes of AI alone fight for a mob team: none left, nobody goes)
    if (!d.party.length && !d.mobs?.length) return false;
    for (const id of [...d.party, ...(d.mobs ?? [])]) this.occupied.set(id, d);
    return true;
  }

  release(id: string, key: string): boolean {
    if (this.occupied.get(id)?.key !== key) return false;
    return this.occupied.delete(id);
  }

  together(id: string, key: string): boolean {
    return this.occupied.get(id)?.key === key;
  }
}

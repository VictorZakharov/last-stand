// A village owns the roster. Each portal departure gets a fresh key and dense
// combat slots. A late return can release only its own reservation.
import type { BiomeId } from '../data/biomes';
import type { TrainingOpts } from '../types';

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
}

export class Departures {
  readonly occupied = new Map<string, Departure>();

  reserve(d: Departure, available: (id: string) => boolean): boolean {
    if (!Array.isArray(d.party) || d.party.length < 1 || d.party.length > 4 ||
        new Set(d.party).size !== d.party.length ||
        !d.party.every(id => typeof id === 'string' && !this.occupied.has(id) && available(id))) return false;
    for (const id of d.party) this.occupied.set(id, d);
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

// Which battlegrounds' first-visit scenes this player has seen (game/biomeIntro.ts): once for this browser, across
// heroes and save slots, as the Trials' discoveries are (a place isn't discovered again by another hero). Kept in local
// storage as a list of biome ids (`SEEN_KEY`); in memory where storage is refused.
import type { BiomeId } from '../data/biomes';

/** where what's been seen is kept (a JSON list of biome ids) */
export const SEEN_KEY = 'last-stand.biome-intros';

let kept: Set<BiomeId> | null = null;

function read(): Set<BiomeId> {
  if (kept) return kept;
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return (kept = new Set(Array.isArray(list) ? list.filter((b): b is BiomeId => b === 'crypt' || b === 'forest') : []));
  } catch { return (kept = new Set()); }
}

/** Whether `biome`'s scene has been seen. */
export const introSeen = (biome: BiomeId): boolean => read().has(biome);

/** `biome`'s scene seen. */
export function seeIntro(biome: BiomeId): void {
  const set = read();
  set.add(biome);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...set])); } catch { /* kept for the page alone */ }
}

/** Every scene forgotten (a harness's, a preview's replay). */
export function forgetIntros(): void {
  kept = new Set();
  try { localStorage.removeItem(SEEN_KEY); } catch { /* nothing kept */ }
}

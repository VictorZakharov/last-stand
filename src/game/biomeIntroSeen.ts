// Which battlegrounds' first-visit scenes this save slot has seen (game/biomeIntro.ts): once a save slot, every hero
// of it alike, as the Trials' discoveries are (from the owner: "crypt (and probably forest) video shows once per
// device, and not once per account", then "fight cutscene should display once per account/save slot"). Kept in local
// storage as a list of biome ids (`SEEN_KEY`, a slot's by `saveKey`, moved and erased with it: loot/slotData.ts
// `SEEN_LISTS`); slot 1's, the cloud save, goes up in its `shared` part, joined with the cloud's copy as it comes
// down (loot/cloud.ts), so a scene seen on one device isn't played on another.
// Where the slot keeps no list (a fresh device, a save from before the list), a battleground some hero of the slot
// has fought in counts as seen: its scene came at his first visit, or he knows the place. Present, even empty,
// the list is read as it is, so `?intro=reset` (an empty list) forgets. Read from storage each time it's asked (at a
// run's start alone, never a frame's work): a cloud download writes it under the game. Co-op plays no scene.
import type { BiomeId } from '../data/biomes';
import { BIOME_IDS } from '../data/biomes';
import { CLASS_IDS } from '../data/classes/index';
import { saveKey, saveSlot } from '../loot/saveSlots';
import { seenPerSlot } from '../loot/slotData';
import { peekProfile } from '../loot/profile';
import { cloudTouched } from '../loot/cloud';

/** where what's been seen is kept, slot 1's name (a JSON list of biome ids; loot/slotData.ts names it too) */
export const SEEN_KEY = 'last-stand.biome-intros';

/** the list where storage is refused (kept for the page alone), by save slot */
const unstored = new Map<number, Set<BiomeId>>();

const isBiome = (b: unknown): b is BiomeId => (BIOME_IDS as readonly unknown[]).includes(b);

/** The slot's list as stored, or null where there's none. */
function stored(slot: number): Set<BiomeId> | null {
  try {
    seenPerSlot();
    const text = localStorage.getItem(saveKey(SEEN_KEY, slot));
    if (text === null) return unstored.get(slot) ?? null;
    const list: unknown = JSON.parse(text);
    return new Set(Array.isArray(list) ? list.filter(isBiome) : []);
  } catch { return unstored.get(slot) ?? new Set(); }
}

/** The battlegrounds some hero of the slot has fought in (a wave reached or banked there). */
function foughtIn(slot: number): Set<BiomeId> {
  const fought = new Set<BiomeId>();
  for (const id of CLASS_IDS) {
    const records = peekProfile(id, slot)?.records;
    for (const waves of [records?.bestReached, records?.bestBanked]) {
      for (const [biome, wave] of Object.entries(waves ?? {})) if (isBiome(biome) && (wave ?? 0) > 0) fought.add(biome);
    }
  }
  return fought;
}

/** What the slot in play has seen: its list, or with none, where its heroes have fought. */
const seen = (slot = saveSlot()): Set<BiomeId> => stored(slot) ?? foughtIn(slot);

/** Whether `biome`'s scene has been seen. */
export const introSeen = (biome: BiomeId): boolean => seen().has(biome);

function write(set: Set<BiomeId>, slot = saveSlot()): void {
  seenPerSlot();
  try {
    localStorage.setItem(saveKey(SEEN_KEY, slot), JSON.stringify([...set]));
    unstored.delete(slot);
  } catch { unstored.set(slot, set); }
}

/** `biome`'s scene seen. It goes up now: no hero is saved as it plays, so it waited for the run's end or the minute's
 *  check, and a page closed before either played it again on the next device. */
export function seeIntro(biome: BiomeId): void {
  write(new Set([...seen(), biome]));
  if (saveSlot() === 1) cloudTouched();
}

/** Every scene forgotten in the slot in play (a harness's, a preview's replay): an empty list, so the heroes' fights
 *  aren't read either. */
export function forgetIntros(): void {
  write(new Set());
}

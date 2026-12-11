// What the player has discovered, once for this browser (round 25, Kenneth: "for the cutscene, you can only see it
// once, even if you switch characters; it's not like you rediscover it, you only discover it once"): the ruins woken
// by the Sunken Key and the Stone Chamber woken by the first way down. Their cutscenes play once; the quest's progress
// (Hollis's pages, the key, the door opened, the trial) stays each hero's own, in his profile.
// Kept in local storage as a list of what's been seen (`DISCOVERED_KEY`), across save slots and heroes, as the bank's
// lesson is (ui/choiceLesson.ts). Missing, it's made from every hero's quest in every slot (a hero who opened the door
// or woke the chamber had seen it), once: present, even empty, it's read as it is, so clearing it to `[]` forgets.
// Read from storage once a page, and again as another tab writes it: never a frame's work. Co-op: each game's own.
import { G } from '../state';
import { CLASS_IDS } from '../data/classes/index';
import { SAVE_SLOTS } from '../loot/saveSlots';
import { peekProfile } from '../loot/profile';

/** A scene seen once by the player: the ruins' waking (game/ruinsWake.ts), the chamber's (game/chamberWake.ts), the
 *  key handed over in the library (game/keyScene.ts). */
export type Discovery = 'ruins' | 'chamber' | 'key';

/** where what's been discovered is kept (a JSON list of `Discovery`) */
export const DISCOVERED_KEY = 'last-stand.discovered';

/** For a harness (`lab discovery --canary`): what's been discovered read from this hero's quest alone, as before. */
export const DISCOVERY_CANARY = { perHero: false };

/** what's been discovered, as last read (null: read it again) */
let kept: Set<Discovery> | null = null;

/** What a hero's kept quest says he has seen. */
function seenBy(quest: { open?: boolean; woke?: boolean; started?: boolean } | undefined): Discovery[] {
  const seen: Discovery[] = [];
  // (a hero who took Hollis's quest was handed the key)
  if (quest?.started) seen.push('key');
  if (quest?.open) seen.push('ruins');
  if (quest?.woke) seen.push('chamber');
  return seen;
}

/** What every hero of every save slot has seen (the list made the first time, from saves before it). */
function seenByAnyHero(): Set<Discovery> {
  const seen = new Set<Discovery>();
  const quests = [(G.profile as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } } | undefined)?.questTrials];
  for (const slot of SAVE_SLOTS) {
    for (const id of CLASS_IDS) {
      quests.push((peekProfile(id, slot) as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } } | null)?.questTrials);
    }
  }
  for (const quest of quests) for (const one of seenBy(quest)) seen.add(one);
  return seen;
}

/** The list as stored, or null where there's none (or storage is refused). */
function stored(): Discovery[] | null {
  try {
    const text = localStorage.getItem(DISCOVERED_KEY);
    if (text === null) return null;
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.filter((one): one is Discovery => one === 'ruins' || one === 'chamber' || one === 'key') : [];
  } catch { return null; }
}

/** The set written to storage (kept in memory if storage is refused). */
function write(set: Set<Discovery>): void {
  kept = set;
  try { localStorage.setItem(DISCOVERED_KEY, JSON.stringify([...set])); } catch { /* kept for the page alone */ }
}

/** What's been discovered, read once and kept. */
function discoveries(): Set<Discovery> {
  if (kept) return kept;
  const list = stored();
  if (list) return (kept = new Set(list));
  const made = seenByAnyHero();
  write(made);
  return made;
}

/** Whether the player has seen `scene` (with any hero, in any slot). */
export function discovered(scene: Discovery): boolean {
  if (DISCOVERY_CANARY.perHero) {
    return seenBy((G.profile as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } }).questTrials).includes(scene);
  }
  return discoveries().has(scene);
}

/** `scene` seen: never played again for this player. */
export function discover(scene: Discovery): void {
  const set = discoveries();
  if (set.has(scene)) return;
  write(new Set([...set, scene]));
}

/** For a harness and the owner's tests: `scene` forgotten (every one with none), so it plays again. */
export function forgetDiscovered(scene?: Discovery): void {
  const set = new Set(discoveries());
  if (scene) set.delete(scene);
  else set.clear();
  write(set);
}

/** For a harness: what's kept in memory let go, so the next read is storage's, as a reload's is. */
export function readDiscoveredAgain(): void { kept = null; }

// (another tab's write: read again)
addEventListener('storage', (e) => {
  if (e.key === DISCOVERED_KEY || e.key === null) kept = null;
});

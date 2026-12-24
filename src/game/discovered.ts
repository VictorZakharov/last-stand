// What a save slot has discovered, once for every hero of it, on every device (round 25, Kenneth: "for the cutscene,
// you can only see it once, even if you switch characters; it's not like you rediscover it, you only discover it
// once"; the owner: "shows once per device, and not once per account", then the quest's scenes once a save slot): the
// key handed over, the ruins woken by the Sunken Key and the Stone Chamber woken by the first way down. Their
// cutscenes play once. The key and way to the stone are shared by a save slot, the Trial win by no other hero.
// Kept in local storage as a list of what's been seen (`DISCOVERED_KEY`, a slot's by `saveKey`, moved and erased with
// it: loot/slotData.ts `SEEN_LISTS`); slot 1's, the cloud save, goes up in `shared`, joined with the cloud's copy as
// it comes down and told to this page as another tab's write (loot/cloud.ts). Missing, it's made from the slot's
// heroes' quests (a hero who opened the door or woke the chamber had seen it), once: present, even empty, it's read
// as it is, so clearing it to `[]` forgets.
// Read from storage once a page, and again as another tab or a cloud download writes it: never a frame's work.
// Co-op: each game's own.
import { G } from '../state';
import { CLASS_IDS } from '../data/classes/index';
import { saveKey, saveSlot } from '../loot/saveSlots';
import { seenPerSlot } from '../loot/slotData';
import { peekProfile } from '../loot/profile';
import { cloudTouched } from '../loot/cloud';

/** A scene seen once by the player: the ruins' waking (game/ruinsWake.ts), the chamber's (game/chamberWake.ts), the
 *  key handed over in the library (game/keyScene.ts). */
export type Discovery = 'ruins' | 'chamber' | 'key';

/** where what's been discovered is kept, slot 1's name (a JSON list of `Discovery`) */
export const DISCOVERED_KEY = 'last-stand.discovered';

/** For a harness (`lab discovery --canary`): what's been discovered read from this hero's quest alone, as before. */
export const DISCOVERY_CANARY = { perHero: false };

/** what's been discovered, as last read, and the slot it's of (null: read it again) */
let kept: Set<Discovery> | null = null;
let keptSlot = 0;

/** What a hero's kept quest says he has seen. */
function seenBy(quest: { open?: boolean; woke?: boolean; started?: boolean } | undefined): Discovery[] {
  const seen: Discovery[] = [];
  // (a hero who took Hollis's quest was handed the key)
  if (quest?.started) seen.push('key');
  if (quest?.open) seen.push('ruins');
  if (quest?.woke) seen.push('chamber');
  return seen;
}

/** What every hero of the slot has seen (the list made the first time, from saves before it). */
function seenBySlot(slot: number): Set<Discovery> {
  const seen = new Set<Discovery>();
  const quests = [(G.profile as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } } | undefined)?.questTrials];
  for (const id of CLASS_IDS) {
    quests.push((peekProfile(id, slot) as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } } | null)?.questTrials);
  }
  for (const quest of quests) for (const one of seenBy(quest)) seen.add(one);
  return seen;
}

/** The slot's list as stored, or null where there's none (or storage is refused). */
function stored(slot: number): Discovery[] | null {
  try {
    seenPerSlot();
    const text = localStorage.getItem(saveKey(DISCOVERED_KEY, slot));
    if (text === null) return null;
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.filter((one): one is Discovery => one === 'ruins' || one === 'chamber' || one === 'key') : [];
  } catch { return null; }
}

/** The set written to storage (kept in memory if storage is refused). */
function write(set: Set<Discovery>): void {
  kept = set;
  keptSlot = saveSlot();
  try { localStorage.setItem(saveKey(DISCOVERED_KEY, keptSlot), JSON.stringify([...set])); } catch { /* the page's */ }
}

/** What the slot in play has discovered, read once and kept (again once another slot is played). */
function discoveries(): Set<Discovery> {
  const slot = saveSlot();
  if (kept && keptSlot === slot) return kept;
  const list = stored(slot);
  if (list) {
    keptSlot = slot;
    return (kept = new Set(list));
  }
  const made = seenBySlot(slot);
  write(made);
  return made;
}

/** Whether the slot in play has seen `scene` (with any of its heroes). */
export function discovered(scene: Discovery): boolean {
  if (DISCOVERY_CANARY.perHero) {
    return seenBy((G.profile as { questTrials?: { open?: boolean; woke?: boolean; started?: boolean } }).questTrials).includes(scene);
  }
  return discoveries().has(scene);
}

/** `scene` seen: never played again for this player, on any device (it goes up now, as a first visit's does:
 *  game/biomeIntroSeen.ts `seeIntro`). */
export function discover(scene: Discovery): void {
  const set = discoveries();
  if (set.has(scene)) return;
  write(new Set([...set, scene]));
  if (saveSlot() === 1) cloudTouched();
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
  if (e.key === saveKey(DISCOVERED_KEY, keptSlot || saveSlot()) || e.key === null) kept = null;
});

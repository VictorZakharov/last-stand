// Persistent profiles, one per class and save slot: equipment, the inventory and the stash, records (localStorage).
// Classes share nothing, so each has its own loot and starting waves. The two stores' rules are `stores.ts`.
import { CLASSES, CLASS_IDS, DEFAULT_CLASS } from '../data/classes/index';
import { RUN } from '../data/balance';
import { readCookie, writeCookie, removeCookie } from '../core/cookies';
import { saveKey, saveSlot } from './saveSlots';
import { cloudTouched } from './cloud';
import { makeItem, byValue, isTwoHanded, fitsOffhand } from './items';
import { tradeLocked } from './trade';
import { checkSum, legalProfile, signedProfile } from './legal';
import { seedPr423Gear } from './pr423Gear'; // PR 423's test gear: to remove, unbind these lines only (pr423Gear.ts says why)
import { seedPr499Gear } from './pr499Gear'; // PR 499's test gear: to remove, unbind these lines only
import { seedPr527Gear } from './pr527Gear'; // PR 527's test gear: to remove, unbind these lines only
import { seedPr1076Curios } from './pr1076Curios'; // PR 1076's test curios: to remove, unbind these lines only
import { seedPr487Staffs } from './pr487Staffs'; // PR 487's test staffs: to remove, unbind these lines only
import { seedPr1073Insights } from './pr1073Insights'; // PR 1073's test Insights: to remove, unbind these lines only
import { seedPr1194Quest } from './pr1194Quest'; // PR 1194's quest seed: to remove, unbind these lines only (pr1194Quest.ts says why)
import { seedPr1130Trials } from './pr1130Trials'; // PR 1130's test progress: to remove, unbind these lines only
import { seedPr1286Skills } from './pr1286Skills'; // PR 1286's test skills: to remove, unbind these lines only
import { resetPr1286Quest } from './pr1286Reset'; // PR 1286's reset: to remove, unbind these lines only
import { otherStore, placeBanked, splitOldStore, type StoreId } from './stores';
import { seedPr1025Gear } from './pr1025Gear'; // PR 1025's test gear: to remove, unbind these lines only
import { seedPr1304Trophies } from './pr1304Trophies'; // PR 1304's test trophies: to remove, unbind these lines only
import { seedPr1302Gear } from './pr1302Gear'; // PR 1302's test gear: to remove, unbind these lines only
import { seedPr1349Stash } from './pr1349Stash'; // PR 1349's test stash: to remove, unbind these lines only
import type { Item, Profile, Slot } from '../types';
import { emit } from '../events';
import { forgetSaves, keptSave } from './savesKept';

const KEY = (classId: string, slot?: number) => saveKey(`last-stand.profile.${classId}.v1`, slot);
/** The storage key of a class's profile in the save slot in use, or in `slot`. */
export const profileKey = (classId: string, slot?: number): string => KEY(classId, slot);
/** the single profile from before there were classes to choose from: the mage's (in slot 1) */
const LEGACY = 'last-stand.profile.v1';
const CLASS_COOKIE = 'last-stand-class';

function fresh(classId: string): Profile {
  const cls = CLASSES[classId];
  const equipped: Profile['equipped'] = {};
  for (const g of cls.starterGear) {
    // Prefer a one-handed starter only when the class also starts with an off-hand.
    let it = makeItem({ ...g, cls, school: cls.schools?.roll[0] });
    for (let i = 0; i < 20 && cls.starterGear.some((s) => s.slot === 'offhand') && isTwoHanded(it, cls); i++) it = makeItem({ ...g, cls });
    equipped[g.slot] = it;
  }
  const p: Profile = {
    classId: cls.id,
    equipped,
    inventory: [],
    stash: [],
    records: { bestWave: 0, bestBanked: {}, bestReached: {}, runs: 0, banked: 0, bestScore: 0, kills: 0, time: 0 },
  };
  giveStarterStash(p);
  seedPr423Gear(p, true); // PR 423's test gear
  seedPr499Gear(p, true); // PR 499's test gear
  seedPr527Gear(p, true); // PR 527's test gear
  seedPr487Staffs(p, true); // PR 487's test staffs
  seedPr1076Curios(p, true); // PR 1076's test curios
  seedPr1194Quest(p, true); // PR 1194's quest seed
  seedPr1073Insights(p, true); // PR 1073's test Insights
  seedPr1025Gear(p, true); // PR 1025's test gear
  seedPr1304Trophies(p); // PR 1304's test trophies
  seedPr1302Gear(p, true); // PR 1302's test gear
  seedPr1349Stash(p, true); // PR 1349's test stash
  seedPr1130Trials(p, true); // PR 1130's test progress
  seedPr1286Skills(p, true); // PR 1286's test skills
  resetPr1286Quest(p); // PR 1286's reset
  return p;
}

/** Its class's starter stash into the inventory of a profile that hasn't had it, as much as it holds; whether it gave
 *  any. */
function giveStarterStash(p: Profile): boolean {
  const cls = CLASSES[p.classId];
  if (p.starterGiven || !cls?.starterStash) return false;
  for (const g of cls.starterStash) {
    if (isFull(p, 'inventory')) break;
    p.inventory.push(makeItem({ ...g, cls }));
  }
  p.starterGiven = true;
  return true;
}

/** Weapons saved before a class's weapons had schools are its first (the mage's: arcane, what they cast then). */
function attune(p: Profile, classId: string): void {
  const first = CLASSES[classId]?.schools?.roll[0];
  if (!first) return;
  for (const it of [...Object.values(p.equipped), ...p.inventory, ...p.stash]) if (it?.slot === 'weapon') it.school ??= first;
}

/** A save from before the stash was split (its one store, `stash`, of up to 60): its best 40 carried, the rest in
 *  the stash (`splitOldStore`). Once: the split save has an inventory, which an older build, cached, keeps as it is
 *  (it saves the whole profile it read), banking into the stash alone. Whether it was split. */
function splitStores(p: Profile): boolean {
  if (Array.isArray(p.inventory)) return false;
  Object.assign(p, splitOldStore(p.stash, byValue, RUN.stores));
  return true;
}

/** Read a profile and report any store migration that needs saving when the hero is played. */
function read(key: string, classId: string, repair?: { needed: boolean }): Profile | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const p = JSON.parse(raw);
  if (!p || !p.equipped || !Array.isArray(p.stash)) return null;
  const strict = checkSum(p) === 'bad';
  const split = splitStores(p);
  // (gear over what honest play could roll is cut down: exactly, where the save was edited by hand; #1058)
  legalProfile(p, CLASSES[classId], strict);
  attune(p, classId);
  const { inventory, stash } = placeBanked(p, [], byValue, RUN.stores);
  const changed = inventory.length !== p.inventory.length || stash.length !== p.stash.length
    || inventory.some((item, i) => item !== p.inventory[i]) || stash.some((item, i) => item !== p.stash[i]);
  p.inventory = inventory;
  p.stash = stash;
  if (repair) repair.needed = split || changed;
  p.records.bestBanked ??= {}; // older profiles: bestWave counts deaths too, so start over
  p.records.bestReached ??= { ...p.records.bestBanked }; // only banked waves have a known biome in old saves
  return p;
}

export function loadProfile(classId: string): Profile {
  try {
    const repair = { needed: false };
    const p = read(KEY(classId), classId, repair);
    if (p) {
      const loaded = { ...p, classId };
      const starter = giveStarterStash(loaded);
      if (repair.needed || starter) saveProfile(loaded);
      if (seedPr423Gear(loaded, false)) saveProfile(loaded); // PR 423's test gear
      if (seedPr499Gear(loaded, false)) saveProfile(loaded); // PR 499's test gear
      if (seedPr527Gear(loaded, false)) saveProfile(loaded); // PR 527's test gear
      if (seedPr487Staffs(loaded, false)) saveProfile(loaded); // PR 487's test staffs
      if (seedPr1076Curios(loaded, false)) saveProfile(loaded); // PR 1076's test curios
      if (seedPr1194Quest(loaded, false)) saveProfile(loaded); // PR 1194's quest seed
      if (seedPr1073Insights(loaded, false)) saveProfile(loaded); // PR 1073's test Insights
      if (seedPr1025Gear(loaded, false)) saveProfile(loaded); // PR 1025's test gear
      if (seedPr1304Trophies(loaded)) saveProfile(loaded); // PR 1304's test trophies
      if (seedPr1302Gear(loaded, false)) saveProfile(loaded); // PR 1302's test gear
      if (seedPr1349Stash(loaded, false)) saveProfile(loaded); // PR 1349's test stash
      if (seedPr1130Trials(loaded, false)) saveProfile(loaded); // PR 1130's test progress
      if (seedPr1286Skills(loaded, false)) saveProfile(loaded); // PR 1286's test skills
      if (resetPr1286Quest(loaded)) saveProfile(loaded); // PR 1286's reset
      return loaded;
    }
    if (classId === 'mage' && saveSlot() === 1) {
      const old = read(LEGACY, classId);
      if (old) {
        old.classId = classId;
        saveProfile(old);
        localStorage.removeItem(LEGACY);
        return old;
      }
    }
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return fresh(classId);
}

/** Saves `p` in the save slot in use, or in `slot` (a trade settled after the player switched slot: loot/trade.ts). */
export function saveProfile(p: Profile, slot = saveSlot()): void {
  p.saved = Date.now();
  try { localStorage.setItem(KEY(p.classId, slot), signedProfile(p)); } catch { /* ignore */ }
  forgetSaves(KEY(p.classId, slot));
  if (slot === 1) cloudTouched();
}

/** A read-only view of a class's profile (null: never played there), cached until the save is written.
 *  Playing the hero persists any migration. */
export function peekProfile(classId: string, slot: number): Profile | null {
  try {
    return keptSave(KEY(classId, slot), () =>
      read(KEY(classId, slot), classId) ?? (classId === 'mage' && slot === 1 ? read(LEGACY, classId) : null));
  } catch { return null; }
}

/** Erase a save slot's heroes (every class) and the class it was on. */
export function eraseProfiles(slot: number): void {
  try {
    for (const id of CLASS_IDS) localStorage.removeItem(KEY(id, slot));
    if (slot === 1) localStorage.removeItem(LEGACY);
  } catch { /* storage unavailable */ }
  forgetSaves();
  removeCookie(saveKey(CLASS_COOKIE, slot));
}

/** Start the class over (the other classes keep theirs). */
export function resetProfile(classId: string): Profile {
  const p = fresh(classId);
  saveProfile(p);
  return p;
}

/** The class picked last time in the lobby, in the save slot in use (cookie). */
export function savedClass(fallback = DEFAULT_CLASS): string {
  const id = readCookie(saveKey(CLASS_COOKIE));
  return id && Object.hasOwn(CLASSES, id) ? id : fallback;
}

/** Whether a hero was ever chosen or played in the save slot in use (a first visit has neither: it opens on the hero
 *  selection screen; a player from before it had played the mage without ever choosing). */
export const hasSavedClass = (): boolean =>
  readCookie(saveKey(CLASS_COOKIE)) !== null || CLASS_IDS.some((id) => peekProfile(id, saveSlot()) !== null);

export function saveClass(classId: string): void { writeCookie(saveKey(CLASS_COOKIE), classId); }

/** The slots an item can go in: its own, and the off-hand for a one-handed weapon of a class that dual-wields. */
export function slotsFor(p: Profile, item: Item): Slot[] {
  return fitsOffhand(item, CLASSES[p.classId]) ? ['weapon', 'offhand'] : [item.slot];
}

/** Whether a store is full (an over-full stash, an old build's bank, is full too). */
export const isFull = (p: Profile, store: StoreId): boolean => p[store].length >= RUN.stores[store];

/** The store an item is in (null: neither: worn, or gone). */
export function storeOf(p: Profile, itemId: string): StoreId | null {
  if (p.inventory.some((it) => it.id === itemId)) return 'inventory';
  return p.stash.some((it) => it.id === itemId) ? 'stash' : null;
}

// Move an item from a store into a slot (swapping out the current one, which takes its place in that store).
// Without a slot, it goes in its own, except a one-handed weapon fills an empty off-hand next to another one-hander
export function equipItem(p: Profile, itemId: string, to?: Slot): void {
  const store = storeOf(p, itemId);
  // (an item in an open trade's offer stays where it is until the trade is over: loot/trade.ts)
  if (!store || tradeLocked.has(itemId)) return;
  const list = p[store];
  const idx = list.findIndex((i) => i.id === itemId);
  const item = list[idx];
  const cls = CLASSES[p.classId];
  const main = p.equipped.weapon;
  const slot = to ?? (fitsOffhand(item, cls) && main && !isTwoHanded(main, cls) && !p.equipped.offhand ? 'offhand' : item.slot);
  if (!slotsFor(p, item).includes(slot)) return;
  const prev = p.equipped[slot];
  // a two-handed weapon and an off-hand don't go together: the other one goes to the store the item came from
  const clash = slot === 'weapon' && isTwoHanded(item, cls) ? 'offhand' : slot === 'offhand' && isTwoHanded(main, cls) ? 'weapon' : null;
  const bumped = clash ? p.equipped[clash] : undefined;
  if (bumped && list.length + (prev ? 1 : 0) > RUN.stores[store]) return;
  list.splice(idx, 1);
  if (prev) list.splice(idx, 0, prev);
  if (bumped) { delete p.equipped[clash!]; list.unshift(bumped); }
  p.equipped[slot] = item;
  saveProfile(p);
  emit('itemEquipped', item);
}

/** A worn item taken off, into the inventory (or the stash, dropped on it at the chest); nothing when that's full. */
export function unequip(p: Profile, slot: Slot, into: StoreId = 'inventory'): void {
  const it = p.equipped[slot];
  if (!it || isFull(p, into)) return;
  delete p.equipped[slot];
  p[into].unshift(it);
  saveProfile(p);
}

/** An item moved between the inventory and the stash (at the chest), to `to` or else to the other store; whether it
 *  moved (not when the store it goes to is full, nor while it's in a trade). */
export function moveItem(p: Profile, itemId: string, to?: StoreId): boolean {
  const from = storeOf(p, itemId);
  if (!from || tradeLocked.has(itemId)) return false;
  const into = to ?? otherStore(from);
  if (into === from || isFull(p, into)) return false;
  const it = p[from].find((i) => i.id === itemId)!;
  p[from] = p[from].filter((i) => i !== it);
  p[into].unshift(it);
  saveProfile(p);
  return true;
}

/** Two items of the two stores exchanged (an item dropped onto one of the other store's at the chest): each takes the
 *  other's place, so neither store's count changes and a full store takes it (#1144). Whether they were exchanged
 *  (not two of one store, nor either while it's in a trade). */
export function exchangeItems(p: Profile, itemId: string, ontoId: string): boolean {
  const from = storeOf(p, itemId);
  const into = storeOf(p, ontoId);
  if (!from || !into || from === into || tradeLocked.has(itemId) || tradeLocked.has(ontoId)) return false;
  const at = p[from].findIndex((i) => i.id === itemId);
  const ontoAt = p[into].findIndex((i) => i.id === ontoId);
  const it = p[from][at];
  p[from][at] = p[into][ontoAt];
  p[into][ontoAt] = it;
  saveProfile(p);
  return true;
}

/** Take an item out of either store (to throw it on the lobby floor). */
export function discard(p: Profile, itemId: string): Item | undefined {
  const store = storeOf(p, itemId);
  if (!store || tradeLocked.has(itemId)) return undefined;
  const it = p[store].find((i) => i.id === itemId);
  p[store] = p[store].filter((i) => i !== it);
  saveProfile(p);
  return it;
}

export function discardEquipped(p: Profile, slot: Slot): Item | undefined {
  const it = p.equipped[slot];
  delete p.equipped[slot];
  saveProfile(p);
  return it;
}

/** An item picked up off the lobby floor, into the inventory; false when it's full. */
export function addToInventory(p: Profile, item: Item): boolean {
  if (isFull(p, 'inventory')) return false;
  p.inventory.unshift(item);
  saveProfile(p);
  return true;
}

/** Keep the best gear that fits and report how many lower-ranked items were discarded. */
export function bankItems(p: Profile, items: Item[]): { inventory: number; stash: number; discarded: number } {
  const placed = placeBanked(p, items, byValue, RUN.stores, tradeLocked);
  p.inventory = placed.inventory;
  p.stash = placed.stash;
  p.records.banked += items.length;
  saveProfile(p);
  emit('spoilsBanked');
  const spoils = new Set(items);
  return {
    inventory: placed.inventory.filter((it) => spoils.has(it)).length,
    stash: placed.stash.filter((it) => spoils.has(it)).length,
    discarded: placed.overflow.length,
  };
}

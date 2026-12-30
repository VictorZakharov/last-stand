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
import { seedPr1859Quest } from './pr1859Quest'; // PR 1859's quest seed: to remove, unbind these lines only
import { seedPr1130Trials } from './pr1130Trials'; // PR 1130's test progress: to remove, unbind these lines only
import { seedPr1286Skills, takePr1286Roster } from './pr1286Skills'; // PR 1286's test skills
import { seedPr1492Seeker } from './pr1492Seeker';
import { resetPr1286Quest } from './pr1286Reset'; // PR 1286's reset: to remove, unbind these lines only
import { shortIds, slimProfile } from './slim';
import { arrangeCells, otherStore, placeBanked, putInCell, sortStores, splitOldStore, swapCells, type Cells, type ItemOrder, type StoreId } from './stores';
import { seedPr1025Gear } from './pr1025Gear'; // PR 1025's test gear: to remove, unbind these lines only
import { seedPr1304Trophies } from './pr1304Trophies'; // PR 1304's test trophies: to remove, unbind these lines only
import { seedPr1352Homestead } from './pr1352Homestead'; // PR 1352's Homestead seed: to remove, unbind these lines only
import { seedPr1376Bows } from './pr1376Bows'; // PR 1376's test bows: to remove, unbind these lines only
import { seedPr1384Gear } from './pr1384Gear'; // PR 1384's wardrobe
import { seedPr1302Gear } from './pr1302Gear'; // PR 1302's test gear: to remove, unbind these lines only
import { seedPr1349Stash } from './pr1349Stash'; // PR 1349's test stash: to remove, unbind these lines only
import { seedPr1339Gear } from './pr1339Gear'; // PR 1339's full bag and stash: to remove, unbind these lines only
import { seedPr1403Drag } from './pr1403Drag'; // PR 1403's full bag: to remove, unbind these lines only
import { seedPr1321Curios } from './pr1321Curios'; // PR 1321's test curios: to remove, unbind these lines only
import { seedPr1414Curios } from './pr1414Curios'; // PR 1414's test curios: to remove, unbind these lines only
import type { Item, Profile, Slot } from '../types';
import { emit } from '../events';
import { BANKS_NAMED, banksStored, forgetOwed, oweBank, owedTo, type Bank } from './keptBanks';
import { placesOff, takenOff, type Hands, type Room } from './wear';
import { forgetSaves, keptSave } from './savesKept';
import { saveRefused, storeRefused, unstoredSave } from './unstored';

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
  seedPr1859Quest(p); // PR 1859's quest seed
  seedPr1073Insights(p, true); // PR 1073's test Insights
  seedPr1025Gear(p, true); // PR 1025's test gear
  seedPr1304Trophies(p); // PR 1304's test trophies
  seedPr1302Gear(p, true); // PR 1302's test gear
  seedPr1349Stash(p, true); // PR 1349's test stash
  seedPr1339Gear(p); // PR 1339's full bag and stash
  seedPr1352Homestead(p); // PR 1352's Homestead seed
  seedPr1376Bows(p, true); // PR 1376's test bows
  seedPr1384Gear(p, true); // PR 1384's wardrobe
  seedPr1403Drag(p, true); // PR 1403's full bag
  seedPr1321Curios(p, true); // PR 1321's test curios
  seedPr1414Curios(p, true); // PR 1414's test curios
  seedPr1130Trials(p, true); // PR 1130's test progress
  seedPr1286Skills(p); // PR 1286's test skills
  resetPr1286Quest(p); // PR 1286's reset
  arrange(p);
  return p;
}

/** `p`'s cells made to fit its stores as they are now (`arrangeCells`): an item that left leaves its cell empty, a
 *  new one takes the cell of the one it took the place of (`took`) or the first free. Before every save, so a move
 *  leaves every other item where it stood. */
function arrange(p: Profile, took?: ReadonlyMap<string, string>): void {
  p.cells = {
    inventory: arrangeCells(p.inventory, p.cells?.inventory, RUN.stores.inventory, took),
    stash: arrangeCells(p.stash, p.cells?.stash, RUN.stores.stash, took),
  };
}

/** A store's cells, each an item's id or null, in the order its grid draws them. */
export function cellsOf(p: Profile, store: StoreId): Cells {
  return arrangeCells(p[store], p.cells?.[store], RUN.stores[store]);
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

/** Read a profile and report any migration (of its stores, its items' ids) that needs saving when the hero is played. */
function read(key: string, classId: string, repair?: { needed: boolean }): Profile | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const p = JSON.parse(raw);
  if (!p || !p.equipped || !Array.isArray(p.stash)) return null;
  const strict = checkSum(p) === 'bad';
  delete p.storeCredit; // Untrusted balances from early shop previews never carry over.
  // Early Homestead preview saves used the curio's "globe" key for the floor globe too.
  for (const table of [p.furniture?.layout, p.furnitureOrders]) {
    if (table && typeof table === 'object' && Object.hasOwn(table, 'globe')) {
      table.tideGlobe ??= table.globe;
      delete table.globe;
    }
  }
  const split = splitStores(p);
  const cut = shortIds(p);
  // (gear over what honest play could roll is cut down: exactly, where the save was edited by hand; #1058)
  legalProfile(p, CLASSES[classId], strict);
  attune(p, classId);
  // (the stores trimmed to their sizes, the weakest let go; within them nothing moves: `placeBanked`)
  const { inventory, stash, took } = placeBanked(p, [], byValue, RUN.stores);
  const changed = inventory.length !== p.inventory.length || stash.length !== p.stash.length
    || inventory.some((item, i) => item !== p.inventory[i]) || stash.some((item, i) => item !== p.stash[i]);
  p.inventory = inventory;
  p.stash = stash;
  arrange(p, took);
  // The roster also reads inactive heroes through this path. Replace earned skills on
  // read, just as loadLoadout replaces their bindings, and persist on the next full load.
  const replaced = CLASSES[classId].replaced;
  const migrated = replaced && Array.isArray(p.trialSkills)
    && p.trialSkills.some((id: string) => Object.hasOwn(replaced, id));
  if (migrated) p.trialSkills = [...new Set(p.trialSkills.map((id: string) => Object.hasOwn(replaced, id) ? replaced[id] : id))];
  if (repair) repair.needed = split || cut || changed || !!migrated;
  p.records.bestBanked ??= {}; // older profiles: bestWave counts deaths too, so start over
  p.records.bestReached ??= { ...p.records.bestBanked }; // only banked waves have a known biome in old saves
  return p;
}

export function loadProfile(classId: string): Profile {
  // PR 1286's test skills. Persist first-time heroes as well, so the roster can read
  // their rewards before the first class switch. Ordinary loads never create other heroes.
  const roster = takePr1286Roster();
  const current = loadOne(classId);
  if (seedPr1492Seeker(current)) saveProfile(current);
  for (const id of roster) {
    const hero = id === classId ? current : loadOne(id);
    if (!hero.saved) saveProfile(hero);
  }
  creditOwed(current);
  return current;
}

function loadOne(classId: string): Profile {
  // (a hero whose save this browser refused: as he stands, storage having him as he was before)
  const unstored = unstoredSave(KEY(classId));
  if (unstored) return unstored;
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
      if (seedPr1859Quest(loaded)) saveProfile(loaded); // PR 1859's quest seed
      if (seedPr1073Insights(loaded, false)) saveProfile(loaded); // PR 1073's test Insights
      if (seedPr1025Gear(loaded, false)) saveProfile(loaded); // PR 1025's test gear
      if (seedPr1304Trophies(loaded)) saveProfile(loaded); // PR 1304's test trophies
      if (seedPr1302Gear(loaded, false)) saveProfile(loaded); // PR 1302's test gear
      if (seedPr1349Stash(loaded, false)) saveProfile(loaded); // PR 1349's test stash
      if (seedPr1339Gear(loaded)) saveProfile(loaded); // PR 1339's full bag and stash
      if (seedPr1352Homestead(loaded)) saveProfile(loaded); // PR 1352's Homestead seed
      if (seedPr1376Bows(loaded, false)) saveProfile(loaded); // PR 1376's test bows
      if (seedPr1384Gear(loaded, false)) saveProfile(loaded); // PR 1384's wardrobe
      if (seedPr1403Drag(loaded, false)) saveProfile(loaded); // PR 1403's full bag
      if (seedPr1321Curios(loaded, false)) saveProfile(loaded); // PR 1321's test curios
      if (seedPr1414Curios(loaded, false)) saveProfile(loaded); // PR 1414's test curios
      if (seedPr1130Trials(loaded, false)) saveProfile(loaded); // PR 1130's test progress
      if (seedPr1286Skills(loaded)) saveProfile(loaded); // PR 1286's test skills
      if (resetPr1286Quest(loaded)) saveProfile(loaded); // PR 1286's reset
      return loaded;
    }
    if (classId === 'mage' && saveSlot() === 1) {
      const old = read(LEGACY, classId);
      if (old) {
        old.classId = classId;
        seedPr1130Trials(old, false);
        seedPr1286Skills(old);
        resetPr1286Quest(old);
        saveProfile(old);
        localStorage.removeItem(LEGACY);
        return old;
      }
    }
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return fresh(classId);
}

/** The heroes of `slot` but `classId`'s, as storage has them (one this browser refused waits, and may never be stored). */
const othersStored = (classId: string, slot: number): Profile[] => CLASS_IDS
  .filter((id) => id !== classId && !unstoredSave(KEY(id, slot)))
  .map((id) => peekProfile(id, slot)).filter((other): other is Profile => !!other);

/** Saves `p` in the save slot in use, or in `slot` (a trade settled after the player switched slot: loot/trade.ts).
 *  Stored without what nothing reads (slim.ts). Whether the browser took it: refused, it's kept and tried again, and the player told (unstored.ts). */
export function saveProfile(p: Profile, slot = saveSlot()): boolean {
  p.saved = Date.now();
  arrange(p);
  const key = KEY(p.classId, slot);
  try { localStorage.setItem(key, signedProfile(slimProfile(p, othersStored(p.classId, slot)))); } catch {
    saveRefused(key, p, () => void saveProfile(p, slot));
    return false;
  }
  forgetSaves(key);
  if (slot === 1) cloudTouched();
  banksStored(p, slot);
  return true;
}

/** A read-only view of a class's profile (null: never played there), cached until the save is written.
 *  Playing the hero persists any migration. */
export function peekProfile(classId: string, slot: number): Profile | null {
  const unstored = unstoredSave(KEY(classId, slot));
  if (unstored) return unstored;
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
  // (its own alone: another slot's hero whose save was refused still waits, and there may be room for him now)
  for (const id of CLASS_IDS) forgetSaves(KEY(id, slot));
  if (slot === 1) forgetSaves(LEGACY);
  forgetOwed(slot);
  storeRefused();
  removeCookie(saveKey(CLASS_COOKIE, slot));
}

/** Start the class over (the other classes keep theirs). */
export function resetProfile(classId: string): Profile {
  const p = fresh(classId);
  saveProfile(p);
  return p;
}

/** The class picked last time in the lobby, in save slot `slot` (the one in use by default; a cookie). */
export function savedClass(fallback = DEFAULT_CLASS, slot = saveSlot()): string {
  const id = readCookie(saveKey(CLASS_COOKIE, slot));
  return id && Object.hasOwn(CLASSES, id) ? id : fallback;
}

/** Whether a hero was ever chosen or played in the save slot in use (a first visit has neither: it opens on the hero
 *  selection screen; a player from before it had played the mage without ever choosing). */
export const hasSavedClass = (): boolean =>
  readCookie(saveKey(CLASS_COOKIE)) !== null || CLASS_IDS.some((id) => peekProfile(id, saveSlot()) !== null);

export function saveClass(classId: string): void {
  writeCookie(saveKey(CLASS_COOKIE), classId);
  if (saveSlot() === 1) cloudTouched();
}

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

/** The slot a stored item goes on in when it's worn with no slot named (a click): its own, but a one-handed weapon
 *  fills an empty off-hand beside another one-hander. */
export function slotToWear(p: Profile, item: Item): Slot {
  const cls = CLASSES[p.classId];
  const main = p.equipped.weapon;
  return fitsOffhand(item, cls) && main && !isTwoHanded(main, cls) && !p.equipped.offhand ? 'offhand' : item.slot;
}

/** A store's fill, for the wearing rules (`wear.ts`). */
export const roomOf = (p: Profile, store: StoreId): Room => ({ held: p[store].length, size: RUN.stores[store] });

/** A class's hands, for the wearing rules (`wear.ts`). */
export function handsOf(p: Profile): Hands {
  const cls = CLASSES[p.classId];
  return { twoHanded: (it) => isTwoHanded(it, cls), slotsFor: (it) => slotsFor(p, it) };
}

/** How a stored item goes on (`equipItem`): `dropped`, the slot whose wearer takes the item's cell where two come off
 *  (a worn piece dragged onto it lands where it was let go); `spare`, the other store where it's open, for a second
 *  piece taken off its own store has no room for (the stash at the chest alone; the inventory always). */
export interface Wearing {
  dropped?: Slot;
  spare?: StoreId;
}

/** An item moved from a store into a slot: what that takes off (the slot's wearer, and a hand it can't share: a
 *  two-hander takes the off-hand off, an off-hand a two-hander) goes into the store it came from, the first into
 *  its cell, the second into the first free one, or the open other store's (`placesOff`), refused where there's
 *  none. Without a slot it goes in its own, except a one-handed weapon fills an empty off-hand next to another
 *  one-hander. Whether it went on. */
export function equipItem(p: Profile, itemId: string, to?: Slot, how: Wearing = {}): boolean {
  const store = storeOf(p, itemId);
  // (an item in an open trade's offer stays where it is until the trade is over: loot/trade.ts)
  if (!store || tradeLocked.has(itemId)) return false;
  const list = p[store];
  const idx = list.findIndex((i) => i.id === itemId);
  const item = list[idx];
  const slot = to ?? slotToWear(p, item);
  const hands = handsOf(p);
  if (!hands.slotsFor(item).includes(slot)) return false;
  const places = placesOff(p.equipped, item, slot, hands, roomOf(p, store), how.spare && roomOf(p, how.spare));
  if (!places) return false;
  const slotsOff = takenOff(p.equipped, item, slot, hands);
  const dropped = how.dropped;
  if (dropped && slotsOff.includes(dropped)) slotsOff.sort((a, b) => Number(b === dropped) - Number(a === dropped));
  const off = slotsOff.map((worn) => {
    const it = p.equipped[worn]!;
    delete p.equipped[worn];
    return it;
  });
  list.splice(idx, 1, ...off.filter((_, at) => places[at] === 'own'));
  // (a second piece its store has no room for goes to the open other store's first free cell)
  if (how.spare) p[how.spare].unshift(...off.filter((_, at) => places[at] === 'spare'));
  p.equipped[slot] = item;
  // (the first taken off takes the cell of the item put on)
  if (off.length) arrange(p, new Map([[off[0].id, item.id]]));
  saveProfile(p);
  emit('itemEquipped', item);
  return true;
}

/** The empty equipment slot `item` goes on in as it is, taking nothing off (its own slot first, then a hand that
 *  takes it): where a pick-up goes with the inventory full (from the owner: "when picking up but inventory is
 *  full... but wear slot is empty, it should use that instead"). Null: none. */
export function freeSlotFor(p: Profile, item: Item): Slot | null {
  const hands = handsOf(p);
  const slots = [slotToWear(p, item), ...hands.slotsFor(item)];
  return slots.find((slot) => hands.slotsFor(item).includes(slot) && !p.equipped[slot]
    && !takenOff(p.equipped, item, slot, hands).length) ?? null;
}

/** `item`, from outside the stores (a pick-up), put on in an empty slot it fits (`freeSlotFor`); whether it was. */
export function wearInFreeSlot(p: Profile, item: Item): boolean {
  const slot = freeSlotFor(p, item);
  if (!slot) return false;
  p.equipped[slot] = item;
  saveProfile(p);
  emit('itemEquipped', item);
  return true;
}

/** A worn item moved to the other hand (`to`: a dual-wielder's one-hander, main to off-hand or back), what that hand
 *  held, if anything, put in its place. Whether it moved (not where either doesn't fit the other's hand). */
export function swapWorn(p: Profile, from: Slot, to: Slot): boolean {
  const it = p.equipped[from];
  const other = p.equipped[to];
  if (!it || from === to || !slotsFor(p, it).includes(to) || (other && !slotsFor(p, other).includes(from))) return false;
  if (other) p.equipped[from] = other;
  else delete p.equipped[from];
  p.equipped[to] = it;
  saveProfile(p);
  emit('itemEquipped', it);
  return true;
}

/** A worn item taken off, into the inventory (or the stash, dropped on it at the chest): into cell `at` where it was
 *  dropped on an empty one, else the first free; nothing when that's full. */
export function unequip(p: Profile, slot: Slot, into: StoreId = 'inventory', at?: number): void {
  const it = p.equipped[slot];
  if (!it || isFull(p, into)) return;
  delete p.equipped[slot];
  intoCell(p, into, it, at);
  saveProfile(p);
}

/** An item moved between the inventory and the stash (at the chest), to `to` or else to the other store: into cell
 *  `at` where it was dropped on an empty one, else the first free, every other item left where it stands (its own
 *  cell left empty). Whether it moved (not when the store it goes to is full, nor while it's in a trade). */
export function moveItem(p: Profile, itemId: string, to?: StoreId, at?: number): boolean {
  const from = storeOf(p, itemId);
  if (!from || tradeLocked.has(itemId)) return false;
  const into = to ?? otherStore(from);
  if (into === from || isFull(p, into)) return false;
  const it = p[from].find((i) => i.id === itemId)!;
  p[from] = p[from].filter((i) => i !== it);
  intoCell(p, into, it, at);
  saveProfile(p);
  return true;
}

/** `it` put into `store`, in cell `at` where that's empty (the cells as they stand, so it's free of him), else the
 *  first free cell as the profile is saved. */
function intoCell(p: Profile, store: StoreId, it: Item, at?: number): void {
  const cells = cellsOf(p, store);
  p[store].unshift(it);
  if (at !== undefined) (p.cells ??= {})[store] = putInCell(cells, it.id, at);
}

/** An item put in another cell of its own store (a drag within its grid): onto another item of it (`ontoId`), the
 *  two swap cells; else into the empty cell `at`. Every other item stays in its cell. Whether it moved (not onto
 *  an item of the other store, a taken cell or its own, nor either while it's in a trade). */
export function placeWithin(p: Profile, itemId: string, ontoId: string | null, at?: number): boolean {
  const store = storeOf(p, itemId);
  if (!store || tradeLocked.has(itemId) || (ontoId !== null && tradeLocked.has(ontoId))) return false;
  if (ontoId !== null && storeOf(p, ontoId) !== store) return false;
  const cells = cellsOf(p, store);
  const to = ontoId !== null ? cells.indexOf(ontoId) : at ?? -1;
  if (ontoId === null && cells[to] !== null) return false;
  const next = swapCells(cells, cells.indexOf(itemId), to);
  if (next === cells) return false;
  (p.cells ??= {})[store] = next;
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
  // (each in the cell the other left)
  arrange(p, new Map([[itemId, ontoId], [ontoId, itemId]]));
  saveProfile(p);
  return true;
}

/** The inventory's items sorted by `order` from its first cell on, or `together` with the stash's as one list
 *  (`sortStores`). Whether anything moved: sorted already, nothing is saved. */
export function sortItems(p: Profile, order: ItemOrder, together: boolean): boolean {
  const before = { inventory: cellsOf(p, 'inventory'), stash: cellsOf(p, 'stash') };
  const sorted = sortStores(p, before, order, together, tradeLocked);
  const laid = {
    inventory: arrangeCells(sorted.inventory, undefined, RUN.stores.inventory),
    stash: together ? arrangeCells(sorted.stash, undefined, RUN.stores.stash) : before.stash,
  };
  const moved = (store: StoreId): boolean => laid[store].some((id, at) => id !== before[store][at]);
  if (!moved('inventory') && !moved('stash')) return false;
  p.inventory = sorted.inventory;
  p.stash = sorted.stash;
  p.cells = laid;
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

/** A floor pickup fills the bag first, then a compatible empty equipment slot, then the stash. */
export function addFromFloor(p: Profile, item: Item): 'inventory' | 'equipped' | 'stash' | false {
  if (addToInventory(p, item)) return 'inventory';
  if (wearInFreeSlot(p, item)) return 'equipped';
  if (isFull(p, 'stash')) return false;
  p.stash.unshift(item);
  saveProfile(p);
  return 'stash';
}

/** Keep the best gear that fits and report how many lower-ranked items were discarded. `id`: the bank's name, where
 *  its run has one, kept in the same write: the same bank again gives nothing (loot/keptBanks.ts). */
export function bankItems(p: Profile, items: Item[], id?: string): { inventory: number; stash: number; discarded: number } {
  if (id) {
    if (p.banks?.includes(id)) return { inventory: 0, stash: 0, discarded: 0 };
    p.banks = [id, ...(p.banks ?? [])].slice(0, BANKS_NAMED);
  }
  const placed = placeBanked(p, items, byValue, RUN.stores, tradeLocked);
  p.inventory = placed.inventory;
  p.stash = placed.stash;
  arrange(p, placed.took);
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

/** `bank`, given to `p` here, that the browser didn't store: owed to him until it does. What the player is told. */
export const keepUnstored = (p: Profile, bank: Bank): string => oweBank({
  ...bank, hero: p.classId, slot: saveSlot(),
  items: bank.items.slice().sort(byValue).slice(0, RUN.stores.inventory + RUN.stores.stash),
});

/** The banks owed to `p` (loot/keptBanks.ts) given to him, each he hasn't had. How many items they held. */
export function creditOwed(p: Profile): number {
  let items = 0;
  const banks = owedTo(p.classId, saveSlot());
  for (const bank of banks) {
    if (p.banks?.includes(bank.id)) continue;
    const { bestBanked } = p.records;
    bestBanked[bank.biome] = Math.max(bestBanked[bank.biome] ?? 0, bank.wave);
    p.records.bestWave = Math.max(p.records.bestWave, bank.wave);
    bankItems(p, bank.items, bank.id);
    items += bank.items.length;
  }
  // (one he has had, still owed as the account wasn't told so: stored, it's settled)
  if (banks.length) saveProfile(p);
  return items;
}

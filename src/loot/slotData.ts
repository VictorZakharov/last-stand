// A save slot's whole content as plain data (cloud saves, #504): every key a slot keeps, read, written, moved and
// erased as one. A hero's part is his class's entries (profile, loadouts per weapon style, stash filter, a preview's
// test-gear marks), the slot's own is the class last played. Values stay as stored (strings), so a move or an upload
// changes nothing in them. Names are given as slot 1's (the keys from before there were slots); `saveKey` makes
// another slot's.
import { CLASS_IDS } from '../data/classes/index';
import { readCookie, writeCookie, removeCookie } from '../core/cookies';
import { SAVE_SLOTS, saveKey } from './saveSlots';
import { forgetSaves } from './savesKept';
import { storeRefused, unstoredSave } from './unstored';
import type { HeldStyle } from '../types';

// (every way a loadout is kept: how the weapons are held, the school of the weapon held or `bare`, loadout.ts)
const STYLES: (HeldStyle | null)[] = [null, 'shield', 'twoHanded', 'dual', 'oneHanded', 'arcane', 'fire', 'lightning', 'healing', 'bare', 'crossbow'];
/** the class last played in the slot */
export const CLASS_ENTRY = 'last-stand-class';
/** slot 1's keys from before classes: the mage's (read as his, dropped as his are written) */
const LEGACY: Record<string, string> = {
  'last-stand.profile.mage.v1': 'last-stand.profile.v1',
  'last-stand.stash-filter.mage.v1': 'last-stand.stash-filter.v1',
};

interface Entry { name: string; cookie: boolean }

/** Every entry a class's hero keeps in a slot. */
export function heroEntries(classId: string): Entry[] {
  return [
    { name: `last-stand.profile.${classId}.v1`, cookie: false },
    { name: `last-stand.stash-filter.${classId}.v1`, cookie: false },
    { name: `last-stand.pr423-gear.${classId}`, cookie: false },
    { name: `last-stand.pr499-gear.${classId}`, cookie: false },
    { name: `last-stand.pr487-staffs.${classId}`, cookie: false },
    { name: `last-stand.pr1025-gear.${classId}`, cookie: false }, // PR 1025's test gear
    { name: `last-stand.pr1073-insights.${classId}`, cookie: false }, // PR 1073's test Insights
    ...STYLES.map((style) => ({ name: `last-stand-loadout-${classId}${style ? '-' + style : ''}`, cookie: true })),
  ];
}

/** What a save slot has seen once, every hero of it alike (JSON lists of ids; from the owner: the battlegrounds' intros
 *  "once per account/save slot", and the Trials' scenes as Kenneth had them, "even if you switch characters... you only
 *  discover it once"): the battlegrounds' first visits (game/biomeIntroSeen.ts `SEEN_KEY`) and the Trials' scenes
 *  (game/discovered.ts `DISCOVERED_KEY`), named as slot 1's (their keys from when they were one a device). Slot 1's go
 *  to the cloud save in its `shared` part (loot/cloud.ts). */
export const SEEN_LISTS = ['last-stand.biome-intros', 'last-stand.discovered', 'last-stand.pet-friends'];
/** set once the lists kept one a device were given to each slot (`seenPerSlot`) */
const SEEN_PER_SLOT = 'last-stand.seen-per-slot.v1';

const slotEntries = (): Entry[] => [
  ...CLASS_IDS.flatMap(heroEntries),
  { name: CLASS_ENTRY, cookie: true },
  ...SEEN_LISTS.map((name) => ({ name, cookie: false })),
];

/**
 * The lists of what's been seen made a slot's, once: they were one a device, kept under slot 1's names, every slot
 * reading them. A slot 2 or 3 with heroes and no list of its own is given that list, so an update replays nothing a
 * player has seen; an empty slot is given none, and sees each scene once as it's played.
 */
export function seenPerSlot(): void {
  try {
    if (localStorage.getItem(SEEN_PER_SLOT) !== null) return;
    for (const slot of SAVE_SLOTS) {
      if (slot === 1 || slotEmpty(slot)) continue;
      for (const name of SEEN_LISTS) {
        const device = localStorage.getItem(name);
        if (device !== null && localStorage.getItem(saveKey(name, slot)) === null) {
          localStorage.setItem(saveKey(name, slot), device);
        }
      }
    }
    localStorage.setItem(SEEN_PER_SLOT, '1');
  } catch { /* storage unavailable: each slot reads what it has */ }
}

/** A slot's lists of what's been seen erased with its heroes. */
export function eraseSeen(slot: number): void {
  seenPerSlot();
  for (const name of SEEN_LISTS) writeSeen(name, slot, null);
}

/** A slot's list of what's been seen written (`null`: removed), told to this page as another tab's write is told (a
 *  `storage` event, which the browser sends other tabs alone): what keeps it in memory reads it again
 *  (game/discovered.ts). A cloud download, a slot's move or its erasing writes it under the game. */
export function writeSeen(name: string, slot: number, value: string | null): void {
  const key = saveKey(name, slot);
  try {
    const before = localStorage.getItem(key);
    if (before === value) return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    const told = { key, oldValue: before, newValue: value, storageArea: localStorage };
    window.dispatchEvent(new StorageEvent('storage', told));
  } catch { /* storage unavailable: the slot keeps what it had */ }
}

/** what the player is told when a write of ours is refused */
export const NOT_STORED = 'This browser has no room for your heroes.';

/** entry name (slot 1's) -> its value as stored */
export type Entries = Record<string, string>;

function read(entry: Entry, slot: number): string | null {
  const name = saveKey(entry.name, slot);
  try {
    if (entry.cookie) return readCookie(name);
    return localStorage.getItem(name) ?? (slot === 1 && LEGACY[entry.name] ? localStorage.getItem(LEGACY[entry.name]) : null);
  } catch { return null; }
}

/** An entry written to `slot` (null: removed). Whether the browser took it: refused, the slot keeps what it had. */
function write(entry: Entry, slot: number, value: string | null): boolean {
  const name = saveKey(entry.name, slot);
  try {
    if (entry.cookie) {
      if (value === null) removeCookie(name);
      else writeCookie(name, value);
      return true;
    }
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
    if (slot === 1 && LEGACY[entry.name]) localStorage.removeItem(LEGACY[entry.name]);
    // (a hero's save written under profile.ts: read again when next asked for)
    forgetSaves(name);
    if (slot === 1 && LEGACY[entry.name]) forgetSaves(LEGACY[entry.name]);
    return true;
  } catch { return false; /* storage unavailable or full: a save of ours still waiting for it waits on */ }
}

/** Every one of `entries` written to `slot` as `given`, those not given removed. Whether the browser took them all. */
const writeAll = (entries: Entry[], slot: number, given: Entries): boolean =>
  entries.map((entry) => write(entry, slot, given[entry.name] ?? null)).every(Boolean);

/** What a set of entries holds in `slot`. */
function readAll(entries: Entry[], slot: number): Entries {
  const out: Entries = {};
  for (const entry of entries) {
    const value = read(entry, slot);
    if (value !== null) out[entry.name] = value;
  }
  return out;
}

/** A hero's entries in `slot` ({} if he never played there). */
export const readHero = (classId: string, slot: number): Entries => readAll(heroEntries(classId), slot);

/** A hero's entries written to `slot` as given: any of his not given are removed. Whether the browser took them:
 *  refused, he is put back as he was. */
export function writeHero(classId: string, slot: number, entries: Entries): boolean {
  const before = readHero(classId, slot);
  if (writeAll(heroEntries(classId), slot, entries)) return true;
  writeAll(heroEntries(classId), slot, before);
  return false;
}

/** Whether a hero's own save is refused still (unstored.ts): storage has him as he was before what he did since. */
export const heroUnstored = (classId: string, slot: number): boolean =>
  unstoredSave(saveKey(heroEntries(classId)[0].name, slot)) !== null;

/** Whether a hero ever played in `slot` (his profile is kept, or waits for the browser to take it). */
export const heroIn = (classId: string, slot: number): boolean =>
  read(heroEntries(classId)[0], slot) !== null || heroUnstored(classId, slot);

/** Whether `slot` holds nothing: a fresh start. */
export const slotEmpty = (slot: number): boolean => !CLASS_IDS.some((id) => heroIn(id, slot));

/** A whole slot. */
export const readSlot = (slot: number): Entries => readAll(slotEntries(), slot);

/** A whole slot written as given: every entry not given is removed. Whether the browser took its heroes (a list of
 *  what's been seen that it refuses plays its scenes again, no more). */
export function writeSlot(slot: number, entries: Entries): boolean {
  for (const name of SEEN_LISTS) writeSeen(name, slot, entries[name] ?? null);
  return writeAll(slotEntries().filter(({ name }) => !SEEN_LISTS.includes(name)), slot, entries);
}

/** `contents[i]` written to slot i + 1. Whether the browser took them all. */
const writeSlots = (contents: Entries[]): boolean =>
  contents.map((entries, i) => writeSlot(i + 1, entries)).every(Boolean);

/** Slots rearranged at once: `order[i]` is the slot whose content goes to slot i + 1 (0: left empty). Each is read
 *  before any is written, so a shift never reads what it just wrote. Throws, every slot as it was, where this browser
 *  won't store a hero: moved while his own save waited, he was moved as he was before it, and the wait let go. */
export function rearrangeSlots(order: number[]): void {
  seenPerSlot();
  if (!storeRefused()) throw new Error(`${NOT_STORED} Free some of its storage, then try again.`);
  const before = order.map((_, i) => readSlot(i + 1));
  const moved = order.map((from) => (from ? before[from - 1] : {}));
  const empty = order.map(() => ({}));
  if (writeSlots(moved)) return;
  // (a slot written over another is held twice meanwhile, which a nearly full browser refuses: emptied first, it fits)
  writeSlots(empty);
  if (writeSlots(moved)) return;
  writeSlots(empty);
  writeSlots(before);
  throw new Error(`${NOT_STORED} Your save slots are as they were.`);
}

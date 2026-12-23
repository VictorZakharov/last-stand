// Banks this browser refused to store (its storage full, or closed to the page), kept until it takes them: here, and
// on the player's own account where the page has one (`bankKeeper` of net/transport.ts: server/patch/banks.ts's), so a
// reload finds them again. Each is known by its run and seat (`runHooks.bankId`). A profile names the last banks it was given
// in the same write as their items (`Profile.banks`), so one that comes again is let go, never given twice. Only a
// run with a name is kept so: the regular game's banks have none, and nothing here runs for them.
import { cleanItem } from './trade';
import { legalFrom } from './legal';
import { LEGAL } from '../data/legal';
import { SPOILS_UNSTORED } from './unstored';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import { CLASS_IDS } from '../data/classes/index';
import type { Item, Profile } from '../types';

/** What a run paid: its name, and the battleground, wave and spoils of it. */
export interface Bank { id: string; biome: BiomeId; wave: number; items: Item[] }
/** A bank owed to the hero `hero` of save slot `slot`. */
export interface KeptBank extends Bank { hero: string; slot: number }

/** Where the page's player keeps banks off this browser: the whole list read, and changed in place (nothing answered
 *  leaves it as it is). Either throws where it can't; `retryAfter` on the error is how long to wait (s). */
export interface BankKeeper {
  load(): Promise<unknown>;
  change(fn: (list: unknown) => KeptBank[] | undefined): Promise<void>;
}

/** how many banks a profile names: more than are ever kept, so a kept one is never forgotten first */
export const BANKS_NAMED = 32;
/** how many banks the account keeps, the newest, and how much of it (bytes as JSON: a Patch save holds 256 KB) */
const KEPT_MOST = 8;
const KEPT_BYTES = 200_000;
/** the wait before the browser and the account are tried again (s), doubled each time to its most */
const RETRY = { first: 2, most: 60 };

let keeper: BankKeeper | null = null;
let storeAgain: () => void = () => undefined;
/** the banks owed, and the names of those stored since, still to be taken off the account */
const owed = new Map<string, KeptBank>();
const settled = new Set<string>();
/** whether the account holds what `owed` and `settled` say, as far as it's known */
let told = true;
let wait = RETRY.first;
let timer: ReturnType<typeof setTimeout> | undefined;
let telling = false;

export const owedTo = (hero: string, slot: number): KeptBank[] =>
  [...owed.values()].filter((bank) => bank.hero === hero && bank.slot === slot);

/** `bank` owed until its profile is stored. What the player is told of it. */
export function oweBank(bank: KeptBank): string {
  owed.set(bank.id, bank);
  told = false;
  tell();
  return SPOILS_UNSTORED;
}

/** Save slot `slot` erased: what its heroes were owed goes with them. */
export function forgetOwed(slot: number): void {
  for (const bank of [...owed.values()]) {
    if (bank.slot !== slot) continue;
    owed.delete(bank.id);
    settled.add(bank.id);
    told = false;
  }
  if (!told) tell();
}

/** Profile `p` as it's now in the browser's storage: the banks it names are settled. */
export function banksStored(p: Profile, slot: number): void {
  if (!owed.size) return;
  for (const { id } of owedTo(p.classId, slot)) {
    if (!p.banks?.includes(id)) continue;
    owed.delete(id);
    settled.add(id);
    told = false;
  }
  if (!told) tell();
}

/** At boot: the banks `account` still keeps, owed again (`heard`), `again` storing the hero in play when it's to be
 *  tried again. An account that can't be read now is read later. */
export async function openKeptBanks(account: BankKeeper, again: () => void, heard: () => void): Promise<void> {
  keeper = account;
  storeAgain = again;
  try {
    for (const bank of readBanks(await account.load())) if (!settled.has(bank.id)) owed.set(bank.id, bank);
    heard();
    if (!told) tell();
  } catch (error) { later(error, () => void openKeptBanks(account, again, heard)); }
}

/** The account told what's owed and what no longer is, until it takes it; the browser tried again meanwhile. */
function tell(): void {
  if (telling || timer !== undefined) return;
  telling = true;
  void toldAccount().then(() => undefined, (error) => error).then((error) => {
    telling = false;
    if (owed.size || !told) later(error, () => { if (owed.size) storeAgain(); if (owed.size || !told) tell(); });
    else wait = RETRY.first;
  });
}

async function toldAccount(): Promise<void> {
  if (told || !keeper) return;
  told = true;
  const gone = [...settled];
  try {
    await keeper.change((list) => {
      const had = readBanks(list);
      const kept = [...had.filter(({ id }) => !settled.has(id) && !owed.has(id)), ...owed.values()];
      return JSON.stringify(kept) === JSON.stringify(had) ? undefined : newest(kept);
    });
  } catch (error) {
    told = false;
    throw error;
  }
  for (const id of gone) settled.delete(id);
}

function later(error: unknown, then: () => void): void {
  const asked = (error as { retryAfter?: number } | undefined)?.retryAfter;
  clearTimeout(timer);
  timer = setTimeout(() => { timer = undefined; then(); }, Math.max(wait, asked ?? 0) * 1000);
  wait = Math.min(RETRY.most, wait * 2);
}

/** The newest of `banks` that the account has room for. */
function newest(banks: KeptBank[]): KeptBank[] {
  let kept = banks.slice(-KEPT_MOST);
  while (kept.length > 1 && JSON.stringify(kept).length > KEPT_BYTES) kept = kept.slice(1);
  return kept;
}

/** The account's list as banks we can give: the page can write it, so each is held to what an honest one is. */
function readBanks(list: unknown): KeptBank[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((bank: KeptBank) => {
    if (!bank || typeof bank.id !== 'string' || !bank.id || !Array.isArray(bank.items)) return [];
    if (!CLASS_IDS.includes(bank.hero) || !BIOME_IDS.includes(bank.biome)) return [];
    if (!Number.isInteger(bank.slot) || !Number.isSafeInteger(bank.wave) || bank.wave < 1) return [];
    const items = bank.items.flatMap((raw) => cleanItem(raw) ?? []);
    for (const item of items) legalFrom(item, bank.wave + LEGAL.ilvlAhead);
    return [{ id: bank.id, hero: bank.hero, slot: bank.slot, biome: bank.biome, wave: bank.wave, items }];
  });
}

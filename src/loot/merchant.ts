// Odo accepts banked inventory gear for store credit or a purchase. Change
// stays with this hero across stock rotations. Nothing unbanked is traded.
import { creditOf, quote } from './storeCredit';
import { CLASSES } from '../data/classes/index';
import { saveSlot } from './saveSlots';
import { exchangeFurniture, furniturePayment } from './decor';
import { tradeLocked } from './trade';
import { RUN } from '../data/balance';
import { SLOTS } from '../data/items';
import {
  AFFORD_SHARE, CUT, RARITY_VALUE, RESTOCK_RUNS, STOCK_RARITIES, STOCKED_FROM, TRADED, VALUE_PER_LEVEL, type TradedRarity,
} from '../data/merchant';
import { makeItem } from './items';
import { saveProfile } from './profile';
import { randInt } from '../util';
import type { Item, Profile, Slot } from '../types';

/** Whether he takes `item`'s rarity: everything banked, common to ultimate. */
export const takes = (item: Item): boolean => (TRADED as readonly string[]).includes(item.rarity);

/** What `item` is worth to the merchant, in the cheapest common's (nothing, for what he doesn't take). */
export const worth = (item: Item): number => (takes(item) ? RARITY_VALUE[item.rarity as TradedRarity] : 0)
  * (1 + VALUE_PER_LEVEL * Math.max(0, item.ilvl - 1));

/** What he asks for a piece of his stock: its worth and his cut. */
export const price = (item: Item): number => worth(item) * CUT;

/** The item level his stock comes at: the best wave the hero has reached in any battleground. */
const stockLevel = (p: Profile): number => Math.max(1, ...Object.values(p.records.bestReached).map((w) => w ?? 1));

/** `rarity`, or the best rarity below it he sells at `level` (`STOCKED_FROM`). */
export function stockedAs(rarity: TradedRarity, level: number): TradedRarity {
  const best = TRADED.filter((r) => STOCKED_FROM[r] <= level && TRADED.indexOf(r) <= TRADED.indexOf(rarity));
  return best[best.length - 1] ?? 'common';
}

/**
 * A fresh stock for `p`'s class: a piece of each of `STOCK_RARITIES` he sells at its level, each of a slot of its own.
 * The dearer wares run to what the inventory can pay (what he's paid from): past the two cheap ones, each slot is held
 * to the best rarity its price still fits in the inventory's worth, never above what the wave sells, so an inventory of
 * ascendants meets legendaries and a poor one the mix as it was. An empty inventory pays for nothing above a common,
 * and every stock stays that mix.
 */
function freshStock(p: Profile): Item[] {
  const cls = CLASSES[p.classId];
  const slots: Slot[] = SLOTS.filter((s) => !cls.excludeSlots?.includes(s));
  // (shuffled, then dealt one each: as many pieces as slots at most)
  for (let i = slots.length - 1; i > 0; i--) {
    const j = randInt(0, i);
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const level = stockLevel(p);
  const cap = stockedAs('legendary', level);
  const carried = creditOf(p) + p.inventory.reduce((sum, it) => sum + worth(it), 0);
  return STOCK_RARITIES.slice(0, slots.length).map((rarity, i) => {
    const ilvl = level + randInt(0, 1);
    let sold = stockedAs(rarity, level);
    // (the two cheap wares stay cheap, whatever the inventory holds)
    if (i >= 2) {
      let next = TRADED[TRADED.indexOf(sold) + 1];
      while (next && TRADED.indexOf(next) <= TRADED.indexOf(cap)
        && RARITY_VALUE[next] * (1 + VALUE_PER_LEVEL * (ilvl - 1)) * CUT <= carried * AFFORD_SHARE) {
        sold = next;
        next = TRADED[TRADED.indexOf(sold) + 1];
      }
    }
    return makeItem({ slot: slots[i], rarity: sold, ilvl, cls });
  });
}

/** How many runs until he restocks (0: he restocks now). */
export function runsToRestock(p: Profile): number {
  const at = p.merchant?.restockedAt ?? -Infinity;
  return Math.max(0, at + RESTOCK_RUNS - p.records.runs);
}

/** His stock for `p` as it stands, restocked (and saved) first if it's due or he has none yet. */
export function stockOf(p: Profile): Item[] {
  if (!p.merchant || runsToRestock(p) === 0) {
    p.merchant = { stock: freshStock(p), restockedAt: p.records.runs };
    saveProfile(p);
  }
  return p.merchant.stock;
}

/** Deposit only gear still available in this hero's inventory. Reject a stale
 * selection as a whole, including a piece since locked for player trade. */
export function depositGear(p: Profile, ids: readonly string[]): boolean {
  const selected = new Set(ids);
  if (!selected.size || selected.size !== ids.length) return false;
  const items = p.inventory.filter(it => selected.has(it.id) && takes(it) && !tradeLocked.has(it.id));
  if (items.length !== selected.size) return false;
  const q = quote(p, 0, items.reduce((sum, it) => sum + worth(it), 0));
  if (!q.valid || !q.change) return false;
  p.inventory = p.inventory.filter(it => !selected.has(it.id));
  p.storeCredit = q.ticks;
  saveProfile(p);
  return true;
}

/** `ids` from the inventory offered for his piece `wanted` (what he doesn't take counts for nothing and isn't given). */
export function offer(p: Profile, wanted: Item, ids: readonly string[]) {
  const given = p.inventory.filter((it) => ids.includes(it.id) && takes(it) && !tradeLocked.has(it.id));
  const furniture = furniturePayment(p, ids, 'gear');
  const full = p.inventory.length - given.length >= RUN.stores.inventory;
  const total = given.reduce((sum, it) => sum + worth(it), furniture.credit);
  const asked = price(wanted);
  const payment = quote(p, asked, total);
  return { given, furniture, full, payment, worth: total + payment.applied, price: asked, enough: !full && payment.valid };
}

/** The trade made: the pieces given leave the inventory for good (the merchant keeps them), his piece joins it and leaves
 *  his stock; saved. False (nothing changed) when what's given isn't worth what he asks or isn't all in the inventory. */
export function trade(p: Profile, wantedId: string, ids: readonly string[]): boolean {
  const stock = stockOf(p);
  const wanted = stock.find((it) => it.id === wantedId);
  if (!wanted) return false;
  const o = offer(p, wanted, ids);
  if (!o.enough || o.given.length + o.furniture.pieces.length !== ids.length || ids.length !== new Set(ids).size) return false;
  exchangeFurniture(p, saveSlot(), o.furniture.pieces, []);
  p.inventory = p.inventory.filter((it) => !ids.includes(it.id));
  p.storeCredit = o.payment.ticks;
  p.inventory.unshift(wanted);
  p.merchant!.stock = stock.filter((it) => it !== wanted);
  saveProfile(p);
  return true;
}

/**
 * The fewest pieces of the inventory worth what he asks for `wanted`, little over it: of the pieces of a lower rarity than
 * his (a player's own best is never offered for him), the best taken first until they're enough, as few as any can be;
 * then the last one taken swapped for the smallest piece left that's still enough, and any piece dropped that isn't
 * needed, the smallest first. An inventory worth too little gives all it has of them. Equipped gear is never in the inventory.
 */
export function fewestFor(p: Profile, wanted: Item): string[] {
  const rank = (it: Item): number => TRADED.indexOf(it.rarity as TradedRarity);
  const pieces = p.inventory.filter(it => takes(it) && !tradeLocked.has(it.id) && rank(it) < rank(wanted))
    .sort((a, b) => worth(b) - worth(a));
  const asked = price(wanted) - creditOf(p) - 1e-6;
  if (asked <= 0) return [];
  const total = (items: Item[]): number => items.reduce((sum, it) => sum + worth(it), 0);
  const picked: Item[] = [];
  for (const it of pieces) {
    if (total(picked) >= asked) break;
    picked.push(it);
  }
  if (total(picked) < asked) return picked.map((it) => it.id);
  // (the last one swapped for the smallest piece left that still pays: pieces run best first, so the last that fits)
  const rest = total(picked.slice(0, -1));
  const swap = pieces.filter((it) => !picked.includes(it) && rest + worth(it) >= asked).pop();
  if (swap && worth(swap) < worth(picked[picked.length - 1])) picked[picked.length - 1] = swap;
  for (const it of [...picked].sort((a, b) => worth(a) - worth(b))) {
    if (total(picked) - worth(it) >= asked) picked.splice(picked.indexOf(it), 1);
  }
  return picked.map((it) => it.id);
}

/** Why Auto-fill cheapest can't pay for `wanted` (null: it can), in plain words, one for each real reason: no ware chosen,
 *  nothing in the inventory he takes, nothing of a lower rarity than the ware (never the player's own epic for his), or all
 *  of that lesser gear together worth less than his price. */
export function fillReason(p: Profile, wanted: Item | null): string | null {
  if (!wanted) return 'Choose one of his wares first: Auto-fill picks the gear to pay for it.';
  if (creditOf(p) >= price(wanted) - 1e-6) return null;
  const taken = p.inventory.filter(it => takes(it) && !tradeLocked.has(it.id));
  if (!taken.length) return 'Nothing in your inventory he takes: bank some gear first.';
  const rank = (it: Item): number => TRADED.indexOf(it.rarity as TradedRarity);
  const lesser = taken.filter((it) => rank(it) < rank(wanted));
  if (!lesser.length) return `You have no gear of a lower rarity than ${wanted.name} for Auto-fill to offer: pick pieces by hand, or choose a cheaper ware.`;
  const have = creditOf(p) + lesser.reduce((sum, it) => sum + worth(it), 0);
  if (have < price(wanted) - 1e-6) {
    const f = (v: number): string => (v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
    return `Not enough: all your lesser gear is worth ${f(have)} of his ${f(price(wanted))}. It's all offered; add more by hand or choose a cheaper ware.`;
  }
  return null;
}

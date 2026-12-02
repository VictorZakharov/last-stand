// Odo's curios as the hero's own (data/decor.ts): which the save slot owns (every hero of it: the house of records is
// the slot's, as its trophies are), and a piece bought: paid for in gear from the stash as his trade is (each piece's
// worth to him, `worth` in loot/merchant.ts; anything above epic an epic's worth, as he'd never trade it but takes it
// for a trinket, no change given; nothing in an open trade's offer), the pieces given gone for good, the curio his,
// saved in the buying hero's profile. His trade itself (loot/merchant.ts) still takes nothing above epic. And where the slot's curios stand in the house of
// records: which piece on which display spot, `DISPLAY_MOST` at most, the rest in storage, arranged by the player
// (ui/screens/curios) and kept in the profile of the hero who arranged them last, the slot's newest shown. Decor
// alone: nothing a run reads.
import { CLASS_IDS } from '../data/classes/index';
import { DECOR, DECOR_IDS, DISPLAY_MOST, SPOT_IDS, type DecorId, type SpotId } from '../data/decor';
import { takes, worth } from './merchant';
import { RARITY_VALUE, VALUE_PER_LEVEL } from '../data/merchant';
import { peekProfile, saveProfile } from './profile';
import { saveSlot } from './saveSlots';
import { tradeLocked } from './trade';
import type { Item, Profile } from '../types';

const known = (id: string): id is DecorId => (DECOR_IDS as readonly string[]).includes(id);

/** The curios hero `p` bought (a saved id no longer in the data left out). */
export const decorOf = (p: Profile): DecorId[] => (p.decor ?? []).filter(known);

/** Every hero of the save slot in play: `current` (the hero played, freshest) and every other one as stored. */
function slotHeroes(current: Profile): Profile[] {
  const others = CLASS_IDS.filter((id) => id !== current.classId).map((id) => peekProfile(id, saveSlot()));
  return [current, ...others.filter((p): p is Profile => !!p)];
}

/** Every curio the save slot in play owns. */
export function slotDecor(current: Profile): Set<DecorId> {
  return new Set(slotHeroes(current).flatMap(decorOf));
}

/** Which curio stands on each display spot (a spot not in it is empty). */
export type Arrangement = Map<SpotId, DecorId>;

/** `spots` held to what may stand: known spots, pieces the slot owns, each on one spot alone, `DISPLAY_MOST` at most
 *  (the first in the menu's order kept). */
function heldTo(spots: Record<string, string>, owned: ReadonlySet<DecorId>): Arrangement {
  const shown: Arrangement = new Map();
  for (const spot of SPOT_IDS) {
    const id = spots[spot];
    if (!id || !known(id) || !owned.has(id) || [...shown.values()].includes(id)) continue;
    if (shown.size >= DISPLAY_MOST) break;
    shown.set(spot, id);
  }
  return shown;
}

/**
 * Where the slot's curios stand: its newest arrangement among its heroes (`Profile.decorShown`), held to what may stand.
 * None arranged yet (a slot from before the menu): each piece owned on its own spot (`DecorDef.spot`), or the first free
 * one where another piece took it, while the cap allows, in the data's order.
 */
export function arrangementOf(current: Profile): Arrangement {
  const owned = slotDecor(current);
  const newest = slotHeroes(current).map((p) => p.decorShown).filter((d) => !!d)
    .sort((a, b) => b!.at - a!.at)[0];
  if (newest) return heldTo(newest.spots, owned);
  const spots: Record<string, string> = {};
  for (const id of DECOR_IDS) {
    // (the cap counted here, in the data's order: held to it by the spots' order instead, the first spots in the menu
    // filled and the table, the shelf and the stacks, last in it, stood bare with every piece owned)
    if (!owned.has(id) || Object.keys(spots).length >= DISPLAY_MOST) continue;
    const spot = !spots[DECOR[id].spot] ? DECOR[id].spot : SPOT_IDS.find((free) => !spots[free]);
    if (spot) spots[spot] = id;
  }
  return heldTo(spots, owned);
}

/** `shown` kept as the slot's arrangement, in `p`'s profile (the hero played), stamped now; saved. */
export function keepArrangement(p: Profile, shown: Arrangement): void {
  p.decorShown = { spots: Object.fromEntries(shown), at: Date.now() };
  saveProfile(p);
}

/**
 * Curio `id` put on `spot` (none: put away in storage), what was there put away: the arrangement after, or null where
 * it would show more than `DISPLAY_MOST` (a piece from storage onto an empty spot with the cap reached). Pure: the
 * menu keeps it (`keepArrangement`).
 */
export function placed(shown: Arrangement, id: DecorId, spot: SpotId | null): Arrangement | null {
  const after: Arrangement = new Map([...shown].filter(([, there]) => there !== id));
  if (!spot) return after;
  after.set(spot, id);
  return after.size > DISPLAY_MOST ? null : after;
}

/** A curio just bought set out: on its own spot, else the first free one, while the cap allows; else in storage. */
function setOut(p: Profile, id: DecorId): void {
  const shown = arrangementOf(p);
  if ([...shown.values()].includes(id) || shown.size >= DISPLAY_MOST) return;
  const spot = !shown.has(DECOR[id].spot) ? DECOR[id].spot : SPOT_IDS.find((s) => !shown.has(s));
  if (spot) keepArrangement(p, new Map([...shown, [spot, id]]));
}

/** What `item` is worth toward a curio: his trade's worth, and anything above epic an epic's of its level (a legendary
 *  pays for any curio; he gives no change). */
export function curioWorth(item: Item): number {
  if (takes(item)) return worth(item);
  return RARITY_VALUE.epic * (1 + VALUE_PER_LEVEL * Math.max(0, item.ilvl - 1));
}

/** What of the stash can pay for a curio: any piece, but what an open trade's offer holds; the least worth first. */
export const payableFor = (p: Profile): Item[] =>
  p.stash.filter((it) => !tradeLocked.has(it.id)).sort((a, b) => curioWorth(a) - curioWorth(b));

/**
 * The pieces of the stash that pay for curio `id` at least cost: the least worth first, so a few commons go before
 * anything better, until they're enough, then any piece dropped that isn't needed, the biggest first (none of the
 * hero's best gear given for a trinket). Empty when the whole stash he'd take is worth too little.
 */
export function payFor(p: Profile, id: DecorId): Item[] {
  const asked = DECOR[id].price - 1e-6;
  const picked: Item[] = [];
  let total = 0;
  for (const it of payableFor(p)) {
    if (total >= asked) break;
    picked.push(it);
    total += curioWorth(it);
  }
  if (total < asked) return [];
  for (const it of [...picked].sort((a, b) => curioWorth(b) - curioWorth(a))) {
    if (total - curioWorth(it) >= asked) {
      picked.splice(picked.indexOf(it), 1);
      total -= curioWorth(it);
    }
  }
  return picked;
}

/** The worth of `items` to him toward a curio. */
export const worthOf = (items: readonly Item[]): number => items.reduce((sum, it) => sum + curioWorth(it), 0);

/** Curio `id` bought by `p` with the stash's pieces `ids`: they leave the stash for good, the curio is his; saved.
 *  False (nothing changed) when they aren't all in the stash and his to give, or are worth less than he asks. */
export function buyDecor(p: Profile, id: DecorId, ids: readonly string[]): boolean {
  const unique = new Set(ids);
  const given = payableFor(p).filter((it) => unique.has(it.id));
  if (!unique.size || given.length !== unique.size || worthOf(given) < DECOR[id].price - 1e-6) return false;
  p.stash = p.stash.filter((it) => !unique.has(it.id));
  p.decor = [...decorOf(p).filter((d) => d !== id), id];
  saveProfile(p);
  setOut(p, id);
  return true;
}

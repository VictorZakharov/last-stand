// Odo's curios as the hero's own (data/decor.ts): which the save slot owns and how many of each (every hero of it: the
// player's house is the slot's, as its trophies are; a curio may be bought again, from Victor's review of #1076, "Should
// items appear on rotation even if you own 1 already?" "I'd say yes"), and a piece bought: paid for in gear from the stash as his trade is (each piece's
// worth to him by its rarity, `CURIO_WORTH` in data/decor.ts, his trade's up to epic; above it he'd never trade one
// but takes it for a trinket, no change given; nothing in an open trade's offer), the pieces given gone for good, the curio his,
// saved in the buying hero's profile. His trade itself (loot/merchant.ts) still takes nothing above epic. And where the slot's curios stand in the player's
// house (world/houses/home.ts): which piece on which display spot, `DISPLAY_MOST` at most, the rest in storage, arranged by the player
// (ui/screens/curios) and kept in the profile of the hero who arranged them last, the slot's newest shown. Decor
// alone: nothing a run reads.
import { CLASS_IDS } from '../data/classes/index';
import {
  AUTO_PLACE, CURIO_WORTH, DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId, type SpotOn,
} from '../data/decor';
import { VALUE_PER_LEVEL } from '../data/merchant';
import { peekProfile, saveProfile } from './profile';
import { saveSlot } from './saveSlots';
import { tradeLocked } from './trade';
import type { Item, Profile } from '../types';

const known = (id: string): id is DecorId => (DECOR_IDS as readonly string[]).includes(id);

/** The curios hero `p` bought, a copy an entry (a saved id no longer in the data left out). */
export const decorOf = (p: Profile): DecorId[] => (p.decor ?? []).filter((id): id is DecorId => known(id) && !DECOR[id].special);

/** Every hero of the save slot in play: `current` (the hero played, freshest) and every other one as stored. */
function slotHeroes(current: Profile): Profile[] {
  // (each other hero as stored is read once and kept till it's written: loot/savesKept.ts)
  const others = CLASS_IDS.filter((id) => id !== current.classId).map((id) => peekProfile(id, saveSlot()));
  return [current, ...others.filter((p): p is Profile => !!p)];
}

/** Every copy of a curio the slot's heroes own: those bought, and Hollis's Circlet once any of them has done his hunt
 *  (one, whoever did it: its pace is the hunt's, game/hollisQuest.ts `hollisMoveBonus`, wherever it stands), and the
 *  Marshal's Medallion once any has taken the challenges' reward (game/challengeReward.ts, its energy the same way). */
function slotPieces(current: Profile): DecorId[] {
  const heroes = slotHeroes(current);
  const gifts: DecorId[] = heroes.some((p) => p.questHollis?.done) ? ['circlet'] : [];
  if (heroes.some((p) => p.questChallenges?.done)) gifts.push('medallion');
  return [...heroes.flatMap(decorOf), ...gifts];
}

/** Every curio the save slot in play owns. */
export function slotDecor(current: Profile): Set<DecorId> {
  return new Set(slotPieces(current));
}

/** How many of each curio the save slot in play owns (every hero's copies counted). */
export function slotCopies(current: Profile): Map<DecorId, number> {
  const copies = new Map<DecorId, number>();
  for (const id of slotPieces(current)) copies.set(id, (copies.get(id) ?? 0) + 1);
  return copies;
}

/** How many of curio `id` stand out in `shown`. */
export const shownCopies = (shown: Arrangement, id: DecorId): number => [...shown.values()].filter((d) => d === id).length;

/** Which curio stands on each display spot (a spot not in it is empty). */
export type Arrangement = Map<SpotId, DecorId>;

/** `spots` held to what may stand: known spots, pieces the slot owns, no more of each out than it owns copies,
 *  `DISPLAY_MOST` at most (the first in the menu's order kept). */
function heldTo(spots: Record<string, string>, owned: ReadonlyMap<DecorId, number>): Arrangement {
  const shown: Arrangement = new Map();
  for (const spot of SPOT_IDS) {
    const id = spots[spot];
    if (!id || !known(id) || shownCopies(shown, id) >= (owned.get(id) ?? 0)) continue;
    if (shown.size >= DISPLAY_MOST) break;
    shown.set(spot, id);
  }
  return shown;
}

/** the arrangement's version: 2 since the curios stand in the player's house (an arrangement of the house of records,
 *  from before, puts every piece in the house's storage: from Victor's review of #1076, "owned curios placed there
 *  before move into the new house's storage") */
const HOUSE_ARRANGED = 2;

/**
 * Where the slot's curios stand: its newest arrangement among its heroes (`Profile.decorShown`), held to what may stand;
 * one made in the house of records (no `v`) stands nothing out, every piece in storage. None arranged yet (a slot
 * that has bought none): each piece owned on its own spot (`DecorDef.spot`), or the first free one where another piece
 * took it, while the cap allows, in the data's order.
 */
export function arrangementOf(current: Profile): Arrangement {
  const owned = slotCopies(current);
  const newest = slotHeroes(current).map((p) => p.decorShown).filter((d) => !!d)
    .sort((a, b) => b!.at - a!.at)[0];
  if (newest) return newest.v === HOUSE_ARRANGED ? heldTo(newest.spots, owned) : new Map();
  const spots: Record<string, string> = {};
  for (const id of DECOR_IDS) {
    // (the cap counted here, in the data's order: held to it by the spots' order instead, the first spots in the menu
    // filled and the table, the shelf and the stacks, last in it, stood bare with every piece owned)
    // (a special piece stays where it was given till it's set out: the circlet on its cushion in the records' cabinet)
    if (!owned.has(id) || DECOR[id].special || Object.keys(spots).length >= DISPLAY_MOST) continue;
    const spot = !spots[DECOR[id].spot] ? DECOR[id].spot : SPOT_IDS.find((free) => !spots[free]);
    if (spot) spots[spot] = id;
  }
  return heldTo(spots, owned);
}

/** `shown` kept as the slot's arrangement, in `p`'s profile (the hero played), stamped now; saved. */
export function keepArrangement(p: Profile, shown: Arrangement): void {
  p.decorShown = { spots: Object.fromEntries(shown), at: Date.now(), v: HOUSE_ARRANGED };
  saveProfile(p);
}

/**
 * Curio `id` put on `spot` (none: put away in storage), what was there put away: a copy from storage while the slot
 * has one there (`copies`, how many it owns), else the one out moved (the one on `from`, if it's there, else the
 * first); put away, the one on `from` (else the last out). The arrangement after, or null where it would show more
 * than `DISPLAY_MOST` (a piece from storage onto an empty spot with the cap reached). Pure: the menu keeps it
 * (`keepArrangement`).
 */
export function placed(shown: Arrangement, id: DecorId, spot: SpotId | null, copies = 1,
  from: SpotId | null = null): Arrangement | null {
  const after: Arrangement = new Map(shown);
  const out = [...shown].filter(([, there]) => there === id).map(([s]) => s);
  const moved = from && out.includes(from) ? from : spot ? out[0] : out[out.length - 1];
  if (!spot) {
    if (moved) after.delete(moved);
    return after;
  }
  if (after.get(spot) === id) return after;
  if (moved && (out.length >= copies || from === moved)) after.delete(moved);
  after.set(spot, id);
  return after.size > DISPLAY_MOST ? null : after;
}

/** How well a piece suits each furniture, the best 0: a grand piece on the round table or up on a bookcase, where it
 *  reads from across the room; a small one at the eye, on the desk, a shelf (the open one's or a bookcase's, among its
 *  books) or the mantel (a ring on a bookcase's top, 2.6 m up, was seen by no one); a grand one among a bookcase's
 *  books the last of all. */
const SUITS: Record<'grand' | 'plain', Record<SpotOn, number>> = {
  grand: { table: 0, bookcase: 1, stack: 2, loft: 2, mantel: 3, shelf: 4, desk: 5, caseShelf: 6 },
  plain: { desk: 0, shelf: 1, caseShelf: 1, mantel: 1, loft: 1, stack: 2, bookcase: 3, table: 4 },
};

/**
 * The curios `ids` laid out by Auto-place (the curios menu): as many as `AUTO_PLACE`'s spots hold, the finest first
 * (the dearest), each on the first of its spots that's free and suits it best, its spots taken in their order so the
 * pieces spread over the room and none stands by another; the rest in storage. Pure: the menu keeps it.
 */
export function autoPlaced(ids: readonly DecorId[]): Arrangement {
  const spots = AUTO_PLACE.spots.slice(0, Math.min(ids.length, DISPLAY_MOST));
  const finest = [...ids].sort((a, b) => DECOR[b].price - DECOR[a].price).slice(0, spots.length);
  const order = [...finest.filter((id) => DECOR[id].grand), ...finest.filter((id) => !DECOR[id].grand)];
  const shown: Arrangement = new Map();
  for (const id of order) {
    const suits = SUITS[DECOR[id].grand ? 'grand' : 'plain'];
    const free = spots.filter((s) => !shown.has(s));
    const best = Math.min(...free.map((s) => suits[DISPLAY_SPOTS[s].on]));
    shown.set(free.find((s) => suits[DISPLAY_SPOTS[s].on] === best)!, id);
  }
  return shown;
}

/** A curio just bought set out (a copy of one owned too): on its own spot, else the first free one, while the cap
 *  allows; else in storage. */
function setOut(p: Profile, id: DecorId): void {
  const shown = arrangementOf(p);
  if (shownCopies(shown, id) >= (slotCopies(p).get(id) ?? 0) || shown.size >= DISPLAY_MOST) return;
  const spot = !shown.has(DECOR[id].spot) ? DECOR[id].spot : SPOT_IDS.find((s) => !shown.has(s));
  if (spot) keepArrangement(p, new Map([...shown, [spot, id]]));
}

/** What `item` is worth toward a curio: its rarity's worth (`CURIO_WORTH`: his trade's up to epic), a tenth more a
 *  level as in his trade (he gives no change). */
export function curioWorth(item: Item): number {
  return CURIO_WORTH[item.rarity] * (1 + VALUE_PER_LEVEL * Math.max(0, item.ilvl - 1));
}

/** What of the inventory can pay for a curio: any piece, but what an open trade's offer holds; the least worth first
 *  (what he carries, as Odo's wares are paid for: #1116 split the stash into the inventory and the stash, and the
 *  stash's chest is in his house). */
export const payableFor = (p: Profile): Item[] =>
  p.inventory.filter((it) => !tradeLocked.has(it.id)).sort((a, b) => curioWorth(a) - curioWorth(b));

/**
 * The pieces of the inventory that pay for curio `id` at least cost: the least worth first, so a few commons go before
 * anything better, until they're enough, then any piece dropped that isn't needed, the biggest first (none of the
 * hero's best gear given for a trinket). Empty when all he carries that he'd take is worth too little.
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

/** Curio `id` bought by `p` with the inventory's pieces `ids`: they leave it for good, the curio is his; saved.
 *  False (nothing changed) when they aren't all in the inventory and his to give, or are worth less than he asks. */
export function buyDecor(p: Profile, id: DecorId, ids: readonly string[]): boolean {
  if (DECOR[id].special) return false;
  const unique = new Set(ids);
  const given = payableFor(p).filter((it) => unique.has(it.id));
  if (!unique.size || given.length !== unique.size || worthOf(given) < DECOR[id].price - 1e-6) return false;
  p.inventory = p.inventory.filter((it) => !unique.has(it.id));
  p.decor = [...decorOf(p), id];
  saveProfile(p);
  setOut(p, id);
  return true;
}

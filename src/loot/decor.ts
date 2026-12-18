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
import { furnitureLot } from '../furniture/data/furnitureLot';
import { CATALOGUE, CURIO_DELIVERY_MS, DELIVERY_MS, designs, type Design, type Orders } from '../furniture/data/joinery';
import type { Layout } from '../furniture/data/furniture';
import { position, readLayout } from '../furniture/game/furniture';
import {
  AUTO_PLACE, CURIO_WORTH, DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId,
  type SpotOn,
} from '../data/decor';
import { RARITY_VALUE, VALUE_PER_LEVEL } from '../data/merchant';
import { peekProfile, saveProfile } from './profile';
import { saveSlot } from './saveSlots';
import { tradeLocked } from './trade';
import type { Item, Profile } from '../types';

const known = (id: string): id is DecorId => (DECOR_IDS as readonly string[]).includes(id);

/** The curios hero `p` bought, a copy an entry (a saved id no longer in the data left out). */
export const decorOf = (p: Profile): DecorId[] => (p.decor ?? []).filter((id): id is DecorId => known(id) && !DECOR[id].special);

/** Every hero of the save slot in play: `current` (the hero played, freshest) and every other one as stored. */
function slotHeroes(current: Profile, slot = saveSlot()): Profile[] {
  // (each other hero as stored is read once and kept till it's written: loot/savesKept.ts)
  const others = CLASS_IDS.filter((id) => id !== current.classId).map((id) => peekProfile(id, slot));
  return [current, ...others.filter((p): p is Profile => !!p)];
}

/** Furniture and curios have separate timestamps. Moving a stool must not overwrite a newer curio arrangement. */
export function furnitureOf(current: Profile): Layout {
  const latest = slotHeroes(current).map(p => p.furniture).filter(f => f && Number.isFinite(f.at))
    .sort((a, b) => b!.at - a!.at)[0];
  const layout = readLayout(latest?.layout) ?? {};
  const orders = ordersOf(current);
  for (const id of designs) if (orders[id] !== 0) delete layout[id];
  return layout;
}

export interface HomePlan {
  name: string;
  at: number;
  layout: Layout;
  spots: Record<string, string>;
  angles: Record<string, number>;
}
export const planSlots = [0, 1, 2] as const;
export function plansOf(p: Profile) {
  const heroes = slotHeroes(p);
  return planSlots.map(i => heroes.map(h => h.homePlans?.[i])
    .filter((v): v is HomePlan => !!v && typeof v.name === 'string' && Number.isSafeInteger(v.at))
    .sort((a, b) => b.at - a.at)[0] as HomePlan | undefined);
}

/** `layout` with every design the slot doesn't own now (sold, traded away, still on its way) put back in storage:
 *  the names of those it placed. */
function ownedOnly(p: Profile, layout: Layout): string[] {
  const orders = ordersOf(p), left: string[] = [];
  for (const id of designs) {
    if (orders[id] === 0 || !(id in layout)) continue;
    if (!position(layout, id).stored) left.push(CATALOGUE[id].name);
    delete layout[id];
  }
  return left;
}

export function rememberPlan(p: Profile, index: number, name: string, draft: Layout): boolean {
  const validated = readLayout(draft, 'exact');
  if (validated) ownedOnly(p, validated);
  if (!validated || !Number.isInteger(index) || index < 0 || index >= planSlots.length) return false;
  const title = name.trim().slice(0, 24) || 'Layout ' + (index + 1);
  p.homePlans = (p.homePlans ?? []).slice(0, 3);
  p.homePlans[index] = { name: title, at: Math.max(Date.now(), (plansOf(p)[index]?.at ?? 0) + 1),
    layout: validated, spots: Object.fromEntries(arrangementOf(p)), angles: Object.fromEntries(turnsOf(p)) };
  saveProfile(p);
  return true;
}

/** What loading a saved layout did: `error` if nothing was restored, else the pieces it placed that the slot no
 *  longer owns (sold to Odo, traded away), left in storage while the rest is restored. */
export interface Restored { error: string; leftOut: string[] }

/** Restore both floors and displays together, or leave everything unchanged. A piece of the layout the slot no
 *  longer owns stays out of it and is named, so a sale or a trade never leaves a saved layout that can't load. */
export function restorePlan(p: Profile, index: number): Restored {
  const fail = (error: string): Restored => ({ error, leftOut: [] });
  const saved = plansOf(p)[index], layout = readLayout(saved?.layout, 'exact');
  if (!saved || !layout || !saved.spots || !saved.angles) return fail('This layout is unavailable.');
  for (const id of designs) {
    if (tradeLocked.has(homeKey(id)) && !position(layout, id).stored) return fail('Finish trading first.');
  }
  const leftOut = ownedOnly(p, layout);
  const shown = heldTo(saved.spots, slotCopies(p));
  if (shown.size !== Object.keys(saved.spots).length) return fail('A curio in this layout is missing.');
  const turns: Turns = new Map();
  for (const spot of shown.keys()) if (Number.isFinite(saved.angles[spot])) turns.set(spot, saved.angles[spot]);
  p.furniture = { at: Date.now(), layout };
  keepArrangement(p, shown, turns);
  return { error: '', leftOut };
}

export function keepFurniture(current: Profile, layout: Layout): void {
  current.furniture = { at: Date.now(), layout };
  saveProfile(current);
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
  const newest = newestKept(current);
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

/** How the curios on display are turned where the player turned them: a spot's turn in degrees, 0 up to 360, to the
 *  left as seen from above from facing the room as the spot does (a drag of the piece to the right turns it so), a
 *  spot not in it its curio's own way (`DecorDef.facing`). */
export type Turns = Map<SpotId, number>;

/** The slot's newest arrangement as kept (`Profile.decorShown`), or none. */
function newestKept(current: Profile): Profile['decorShown'] {
  return slotHeroes(current).map((p) => p.decorShown).filter((d) => !!d).sort((a, b) => b!.at - a!.at)[0];
}

/** the finest step a turn is kept to (degrees) */
const ANGLE_STEP = 0.1;

/** `degrees` as a turn is kept: 0 up to 360, to the tenth. */
export function angleOf(degrees: number): number {
  const kept = Math.round((((degrees % 360) + 360) % 360) / ANGLE_STEP) * ANGLE_STEP;
  return kept >= 360 - ANGLE_STEP / 2 ? 0 : Number(kept.toFixed(1));
}

/** How far turn `a` stands from turn `b` the short way round (degrees, -180 up to 180). */
export const angleApart = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

/** Whether turn `a` is curio `id`'s own way. */
const isOwnWay = (a: number, id: DecorId): boolean => Math.abs(angleApart(a, facingOf(id))) < ANGLE_STEP / 2;

/** A spot's turns as kept (`decorShown.angles`, degrees), or a save's from before free turns (`decorShown.turns`:
 *  quarter turns, 1 to 3, each read as so many right angles). */
function keptAngles(kept: Profile['decorShown']): [string, number][] {
  if (kept?.angles) return Object.entries(kept.angles).filter(([, a]) => Number.isFinite(a));
  const quarters = Object.entries(kept?.turns ?? {}).filter(([, q]) => q === 1 || q === 2 || q === 3);
  return quarters.map(([spot, q]) => [spot, q * 90]);
}

/** How the slot's curios on display are turned (`Turns`): its newest arrangement's, held to the spots a curio
 *  stands on and to their own way left out (a save from before turns: every piece its own way). */
export function turnsOf(current: Profile): Turns {
  const shown = arrangementOf(current);
  const turns: Turns = new Map();
  for (const [spot, a] of keptAngles(newestKept(current))) {
    const id = shown.get(spot as SpotId);
    if (id && !isOwnWay(a, id)) turns.set(spot as SpotId, angleOf(a));
  }
  return turns;
}

/** Curio `id`'s own way on a spot (`DecorDef.facing`), in degrees. */
export const facingOf = (id: DecorId): number => (DECOR[id].facing ?? 0) * 90;

/** How curio `id` on `spot` is turned by `turns` (its own way where the player left it). */
export const turnOn = (turns: ReadonlyMap<SpotId, number>, spot: SpotId, id: DecorId): number =>
  turns.get(spot) ?? facingOf(id);

/** `turns` as they stand after the arrangement `before` becomes `after`: a spot keeps its turn while the same curio
 *  stands on it, and any other going there starts its own way (from play, Kenneth's: "If new item is swapped for
 *  old one, rotation resets to defult"). Pure. */
export function carriedTurns(turns: ReadonlyMap<SpotId, number>, before: Arrangement, after: Arrangement): Turns {
  return new Map([...turns].filter(([spot]) => !!after.get(spot) && after.get(spot) === before.get(spot)));
}

/** `turns` with curio `id` on `spot` turned to `degrees`: its own way kept as no turn at all. Pure. */
export function turnedTo(turns: ReadonlyMap<SpotId, number>, spot: SpotId, id: DecorId, degrees: number): Turns {
  const after: Turns = new Map(turns);
  const a = angleOf(degrees);
  if (isOwnWay(a, id)) after.delete(spot);
  else after.set(spot, a);
  return after;
}

/** `shown` kept as the slot's arrangement, in `p`'s profile (the hero played), stamped now; saved. `turns`: how its
 *  curios are turned (none given: each spot keeps its turn while the same curio stands on it, `carriedTurns`). */
export function keepArrangement(p: Profile, shown: Arrangement, turns?: ReadonlyMap<SpotId, number>): void {
  const kept = turns ?? carriedTurns(turnsOf(p), arrangementOf(p), shown);
  const held = [...kept].filter(([spot, a]) => shown.has(spot) && !isOwnWay(a, shown.get(spot)!));
  p.decorShown = { spots: Object.fromEntries(shown), at: Date.now(), v: HOUSE_ARRANGED };
  if (held.length) p.decorShown.angles = Object.fromEntries(held.map(([spot, a]) => [spot, angleOf(a)]));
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
export function autoPlaced(ids: readonly DecorId[], available: (spot: SpotId) => boolean = () => true): Arrangement {
  const spots = AUTO_PLACE.spots.filter(available).slice(0, Math.min(ids.length, DISPLAY_MOST));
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
  return offerFor(p, DECOR[id].price);
}

export function offerFor(p: Profile, price: number): Item[] {
  const asked = price - 1e-6;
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

// A second copy may be ordered on a later day, even before the first is unpacked.
export function buyDecor(p: Profile, id: DecorId, ids: readonly string[], now: number): boolean {
  if (DECOR[id].special || !takePayment(p, DECOR[id].price, ids)) return false;
  const key = p.classId + '/' + id + '/' + now;
  p.curioOrders = { ...p.curioOrders, [key]: { id, at: now + CURIO_DELIVERY_MS } };
  saveProfile(p);
  return true;
}

export function curioOrdersOf(p: Profile) {
  const all: NonNullable<Profile['curioOrders']> = {};
  for (const hero of slotHeroes(p)) for (const [key, order] of Object.entries(hero.curioOrders ?? {})) {
    if (!order || !known(order.id) || DECOR[order.id].special || !Number.isSafeInteger(order.at) || order.at < 0) continue;
    if (!Object.hasOwn(all, key) || order.at < all[key].at) all[key] = order;
  }
  return all;
}

export const homeKey = (id: Design) => 'furniture:' + id;
export function storedDesigns(p: Profile): Design[] {
  const orders = ordersOf(p), layout = furnitureOf(p);
  return designs.filter(id => orders[id] === 0 && position(layout, id).stored);
}

/** What a stored design is worth given back to Odo: its price where curios and furniture are bought (the curio
 *  scale it was bought on), and in his gear trade its cost in that trade's own scale (`RARITY_VALUE`): on the curio
 *  scale a legendary is 50 where the gear trade counts it 125, so a design bought for legendaries came back there at
 *  40% of the gear it took, an ascendant's at 36% (the review of #1463). Equal from common to epic. */
export function designCredit(id: Design, scale: 'curio' | 'gear' = 'curio'): number {
  const [count, rarity] = CATALOGUE[id].cost;
  return scale === 'gear' ? count * RARITY_VALUE[rarity] : CATALOGUE[id].price;
}

export function furniturePayment(p: Profile, ids: readonly string[], scale: 'curio' | 'gear' = 'curio') {
  const pieces = ids.some(id => id.startsWith('furniture:'))
    ? storedDesigns(p).filter(id => ids.includes(homeKey(id)) && !tradeLocked.has(homeKey(id))) : [];
  return { pieces, credit: pieces.reduce((sum, id) => sum + designCredit(id, scale), 0) };
}

function takePayment(p: Profile, price: number, ids: readonly string[]): boolean {
  const unique = new Set(ids);
  const given = payableFor(p).filter((it) => unique.has(it.id));
  const used = furniturePayment(p, ids);
  if (!unique.size || unique.size !== ids.length || given.length + used.pieces.length !== unique.size
    || worthOf(given) + used.credit < price - 1e-6) return false;
  exchangeFurniture(p, saveSlot(), used.pieces, []);
  p.inventory = p.inventory.filter((it) => !unique.has(it.id));
  return true;
}

// A collected receipt always wins across the slot. A different hero may pick up the order.
export function ordersOf(current: Profile): Orders {
  const result: Orders = {};
  for (const hero of slotHeroes(current)) {
    const receipts = hero.furnitureOrders;
    if (!receipts) continue;
    for (const id of designs) {
      const at = receipts[id];
      if (at !== undefined && Number.isSafeInteger(at) && at >= 0) result[id] = Math.min(result[id] ?? Infinity, at);
    }
  }
  return result;
}

// A hero may have ordered a piece that another collected. Remove both receipts
// so the old order cannot reappear. The trade saves the accepting hero alongside
// the gear. Never mutate another hero's cached read-only profile.
export function exchangeFurniture(p: Profile, slot: number, give: Design[], get: Design[], live?: Profile): void {
  if (!give.length && !get.length) return;
  const changed = [...give, ...get];
  for (const saved of slotHeroes(p, slot)) {
    // (a stored `furniture` is read as it is: one with no layout threw here, after the gear was swapped)
    if (saved !== p && !changed.some(id => saved.furnitureOrders?.[id] !== undefined || saved.furniture?.layout?.[id])) continue;
    const hero = saved === p ? p : saved.classId === live?.classId ? live : structuredClone(saved);
    hero.furnitureOrders = { ...hero.furnitureOrders };
    for (const id of changed) {
      delete hero.furnitureOrders[id];
      if (hero.furniture?.layout) delete hero.furniture.layout[id];
    }
    if (hero === p) for (const id of get) hero.furnitureOrders[id] = 0;
    else saveProfile(hero, slot);
  }
}

export function orderFurniture(p: Profile, id: Design, ids: readonly string[], now: number, day: number): boolean {
  if (tradeLocked.has(homeKey(id))) return false;
  if (!furnitureLot(day).includes(id)) return false;
  if (ordersOf(p)[id] !== undefined || !takePayment(p, CATALOGUE[id].price, ids)) return false;
  p.furnitureOrders = { ...p.furnitureOrders, [id]: now + DELIVERY_MS };
  saveProfile(p);
  return true;
}

export function readyOrders(orders: Orders, now: number): Design[] {
  return designs.filter(id => !!orders[id] && orders[id]! <= now);
}

export function collectDelivery(p: Profile, now: number) {
  const furniture = readyOrders(ordersOf(p), now);
  const parcels = Object.entries(curioOrdersOf(p)).filter(([, o]) => o.at > 0 && o.at <= now);
  const curios = parcels.map(([, o]) => o.id);
  if (furniture.length) {
    p.furnitureOrders = { ...p.furnitureOrders };
    for (const id of furniture) p.furnitureOrders[id] = 0;
  }
  if (parcels.length) {
    // Preserve the previous positions and rotations. Set out each new copy only if there is room.
    const shown = arrangementOf(p), turns = turnsOf(p);
    p.curioOrders = { ...p.curioOrders };
    p.decor = [...decorOf(p), ...curios];
    for (const [key, { id }] of parcels) {
      p.curioOrders[key] = { id, at: 0 };
      if (shown.size >= DISPLAY_MOST) continue;
      const spot = !shown.has(DECOR[id].spot) ? DECOR[id].spot : SPOT_IDS.find(s => !shown.has(s));
      if (spot) shown.set(spot, id);
    }
    keepArrangement(p, shown, turns);
  } else if (furniture.length) saveProfile(p);
  return { furniture, curios };
}

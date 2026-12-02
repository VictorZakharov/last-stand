// Odo's curios on sale (data/decor.ts; his spots world/shopDecor.ts, the buy card ui/screens/decor): what each of his
// spots shows, a spot bought bare till he restocks it, and the restock: a sold spot stocked again once the hero
// has been out of the shop RESTOCK_AFTER (2 to 3 minutes of game time, picked at the sale), as he next comes in, never
// while he's in it. He shows only pieces the save slot doesn't own yet (each has a place of its own in the house of
// records, so a second would have nowhere to stand), never one twice; with none left, a spot stays bare. What's shown
// is this game's alone (kept for the page's life, not saved): a reload or another game stocks afresh.
import { G } from '../state';
import { DECOR, DECOR_IDS, RESTOCK_AFTER, ROTATE_AFTER, SHOP_SPOT_DEFS, SHOP_SPOTS, type DecorId } from '../data/decor';
import { villageObject } from './village';
import { slotDecor } from '../loot/decor';
import { shopDecor, whileShopShown } from '../world/shopDecor';
import { rand, randInt } from '../util';

/** how long the shop may go unshown between two frames and the hero still be counted in it (s) */
const AWAY_FROM = 0.5;

/** each spot's sale: how long after he leaves it's stocked again (s), or null while it shows a piece or was never sold */
const restockIn: (number | null)[] = Array.from({ length: SHOP_SPOTS }, () => null);
/** the game time the shop was last shown (s), and whether it's been stocked once */
let lastShown = -Infinity, stocked = false;

/** the pieces a spot of their own shows (the display table's), never stocked on another */
const KEPT_FOR = new Set(SHOP_SPOT_DEFS.flatMap((spot) => (spot.shows ? [spot.shows] : [])));

/** A piece for a spot: one the slot doesn't own and no spot shows, at random, a grand one for a grand spot and a plain
 *  one for the rest; none left, none. A spot that `shows` a piece of its own (the display table's goods) is stocked with
 *  it while the slot doesn't own it and no other spot shows it, and never shown elsewhere (`KEPT_FOR`). */
export function nextPiece(owned: ReadonlySet<DecorId>, shown: readonly (DecorId | null)[], grand = false,
  shows?: DecorId): DecorId | null {
  if (shows && !owned.has(shows) && !shown.includes(shows)) return shows;
  const left = DECOR_IDS.filter((id) => !!DECOR[id].grand === grand && !owned.has(id) && !shown.includes(id)
    && !KEPT_FOR.has(id));
  return left.length ? left[randInt(0, left.length - 1)] : null;
}

/** What each spot shows now. */
export function shopShows(): (DecorId | null)[] {
  const shop = shopDecor();
  return Array.from({ length: SHOP_SPOTS }, (_, i) => shop?.shownAt(i) ?? null);
}

/** Spot `i` shown with `id` (or bare), and its object named for it. */
function stock(i: number, id: DecorId | null): void {
  shopDecor()?.show(i, id);
  const o = villageObject(`shopDecor${i}`);
  if (o && id) {
    o.name = DECOR[id].name;
    o.verb = `Buy ${DECOR[id].name}`;
  }
}

/**
 * The hero come into the shop at game time `now`, having last been in it at `left`: the first time every spot is
 * stocked; after, each spot sold is stocked once he's been away its time, and a piece the slot has come to own another
 * way (a save slot switched, a partner's game) is swapped for one it doesn't.
 */
export function cameIn(now: number, left: number): void {
  const owned = slotDecor(G.profile);
  const shown = shopShows();
  for (let i = 0; i < SHOP_SPOTS; i++) {
    const id = shown[i];
    const due = restockIn[i];
    const rotate = now - left >= ROTATE_AFTER;
    const refill = !stocked || rotate || (id !== null && owned.has(id)) || (id === null && due !== null && now - left >= due);
    if (!refill) continue;
    shown[i] = null;
    const next = nextPiece(owned, shown, !!SHOP_SPOT_DEFS[i].grand, SHOP_SPOT_DEFS[i].shows);
    shown[i] = next;
    restockIn[i] = null;
    stock(i, next);
  }
  stocked = true;
}

/** The piece on spot `i` sold: the spot bare, its restock picked (counted from when he leaves the shop). */
export function soldFrom(i: number): void {
  stock(i, null);
  restockIn[i] = rand(RESTOCK_AFTER.least, RESTOCK_AFTER.most);
}

/** How long after he leaves spot `i` is stocked again (s), or null: it isn't waiting on a restock. */
export const restockOf = (i: number): number | null => restockIn[i];

/** For a harness (tools/lab): the shop as never stocked, every spot bare and no sale waiting. */
export function forgetShop(): void {
  for (let i = 0; i < SHOP_SPOTS; i++) {
    shopDecor()?.show(i, null);
    restockIn[i] = null;
  }
  stocked = false;
  lastShown = -Infinity;
}

// (each spot's object away while it's bare: not named, not near, not used)
for (let i = 0; i < SHOP_SPOTS; i++) {
  const o = villageObject(`shopDecor${i}`);
  if (o) o.away = () => shopDecor()?.shownAt(i) == null;
}

// (every frame the shop is shown, before it's drawn: a frame after a gap is his coming in)
whileShopShown(() => {
  const now = G.time;
  if (now - lastShown > AWAY_FROM) cameIn(now, lastShown);
  lastShown = now;
});

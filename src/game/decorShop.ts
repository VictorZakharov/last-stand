// Odo's curios on sale (data/decor.ts; his spots world/shopDecor.ts, the buying ui/screens/decor through his talk):
// four pieces at a time, set out afresh every 24 hours of real time (from Victor's review of #1076: "maybe once every
// 24 hours", "should be fewer at a time... to give more value, like 3-4"). The day's stock is picked from the day's
// number alone (`stockOf`), four places further along one shuffled catalogue each day.
// In co-op every game shows the host's day
// ("people would be seeing host's selection, so in shop everyone sees same"), asked as a guest comes in. A curio the
// slot owns may turn up and be bought again ("Should items appear on rotation even if you own 1 already?" "I'd say
// yes"). A piece bought is gone from its spot for that hero till the next day (`Profile.odoSold`): buying is each
// player's own.
import { G } from '../state';
import {
  DECOR, RESTOCK_EVERY, SHOP_SPOT_DEFS, SHOP_SPOTS, WARES, type DecorId,
} from '../data/decor';
import { villageObject } from './village';
import { saveProfile } from '../loot/profile';
import { shopDecor, whileShopShown } from '../world/shopDecor';
import { tellCurios } from '../world/curiosBuilt';
import { onMessages } from '../net/messages';
import { isHost, isGuest } from '../net/role';
import { sendControl, sendPeer } from '../net/session';
import { mulberry } from '../util';

/** how long the shop may go unshown between two frames and the hero still be counted in it (s) */
const AWAY_FROM = 0.5;
/** fixed so reloads and guests deal from the same catalogue */
const DAY_SEED = 0x6f646f;

/** the clock the day is read by (ms since the epoch): the browser's, or a harness's held one */
let clock: () => number = () => Date.now();
export const shopNow = (): number => Math.floor(clock());
/** the host's day, while this game is a guest that has heard it (null: its own) */
let hostDay: number | null = null;
/** the day the shop was last stocked for, and the game time it was last shown (s) */
let stockedDay: number | null = null, lastShown = -Infinity;

/** The day `now` falls in (days since the epoch, by `RESTOCK_EVERY`). */
export const dayOf = (now: number): number => Math.floor(now / RESTOCK_EVERY);

/** The day the shop shows now: the host's in co-op, else this game's own. */
export const shopDay = (): number => hostDay ?? dayOf(clock());

/** How long till the next day's lot is set out (ms), by this game's clock. */
export const msToNewLot = (): number => RESTOCK_EVERY - (clock() % RESTOCK_EVERY);

/** Space large models evenly through one shuffled circuit. Reserving both wide displays for them
 *  every day used to give a handful of models half the shop. Any piece fits a wide display. */
function rotation(): DecorId[] {
  const draw = mulberry(DAY_SEED);
  const large = WARES.filter(id => DECOR[id].grand);
  const small = WARES.filter(id => !DECOR[id].grand);
  const count = large.length;
  const through = (i: number) => Math.floor(i * count / WARES.length);
  return WARES.map((_, i) => {
    const pool = through(i + 1) > through(i) ? large : small;
    return pool.splice(Math.floor(draw() * pool.length), 1)[0];
  });
}

const catalogue = rotation();

/** Deal consecutive entries, including across the wrap. Swap a large piece off a narrow stand
 *  onto whichever wide display is free. Sold spots keep the same index all day. */
export function stockOf(day: number): DecorId[] {
  const start = (day * SHOP_SPOTS % catalogue.length + catalogue.length) % catalogue.length;
  const lot = SHOP_SPOT_DEFS.map((_, i) => catalogue[(start + i) % catalogue.length]);
  for (const [i, spot] of SHOP_SPOT_DEFS.entries()) {
    if (spot.grand || !DECOR[lot[i]].grand) continue;
    const wide = SHOP_SPOT_DEFS.findIndex((s, j) => s.grand && !DECOR[lot[j]].grand);
    if (wide >= 0) [lot[i], lot[wide]] = [lot[wide], lot[i]];
  }
  return lot;
}

/** The spots the hero in play has bought from on day `day`. */
function soldOn(day: number): readonly number[] {
  const sold = G.profile.odoSold;
  return sold && sold.day === day ? sold.spots : [];
}

/** What each spot shows now (null: bare). */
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
    o.verb = o.name;
  }
}

/** The shop stocked for the day it shows now, each spot the hero bought from today bare: done as he comes in, and as
 *  the host's day is heard. */
export function stockShop(): void {
  const day = shopDay();
  const pieces = stockOf(day);
  const sold = soldOn(day);
  for (let i = 0; i < SHOP_SPOTS; i++) stock(i, sold.includes(i) ? null : pieces[i] ?? null);
  stockedDay = day;
}

/** The piece on spot `i` bought by the hero in play: the spot bare for him till the next day, kept in his profile. */
export function soldFrom(i: number): void {
  const day = shopDay();
  G.profile.odoSold = { day, spots: [...new Set([...soldOn(day), i])] };
  saveProfile(G.profile);
  stock(i, null);
}

/** For a harness (tools/lab): the clock the day is read by held at `now` (ms; null: the browser's again), the shop
 *  stocked again for it. */
export function holdShopClock(now: number | null): void {
  clock = now === null ? () => Date.now() : () => now;
  stockShop();
}

/** For a harness: the host's day as a guest heard it (null: none heard), the shop stocked again for it. */
export function heardHostDay(day: number | null): void {
  hostDay = day;
  stockShop();
}

// (the day's stock told his room's build, which builds them off the page: world/curiosBuilt.ts)
tellCurios(() => {
  const day = shopDay();
  const sold = soldOn(day);
  return stockOf(day).filter((_, i) => !sold.includes(i));
});

// (each spot's object away while it's bare: not named, not near, not used)
for (let i = 0; i < SHOP_SPOTS; i++) {
  const o = villageObject(`shopDecor${i}`);
  if (o) o.away = () => shopDecor()?.shownAt(i) == null;
}

// (every frame the shop is shown, before it's drawn: a frame after a gap is his coming in, when a guest asks the host
// for its day; a day turned over while he's in stocks it afresh)
whileShopShown(() => {
  const now = G.time;
  if (now - lastShown > AWAY_FROM) {
    if (isGuest()) sendControl({ t: 'odoDay?' });
    else hostDay = null;
    stockShop();
  } else if (shopDay() !== stockedDay) stockShop();
  lastShown = now;
});

// (co-op: a guest asks the host's day as it comes in, and the host answers it alone)
onMessages(['odoDay?'], (_m, from) => {
  if (isHost()) sendPeer({ t: 'odoDay', day: dayOf(clock()) }, from);
});
onMessages(['odoDay'], (m) => {
  if (isGuest() && typeof m.day === 'number' && Number.isSafeInteger(m.day)) heardHostDay(m.day);
});

/** the spot whose curio the hero asked Odo about at its stand, till his talk takes it up */
let asked: { spot: number; id: DecorId } | null = null;

/** Remember the piece too, in case the stock changes during the walk to the counter. */
export function askAbout(spot: number): void {
  const id = shopShows()[spot];
  asked = id ? { spot, id } : null;
}

/** The spot asked about, taken up by Odo's talk as it opens (none asked: null), and forgotten. */
export function takeAsked(): { spot: number; id: DecorId } | null {
  const piece = asked;
  asked = null;
  return piece && shopDecor()?.shownAt(piece.spot) === piece.id ? piece : null;
}

/** How many of the day's curios still stand on his spots for the hero in play. */
export const curiosLeft = (): number => shopShows().filter((id) => id !== null).length;

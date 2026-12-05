// `lab decor`'s pool and spots (Kenneth's: "when item bought, have more of other ones in rotation for Odo to restock...
// more places to place the items as well"). Read: the pool is large (`POOL_LEAST` pieces) and every piece in it is built
// resting on its holder and small enough for the smallest spot of either room (its box from its middle within half the
// smallest share along and deep, `PIECE_ROOM` tall); the shop has `SHOP_SPOTS_LEAST` spots and the house of records
// `RECORDS_SPOTS_LEAST`, with the cap between `CAP`'s ends and below the spots; each shop spot's buying place is clear
// of every obstacle of the shop and well short of Odo's counter; stocking the shop over and over rotates through the
// pool (`ROTATE_LEAST` different pieces over the days) and never shows a piece the slot owns; and the placement menu's
// lists are fixed in height, their rows one height and in line, the last row reachable by scrolling. `--canary` scales a
// piece up past its spot, puts an obstacle on a buying place, owns all but three pieces so the rotation has nothing to
// rotate through, and stretches a row of the menu; each must be seen.
import { Box3, boundsOf } from './sceneApi.ts';
import { G } from '../../../src/state';
import {
  DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, PIECE_ROOM, SHOP_SPOT_DEFS, SHOP_SPOTS, SPOT_IDS, type DecorId,
} from '../../../src/data/decor';
import { HOUSES } from '../../../src/data/houses';
import { heardHostDay, holdShopClock, shopShows, stockOf } from '../../../src/game/decorShop';
import { unmergedPiece } from '../../../src/world/homeDecor';
import type { Findings } from './decorStand';

/** the least the pool has, the shop's spots' ends (from Victor's review of #1076: "3-4" at a time), the least spots
 *  of the player's house, the cap's ends (the cap must stay below the house's spots) */
const POOL_LEAST = 20;
const SHOP_SPOTS_RANGE = { least: 3, most: 4 };
const RECORDS_SPOTS_LEAST = 12;
const CAP = { least: 12, most: 16 };
/** how far from an obstacle's circle a buying place must be (the hero's own reach, m), and how far in front of Odo's
 *  counter's customers' edge (m) */
const HERO_R = 0.25;
const COUNTER_CLEAR = 0.6;
/** half the counter's length (m) */
const COUNTER_HALF = 2.1;
/** how many days of the shop are read and how many different pieces one spot must show over them, the tolerance on a
 *  piece's size against its room (m) */
const STOCKINGS = 30;
const ROTATE_LEAST = 15;
/** a day the canary sets every day's stock to (so nothing rotates), and the fixed clock's days (ms since the epoch) */
const FROZEN_DAY = 20000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** how far into a day the fixed clock stands, and how close to its end (ms) */
const MORNING = 9 * 60 * 60 * 1000;
const LAST_MINUTE = DAY_MS - 60 * 1000;
const FITS = 0.002;
/** how far the canary scales a piece up, and the height it gives one of the menu's cards (px) */
const BIGGER = 2.5;
const STRETCHED = 60;

/** The smallest share of any spot of the two rooms, along it and deep (m). */
function smallestShare(): { along: number; deep: number } {
  const spots = [...Object.values(DISPLAY_SPOTS).map((s) => s.room), ...SHOP_SPOT_DEFS.map((s) => s.room)];
  return { along: Math.min(...spots.map((r) => r[0])), deep: Math.min(...spots.map((r) => r[1])) };
}

/** How far piece `id` (built unmerged) reaches from its middle along its width and its depth, and how tall it is (m);
 *  `scale` blows it up (the canary's). */
function extentOf(id: DecorId, scale: number): { along: number; deep: number; tall: number } | null {
  const built = unmergedPiece(id);
  if (!built) return null;
  built.scale.setScalar(scale);
  built.updateMatrixWorld(true);
  const box = boundsOf(built, new Box3(), true);
  return {
    along: Math.max(Math.abs(box.min.x), Math.abs(box.max.x)),
    deep: Math.max(Math.abs(box.min.z), Math.abs(box.max.z)),
    tall: box.max.y,
  };
}

/** The pool and the spots counted, and every piece small enough for the smallest spot (the house of records built). */
export function poolRead(f: Findings, canary: boolean): void {
  const share = smallestShare();
  f.lines.push(`the pool: ${DECOR_IDS.length} pieces; spots: ${SHOP_SPOTS} in the shop, ${SPOT_IDS.length} in the `
    + `player's house, ${DISPLAY_MOST} shown at most`);
  if (DECOR_IDS.length < POOL_LEAST) f.problems.push(`the pool has ${DECOR_IDS.length} pieces, fewer than ${POOL_LEAST}`);
  if (SHOP_SPOTS < SHOP_SPOTS_RANGE.least || SHOP_SPOTS > SHOP_SPOTS_RANGE.most) {
    f.problems.push(`the shop has ${SHOP_SPOTS} spots, not ${SHOP_SPOTS_RANGE.least} to ${SHOP_SPOTS_RANGE.most}`);
  }
  if (SPOT_IDS.length < RECORDS_SPOTS_LEAST) f.problems.push(`the player's house has ${SPOT_IDS.length} spots`);
  if (DISPLAY_MOST < CAP.least || DISPLAY_MOST > CAP.most || DISPLAY_MOST >= SPOT_IDS.length) {
    f.problems.push(`the cap of ${DISPLAY_MOST} isn't ${CAP.least} to ${CAP.most} and under the ${SPOT_IDS.length} spots`);
  }
  let widest = 0, deepest = 0, tallest = 0;
  DECOR_IDS.forEach((id, i) => {
    const extent = extentOf(id, canary && i === 0 ? BIGGER : 1);
    if (!extent) throw new Error('lab: decor: the player\'s house has no curios built');
    widest = Math.max(widest, extent.along);
    deepest = Math.max(deepest, extent.deep);
    tallest = Math.max(tallest, extent.tall);
    if (extent.along > share.along / 2 + FITS) {
      f.problems.push(`the ${id} reaches ${(extent.along * 100).toFixed(1)} cm along, past the smallest spot's share`);
    }
    if (extent.deep > share.deep / 2 + FITS) {
      f.problems.push(`the ${id} reaches ${(extent.deep * 100).toFixed(1)} cm deep, past the smallest spot's share`);
    }
    if (extent.tall > PIECE_ROOM.tall) f.problems.push(`the ${id} stands ${(extent.tall * 100).toFixed(1)} cm tall`);
  });
  f.lines.push(`every piece against the smallest spot's ${(share.along * 50).toFixed(1)} cm along and `
    + `${(share.deep * 50).toFixed(1)} cm deep: the widest reaches ${(widest * 100).toFixed(1)}, the deepest `
    + `${(deepest * 100).toFixed(1)}, the tallest stands ${(tallest * 100).toFixed(1)} cm`);
}

/** Each shop spot's buying place clear of the shop's obstacles (the hero's reach beyond each circle) and short of the
 *  counter by `COUNTER_CLEAR` past its customers' edge. `canary` puts an obstacle on the first. */
export function shopStandsRead(f: Findings, canary: boolean): void {
  const room = G.arena.rooms!.merchant;
  const [, hz] = HOUSES.merchant.half;
  const front = -hz + 1.55 + 0.35;
  const planted = canary ? { x: SHOP_SPOT_DEFS[0].stand[0], z: SHOP_SPOT_DEFS[0].stand[1], r: 0.3, h: 1 } : null;
  if (planted) room.obstacles.push(planted);
  const blocked: number[] = [];
  const near: number[] = [];
  SHOP_SPOT_DEFS.forEach((spot, i) => {
    const [x, z] = spot.stand;
    const hit = room.obstacles.find((o) => Math.hypot(o.x - x, o.z - z) < o.r + HERO_R);
    if (hit) blocked.push(i);
    if (hit && !canary) f.lines.push(`spot ${i}'s buying place (${x.toFixed(2)}, ${z.toFixed(2)}) is in the circle at (${hit.x.toFixed(2)}, ${hit.z.toFixed(2)}) r ${hit.r.toFixed(2)}`);
    // (only the counter's own length: Odo walks along it, the corners beyond its ends are not his way)
    const alongCounter = Math.abs(x) < COUNTER_HALF + COUNTER_CLEAR;
    if (alongCounter && (z < front + COUNTER_CLEAR || spot.at[2] < front + COUNTER_CLEAR)) near.push(i);
  });
  if (planted) room.obstacles.splice(room.obstacles.indexOf(planted), 1);
  f.lines.push(`the shop's ${SHOP_SPOTS} buying places: ${blocked.length} inside an obstacle, ${near.length} too near `
    + 'the counter');
  if (blocked.length) f.problems.push(`buying places ${blocked.join(', ')} of the shop stand inside an obstacle`);
  if (near.length) f.problems.push(`spots ${near.join(', ')} of the shop are too near Odo's counter`);
}

/** The day's stock, `canary`'s frozen on one day for every day. */
const stockFor = (day: number, canary: boolean): (string | undefined)[] => stockOf(canary ? FROZEN_DAY : day);

/**
 * Odo's 24 hours (from Victor's review of #1076: "maybe once every 24 hours"), read by a fixed clock: the shop
 * over `STOCKINGS` days shows `ROTATE_LEAST` or more different pieces; each day's stock is a piece a spot, none twice,
 * a grand one on a grand spot; the shop shows the same all day (a morning and the day's last minute), and the next on
 * the next day; a guest that heard the host's day shows the host's stock, not its own day's. A piece owned may show.
 * `canary` freezes every day's stock on one day.
 */
export function rotates(f: Findings, canary: boolean): void {
  const seen = new Set<string>(), firstSpot = new Set<string>();
  let twice = 0, misplaced = 0;
  const first = 20400;
  for (let day = first; day < first + STOCKINGS; day++) {
    const stock = stockFor(day, canary);
    for (const id of stock) if (id) seen.add(id);
    if (stock[0]) firstSpot.add(stock[0]);
    if (new Set(stock).size !== stock.length) twice++;
    misplaced += stock.filter((id, i) => !id || !!DECOR[id as DecorId].grand !== !!SHOP_SPOT_DEFS[i].grand).length;
  }
  holdShopClock(first * DAY_MS + MORNING);
  const morning = shopShows().join(',');
  holdShopClock(first * DAY_MS + LAST_MINUTE);
  const evening = shopShows().join(',');
  holdShopClock((first + 1) * DAY_MS + MORNING);
  const next = shopShows().join(',');
  heardHostDay(first + 2);
  const asGuest = shopShows().join(',');
  heardHostDay(null);
  holdShopClock(null);
  const hosts = stockOf(first + 2).join(',');
  f.lines.push(`${STOCKINGS} days of the shop: ${seen.size} different pieces (at least ${ROTATE_LEAST} wanted), `
    + `${firstSpot.size} on the first spot; ${twice} days with a piece twice, ${misplaced} pieces on the wrong kind of spot`);
  f.lines.push(`by a fixed clock: the morning's and the day's last minute's stock ${morning === evening ? 'the same' : 'differ'}, `
    + `the next day's ${next === morning ? 'the same' : 'new'}; a guest told the host's day shows `
    + `${asGuest === hosts ? "the host's stock" : 'its own'}`);
  if (seen.size < ROTATE_LEAST) f.problems.push(`${STOCKINGS} days of the shop showed only ${seen.size} different`);
  if (twice) f.problems.push(`${twice} days of the shop showed a piece twice`);
  if (misplaced) f.problems.push(`${misplaced} pieces stood on the wrong kind of spot or none`);
  if (morning !== evening) f.problems.push('the shop changed within a day');
  if (next === morning) f.problems.push('the shop showed the same on the next day');
  if (asGuest !== hosts) f.problems.push('a guest showed its own day, not the host\'s');
}

/** A box's size as "w x h" (px, rounded). */
const sizeOf = (r: DOMRect): string => `${Math.round(r.width)}x${Math.round(r.height)}`;

/** The placement menu's cards: one size, in a grid's columns (each card's left one of the first row's), their area a
 *  fixed height whatever it holds, the last card reachable by scrolling it; the room's markers one size. `canary`
 *  squeezes a card first (put back after). */
export function menuListsRead(f: Findings, canary: boolean): void {
  const menu = document.getElementById('curios')!;
  const box = menu.querySelector<HTMLElement>('.cu-pieces')!;
  const cards = [...box.querySelectorAll<HTMLElement>('.cu-item')];
  if (canary) cards[1].style.height = `${STRETCHED}px`;
  const boxes = cards.map((card) => card.getBoundingClientRect());
  const sizes = new Set(boxes.map(sizeOf));
  const top = Math.round(boxes[0].top);
  const columns = new Set(boxes.filter((r) => Math.round(r.top) === top).map((r) => Math.round(r.left)));
  const offColumn = boxes.filter((r) => !columns.has(Math.round(r.left))).length;
  const rows = new Set(boxes.map((r) => Math.round(r.top)));
  box.scrollTop = box.scrollHeight;
  const last = cards[cards.length - 1].getBoundingClientRect();
  const view = box.getBoundingClientRect();
  const reached = last.bottom <= view.bottom + 1 && last.top >= view.top - 1;
  box.scrollTop = 0;
  if (canary) cards[1].style.height = '';
  const markers = new Set([...menu.querySelectorAll<HTMLElement>('.cu-marker')]
    .map((marker) => sizeOf(marker.getBoundingClientRect())));
  f.lines.push(`the menu's cards: ${cards.length} of ${[...sizes].join('/')} px in ${columns.size} columns and `
    + `${rows.size} rows, ${box.scrollHeight > box.clientHeight ? 'scrolls' : 'fits'} `
    + `in ${Math.round(view.height)} px, `
    + `the last ${reached ? 'reached' : 'out of reach'}; the room's markers ${[...markers].join('/')} px`);
  if (sizes.size > 1) f.problems.push(`the menu's cards aren't all one size (${[...sizes].join(', ')} px)`);
  if (offColumn) f.problems.push(`${offColumn} of the menu's cards aren't in its columns`);
  if (!reached) f.problems.push('the menu\'s last card can\'t be scrolled to');
  if (markers.size > 1) f.problems.push(`the room's markers aren't all one size (${[...markers].join(', ')} px)`);
}

/** Whether every planted fault of the pool's checks was caught. */
export function poolCanaries(f: Findings): Record<string, boolean> {
  return {
    'a piece too big for its spot': f.problems.some((p) => p.includes('past the smallest spot')),
    'a buying place inside an obstacle': f.problems.some((p) => p.includes('inside an obstacle')),
    'the day\'s stock frozen': f.problems.some((p) => p.includes('showed only')),
    'a menu card out of line': f.problems.some((p) => p.includes('cards aren\'t all one size')),
  };
}

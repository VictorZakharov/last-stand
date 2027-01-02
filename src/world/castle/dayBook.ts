// Highwarden's day book. A round is shared by the yard, the cellar and the
// kitchen. Read it from the host's clock so changing rooms, seeking a film or
// loading the castle halfway through supper neither loses nor duplicates a load.
import { MERCHANTS, merchantFor } from './freightOrigins.ts';

export const ROUND = 1800;
export const FIRST = 6;
export const RUNS = 24;
export const GOODS = ['chest', 'sack', 'barrel', 'basket'] as const;
export type Goods = typeof GOODS[number];
type Count = Record<Goods, number>;

/** Capacity of each vessel in measures of roots, flour, salted meat and oil. */
export const SENT: Count = { chest: 20, sack: 24, barrel: 10, basket: 6 };
const RESERVE: Count = { chest: 2, sack: 4, barrel: 2, basket: 4 };
/** The two bearers hear the stores call, check each other and take their
 * positions at the first crate before the kitchen's four calls. */
export const DISPATCH = 446;
export const ISSUE = DISPATCH + 4;
/** The cellar replays the same carry backwards when issuing a load.
 * Times are measured from the start of that load's kitchen call. */
export const TRANSFER = { spacing: 20, trolley: 10.4, rack: 7.73, raised: 19, shut: 13 };
// Fractional hours and delays can put a transfer just before its own mark.
// Keep all rooms on the same microsecond clock, including at the closing bell.
export const clockSeconds = (s: number) => Math.round(s * 1e6) / 1e6;
export const callAt = (goods: Goods) => ISSUE + GOODS.indexOf(goods) * TRANSFER.spacing;
export const pickupAt = (goods: Goods) => clockSeconds(callAt(goods) + TRANSFER.trolley - TRANSFER.rack);
export const pantryAt = (goods: Goods) => callAt(goods) + TRANSFER.raised + TRANSFER.shut;
export const COOK = pantryAt('basket') + 1;

export function roundAt(hour: number) {
  const day = 24 * 3600;
  const sinceDawn = clockSeconds((hour - FIRST) * 3600);
  const seconds = (sinceDawn % day + day) % day;
  const index = Math.floor(seconds / ROUND);
  return { index, time: clockSeconds(seconds % ROUND), open: index < RUNS };
}

/** The store mark is the arrival of the loaded trolley, before the carry to the rack. */
export const RECEIPT = {
  chest: { weigh: 83, store: 104 },
  sack: { weigh: 143, store: 164 },
  barrel: { weigh: 203, store: 224 },
  basket: { weigh: 263, store: 284 },
};

// Three root chests supply four meals. The fourth chest goes to the armoury
// at the foot of the lift, before the larder trolley takes the west branch.
export const KITS = ['Swords', 'Shield', 'Bracers'] as const;
export function armouryLoad(index: number) {
  if (!merchantFor(index).armoury) return;
  return KITS[Math.floor(index / MERCHANTS.length) % KITS.length];
}

/** The steward numbers each kind of kit separately as it clears the shaft. */
export function armouryStock(index: number, time: number) {
  const stock = { Swords: 0, Shield: 0, Bracers: 0 };
  for (let n = 0; n <= index && n < RUNS; n++) {
    const kit = armouryLoad(n);
    if (kit && (n < index || time >= RECEIPT.chest.store)) stock[kit]++;
  }
  return stock;
}

/** The stable gets two roots with the morning and afternoon feeds. Watch rations
 * go out before relief at ten and six. The workshop oils the harness and mail.
 * These come out of the same stock as the kitchen, but never reach the pot. */
export function requisition(index: number) {
  const stable = index === 2 || index === 18 ? 2 : 0;
  const guard = index === 7 || index === 23;
  const maintenance = index % 6 === 3 ? 1 : 0;
  const busy = index < 4 || (index >= 10 && index < 14) || index >= 21;
  const other = { chest: stable, sack: guard ? 2 : 0, barrel: guard ? 2 : 0, basket: maintenance };
  const meal = {
    // Bread and meat take the place of two measures of roots on the
    // lighter call. The horses' share is ordered on top of this meal.
    chest: [15, 16, 12, 15][index % 4],
    sack: index >= 22 ? 21 : busy || index % 4 === 0 ? 23 : 20,
    barrel: busy ? 8 : 6,
    basket: index % 6 < 3 ? 5 : 4,
  };
  return { meal, other };
}

/** Bring the reserve back up after today's call. Three root chests must
 * cover the fourth run, when the armoury has the chest space. The final
 * oil carrier in each watch tops up only the working reserve. */
export function orderFor(index: number, goods: Goods, onHand: number, needed: number) {
  if (goods === 'chest' && armouryLoad(index)) return 0;
  // Set aside an extra measure of flour on the first bread call of each watch.
  const target = goods === 'chest' ? 17 : goods === 'basket' && index % 6 !== 5 ? 7
    : goods === 'sack' && index % 4 === 0 ? 5 : RESERVE[goods];
  return Math.min(SENT[goods], Math.max(0, needed + target - onHand));
}

/** Build in order. A split sack or a refused seal changes the *next* order.
 * No future loss is known to a merchant packing the current wagon. */
function planDay() {
  const left = { ...RESERVE };
  return Array.from({ length: RUNS }, (_, index) => {
    const { meal, other } = requisition(index);
    const pack = (goods: Goods) => {
      const split = goods === 'sack' && index % 4 === 0;
      const rejected = goods === 'basket' && index % 6 === 2;
      const kit = goods === 'chest' ? armouryLoad(index) : undefined;
      const needed = meal[goods] + other[goods];
      const sent = orderFor(index, goods, left[goods], needed);
      const loss = rejected ? sent : split ? Math.min(4, sent) : 0;
      const received = sent - loss;
      left[goods] = Math.max(0, left[goods] + received - needed);
      return { split, rejected, loss, kit, sent, received, needed, other: other[goods] };
    };
    return { chest: pack('chest'), sack: pack('sack'), barrel: pack('barrel'), basket: pack('basket') };
  });
}

const plans = planDay();

export function manifest(index: number, goods: Goods) {
  return plans[(index % RUNS + RUNS) % RUNS][goods];
}

export interface Lot { round: number; amount: number }

/** The oldest stock leaves first. Callers keep an open requisition if a delivery runs short. */
export function draw(lots: Lot[], wanted: number): number {
  let left = wanted;
  while (left > 0 && lots.length) {
    const take = Math.min(lots[0].amount, left);
    lots[0].amount -= take;
    left -= take;
    if (!lots[0].amount) lots.shift();
  }
  return wanted - left;
}

function account(goods: Goods, index: number, time: number) {
  const lots: Lot[] = [{ round: -1, amount: RESERVE[goods] }];
  const { weigh, store } = RECEIPT[goods];
  const pickup = pickupAt(goods), pantry = pantryAt(goods);
  let sent = 0, lost = 0, inTransit = 0, kitchen = 0, cooked = 0, other = 0, short = 0, withdrawn = 0;
  for (let n = 0; n <= index && n < RUNS; n++) {
    const t = n === index ? time : ROUND;
    const { received, loss, sent: shipped, needed, other: diverted } = manifest(n, goods);
    sent += shipped;
    if (t >= weigh) lost += loss;
    if (t < store + TRANSFER.rack) inTransit += t < weigh ? shipped : received;
    else if (received) lots.push({ round: n, amount: received });
    if (t < pickup) continue;
    const taken = draw(lots, needed);
    withdrawn += taken;
    const issued = Math.min(taken, needed - diverted);
    other += taken - issued;
    short += needed - taken;
    if (t < pantry) inTransit += issued;
    else if (t < COOK) kitchen += issued;
    else cooked += issued;
  }
  const stored = lots.reduce((total, lot) => total + lot.amount, 0);
  return { opening: RESERVE[goods], sent, lost, inTransit, lots, stored, kitchen, cooked, other, short, withdrawn };
}

/** No per-frame simulation of inactive rooms. Reconstruct only when a receipt or issue changes. */
export function dayBook(index: number, time: number) {
  return {
    chest: account('chest', index, time),
    sack: account('sack', index, time),
    barrel: account('barrel', index, time),
    basket: account('basket', index, time),
  };
}

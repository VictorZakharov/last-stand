// Highwarden's day book. A round is shared by the yard, the cellar and the
// kitchen. Read it from the host's clock so changing rooms, seeking a film or
// loading the castle halfway through supper neither loses nor duplicates a load.
export const ROUND = 1800;
export const FIRST = 6;
export const RUNS = 24;
export const GOODS = ['chest', 'sack', 'barrel', 'basket'] as const;
export type Goods = typeof GOODS[number];
type Count = Record<Goods, number>;

/** Per vessel, in kitchen measures of roots, flour, salted meat and cooking oil. */
export const SENT: Count = { chest: 20, sack: 24, barrel: 10, basket: 6 };
/** Each kitchen requisition. Oil and flour have a working reserve against short deliveries. */
const ORDER: Count = { chest: 20, sack: 23, barrel: 10, basket: 5 };
const RESERVE: Count = { chest: 3, sack: 4, barrel: 2, basket: 4 };
export const ISSUE = 450;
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

export function manifest(index: number, goods: Goods) {
  const split = goods === 'sack' && index % 4 === 0;
  const rejected = goods === 'basket' && index % 6 === 2;
  const loss = rejected ? SENT[goods] : split ? 4 : 0;
  return { split, rejected, loss, received: SENT[goods] - loss };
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
  let sent = 0, lost = 0, inTransit = 0, kitchen = 0, cooked = 0, short = 0;
  for (let n = 0; n <= index && n < RUNS; n++) {
    const t = n === index ? time : ROUND;
    const { received, loss } = manifest(n, goods);
    sent += SENT[goods];
    if (t >= weigh) lost += loss;
    if (t < store + TRANSFER.rack) inTransit += t < weigh ? SENT[goods] : received;
    else if (received) lots.push({ round: n, amount: received });
    if (t < pickup) continue;
    const issued = draw(lots, ORDER[goods]);
    short += ORDER[goods] - issued;
    if (t < pantry) inTransit += issued;
    else if (t < COOK) kitchen += issued;
    else cooked += issued;
  }
  const stored = lots.reduce((total, lot) => total + lot.amount, 0);
  return { opening: RESERVE[goods], sent, lost, inTransit, lots, stored, kitchen, cooked, short };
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

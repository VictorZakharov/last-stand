// Bram Oakes's ledger. Both the racks and the player's copy read the active
// supply round. No second timer can run ahead of a held wagon or cellar lift.
import {
  armouryLoad, COOK, dayBook, DISPATCH, FIRST, GOODS, KITS, manifest, orderFor, pickupAt, RECEIPT, ROUND, RUNS, TRANSFER,
} from './dayBook.ts';
import { merchantFor } from './freightOrigins.ts';

export interface StockLine {
  name: string;
  unit: string;
  stored: number;
  target: number;
  short: number;
  ordered: number;
  repair: number;
  issued: number;
}
export interface SupplyOrder { source: string; merchant: string; round: number; due: string; cargo: string }
export interface Entry { at: string; text: string }
interface Ledger { stock: StockLine[]; orders: SupplyOrder[]; recent: Entry[]; task: string }
type Kit = typeof KITS[number];
interface Equipment { stored: number; repair: number; issued: number; retired: number; received: number }
type Rack = Record<Kit, Equipment>;

export const EXCHANGE = { returned: 330, issued: 334, repaired: 510 };
const OPENING = { Swords: 4, Shield: 3, Bracers: 2 };
const NAMES = { chest: 'Roots', sack: 'Flour', barrel: 'Salt meat', basket: 'Oil' };
const units = (kit: Kit) => kit === 'Swords' ? 2 : 1;
const description = (kit: Kit) => kit === 'Swords' ? '2 swords' : kit === 'Bracers' ? '1 pair of bracers' : '1 shield';
const dueForService = (round: number, kit: Kit) =>
  kit === 'Swords' || round === 0 || round === 8 || round === 23;

// A blade past its last grinding goes for scrap. Worn straps can usually
// be replaced, a split boss or cracked vambrace needs a new Ironbridge lot.
function retire(round: number, kit: Kit) {
  if (kit === 'Swords') return round === 1 || round === 9 || round === 13 || round === 21;
  if (kit === 'Shield') return round === 0 || round === 8;
  return round === 8 || round === 23;
}

const changes = [RECEIPT.chest.store, EXCHANGE.returned, EXCHANGE.issued, EXCHANGE.repaired];
const racks = new Map<number, Rack>();

/** One guard's kit starts the day on duty. A returned piece stays off the
 * rack until the workbench releases it, including between surrender and issue. */
export function equipmentAt(index: number, time: number): Rack {
  const key = phase(index, time, changes);
  const cached = racks.get(key);
  if (cached) return cached;
  const piece = (kit: Kit): Equipment => {
    let received = 0, issued = 1, retired = 0, repair = 0;
    for (let i = 0; i <= index && i < RUNS; i++) {
      const t = i === index ? time : ROUND;
      if (armouryLoad(i) === kit && t >= RECEIPT.chest.store) received += units(kit);
      if (!dueForService(i, kit) || t < EXCHANGE.returned) continue;
      if (t < EXCHANGE.issued) issued--;
      if (t < EXCHANGE.repaired) repair++;
      else if (retire(i, kit)) retired++;
    }
    const stored = OPENING[kit] + 1 + received - issued - repair - retired;
    return { stored, repair, issued, retired, received };
  };
  const rack = { Swords: piece('Swords'), Shield: piece('Shield'), Bracers: piece('Bracers') };
  racks.set(key, rack);
  return rack;
}

const receiptAt = (load: typeof GOODS[number]) => RECEIPT[load].store + TRANSFER.rack;
const marks = [0, ...changes, DISPATCH, ...GOODS.flatMap(load => [RECEIPT[load].weigh, receiptAt(load), pickupAt(load)]), COOK]
  .sort((a, b) => a - b);

/** There is a finite set of distinct entries per day. Closed rounds share the last page. */
function phase(index: number, time: number, events: number[]) {
  let key = Math.max(-1, Math.min(RUNS, index)) * (events.length + 1);
  if (index < 0 || index >= RUNS) return key;
  for (const event of events) {
    if (time < event) break;
    key++;
  }
  return key;
}

function clock(round: number, time: number) {
  const minute = FIRST * 60 + Math.floor((round * ROUND + time) / 60);
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

/** Future cargo is requested on the assumption that seals and sacks are
 * sound. Only a weighing can reveal a short delivery and revise the order.
 * Each subsequent forecast uses the previous one, never a future receipt. */
function forecast(index: number, time: number, book: ReturnType<typeof dayBook>) {
  const next = index >= RUNS - 1 ? 0 : index + 1;
  const closing = GOODS.map(load => {
    if (!next) return book[load].opening;
    const { sent, received, needed } = manifest(index, load);
    const incoming = time < RECEIPT[load].weigh ? sent : time < receiptAt(load) ? received : 0;
    return Math.max(0, book[load].stored + incoming - (time < pickupAt(load) ? needed : 0));
  });
  const quantities: number[] = [];
  const orders: SupplyOrder[] = [0, 1, 2].map(step => {
    const round = (next + step) % RUNS;
    const { name: merchant, town: source } = merchantFor(round);
    const cargo = GOODS.map((load, i) => {
      const { kit, needed } = manifest(round, load);
      const prior = round ? closing[i] : book[load].opening;
      const sent = orderFor(round, load, prior, needed);
      closing[i] = Math.max(0, prior + sent - needed);
      if (!step) quantities.push(sent);
      return kit ? description(kit) : sent + ' ' + NAMES[load].toLowerCase();
    }).join(', ');
    return { merchant, source, round, cargo, due: clock(round, 0) };
  });
  return { quantities, orders };
}

const history = Array.from({ length: RUNS }, (_, round) => {
  const { name: merchant, town: source } = merchantFor(round);
  const events: { time: number; entry: Entry }[] = [];
  const add = (time: number, text: string) => events.push({ time, entry: { at: clock(round, time), text } });
  add(0, merchant + ' from ' + source);
  for (const load of GOODS) {
    const { kit, received, split, rejected, loss, other } = manifest(round, load);
    const name = NAMES[load].toLowerCase();
    if (split) add(RECEIPT[load].weigh, 'Torn sack, ' + loss + ' flour lost');
    if (rejected) add(RECEIPT[load].weigh, 'Oil refused, broken seal');
    if (received) add(receiptAt(load), 'Stored ' + received + ' ' + name);
    if (kit) add(RECEIPT.chest.store, 'Ironbridge sent ' + description(kit));
    const to = load === 'chest' ? 'stables' : load === 'basket' ? 'workshop' : 'watch';
    if (other) add(pickupAt(load), 'Issued ' + other + ' ' + name + ' to the ' + to);
  }
  add(EXCHANGE.returned, 'Watch returned a worn blade');
  add(EXCHANGE.issued, 'Issued a serviceable sword');
  add(DISPATCH, 'Bram called the cellar porters');
  add(EXCHANGE.repaired, retire(round, 'Swords') ? 'Worn blade sent for scrap' : 'Honed blade returned to rack');
  add(COOK, 'Kitchen served the next meal');
  return events.sort((a, b) => b.time - a.time);
});

const pages = new Map<number, Ledger>();
/** A fresh view only when stock changes. Supply times are nominal bell times,
 * never wall clock predictions when the player is blocking the gate. */
export function quartermaster(index: number, time: number): Ledger {
  const key = phase(index, time, marks);
  const cached = pages.get(key);
  if (cached) return cached;
  const book = dayBook(index, time), rack = equipmentAt(index, time);
  const { orders, quantities } = forecast(index, time, book);
  const next = orders[0].round;
  const stock: StockLine[] = [];
  for (const [i, goods] of GOODS.entries()) {
    const { stored, opening, withdrawn } = book[goods];
    const planned = manifest(next, goods);
    // On an Ironbridge run the larder must cover the entire next root call.
    const target = opening + (planned.kit && time >= pickupAt(goods) ? planned.needed : 0);
    stock.push({ name: NAMES[goods], unit: 'measures', stored, target, ordered: quantities[i], repair: 0,
      short: Math.max(0, target - stored), issued: withdrawn });
  }
  for (const kit of KITS) {
    const { stored, repair, issued } = rack[kit];
    const target = OPENING[kit];
    stock.push({ name: kit, unit: kit === 'Bracers' ? 'pairs' : 'pieces', stored, repair, issued, target,
      short: Math.max(0, target - stored), ordered: armouryLoad(next) === kit ? units(kit) : 0 });
  }
  const recent: Entry[] = [];
  for (let i = Math.min(index, RUNS - 1); i >= 0 && recent.length < 8; i--) {
    for (const event of history[i]) {
      if (i < index || time >= event.time) recent.push(event.entry);
      if (recent.length >= 8) break;
    }
  }
  const low = stock.filter(line => line.short > 0);
  const task = index >= RUNS ? 'Prepare the dawn orders'
    : time >= DISPATCH && time < pickupAt('chest') ? 'Dispatch the cellar porters'
    : time >= EXCHANGE.returned && time < EXCHANGE.repaired
    ? 'Inspect the returned blade' : low.length ? 'Replenish ' + low[0].name.toLowerCase() : 'Check the stores';
  const page = { stock, recent, task, orders };
  pages.set(key, page);
  return page;
}

// The ledger lives beside the site's save parts. A PUT of any part, including
// a restored hero, has no way to write a balance or issue another reward.
import { randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { verifiedReward } from '../fight/reward.mjs';
import { CUT, RARITY_VALUE, VALUE_PER_LEVEL } from '../../src/data/merchant.ts';
import { DECOR, RESTOCK_EVERY } from '../../src/data/decor.ts';
import { CATALOGUE, CURIO_DELIVERY_MS, DELIVERY_MS } from '../../src/furniture/data/joinery.ts';
import { furnitureLot } from '../../src/furniture/data/furnitureLot.ts';
import { stockOf } from '../../src/loot/curioLot.ts';
import { signedProfile } from '../../src/loot/profileSum.ts';
import { arrangeCells } from '../../src/loot/stores.ts';

const heroes = ['mage', 'ranger', 'warrior'];
const nonce = () => randomBytes(16).toString('base64url');
const ticks = value => Math.round(value * 10000);
const bad = { status: 400, body: 'Invalid offer' };
const changed = { status: 409, body: 'Sync your hero and review the offer again.' };
/** the most rewards a hero's book keeps: three banks of a full inventory and stash */
const REWARDS_MOST = 240;
/** the furthest wave a book counts in a battleground */
const WAVE_MOST = 1000;
const BIOME = /^[a-z][a-z0-9-]{0,23}$/;
const UNPACKED_MOST = 512 << 10;

export const needsBook = save => heroes.some(id => save?.parts['hero.' + id] && !save.odo?.[id]);

/** A save's own banked bests (`records.bestBanked`), each a wave a run may start at. */
function bankedIn(p) {
  const best = p?.records?.bestBanked, reached = {};
  if (!best || typeof best !== 'object') return reached;
  for (const [biome, wave] of Object.entries(best)) {
    if (BIOME.test(biome) && Number.isSafeInteger(wave) && wave > 0) reached[biome] = Math.min(wave, WAVE_MOST);
  }
  return reached;
}

/** A hero's book, opened once. It keeps, apart from his save, the furthest wave he has banked in each battleground:
 *  where a run may start and still earn credit. `seeded` takes it from his save as stored now, which holds only for a
 *  save written before books were kept (opened at the rollout); a hero first written with his book, or written over
 *  since, has no say in it, and starts from the first wave. */
export function openBook(save, part, seeded = false) {
  const hero = heroes.find(id => part === 'hero.' + id);
  if (!hero || save.odo?.[hero]) return;
  const reached = seeded ? bankedIn(readHero(save, hero, UNPACKED_MOST)?.p) : {};
  save.odo ??= {};
  save.odo[hero] = { nonce: nonce(), balance: 0, rewards: {}, reached };
}

/** Production's books as a preview copying its heroes opens them: each hero's furthest waves, no credit or rewards. */
export function copiedBooks(from) {
  const books = {};
  for (const hero of heroes) {
    const book = from.odo?.[hero];
    if (book) books[hero] = { nonce: nonce(), balance: 0, rewards: {}, reached: { ...book.reached } };
  }
  return books;
}

/** The furthest wave a run may start at in `biome` and earn credit, as the game's `bestStart` reads its save. */
const startsAt = (book, biome) => Math.max(1, book.reached?.[biome] ?? 0);

function readHero(save, hero, limit) {
  const part = save.parts['hero.' + hero];
  if (!part) return null;
  try {
    const entries = JSON.parse(gunzipSync(Buffer.from(part.data, 'base64'), { maxOutputLength: limit }));
    const key = 'last-stand.profile.' + hero + '.v1';
    const p = JSON.parse(entries[key]);
    if (p?.classId !== hero || !Array.isArray(p.inventory) || p.inventory.length > 40
      || p.inventory.some(it => typeof it?.id !== 'string')) return null;
    return { entries, key, part, p };
  } catch { return null; }
}

function worth({ rarity, ilvl }) {
  if (typeof rarity !== 'string' || !Object.hasOwn(RARITY_VALUE, rarity)
    || !Number.isSafeInteger(ilvl) || ilvl < 1 || ilvl > 1000) return 0;
  return ticks(RARITY_VALUE[rarity] * (1 + VALUE_PER_LEVEL * (ilvl - 1)));
}

// Only the fight worker can make a receipt. Rotate the challenge in the same
// write as its rewards, even if the browser has not uploaded its bank yet.
function bank(book, p, receipt, hero, token) {
  const award = verifiedReward(token, receipt);
  if (!award || award.hero !== hero || award.nonce !== book.nonce) return changed;
  const { biome, start, wave } = award.run ?? {};
  if (!BIOME.test(biome) || !Number.isSafeInteger(start) || !Number.isSafeInteger(wave)
    || start < 1 || wave < start || wave > WAVE_MOST || !Array.isArray(award.gear)) return bad;
  const carried = new Set([...p.inventory, ...(Array.isArray(p.stash) ? p.stash.slice(0, 40) : []),
    ...Object.values(p.equipped ?? {}).slice(0, 7)].map(it => it?.id));
  const fresh = {};
  for (const [id, rarity, ilvl] of award.gear) {
    if (!/^o[0-9a-f]{32}$/.test(id) || !worth({ rarity, ilvl })) return bad;
    fresh[id] = { rarity, ilvl };
  }
  // The run's start is the host's word: a run started past where this book has seen the hero bank there earns
  // nothing and moves nothing, its challenge spent all the same (a guest carried by his party, or a patched host).
  if (start > startsAt(book, biome)) {
    book.nonce = nonce();
    return { status: 200, body: { book, unproven: true } };
  }
  book.reached = { ...book.reached, [biome]: Math.max(book.reached?.[biome] ?? 0, wave) };
  // A bank's upload may still be on its way when the next receipt comes: keep every reward not yet spent, the
  // oldest ones not in the stored hero let go first once the book holds more than a few runs' worth.
  const kept = Object.entries(book.rewards).filter(([id]) => !Object.hasOwn(fresh, id));
  const loose = kept.filter(([id]) => !carried.has(id));
  const over = kept.length + Object.keys(fresh).length - REWARDS_MOST;
  const dropped = new Set(loose.slice(0, Math.max(0, over)).map(([id]) => id));
  book.rewards = { ...Object.fromEntries(kept.filter(([id]) => !dropped.has(id))), ...fresh };
  book.nonce = nonce();
  return { status: 200, body: { book } };
}

// Apply only to the private copy of this site. The caller discards it on any
// error and serializes successful commits with normal save writes.
export function order(save, request, token, now, limit) {
  const { hero, action, ids, target } = request ?? {};
  if (!token || !heroes.includes(hero)) return bad;
  const book = save?.odo?.[hero];
  const here = book && readHero(save, hero, limit);
  if (!here) return changed;
  const { entries, key, part, p } = here;
  if (action === 'bank') return bank(book, p, request.receipt, hero, token);
  if (request.version !== part.version) return changed;
  if (!Array.isArray(ids) || ids.length > 40 || ids.some(id => typeof id !== 'string')
    || new Set(ids).size !== ids.length) return bad;
  const given = p.inventory.filter(it => ids.includes(it.id));
  if (given.length !== ids.length || new Set(given.map(it => it.id)).size !== ids.length) return bad;
  let offered = 0, confirmed = 0;
  for (const it of given) {
    if (!worth(it)) return bad;
    const reward = book.rewards[it.id];
    if (reward?.rarity === it.rarity && reward.ilvl === it.ilvl) confirmed++;
    offered += worth(it);
  }
  p.inventory = p.inventory.filter(it => !ids.includes(it.id));
  const verified = confirmed === given.length;
  const day = Math.floor(now / RESTOCK_EVERY);
  let price = 0;
  if (action === 'deposit') {
    if (!verified || !given.length) return bad;
  } else if (action === 'gear') {
    const stock = p.merchant?.stock;
    if (!Array.isArray(stock) || p.inventory.length >= 40 || typeof target !== 'string') return bad;
    const wanted = stock.find(it => it?.id === target);
    if (!wanted || !worth(wanted) || ['ascendant', 'ultimate'].includes(wanted.rarity)) return bad;
    price = Math.round(worth(wanted) * CUT);
    p.inventory.unshift(wanted);
    p.merchant.stock = stock.filter(it => it?.id !== target);
  } else if (action === 'curio') {
    const spot = stockOf(day).indexOf(target);
    const spots = p.odoSold?.day === day ? p.odoSold.spots : [];
    if (spot < 0 || !Array.isArray(spots) || spots.includes(spot)) return bad;
    price = ticks(DECOR[target].price);
    p.odoSold = { day, spots: [...spots, spot] };
    p.curioOrders = { ...p.curioOrders, [hero + '/' + target + '/' + now]: { id: target, at: now + CURIO_DELIVERY_MS } };
  } else if (action === 'furniture') {
    if (!furnitureLot(day).includes(target) || heroes.some(id =>
      readHero(save, id, limit)?.p.furnitureOrders?.[target] !== undefined)) return bad;
    price = ticks(CATALOGUE[target].price);
    p.furnitureOrders = { ...p.furnitureOrders, [target]: now + DELIVERY_MS };
  } else return bad;

  // Unverified gear can cover a shortfall, but can never generate change.
  if (!confirmed && offered >= price) return bad;
  const next = book.balance + (verified ? offered : Math.min(offered, price)) - price;
  if (!Number.isSafeInteger(next) || next < 0 || next !== request.expected) return changed;
  for (const id of ids) delete book.rewards[id];
  book.balance = next;
  delete p.storeCredit;
  p.saved = now;
  const cells = p.cells?.inventory;
  p.cells = { ...p.cells, inventory: arrangeCells(p.inventory, Array.isArray(cells) ? cells.slice(0, 40) : [], 40) };
  entries[key] = signedProfile(p);
  const raw = JSON.stringify(entries);
  if (Buffer.byteLength(raw) > limit) return bad;
  part.data = gzipSync(raw).toString('base64');
  part.version++;
  part.updated = now;
  part.device = 'Odo';
  return { status: 200, body: { book, version: part.version, profile: entries[key] } };
}

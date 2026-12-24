// The saves service owns the ledger. These numbers only preview an offer.
import type { Item, Profile } from '../types';
import type { Order } from './cloudApi';
import { cloudCredit, shopOrder } from './cloud';
import { shortId } from './itemId';
import { tradeLocked } from './trade';

const units = 10000;
const ticks = (value: number) => Math.round(value * units);
export const creditOf = (p: Profile) => (cloudCredit(p.classId)?.balance ?? 0) / units;
/** A value as Odo's screens show one: to a tenth under a hundred, whole past it (src/ui/AGENTS.md). */
export const showValue = (value: number) => {
  const v = ticks(value) / units;
  return v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
};
export const eligible = (p: Profile, it: Item) => {
  const reward = cloudCredit(p.classId)?.rewards[shortId(it.id)];
  return reward?.rarity === it.rarity && reward.ilvl === it.ilvl;
};

// A stored design belongs to several heroes. Its ordinary barter stays local.
// A mixed offer can spend credit, but only verified gear can earn change.
export function quote(p: Profile, price: number, offered: number, ids: readonly string[]) {
  const book = cloudCredit(p.classId);
  const before = book?.balance ?? 0;
  const cost = ticks(price), value = ticks(offered);
  const items = p.inventory.filter(it => ids.includes(it.id));
  const gearOnly = items.length === ids.length;
  const verified = gearOnly && items.every(it => eligible(p, it));
  const applied = gearOnly ? Math.min(before, Math.max(0, cost - value)) : 0;
  const change = verified ? Math.max(0, value - cost) : 0;
  const left = before + change - applied;
  const missing = Math.max(0, cost - value - applied);
  return {
    applied: applied / units, change: change / units, after: left / units, missing: missing / units,
    valid: !missing && Number.isSafeInteger(left) && left >= 0 && value >= 0 && cost >= 0,
    remote: applied > 0 || (gearOnly && items.some(it => eligible(p, it))),
    ticks: left,
  };
}

let pending = false;
export const ordering = () => pending;

/** Only publish the server's committed fields, leaving unrelated live state alone. */
export async function checkout(p: Profile, action: Order['action'], target: string | undefined, ids: string[],
  payment: ReturnType<typeof quote>, current: () => boolean): Promise<boolean> {
  if (pending || !payment.valid || !payment.remote || ids.length !== new Set(ids).size) return false;
  const available = () => current() && ids.every(id => !tradeLocked.has(id) && p.inventory.some(it => it.id === id));
  if (!available()) return false;
  pending = true;
  try {
    const raw = await shopOrder(p.classId, { action, target, ids, expected: payment.ticks }, available);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Profile;
    p.inventory = saved.inventory;
    // (the stash's own stay: his save may leave them out, slim.ts)
    p.cells = { ...p.cells, ...saved.cells };
    p.saved = saved.saved;
    if (action === 'gear') p.merchant = saved.merchant;
    if (action === 'furniture') p.furnitureOrders = saved.furnitureOrders;
    if (action === 'curio') {
      p.curioOrders = saved.curioOrders;
      p.odoSold = saved.odoSold;
    }
    return true;
  } finally { pending = false; }
}

// Odo's courier follows the real receipts, including a purchase settled by the cloud.
// Only opening a case at home collects it, even when nobody saw the courier arrive.
import { DECOR, type DecorId } from '../data/decor';
import { pack } from '../furniture/data/delivery';
import { CATALOGUE, designs, type Design } from '../furniture/data/joinery';
import { curioOrdersOf, ordersOf } from '../loot/decor';
import { saveKey, saveSlot } from '../loot/saveSlots';
import { keptSave } from '../loot/savesKept';
import { G } from '../state';
import type { Profile } from '../types';
import { shopNow } from './shopClock';

/** A paid case still on its way. The due time is in shop milliseconds. */
export interface HomeOrder {
  key: string;
  slot: number;
  kind: 'curio' | 'furniture';
  id: DecorId | Design;
  name: string;
  scale: number;
  at: number;
}

// A drop a few seconds early must not repeat on reload. These markers have
// no effect on ownership and only matching, still-live receipts survive a write.
const dropsKey = (slot: number) => saveKey('last-stand.home-drops.v1', slot);

function drops(key: string): Set<string> {
  return keptSave(key, () => {
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? '[]');
      if (Array.isArray(value)) return new Set(value.filter(id => typeof id === 'string'));
    } catch { /* Keep the handoff on this page when storage is unavailable. */ }
    return new Set<string>();
  });
}

function dispatches(owner: Profile, slot: number, now: number) {
  const pending: HomeOrder[] = [];
  const furniture = ordersOf(owner);
  for (const id of designs) {
    const at = furniture[id];
    if (!at || at <= now) continue;
    pending.push({
      key: slot + '/furniture/' + id + '/' + at, slot, kind: 'furniture',
      id, name: CATALOGUE[id].name, scale: pack([id])[0].scale, at,
    });
  }
  for (const [receipt, { id, at }] of Object.entries(curioOrdersOf(owner))) {
    if (!at || at <= now) continue;
    pending.push({
      key: slot + '/curio/' + receipt + '/' + at, slot, kind: 'curio',
      id, name: DECOR[id].name, scale: pack([id])[0].scale, at,
    });
  }
  pending.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
  return { owner, slot, key: dropsKey(slot), pending, furniture: owner.furnitureOrders, curios: owner.curioOrders };
}

let queue: ReturnType<typeof dispatches> | undefined;

// Both forms of checkout and pickup replace their receipt tables. Never scan
// other heroes or parse browser storage on an ordinary village frame.
function orders(now: number) {
  const owner = G.profile, slot = saveSlot();
  if (!queue || queue.slot !== slot || queue.owner !== owner ||
    queue.furniture !== owner.furnitureOrders || queue.curios !== owner.curioOrders) {
    queue = dispatches(owner, slot, now);
  }
  return queue;
}

/** Earliest departure still needed, or the receipt Odo's speaking about at checkout. */
export function nextHomeOrder(id?: HomeOrder['id'], at?: number): HomeOrder | null {
  if (!G.profile) return null;
  const now = shopNow(), { pending, key } = orders(now);
  for (const order of pending) {
    if (id !== undefined && (order.id !== id || order.at !== at)) continue;
    if (order.at > now && !drops(key).has(order.key)) return order;
  }
  return null;
}

/** Mark just this handoff. A late return or a stale scene from another slot is harmless. */
export function finishHomeOrder(order: HomeOrder): void {
  if (!G.profile || order.slot !== saveSlot()) return;
  const now = shopNow();
  if (order.at <= now) return;
  const { pending, key } = orders(now);
  if (!pending.some(o => o.key === order.key)) return;
  const done = drops(key);
  if (done.has(order.key)) return;
  done.add(order.key);
  const live = pending.filter(o => o.at > now && done.has(o.key)).map(o => o.key);
  try { localStorage.setItem(key, JSON.stringify(live)); } catch { /* keptSave still has it here */ }
}

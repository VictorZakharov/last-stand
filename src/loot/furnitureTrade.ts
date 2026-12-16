// Only Odo's collected, stored designs can change hands. A design belongs to
// the save slot, whereas an item belongs to the hero who accepted the trade.
import { TRADE } from '../data/balance';
import { CATALOGUE, designs, isDesign, type Design } from '../data/joinery';
import { position } from '../game/furniture';
import type { Item, Profile } from '../types';
import { furnitureOf, ordersOf } from './decor';
import { applySwap, cleanItem, swapProblem } from './trade';

export interface FurnitureOffer { design: Design; id: string; name: string }
export type Offer = Item | FurnitureOffer;
export const furnitureOffer = (design: Design): FurnitureOffer =>
  ({ design, id: 'furniture:' + design, name: CATALOGUE[design].name });

export function offeredDesign(id: string): Design | undefined {
  if (!id.startsWith('furniture:')) return;
  const key = id.slice('furniture:'.length);
  return isDesign(key) ? key : undefined;
}

export function storedFurniture(p: Profile): FurnitureOffer[] {
  const receipts = ordersOf(p), layout = furnitureOf(p);
  return designs.filter(id => receipts[id] === 0 && position(layout, id).stored).map(furnitureOffer);
}

// Trust only the design key. Never take a name, cost, placement or delivery
// timestamp from the peer, or allow a piece of gear to claim a design's id.
export function readOffers(raw: unknown): Offer[] | null {
  if (!Array.isArray(raw) || raw.length > TRADE.most) return null;
  const seen = new Set<string>(), offers: Offer[] = [];
  for (const value of raw) {
    if (!value || typeof value.id !== 'string' || seen.has(value.id)) return null;
    seen.add(value.id);
    if (value.id.startsWith('furniture:')) {
      const design = offeredDesign(value.id);
      if (!design || design !== value.design) return null;
      offers.push(furnitureOffer(design));
    } else {
      const item = cleanItem(value);
      if (!item || value.design !== undefined) return null;
      offers.push(item);
    }
  }
  return offers;
}

export function splitTrade(give: string[], get: Offer[]) {
  const sending = give.flatMap(id => offeredDesign(id) ?? []);
  const receiving = get.flatMap(it => 'design' in it ? [it.design] : []);
  const out = give.filter(id => !offeredDesign(id));
  const gear = get.filter((it): it is Item => !('design' in it));
  return {
    sending, receiving,
    problem(p: Profile) {
      if (sending.length) {
        const stored = new Set(storedFurniture(p).map(it => it.design));
        if (sending.some(id => !stored.has(id))) return 'Put the offered furniture in storage first';
      }
      if (receiving.length) {
        const receipts = ordersOf(p);
        for (const id of receiving) {
          if (receipts[id] === 0) return 'You already own ' + CATALOGUE[id].name;
          if (receipts[id] !== undefined) return 'You already ordered ' + CATALOGUE[id].name;
        }
      }
      return swapProblem(p, out, gear);
    },
    applyGear: (p: Profile) => applySwap(p, out, gear),
  };
}

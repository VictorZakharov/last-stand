// Odo commissions one of each design per Homestead. The price is paid in carried gear like a curio.
import { CURIO_WORTH } from './decor';

export const DELIVERY_MS = 5 * 60 * 1000;
export const TABLETOPS = ['Bare', 'Field notes', 'Wildflowers', 'Star dial'] as const;
export const FINISHES = {
  floor: ['Honey oak', 'Walnut', 'White oak', 'Flagstone'],
  walls: ['Limewash', 'Sage', 'Terracotta', 'Slate blue', 'Stone', 'Timber'],
  light: ['Firelight', 'Sunrise', 'Moonlight'],
  colour: ['Claret', 'Peacock', 'Fir green', 'Saffron'],
};
export type Finish = keyof typeof FINISHES;
export type Palette = Partial<Record<Finish, number>>;

function piece(name: string, line: string, w: number, d: number, count: number, rarity: 'magic' | 'rare' | 'epic', top = 0) {
  return { name, line, w, d, cost: [count, rarity] as const, price: count * CURIO_WORTH[rarity], top,
    x: 0, z: 0, store: true, ordered: true };
}

export const CATALOGUE = {
  trestle: piece('Harvest table', 'Rustic · Pegged oak trestles, breadboard ends and a woven runner.', 1.68, .86, 3, 'magic', .82),
  wing: piece('Regent’s chair', 'Noble · Buttoned velvet, brass nails and turned walnut feet.', .86, .84, 3, 'rare'),
  atlas: piece('Atlas cabinet', 'Scholar · Bound volumes, map drawers and a brass orrery.', 1.32, .54, 4, 'rare'),
  lodge: piece('Wayfarer’s trunk', 'Hunter · A rolled plaid, saddle leather and brass buckles.', 1.14, .64, 2, 'rare'),
  beacon: piece('Vesper lamp', 'Arcane · A faceted crystal held in a cage of gilded rings.', .6, .6, 2, 'epic'),
  marble: piece('Dawn console', 'Royal · A pale stone slab above a gilded sunburst.', 1.42, .6, 3, 'epic', .94),
};
export type Design = keyof typeof CATALOGUE;
export const designs = Object.keys(CATALOGUE) as Design[];
export const isDesign = (id: string): id is Design => Object.hasOwn(CATALOGUE, id);
/** Delivery due at this epoch millisecond, zero once collected. Absent means never ordered. */
export type Orders = Partial<Record<Design, number>>;

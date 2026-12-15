// Two commissions from each range per shop day. Prices and receipts still
// belong to the design, so a delivery can outlast the display it came from.
import type { Design } from './joinery';

export const ranges = {
  Tables: ['trestle', 'posyTable', 'bureau', 'pearlTable', 'mosaic', 'oven', 'starTable', 'cart', 'marble', 'vanity'],
  'Beds & seats': ['briarBed', 'sofa', 'wing', 'willowBed', 'chaise', 'bench', 'moonBed', 'footstool', 'screen', 'lodge'],
  Accents: ['beacon', 'garnetWeave', 'reedWeave', 'spinet', 'clock', 'mirror', 'harp', 'nightWeave', 'music', 'lantern'],
  'Garden & craft': ['aviary', 'loom', 'apothecary', 'citrus', 'fern', 'kettle', 'fountain', 'wheel', 'pantry', 'rose'],
  Displays: ['atlas', 'cellar', 'weaponCase', 'tideGlobe', 'armour', 'hutch', 'telescope', 'voyager', 'rack', 'chart', 'orrery'],
} satisfies Record<string, Design[]>;
export const categories = Object.keys(ranges);

export function furnitureLot(day: number): Design[] {
  const columns = Object.values(ranges);
  return [0, 1].flatMap(row => columns.map(items => items[(day * 2 + row) % items.length]));
}

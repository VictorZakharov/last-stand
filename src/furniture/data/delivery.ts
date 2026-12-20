// Crates pack flat furniture down to the clear space beside the door. Curios travel in padded cases.
import { DECOR, type DecorId } from '../../data/decor';
import { CATALOGUE, isDesign, type Design } from './joinery';

export interface CaseSize { scale: number; fragile: boolean }
export const CASE_HEIGHT = .62;
export const CASE_STEP = CASE_HEIGHT + .03;

export function needsLargeCrate(id: Design | DecorId): boolean {
  if (!isDesign(id)) return false;
  const { w, d, rug } = CATALOGUE[id];
  return !rug && Math.max(w, d) >= 1.6;
}

function size(id: Design | DecorId): CaseSize {
  if (isDesign(id)) {
    const { w, d, rug } = CATALOGUE[id];
    const length = Math.max(w, d);
    const scale = rug ? .78 : needsLargeCrate(id) ? 1 : length >= 1.2 ? .91 : length >= .78 ? .81 : .71;
    return { scale, fragile: false };
  }
  const jewellery = ['ring', 'sapphireRing', 'signetRing', 'brooch', 'amulet', 'pocketWatch', 'vial'];
  return { scale: DECOR[id].grand ? .65 : jewellery.includes(id) ? .39 : .51, fragile: true };
}

export function pack(ids: (Design | DecorId)[]) {
  const sorted = ids.map(size).sort((a, b) => b.scale - a.scale);
  // Extras travel together. Keep a visibly marked case on top of a mixed delivery.
  const cases = sorted.slice(0, 3);
  const fragile = sorted.find(c => c.fragile);
  if (fragile && !cases.some(c => c.fragile)) cases[2] = fragile;
  return cases;
}

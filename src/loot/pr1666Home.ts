// Lend the catalogue to the Homestead editor only. Never mint receipts, alter quests or give trade credit.
import { DECOR_IDS, type DecorId } from '../data/decor.ts';
import { designs, type Orders } from '../furniture/data/joinery.ts';

declare const __DEV_TOOLS__: boolean;

export function onPr1666(): boolean {
  return typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__ &&
    typeof location !== 'undefined' && location.hostname === 'pr-1666.ls.wellscoped.dev';
}

export function previewFurniture(): Orders {
  return Object.fromEntries(designs.map(id => [id, 0]));
}

export function previewCurios(owned: DecorId[]): DecorId[] {
  const present = new Set(owned);
  return owned.concat(DECOR_IDS.filter(id => !present.has(id)));
}

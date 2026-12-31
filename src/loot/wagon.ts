import { CLASS_IDS } from '../data/classes/index';
import { rarityCount, type CurioRarity } from '../data/decor';
import { wagonTicks } from '../data/merchant';
import type { Profile } from '../types';
import { peekProfile } from './profile';
import { saveSlot } from './saveSlots';
import { showValue } from './storeCredit';

/** The active hero is freshest in memory. A new hero can inherit the
 *  reward without creating saves for classes the player hasn't tried. */
export function wagonEarned(p: Profile): boolean {
  if (p.questWagon?.done === true) return true;
  const slot = saveSlot();
  return CLASS_IDS.some(id => id !== p.classId && peekProfile(id, slot)?.questWagon?.done === true);
}

/** Always start from the list price. A stock rotation never bakes in a hero's discount. */
export const askingPrice = (p: Profile, list: number): number =>
  wagonEarned(p) ? wagonTicks(Math.round(list * 10000)) / 10000 : list;

/** A discounted lot can cost a fraction of a piece. Quote its trade value
 *  on the counter, the card and in conversation, as on the payment form. */
export function askingTag(p: Profile, item: { price: number; cost: readonly [number, CurioRarity] }): string {
  const ask = askingPrice(p, item.price);
  return ask === item.price ? rarityCount(...item.cost) : '◆ ' + showValue(ask);
}

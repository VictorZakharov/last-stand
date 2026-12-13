import { SLOTS } from '../data/items';
import { basesFor, itemPower, makeItem, newItemId } from '../loot/items';
import { ilvlReached } from '../loot/legal';
import type { ClassDef, Item, Profile, RarityId } from '../types';
import { pick } from '../util';

/** The strongest roll at the hero's progress. A traded item can be stronger
 *  than even that roll, in which case match its power with a fresh copy. */
export function chessPrize(p: Profile, cls: ClassDef, rarity: RarityId): Item {
  const ilvl = ilvlReached(p);
  const rolls = SLOTS.filter(slot => !cls.excludeSlots?.includes(slot)).map(slot => {
    const bases = basesFor(slot, cls);
    const heavy = slot === 'weapon' && cls.twoHanded ? bases.filter(b => cls.twoHanded!.includes(b)) : [];
    return makeItem({ slot, base: pick(heavy.length ? heavy : bases), cls, ilvl, rarity, best: true });
  });
  const power = Math.max(...rolls.map(itemPower));
  const held = [...Object.values(p.equipped), ...p.inventory, ...p.stash]
    .filter(it => it.rarity === rarity).sort((a, b) => itemPower(b) - itemPower(a))[0];
  if (held && itemPower(held) > power) return { ...held, id: newItemId(), stats: { ...held.stats } };
  return pick(rolls.filter(it => itemPower(it) === power));
}

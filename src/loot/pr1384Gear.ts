// PR 1384's wardrobe. Keep the preview's equipped items and saves. On a fresh Mage the bag and chest
// each get 35 items, leaving five spaces in each for swapping. Remove the three bindings in profile.ts
// to retire the seed, as for PR 423.
import { RUN } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { RARITIES, SLOTS } from '../data/items';
import type { Profile, School, Slot } from '../types';
import { basesFor, makeItem } from './items';
import { saveKey } from './saveSlots';

export function seedPr1384Gear(p: Profile, fresh: boolean): boolean {
  if (typeof location === 'undefined' || location.hostname !== 'pr-1384.ls.wellscoped.dev') return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  const key = saveKey(`last-stand.pr1384-gear.${p.classId}`);
  try {
    if (!fresh && localStorage.getItem(key)) return false;
  } catch { return false; }

  const { inventory, stash } = p;
  const room = (store: Profile['inventory']) => store.length < (store === inventory ? RUN.stores.inventory : RUN.stores.stash);
  const schools = cls.schools?.roll;
  let added = false;
  function give(slot: Slot, tier: number, inBag: boolean, school?: School, variant = 0): void {
    const first = inBag ? inventory : stash, other = inBag ? stash : inventory;
    const into = room(first) ? first : other;
    if (!room(into)) return;
    const bases = basesFor(slot, cls);
    const base = bases[(tier + variant) % bases.length];
    into.push(makeItem({ cls, slot, base, school, rarity: RARITIES[tier].id, ilvl: 10 }));
    added = true;
  }

  // Give every wearable slot first. Cycle the bases and staff school through the rarities in
  // the bag so even a returning player with a partly full chest can try every spell.
  for (let i = 0; i < RARITIES.length; i++) {
    for (const slot of SLOTS) {
      if (cls.excludeSlots?.includes(slot)) continue;
      const school = slot === 'weapon' && schools ? schools[i % schools.length] : undefined;
      give(slot, i, slot !== 'amulet' && slot !== 'ring', school);
    }
  }
  if (schools) for (let i = 0; i < RARITIES.length; i++) {
    for (let j = 1; j < schools.length; j++) give('weapon', i, false, schools[(i + j) % schools.length], j);
  }
  try { localStorage.setItem(key, '1'); } catch { /* storage unavailable */ }
  return added;
}

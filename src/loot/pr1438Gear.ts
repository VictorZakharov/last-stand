// PR 1438 only. Leave both hands as the player chose them. Count the
// starter and any earned gear so the preview adds only the missing partners.
import { RUN } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import type { Profile } from '../types';
import { makeItem } from './items';

type Preview = Pick<Profile, 'classId' | 'equipped' | 'inventory' | 'stash'> & { pr1438Gear?: boolean };

export function seedPr1438Gear(p: Preview, host = globalThis.location?.hostname): boolean {
  if (host !== 'pr-1438.ls.wellscoped.dev' || p.classId !== 'warrior' || p.pr1438Gear) return false;
  const owned = [...Object.values(p.equipped), ...p.inventory, ...p.stash];
  let added = false;
  for (const base of ['Sword', 'Axe', 'Mace']) {
    const count = owned.filter(it => it?.slot === 'weapon' && it.base === base).length;
    for (let i = count; i < 2; i++) {
      const store = p.inventory.length < RUN.stores.inventory ? p.inventory
        : p.stash.length < RUN.stores.stash ? p.stash : null;
      if (!store) return added;
      store.push(makeItem({ cls: CLASSES.warrior, slot: 'weapon', base }));
      added = true;
    }
  }
  // Stored with this save. A full bag and chest can retry after making room.
  p.pr1438Gear = true;
  return true;
}

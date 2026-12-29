// What each kind of village object does when the hero uses it (data/village.ts `VillageUse`): opened, put away as he
// walks off, and whether it's still up. Each kind registers here from the module that owns it (main.ts the lobby's
// own, ui/talk.ts a talk, ui/merchant.ts Odo's counter), so a new kind of object touches neither main.ts nor anything
// shared: each was a case in three switches of main.ts, and every PR adding one conflicted there. A module that imports
// only what imports nothing: the owners register as they load, whatever loaded first.
import { betasHeld, offered } from '../core/betaFeatures';
import type { VillageObject, VillageUse } from '../data/village';

declare module '../data/village' {
  /** an object of a beta feature that's off, whatever its own use: how to switch it on (ui/screens/betaNotice) */
  interface VillageUses { betaOff: true }
}

/** What a kind of object does. */
export interface UseOf {
  /** the hero used `o` */
  use(o: VillageObject): void;
  /** he walked off from `o` while what it opened was up */
  leave?(o: VillageObject): void;
  /** whether what `o` opened is still up */
  shows(o: VillageObject): boolean;
  /** what it opens is a small card over the village, no window: he goes on walking, the pointer free for its buttons,
   *  and Escape puts it away before it pauses */
  card?: boolean;
  /** how tall what stands at `o` is now (m over its floor), where that isn't its `tall`: a display spot with no curio on
   *  it ends at its furniture's top, and what's seen over that is what's behind it (`ofItsChair`, game/village.ts) */
  tallNow?(o: VillageObject): number;
}

const USES: Partial<Record<VillageUse, UseOf>> = {};

/** What `kind` does, registered by its owner as it loads. */
export function villageUse(kind: VillageUse, does: UseOf): void { USES[kind] = does; }

/** Whether `o` is part of a beta feature that's off now: there to see, but it does nothing of its own. */
export const asleep = (o: VillageObject): boolean => !offered(o);

/** What using `o` does as things stand: its own kind's, or while it's asleep how to switch it on. */
export const useNowOf = (o: VillageObject): UseOf => useOf(asleep(o) ? 'betaOff' : o.use);

/** How tall what stands at `o` is now (m over its floor). */
export const tallNow = (o: VillageObject): number => USES[o.use]?.tallNow?.(o) ?? o.tall;

/** What using `o` is called now (asleep in a party, nobody there can switch it on: it only says so). */
export const verbOf = (o: VillageObject): string => (asleep(o) ? (betasHeld() ? 'About' : 'Try') : o.verb);

/** What `kind` does (every kind an object has is registered by the time the village can be used). */
export function useOf(kind: VillageUse): UseOf {
  const does = USES[kind];
  if (!does) throw new Error(`no village use registered for "${kind}" (game/villageUses.ts)`);
  return does;
}

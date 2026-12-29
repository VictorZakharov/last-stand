// Centres of the two paper banners in table space, placed with the relief.
// The menu can read these without pulling the room builders into the boot bundle.
import { Vec3 } from '../engine/api/index.ts';

export const tablePins = { crypt: new Vec3(), forest: new Vec3() };

/** The centres as the relief placed them, or null where the build laid no table: every banner stands over the sand
 *  (a room's build's, carried to the page: roomPack/carriers.ts). */
export const pinsKept = (): typeof tablePins | null => (tablePins.crypt.y > 0 ? tablePins : null);
/** Centres placed elsewhere (a worker's build) kept as placed here; another room's build leaves them as they were. */
export function keepPins(kept: typeof tablePins | null): void {
  if (!kept) return;
  tablePins.crypt.copy(kept.crypt);
  tablePins.forest.copy(kept.forest);
}

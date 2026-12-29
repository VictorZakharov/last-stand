// tools/lab readme: where a shot of the village or its rooms starts from, whatever the shot before it left.
import { G } from '../../../src/state';
import { toLobby } from './hallMoves';
import type { Lab } from './lab';
import { outOfRooms } from './roomsEntered';

/** The hero out of any room and any run, in the village with nothing open. A run is left only if there's one: in the
 *  village, `toLobby`'s Escape opens the pause menu, and it stayed over every step after it. */
export async function fromVillage(lab: Lab): Promise<void> {
  outOfRooms();
  if (G.mode !== 'menu') await toLobby(lab);
}

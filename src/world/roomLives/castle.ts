// Highwarden's ahead (world/castle/, a chunk of its own): its builder fetched and its folk's heads begun in their
// workers as the hero comes by the Wayfarer's Arch (`House.ahead`, game/roomsAhead.ts), or as its build begins where he
// hasn't. Asked for one after another as each of the folk was stood, ten heads were most of the way in's wait.
import type { RoomLife } from '../roomFinish';

/** Begun near its arch, or as the room's build begins (`beginAhead`, world/roomFinish.ts). */
export function ahead(): void {
  Promise.all([import('../castle/ahead'), import('../castle/room')])
    .then(([{ wardAhead }]) => wardAhead())
    .catch((error: unknown) => console.error('Highwarden: nothing of it made ahead:', error));
}

/** Nothing more: its room is built whole on the page (world/castle/room.ts), never left for a life to finish. */
export const life: RoomLife = () => ({});

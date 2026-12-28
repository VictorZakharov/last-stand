// Highwarden's ahead (world/castle/, a chunk of its own): its builder fetched and its folk's heads begun in their
// workers as the hero comes by the Wayfarer's Arch (`House.ahead`, game/roomsAhead.ts), or as its build begins where he
// hasn't. Asked for one after another as each of the folk was stood, ten heads were most of the way in's wait.
import type { RoomLife } from '../roomFinish';
import { prepareArrival } from '../castle/arrival';

/** Begun near its arch, or as the room's build begins (`beginAhead`, world/roomFinish.ts). */
export function ahead(): void {
  prepareArrival();
  // Start the heads and maps as soon as their code arrives. Fetching the rest of the ward can
  // take longer than the walk to the arch, and none of those jobs needs its builder.
  // (what can't be fetched is said, never an error: he may only be walking by, and the arch says so if he tries it)
  const unfetched = (error: unknown): void => console.warn('Highwarden: nothing of it fetched ahead:', error);
  void import('../castle/ahead').then(({ wardAhead }) => wardAhead()
    .catch((error: unknown) => console.error('Highwarden: nothing of it made ahead:', error)), unfetched);
  void import('../castle/room').catch(unfetched);
}

/** Nothing more: its room is built whole on the page (world/castle/room.ts), never left for a life to finish. */
export const life: RoomLife = () => ({});

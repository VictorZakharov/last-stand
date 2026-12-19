// The chair field's life (PR 1537's demonstration): none but its game fetched as its room's build begins
// (game/chairFieldStep.ts: the chairs as obstacles, the tape's countdown), a chunk of its own, in by the time the room,
// itself a chunk fetched then too (world/houses/chairs.ts), is built and he's taken in.
import { chairFieldGame } from '../../game/chairFieldStep';
import type { RoomLife } from '../roomFinish';

/** Begun as the room's build begins (`beginAhead`, world/roomFinish.ts). */
export function ahead(): void {
  chairFieldGame().catch((error: unknown) => console.error('chair field: its way in and out never came:', error));
}

/** Nothing more: its room is built whole on the page (world/chairsRoom.ts), never left for a life to finish. */
export const life: RoomLife = () => ({});

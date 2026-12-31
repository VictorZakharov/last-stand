// A house's room as the lab reads it: its own group and frame, and its own walls cut away, where two rooms are one
// scene (the Homestead's Hall of Records and living room, world/houseScene.ts). `G.arena.rooms[id].group` is the
// scene's there, in the inner room's frame, and its walls cut away are both rooms' (the front room's named after it).
import type { Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { ROOM_IDS, roomsOfScene, type RoomId } from '../../../src/data/houses';
import type { Room } from '../../../src/world/rooms';

/** Room `id`'s own group: its frame (its middle on its floor, its front +z), whatever scene it's drawn in. */
export function roomGroup(id: RoomId): Node {
  const room = builtRoom(id);
  return room.own?.[id] ?? room.group;
}

/** Whether a cut away wall's name is another room's of its scene (`<room> <side>`). */
const named = (name: string): boolean => ROOM_IDS.some((id) => name.startsWith(`${id} `));

/** Which of room `id`'s own walls and its ceiling are cut away now: of 'back', 'front', 'west', 'east', 'ceiling'. */
export function ownCutNow(id: RoomId): string[] {
  const room = builtRoom(id);
  const cut = room.cutNow();
  if (!room.own) return cut;
  if (roomsOfScene(id)[0] === id) return cut.filter((name) => !named(name));
  const prefix = `${id} `;
  return cut.filter((name) => name.startsWith(prefix)).map((name) => name.slice(prefix.length));
}

/** House `id`'s room as built, which must be (the lab's boot readies every room: `readyEveryRoom`). Read off the
 *  built rooms alone, as both sides of an A/B have them. */
export function builtRoom(id: RoomId): Room {
  const room = (G.arena.rooms as Partial<Record<RoomId, Room>>)[id];
  if (!room)
    throw new Error(`lab: the ${id}'s room isn't built (src/game/roomsAhead.ts builds it as its door is held)`);
  return room;
}

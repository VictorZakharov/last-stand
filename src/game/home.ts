// The player's own house in co-op (data/houses/home.ts; from Victor's review of #1076: "everyone who enters is in their
// own copy, alone, co-op included; no invites"). Each game shows the house as its own save slot has it, so a partner
// inside his is in a house of his own, never in ours: he's shown to no one (`net/session.ts` `syncAway`), named over no
// door and on no map (`partnersInHouses`), and a host inside his own takes no joining guest in with him (the welcome's
// room, `joinInRoom`). Nothing new is sent: the room each partner's state says is enough (`StateMsg.rm`).
import { ROOM_IDS, type RoomId } from '../data/houses';

/** The player's house's number as a partner's state says his room (`ROOM_IDS`' index and one; 0 is outside). */
export const HOME_INDEX = ROOM_IDS.indexOf('home') + 1;

/** Whether a room said by number (as `StateMsg.rm` says it) is a player's own house. */
export const inOwnHouse = (room: number | undefined): boolean => room === HOME_INDEX;

/** The room a joining guest follows the host into: none for the host's own house, which is his alone. */
export const followedInto = (room: RoomId | null): RoomId | null => (room === 'home' ? null : room);

// The player's own house in co-op (data/houses/records.ts and home.ts, its records room and the living room behind it;
// from Victor's review of #1076: "everyone who enters is in their own copy, alone, co-op included; no invites"). Each
// game shows the house as its own save slot has it, so a partner inside his is in a house of his own, never in ours:
// he's shown to no one (`net/session.ts` `syncAway`), named over no door and on no map (`partnersInHouses`), and a host
// inside his own takes no joining guest in with him (the welcome's room, `joinInRoom`). Nothing new is sent: the room
// each partner's state says is enough (`StateMsg.rm`).
import { ROOM_IDS, type RoomId } from '../data/houses';

/** The rooms of the player's house: the records room and the living room behind it. */
const OWN_ROOMS: readonly RoomId[] = ['records', 'home'];

/** The player's house's rooms' numbers as a partner's state says his room (`ROOM_IDS`' index and one; 0 is outside). */
const OWN_INDICES = OWN_ROOMS.map((id) => ROOM_IDS.indexOf(id) + 1);

/** Whether a room said by number (as `StateMsg.rm` says it) is in a player's own house. */
export const inOwnHouse = (room: number | undefined): boolean => room !== undefined && OWN_INDICES.includes(room);

/** The rooms each player is in a copy of his own: his house's, and the Trials' cave (round 23, Kenneth: "each party
 *  member has their own cave instance"): the stone chamber and the Guardian's Deep, where each game wakes its own
 *  stone and fights its own trial (its foes the game's own, as every lobby foe is: game/trialFight.ts), so a partner
 *  there is shown to no one, met by none of our guardians (an away hero is no foe's target) and followed by no
 *  joiner. Unlike the house, a partner gone down is still named over the stair (`partnersInHouses`). */
const ALONE_ROOMS: readonly RoomId[] = [...OWN_ROOMS, 'trials', 'trialsDeep'];
const ALONE_INDICES = ALONE_ROOMS.map((id) => ROOM_IDS.indexOf(id) + 1);

/** Whether a room said by number (as `StateMsg.rm` says it) is one each player is in alone (`ALONE_ROOMS`). */
export const aloneIn = (room: number | undefined): boolean => room !== undefined && ALONE_INDICES.includes(room);

/** The room a joining guest follows the host into: none for a room the host is in alone (his house, the cave). */
export const followedInto = (room: RoomId | null): RoomId | null => (room && ALONE_ROOMS.includes(room) ? null : room);

/** Whether room `room` is one of the player's house's (the tutorial's tracker stays up in both). */
export const inOwnHouseRoom = (room: RoomId): boolean => OWN_ROOMS.includes(room);

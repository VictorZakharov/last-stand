// The Homestead's two rooms share a scene. Invitations belong to the current
// party's peer ids, never to a reusable slot, a name tag or a saved profile.
import { offered } from '../core/betaFeatures';
import { HOUSES, ROOM_IDS, type RoomId } from '../data/houses';
import type { Arrangement, Turns } from '../loot/decor';
import type { RecordsShown } from '../world/rooms';
import type { Player } from '../entities/player';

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

/** The room a joining guest follows the host into: none for a room the host is in alone (his house, the cave), or for
 *  one of a beta feature this player hasn't on (the castle: he waits in the village). */
export const followedInto = (room: RoomId | null): RoomId | null =>
  (room && (ALONE_ROOMS.includes(room) || !offered(HOUSES[room])) ? null : room);

/** Whether room `room` is one of the player's house's (the tutorial's tracker stays up in both). */
export const inOwnHouseRoom = (room: RoomId): boolean => OWN_ROOMS.includes(room);

export interface HomeView {
  exhibits: import('../furniture/game/displayGear').Exhibits;
  layout: import('../furniture/data/furniture').Layout;
  name: string;
  entry: number;
  guests: Set<string>;
  records: RecordsShown;
  pieces: Arrangement;
  turns: Turns;
  circlet: boolean;
  medallion: boolean;
  charge: number;
}

export const guests = new Set<string>();
export const invitations = new Map<string, HomeView>();
export let visiting = '';
export const visitedHome = (): HomeView | undefined => invitations.get(visiting);
export function visitHome(owner: string): void { visiting = owner; }

/** Both the owner and every other visitor check the owner's guest list. */
export function sharesHome(self: string, peer: string, visitingPeer: string): boolean {
  if (!self || (visiting || self) !== (visitingPeer || peer)) return false;
  if (!visiting) return guests.has(peer);
  return peer === visiting || !!visitedHome()?.guests.has(peer);
}

let planning: Player | null = null;
export function planningAtTable(hero: Player | null): void { planning = hero; }
export const atTable = (hero: Player): boolean => hero === planning;
export function showCarriedGear(hero: Player, show: boolean): void {
  hero.model.setGear?.(show ? hero.gear : { ...hero.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
}

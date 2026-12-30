// A walk picked on the large map (game/village.ts `pickedOnMap`), wherever it leads: through each door and stair on the way in turn, none
// of them held (from the owner: "clicking on another level would autowalk there, and traverse floors if needed, without having
// to hold E manually"). The doors are the village's objects as they stand in its data, so a new house or stair is on the way of
// itself; data/doorWays.ts finds the chain of them. A leg is a walk to a door, used as he comes to it; the next begins once he's
// through, and the last is what was picked. It's dropped as he walks himself, turns to anything else, or a door won't open.
import { sfx } from '../core/audio';
import { doorsBetween, type Destination, type DoorWay, type PlaceSpot } from '../data/doorWays';
import { HOUSE_OBJECTS, HOUSES, insideOf, outsideOf, sceneOf, type RoomId } from '../data/houses';
import { VILLAGE_OBJECTS, type VillageObject } from '../data/village';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import { walkLength } from '../world/walkPath';
import { hasLock, roomHere, roomOpeningNow } from './rooms';
import { asleep } from './villageUses';

/** a door of the way: what's used there, and where it leads */
interface Door extends DoorWay { door: VillageObject }
/** One under way: the doors still to take, and what's done past the last of them. */
interface Journey {
  doors: Door[];
  /** what was picked set about, once he's in its place; false where there's no way to it after all */
  arrive(): boolean;
  /** past its last door, on to what was picked */
  last: boolean;
  /** what this leg walks to */
  going: VillageObject | null;
  walkTo: object | null;
  /** its door used, till he's through it: how long nothing has been opening (s) */
  used: { idle: number } | null;
  /** how long he hasn't got on along this leg (s) */
  still: number;
}
let journey: Journey | null = null;

/** what the stair between two floors of a place counts for, past the way to its foot and on from its head (m) */
const A_STAIR = 9;
/** two heights further apart than this are two floors (m) */
const A_FLOOR = 1.8;
/** what a door no way is found to counts for (m): taken where there's no other, as he may reach it from beside where it's stood at */
const NO_WAY = 1000;
/** a door used is given up on once it's been so long with nothing opening (s) */
const OPENS_WITHIN = 4;
/** the last leg is walked once he's within so far of its spot (m), or has stood so long on the way (s) slower than this (m/s):
 *  someone stands on it */
const ARRIVED = 0.4;
const STOOD = { for: 3, pace: 0.15 };

/** A part of a place come to from the rest of it by doors alone is a place of its own here. */
const placeOf = (room: RoomId | null, x: number, z: number, floor: number): string =>
  (room ? `${sceneOf(room)}${HOUSES[sceneOf(room)].apart?.(x, z, floor) ? ' apart' : ''}` : 'village');
export const spotOf = ({ room, x, z, floor }: Destination): PlaceSpot => ({ place: placeOf(room, x, z, floor), x, z, floor });

/** Where he stands. */
function here(): PlaceSpot {
  const { x, z } = G.player.pos;
  return spotOf({ room: roomHere(), x, z, floor: groundHeight(x, z) });
}

/** `door` as a way from one place to another, or null: it's no door, or it's locked, away or part of what's switched off. */
export function wayBy(door: VillageObject): Door | null {
  if (asleep(door) || door.away?.()) return null;
  const room = door.room ?? null, [x, z] = door.stand;
  const from = spotOf({ room, x, z, floor: door.floor ?? 0 });
  if (door.use === 'enter' && door.into) {
    if (hasLock(door.into)) return null;
    const comes = door.comes ?? insideOf(door.into);
    return { door, from, to: spotOf({ ...comes, room: door.into, floor: door.comes?.high ?? 0 }) };
  }
  if (door.use !== 'leave' || !room) return null;
  const { from: outer, back } = HOUSES[room];
  if (!outer) return { door, from, to: spotOf({ ...outsideOf(room), room: null, floor: 0 }) };
  // (one with no word of where it leads takes him out by its owner's own scene: the Guardian's Deep)
  return back ? { door, from, to: spotOf({ ...back, room: outer, floor: back.high ?? 0 }) } : null;
}
const openDoors = (): Door[] => [...VILLAGE_OBJECTS, ...HOUSE_OBJECTS].flatMap((door) => wayBy(door) ?? []);

/** About how far it is between two spots of a place he isn't in (m): straight, and by its stair from one floor to the other. */
function about(one: PlaceSpot, other: PlaceSpot): number {
  const stair = HOUSES[one.place as RoomId]?.stair;
  if (!stair || Math.abs(one.floor - other.floor) < A_FLOOR) return Math.hypot(one.x - other.x, one.z - other.z);
  const [low, high] = one.floor < other.floor ? [one, other] : [other, one];
  const toFoot = Math.hypot(low.x - stair.foot[0], low.z - stair.foot[1]);
  return toFoot + A_STAIR + Math.min(...stair.heads.map(([x, z]) => Math.hypot(high.x - x, high.z - z)));
}

/** The next leg begun: to its next door, or past the last to what was picked. Whether there's one. */
function nextLeg(on: Journey, goUse: (door: VillageObject) => void): boolean {
  const [next] = on.doors;
  on.used = null;
  on.still = 0;
  on.last = !next;
  on.going = next?.door ?? null;
  if (next) goUse(next.door);
  else if (!on.arrive()) {
    journey = null;
    return false;
  }
  on.walkTo = G.player.walkTo;
  return true;
}

/** Sent on a journey to `to`, and `arrive` once he's in its place; `goUse` walks him to a door and uses it. Whether there's a way. */
export function journeyTo(to: PlaceSpot, arrive: () => boolean, goUse: (door: VillageObject) => void): boolean {
  const start = here(), { pos, radius } = G.player;
  const walk = (one: PlaceSpot, other: PlaceSpot): number => {
    const far = one === start ? walkLength(pos.x, pos.z, other.x, other.z, radius, other.floor) : Infinity;
    return Number.isFinite(far) ? far : about(one, other) + (one === start ? NO_WAY : 0);
  };
  const doors = doorsBetween(start, to, openDoors(), walk);
  if (!doors) return false;
  journey = { doors, arrive, last: false, going: null, walkTo: null, used: null, still: 0 };
  return nextLeg(journey, goUse);
}

/** The journey dropped where it is; what he walks to is left to whoever says so. */
export function endJourney(): void { journey = null; }

/** `used` used: the door this leg goes to, waited on till he's through it; anything else, the journey is over. */
export function journeyUses(used: VillageObject): void {
  if (!journey) return;
  if (journey.last || journey.doors[0]?.door !== used) { journey = null; return; }
  journey.used = { idle: 0 };
}

/** Whether he's walking a leg of one now, for the view to turn with him (game/walkView.ts). */
export const onJourney = (): boolean => !!journey && !journey.used && !!G.player.walkTo;
/** Where what he goes to use on this leg is, past the spot he uses it from; null on the way to a spot alone. */
export const journeyEnds = (): readonly [number, number] | null => journey?.going?.at ?? null;
/** Whether he's on one at all, a door of it opening too. */
export const journeying = (): boolean => !!journey;

/** A frame with the village's input not his (a scene, a loading bar): only one waiting on a door outlasts it. */
export function pauseJourney(): void {
  if (!journey?.used || G.mode !== 'menu') journey = null;
}

/** Whether a leg that ends at a spot alone is walked, or he'll get no further on it. (He keeps the spot he was sent to.) */
function hasArrived(on: Journey, to: { x: number; z: number }, dt: number): boolean {
  const { pos, vel } = G.player;
  on.still = Math.hypot(vel.x, vel.z) > STOOD.pace ? 0 : on.still + dt;
  return !on.going && Math.hypot(to.x - pos.x, to.z - pos.z) < ARRIVED || on.still > STOOD.for;
}

/** A frame of it: the next leg begun as he's through a door, or let go of. `going`: what he walks to use now. */
export function stepJourney(dt: number, going: VillageObject | null, goUse: (door: VillageObject) => void): void {
  if (!journey) return;
  const { moveHeading, walkTo } = G.player, { used } = journey;
  if (!used) {
    const ownWay = journey.going ? going === journey.going : walkTo === journey.walkTo || (!!going && journey.last);
    if (!ownWay || !walkTo || hasArrived(journey, walkTo, dt)) journey = null;
    return;
  }
  if (here().place === journey.doors[0].to.place) {
    journey.doors.shift();
    // (in its place at last, and nowhere to stand near it)
    if (!nextLeg(journey, goUse)) sfx.denied('target');
    return;
  }
  used.idle = roomOpeningNow() ? 0 : used.idle + dt;
  // (a key, a stick or a click while the door opens is his own way again)
  if (used.idle > OPENS_WITHIN || moveHeading !== undefined || going || walkTo) journey = null;
}

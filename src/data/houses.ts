// The village's houses walked into, a file each in data/houses/ (world/houses/ builds their rooms, game/rooms.ts takes
// the hero in and out): which cottage each is, its room's size and what stands in it to use, and the trophies the
// house of records hangs for the bosses beaten. A room is a small place of its own, shown in the village's stead as the hall of heroes' room is: the
// village is the heaviest place to draw, and a house seen open from it would add its inside to every frame there.
// A room's frame: x across it, z from its back wall (-) to its door (+), its middle at the origin, its floor at 0.
import type { BetaFeature } from '../core/betaFeatures';
import { FOE_ENTRIES, type EnemyId } from './enemies';
import { COTTAGES, type Landing, type VillageObject } from './village';
import { TROPHY_PLACES } from './houses/records';
import type { TrackId } from './music';

/** The houses' ids, each declared by its file in data/houses/ (`declare module '../houses'`): a new house is a file
 *  there and one in world/houses/, and touches no list. */
export interface RoomIds {}
export type RoomId = keyof RoomIds;

/** How a house's door is dressed outside (world/door.ts): long strap hinges ending in scrolls and a latch's grip
 *  (`strapped`), the same with a barred speak-hole (`grilled`), studded between plain straps with a ring pull on a
 *  quatrefoil (`studded`), or framed in rails and stiles round carved lozenges (`panelled`). Inside, every door shows
 *  its ledged and braced back. */
export type DoorStyle = 'grilled' | 'panelled' | 'strapped' | 'studded';

/** A house: the cottage it is (its index in `COTTAGES`), its name, its room's inner half width and depth and height to
 *  its beams (m), and what stands in its room to use (`objects`, in the room's frame, given its half width and depth).
 *  Its door is the cottage's own, the middle of the room's front wall inside, dressed as `door` says; a room
 *  `within` another has none in the village: it's walked into from the other's back wall through an open doorway, the
 *  two rooms one scene (`roomAt`; the player's living room, behind the house of records: from Kenneth, "same building,
 *  expand it a bit", and from Victor, "combine the two rooms together into one scene, no transition").
 *  A room under no cottage (the stone chamber under the ruins, data/houses/trials.ts) says where its way in is instead
 *  (`way`: on the village's ground, facing out) and its object there is a place's own (data/places/), so no door is
 *  made for it here (`door` unset); `out` names its way out. */
export interface House {
  id: RoomId; cottage?: number; name: string; half: [number, number]; high: number;
  door?: DoorStyle;
  way?: { x: number; z: number; facing: number };
  /** its way out: its name and verb, and where it stands and is stood at to use (`at`, `stand`, the room's frame), at the
   *  middle of its front wall unless given */
  out?: { name: string; verb: string; at?: [number, number]; stand?: [number, number] };
  /** The way out is continuous terrain. No door to hold, click or highlight. */
  walkOut?: true;
  /** where a hero coming in stands and faces (the room's frame), `ENTER_IN` in from its front wall unless given */
  inside?: { x: number; z: number; facing: number };
  /** the top view's zoom held inside it (game/rooms.ts' `ROOM_ZOOM` unless set: a cavern wants more of it seen), and
   *  where it starts as he comes in (`start`, the village's own brought into the range unless set) */
  zoom?: { least: number; most: number; start?: number };
  objects?: (half: [number, number]) => Omit<VillageObject, 'room'>[];
  /** windows of its own in its back and side walls (world/rooms.ts `shell`; the front's two are every room's): each
   *  its wall, its middle along it (the wall's frame, faced from inside: x to the right) and its sill's and head's
   *  heights (m) */
  windows?: readonly { side: 'back' | 'front' | 'west' | 'east'; x: number; low: number; high: number;
    /** half its width (m, `WINDOW.half` in world/rooms.ts unless given), whether it's pointed at its head, and how many
     *  lights it's parted in side by side (two unless given) */
    half?: number; pointed?: true; lights?: number }[];
  /** its front wall's windows are those it names alone, not the two every room has */
  ownFront?: true;
  /** the corner its front and west walls leave open, for a tower that stands there: they start at this x and end at
   *  this z (m, the room's frame) */
  corner?: { x: number; z: number;
    /** the ceiling's edge round it (m, the room's frame), from the front wall's side to the west wall's */
    ceiling: readonly (readonly [number, number])[] };
  /** how high a floor over all of it is (m): the windows over that light it, not the room's own boards */
  upper?: number;
  /** the room it's walked into from, through an open doorway in that room's back wall, the two one scene */
  within?: RoomId;
  /** what its room is called within its house, where the house has more than one ("Stash, in the Living Room") */
  roomName?: string;
  /** the room it's reached from, never from the village: it has no door, and its way out is back into that room (the
   *  Guardian's Deep, from the stone chamber: game/trialRise.ts) */
  from?: RoomId;
  /** where he stands and faces in the room it's reached `from` as he leaves it (that room's frame): its way out then takes
   *  him there itself, with no owner to do it (`backFrom` in game/rooms.ts) */
  back?: Landing;
  /** whether a spot of it, its floor `floor` high, is on a part of it that's come to from the rest by doors alone (the castle's
   *  keep's roof, from its ward) */
  apart?(x: number, z: number, floor: number): boolean;
  /** the one stair between its two floors, where it has one: its foot, and where it comes out over */
  stair?: { foot: readonly [number, number]; heads: readonly (readonly [number, number])[] };
  /** built only as it's first needed (`Arena.buildRoom`), not at boot: what few visits see (the Guardian's Deep) */
  later?: true;
  /** its floor where it reaches past its `half` (the castle's garden), as a map and a photo's camera take it (m) */
  bounds?: { x0: number; x1: number; z0: number; z1: number };
  /** where it's `later`: how near its way in the hero comes (m) before what it waits on is begun off the page all the
   *  same (`beginAhead` in world/roomFinish.ts), its room still built only as he goes in */
  ahead?: number;
  /** the beta feature it's part of (core/betaFeatures.ts `offered`): while that's off nothing of it is begun, no
   *  partner in it is marked and no guest follows him in. Its id stays in `ROOM_IDS`, which is on the wire */
  beta?: BetaFeature;
  /** its own music, played alone inside (`DOOR` in data/music.ts): the village's paused at the door and resumed from
   *  the same spot on the way out */
  music?: TrackId;
}

const HOUSE_FILES = import.meta.glob<House>('./houses/*.ts', { eager: true, import: 'HOUSE' });
export const HOUSES = Object.fromEntries(Object.values(HOUSE_FILES).map((h) => [h.id, h])) as Record<RoomId, House>;
/** every house, in its file's name's order (a co-op state says the house a hero is in by its index here: the order is
 *  part of the protocol, net/protocol.ts) */
export const ROOM_IDS: readonly RoomId[] = Object.values(HOUSE_FILES).map((h) => h.id);

/** How far in from the room's front wall a hero comes in (m), and how far out from the cottage's door he comes out. */
export const ENTER_IN = 1.9;
export const EXIT_OUT = 1.3;

/** The room whose back wall has a door into room `id` (none: it's walked into from the village). */
export const roomWithin = (id: RoomId): RoomId | undefined => HOUSES[id].within;

// The links never change. Every nearby object, label and door checks its scene
// several times a frame. Keep the first match in the same order as ROOM_IDS.
const behind: Partial<Record<RoomId, RoomId>> = {};
for (const other of ROOM_IDS) {
  const front = HOUSES[other].within;
  if (front) behind[front] ??= other;
}
/** The room reached through the back wall of this one, if any. */
export const roomBehind = (id: RoomId): RoomId | undefined => behind[id];

/** The house whose door in the village house `id` is reached by: its own, or the one it's within's. */
export const doorHouse = (id: RoomId): RoomId => HOUSES[id].within ?? id;

/** how far apart two rooms of one house stand, wall face to wall face (m): the two walls between them back to back,
 *  each world/rooms.ts's `WALL_THICK` */
export const BETWEEN_ROOMS = 0.6;

/** The room whose frame house `id`'s scene is in: the innermost of its rooms, which stands at the world's middle (the
 *  Homestead's living room, for its loft's two floors and its stair: the walls and the walk planner are reckoned from
 *  the middle). A house of one room is its own. */
export function sceneOf(id: RoomId): RoomId {
  let room = id;
  for (let behind = roomBehind(room); behind; behind = roomBehind(room)) room = behind;
  return room;
}

/** Whether rooms `a` and `b` (null: the village) are one scene: the same room, or two rooms of one house. */
export const sameScene = (a: RoomId | null, b: RoomId | null): boolean =>
  a === b || (!!a && !!b && sceneOf(a) === sceneOf(b));

/** The rooms of room `id`'s scene, the innermost first. */
export const roomsOfScene = (id: RoomId): RoomId[] => ROOM_IDS.filter((other) => sameScene(other, id))
  .sort((a, b) => roomAt(a) - roomAt(b));

/** Where room `id`'s middle stands in its scene (z, m; 0 the scene's own room): a room with another behind it stands in
 *  front of that one, its back wall against that one's front, the two `BETWEEN_ROOMS` apart. */
export function roomAt(id: RoomId): number {
  const behind = roomBehind(id);
  return behind ? roomAt(behind) + HOUSES[behind].half[1] + BETWEEN_ROOMS + HOUSES[id].half[1] : 0;
}

/** (x, z) of room `id`'s frame in its scene's (the world's while it's shown). */
export const inScene = (id: RoomId, [x, z]: readonly [number, number]): [number, number] => [x, z + roomAt(id)];

/** The room of room `id`'s scene a body at `z` stands in: the one whose depth it's within, the line between two rooms
 *  the middle of the walls between them. */
export function roomOfScene(id: RoomId, z: number): RoomId {
  const rooms = roomsOfScene(id);
  return rooms.find((room) => z < roomAt(room) + HOUSES[room].half[1] + BETWEEN_ROOMS / 2) ?? rooms[rooms.length - 1];
}

/** The floor of room `id`'s scene in its frame (m): its least and most x and z, and its highest ceiling. */
export function sceneBounds(id: RoomId): { x0: number; x1: number; z0: number; z1: number; high: number } {
  const { bounds, high } = HOUSES[id];
  if (bounds) return { ...bounds, high };
  const rooms = roomsOfScene(id), first = HOUSES[rooms[0]], last = rooms[rooms.length - 1];
  const hx = Math.max(...rooms.map((room) => HOUSES[room].half[0]));
  return { x0: -hx, x1: hx, z0: -first.half[1], z1: roomAt(last) + HOUSES[last].half[1],
    high: Math.max(...rooms.map((room) => HOUSES[room].high)) };
}

/** Where house `id`'s door is in the village (the middle of its face, on the ground), and the way out of it (rad about y:
 *  0 faces +z): a room within another's is that other's. */
export function houseDoor(id: RoomId): { x: number; z: number; facing: number } {
  const way = HOUSES[id].way;
  if (way) return { ...way };
  // (a room reached from another's, never from the village: that one's)
  const from = HOUSES[id].from;
  if (from) return houseDoor(from);
  const c = COTTAGES[HOUSES[doorHouse(id)].cottage ?? 0];
  // (as `doorOf` in world/villagePlan.ts: the cottage's door, its face 0.15 m out from the plaster)
  const out = (4.6 / 2 + 0.15) * c.size;
  return { x: c.x + Math.sin(c.facing) * out, z: c.z + Math.cos(c.facing) * out, facing: c.facing };
}

/** Where a hero leaving house `id` stands outside, and the way he faces: out from its door. */
export function outsideOf(id: RoomId): { x: number; z: number; facing: number } {
  const d = houseDoor(id);
  return { x: d.x + Math.sin(d.facing) * EXIT_OUT, z: d.z + Math.cos(d.facing) * EXIT_OUT, facing: d.facing };
}

/** how far before its house's middle he's shown (m, down the map): the house's name stands over that */
const SHOWN_BEFORE = 1.8;
/** Where one in room `id` is on the village's map: at its house, and how far round that turns his way in the room (rad). Null for a
 *  room under none of the village's. */
export function houseInVillage(id: RoomId): { x: number; z: number; facing: number } | null {
  const cottage = COTTAGES[HOUSES[doorHouse(id)].cottage ?? -1];
  return cottage ? { x: cottage.x, z: cottage.z + SHOWN_BEFORE, facing: cottage.facing } : null;
}

/** Where a hero coming into room `id` stands in its house's scene, facing in (-z: rad about y, 0 faces +z): just
 *  inside its front wall, by its door from the village (a room within another's, by the open doorway from that one). */
export function insideOf(id: RoomId): { x: number; z: number; facing: number } {
  const given = HOUSES[id].inside;
  return given ? { ...given } : { x: 0, z: roomAt(id) + HOUSES[id].half[1] - ENTER_IN, facing: Math.PI };
}

/** The objects to use outside the houses (their doors) and in their rooms (`room`: used only in it). */
export const HOUSE_OBJECTS: readonly VillageObject[] = (() => {
  // (a room under no cottage has its way in among the places: data/places/)
  const outside = (id: RoomId): boolean => !HOUSES[id].within && !HOUSES[id].way && !HOUSES[id].from;
  const doors = ROOM_IDS.filter(outside).map((id): VillageObject => {
    const d = houseDoor(id), s = outsideOf(id);
    // (its name over the door's lintel, a hair out from it)
    return {
      id: `${id}Door`, use: 'enter', room: undefined, into: id, at: [d.x + Math.sin(d.facing) * 0.35, d.z + Math.cos(d.facing) * 0.35],
      // (its prompt on the door's leaf, under the sign over it: at the head, the two stood one on the other, from play)
      reach: 2.0, stand: [s.x, s.z], label: 1.75, tall: 2.3, name: HOUSES[id].name, verb: 'Enter',
    };
  });
  // (a room within another's opens into it through an open doorway, walked through with no object: one scene)
  const way = (id: RoomId): VillageObject => {
    const z = HOUSES[id].half[1], out = HOUSES[id].out;
    return {
      id: `${id}Out`, use: 'leave', room: id, at: out?.at ?? [0, z - 0.2], reach: 1.4, stand: out?.stand ?? [0, z - 1.0],
      label: 2.25, tall: 2.2,
      name: HOUSES[id].out?.name ?? 'Door', verb: HOUSES[id].out?.verb ?? 'Leave',
    };
  };
  const inside = ROOM_IDS.flatMap((id) => (HOUSES[id].objects?.(HOUSES[id].half) ?? []).map((o) => ({ ...o, room: id })));
  const exits = ROOM_IDS.filter(id => !HOUSES[id].within && !HOUSES[id].walkOut).map(way);
  return [...doors, ...[...exits, ...inside].map(placedInScene)];
})();

/** A room's object placed in its room's scene (the world's frame while it's shown), from its room's frame. */
export function placedInScene<T extends Omit<VillageObject, 'room'> & { room?: RoomId }>(o: T): T {
  if (!o.room || !roomAt(o.room)) return o;
  return { ...o, at: inScene(o.room, o.at), stand: o.stand && inScene(o.room, o.stand) };
}

/**
 * A trophy the house of records shows for a boss beaten, keyed by the boss's enemy id: its name, the boss's short name its
 * brass plaque bears under it once beaten (`plaque`: "The Cantor", short enough for a cabinet's plaque), where it's shown (`kind`: mounted on a shield on the back wall, or set on a stand in the trophy cabinet), the place it
 * takes (one of `TROPHY_PLACES`' of its kind, data/houses/records.ts; left out, the first free one), its colour (hex)
 * and a second one. Its model is its own file in world/trophies/ (`<boss id>.ts`, a small mesh of its own: never the
 * boss's lazy chunk, entities/bosses/, which the village never loads); a boss with none there is shown by its kind's
 * plain one in its colours. A boss with no `trophy` in its file in data/foes/ shows nothing; a new boss adds its
 * `trophy` there and its model there, and touches neither the room nor its places.
 */
/** `card`: what its card says of the boss where the boss's own note speaks of one of a pair (the Ossuary Twins: Slab's note is of Slab alone) */
export interface TrophyDef {
  name: string; plaque: string; kind: TrophyKind; place?: TrophyPlace; colour: number; trim: number;
  card?: { role: string; does: string };
}
/** where a trophy is shown: mounted on the back wall, or in the trophy cabinet */
export type TrophyKind = 'wall' | 'cabinet';
export type TrophyPlace = (typeof TROPHY_PLACES)[TrophyKind][number];

export const TROPHIES = Object.fromEntries(
  Object.entries(FOE_ENTRIES).filter(([, entry]) => entry.trophy).map(([id, entry]) => [id, entry.trophy]),
) as Partial<Record<EnemyId, TrophyDef>>;

/**
 * Each trophy's place: its own where it names one, else the first of its kind's places no other has, in the folder's
 * order (a place named twice, or a kind with no place left, is a mistake in the data: thrown as the game loads).
 */
export const TROPHY_AT = ((): Partial<Record<EnemyId, TrophyPlace>> => {
  const at: Partial<Record<EnemyId, TrophyPlace>> = {};
  const taken = new Set<TrophyPlace>();
  const entries = Object.entries(TROPHIES) as [EnemyId, TrophyDef][];
  for (const [boss, def] of entries.filter(([, d]) => d.place)) {
    if (taken.has(def.place!)) throw new Error(`Trophy place ${def.place} named twice (${boss})`);
    if (!(TROPHY_PLACES[def.kind] as readonly string[]).includes(def.place!)) {
      throw new Error(`Trophy place ${def.place} isn't a ${def.kind} place (${boss})`);
    }
    taken.add(def.place!);
    at[boss] = def.place;
  }
  for (const [boss, def] of entries.filter(([, d]) => !d.place)) {
    const free = TROPHY_PLACES[def.kind].find((p) => !taken.has(p));
    if (!free) throw new Error(`No ${def.kind} place left for ${boss}'s trophy (data/houses/records.ts)`);
    taken.add(free);
    at[boss] = free;
  }
  return at;
})();

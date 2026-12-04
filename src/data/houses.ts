// The village's houses walked into, a file each in data/houses/ (world/houses/ builds their rooms, game/rooms.ts takes
// the hero in and out): which cottage each is, its room's size and what stands in it to use, and the trophies the
// house of records hangs for the bosses beaten. A room is a small place of its own, shown in the village's stead as the hall of heroes' room is: the
// village is the heaviest place to draw, and a house seen open from it would add its inside to every frame there.
// A room's frame: x across it, z from its back wall (-) to its door (+), its middle at the origin, its floor at 0.
import { FOE_ENTRIES, type EnemyId } from './enemies';
import { COTTAGES, type Spot, type VillageObject } from './village';
import { TROPHY_PLACES } from './houses/records';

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
 *  `within` another has none in the village: it's walked into from the other's back wall, where a door of its own
 *  stands, and its front wall's door leads back there (the player's living room, through the house of records: from
 *  Kenneth, "same building, expand it a bit"). */
export interface House {
  id: RoomId; cottage: number; name: string; half: [number, number]; high: number;
  door: DoorStyle;
  objects?: (half: [number, number]) => Omit<VillageObject, 'room'>[];
  /** windows of its own in its back and side walls (world/rooms.ts `shell`; the front's two are every room's): each
   *  its wall, its middle along it (the wall's frame, faced from inside: x to the right) and its sill's and head's
   *  heights (m) */
  windows?: readonly { side: 'back' | 'west' | 'east'; x: number; low: number; high: number }[];
  /** the room it's walked into from, through a door in that room's back wall; its own door leads back there */
  within?: RoomId;
  /** what its room is called within its house, where the house has more than one (the name on the doors between
   *  them: "Enter: Living Room", "Enter: Hall of Records") */
  roomName?: string;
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

/** The room with a door in its back wall into another, and that other (none: its back wall is a wall). */
export const roomBehind = (id: RoomId): RoomId | undefined => ROOM_IDS.find((other) => HOUSES[other].within === id);

/** The house whose door in the village house `id` is reached by: its own, or the one it's within's. */
export const doorHouse = (id: RoomId): RoomId => HOUSES[id].within ?? id;

/** Where house `id`'s door is in the village (the middle of its face, on the ground), and the way out of it (rad about y:
 *  0 faces +z): a room within another's is that other's. */
export function houseDoor(id: RoomId): { x: number; z: number; facing: number } {
  const c = COTTAGES[HOUSES[doorHouse(id)].cottage];
  // (as `doorOf` in world/villagePlan.ts: the cottage's door, its face 0.15 m out from the plaster)
  const out = (4.6 / 2 + 0.15) * c.size;
  return { x: c.x + Math.sin(c.facing) * out, z: c.z + Math.cos(c.facing) * out, facing: c.facing };
}

/** Where a hero leaving house `id` stands outside, and the way he faces: out from its door. */
export function outsideOf(id: RoomId): { x: number; z: number; facing: number } {
  const d = houseDoor(id);
  return { x: d.x + Math.sin(d.facing) * EXIT_OUT, z: d.z + Math.cos(d.facing) * EXIT_OUT, facing: d.facing };
}

/** Where a hero coming into room `id` stands, facing in (-z: rad about y, 0 faces +z): in from its front door, or, come
 *  from the room behind it (`from`), in from its back wall's door, facing the front. */
export function insideOf(id: RoomId, from?: RoomId | null): { x: number; z: number; facing: number } {
  if (from && roomBehind(id) === from) return { x: 0, z: -HOUSES[id].half[1] + ENTER_IN, facing: 0 };
  return { x: 0, z: HOUSES[id].half[1] - ENTER_IN, facing: Math.PI };
}

/** The objects to use outside the houses (their doors) and in their rooms (`room`: used only in it). */
export const HOUSE_OBJECTS: readonly VillageObject[] = (() => {
  const doors = ROOM_IDS.filter((id) => !HOUSES[id].within).map((id): VillageObject => {
    const d = houseDoor(id), s = outsideOf(id);
    // (its name over the door's lintel, a hair out from it)
    return {
      id: `${id}Door`, use: 'enter', room: undefined, into: id, at: [d.x + Math.sin(d.facing) * 0.35, d.z + Math.cos(d.facing) * 0.35],
      // (its prompt on the door's leaf, under the sign over it: at the head, the two stood one on the other, from play)
      reach: 2.0, stand: [s.x, s.z], label: 1.75, tall: 2.3, name: HOUSES[id].name, verb: 'Enter',
    };
  });
  const way = (id: RoomId): VillageObject => {
    const z = HOUSES[id].half[1], within = HOUSES[id].within;
    const out = { id: `${id}Out`, room: id, at: [0, z - 0.2] as Spot, reach: 1.4, stand: [0, z - 1.0] as Spot, label: 2.25, tall: 2.2 };
    // (a room within another's: its door leads back into that one, and says Enter as every door into a room does; Leave
    // is for a door out of doors alone: from Victor's review of #1076, of "Go through", "should be enter/leave, our
    // standard", "in this case both enter")
    return within ? { ...out, use: 'enter', into: within, name: HOUSES[within].roomName ?? HOUSES[within].name, verb: 'Enter' }
      : { ...out, use: 'leave', name: 'Door', verb: 'Leave' };
  };
  // (the door in a room's back wall into the room within it)
  const inner = (id: RoomId): VillageObject => {
    const into = roomBehind(id)!, z = -HOUSES[id].half[1];
    return {
      id: `${into}In`, use: 'enter', room: id, into, at: [0, z + 0.2], reach: 1.4, stand: [0, z + 1.0], label: 2.25,
      tall: 2.2, name: HOUSES[into].roomName ?? HOUSES[into].name, verb: 'Enter',
    };
  };
  const inside = ROOM_IDS.flatMap((id) => (HOUSES[id].objects?.(HOUSES[id].half) ?? []).map((o) => ({ ...o, room: id })));
  return [...doors, ...ROOM_IDS.map(way), ...ROOM_IDS.filter((id) => roomBehind(id)).map(inner), ...inside];
})();

/**
 * A trophy the house of records shows for a boss beaten, keyed by the boss's enemy id: its name, the boss's short name its
 * brass plaque bears under it once beaten (`plaque`: "The Cantor", short enough for a cabinet's plaque), where it's shown (`kind`: mounted on a shield on the back wall, or set on a stand in the trophy cabinet), the place it
 * takes (one of `TROPHY_PLACES`' of its kind, data/houses/records.ts; left out, the first free one), its colour (hex)
 * and a second one. Its model is its own file in world/trophies/ (`<boss id>.ts`, a small mesh of its own: never the
 * boss's lazy chunk, entities/bosses/, which the village never loads); a boss with none there is shown by its kind's
 * plain one in its colours. A boss with no `trophy` in its file in data/foes/ shows nothing; a new boss adds its
 * `trophy` there and its model there, and touches neither the room nor its places.
 */
export interface TrophyDef { name: string; plaque: string; kind: TrophyKind; place?: TrophyPlace; colour: number; trim: number }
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

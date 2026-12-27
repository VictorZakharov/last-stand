// The stairs in the keep's corner turrets, that join its floors (data/castleRooms.ts, castleHigh.ts, castleCellars.ts): each
// come to by an arch across a room's corner, its winding steps seen through it, used as a door is. The south-west one is the
// household's, from the ale cellar through the kitchen and the linen up to the maids; the north-west the watch's, from the
// riders to the watch room and the roof; the north-east the castellan's below, from the cells up to the council, and the
// Marshal's own above, from the chapel to her guard. The south-east turret has the privies.
import { INSIDE, UPPER } from './castleKeep.ts';
import type { RoomId } from './houses';
import type { VillageObject } from './village';

export type Corner = 'northwest' | 'northeast' | 'southwest' | 'southeast';
/** What's through a corner's arch: steps up, steps down, or a privy's shut door. */
export interface TurretDoor { corner: Corner; way: 'up' | 'down' | 'privy' }

/** How far along either wall a corner is cut (m), and its arch: half its width and its spring. */
export const CUT = 1.9;
export const ARCHWAY = { half: 0.6, spring: 1.8 } as const;
/** the turrets: how far their middles are from the keep's (x, z), and their stairs' room, their newel (m) */
export const TURRETS = { x: INSIDE.x + 1.4, z: INSIDE.z + 1.4, room: 2, newel: 0.2 } as const;

/** which way a corner is from the keep's middle */
export const signsOf = (corner: Corner): { sx: -1 | 1; sz: -1 | 1 } => ({ sx: corner.endsWith('west') ? -1 : 1, sz: corner.startsWith('north') ? -1 : 1 });
/** The middle of a corner's arch and the way it faces, into its room. */
export function archOf(corner: Corner): { x: number; z: number; turn: number } {
  const { sx, sz } = signsOf(corner);
  return { x: sx * (INSIDE.x - CUT / 2), z: sz * (INSIDE.z - CUT / 2), turn: Math.atan2(-sx, -sz) };
}
/** Where he stands `out` before it. */
export function beforeArch(corner: Corner, out: number): [number, number] {
  const { x, z, turn } = archOf(corner);
  return [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
}

/** the arches of each floor */
export const ARCHES = {
  cellars: [{ corner: 'southwest', way: 'up' }, { corner: 'northeast', way: 'up' }],
  ground: [{ corner: 'southwest', way: 'down' }, { corner: 'northeast', way: 'down' }],
  first: [{ corner: 'southwest', way: 'up' }, { corner: 'northwest', way: 'up' }, { corner: 'northeast', way: 'up' }, { corner: 'southeast', way: 'privy' }],
  second: [{ corner: 'southwest', way: 'down' }, { corner: 'northwest', way: 'down' }, { corner: 'northeast', way: 'down' }, { corner: 'southeast', way: 'privy' }],
} as const satisfies Record<string, readonly TurretDoor[]>;

/** A floor the stairs join: the place it's in, whether it's that place's upper floor, and which stair goes where from it. */
type Floor = keyof typeof ARCHES;
const FLOORS: Readonly<Record<Floor, { room: RoomId; up?: true }>> = {
  cellars: { room: 'castleCellars' }, ground: { room: 'castleKeep' }, first: { room: 'castleKeep', up: true }, second: { room: 'castleHigh' },
};
/** the stairs: the corner each is in, the floors it joins, and what each of its arches says */
const STAIRS: readonly { corner: Corner; below: Floor; above: Floor; up: string; down: string }[] = [
  { corner: 'southwest', below: 'cellars', above: 'ground', up: 'Up to the kitchen', down: 'Down to the ale cellar' },
  { corner: 'northeast', below: 'cellars', above: 'ground', up: 'Up to the council room', down: 'Down to the cells' },
  { corner: 'southwest', below: 'first', above: 'second', up: "Up to the maids' room", down: 'Down to the linen passage' },
  { corner: 'northwest', below: 'first', above: 'second', up: 'Up to the watch room', down: "Down to the riders' room" },
  { corner: 'northeast', below: 'first', above: 'second', up: "Up to the Marshal's guard", down: 'Down to the chapel' },
];
/** what a stair in each corner is called */
const CALLED: Readonly<Record<Corner, string>> = {
  northwest: "The watch's stair", northeast: "The Marshal's stair", southwest: "The household's stair", southeast: 'The privy',
};

/** Where a stair brings him out on a floor, faced into the room. */
export function landingOf(corner: Corner, floor: Floor): { x: number; z: number; facing: number; up?: true } {
  const [x, z] = beforeArch(corner, 1.1);
  return { x, z, facing: archOf(corner).turn, ...(FLOORS[floor].up ? { up: true as const } : {}) };
}

/** The arches of a floor that are used, each a door to the floor over it or under (the `leaves` corner's aside: a place's
 *  own way out is one of them, `data/houses/`). */
export function stairDoors(floor: Floor, leaves?: Corner): Omit<VillageObject, 'room'>[] {
  return STAIRS.filter(({ corner, below, above }) => (below === floor || above === floor) && corner !== leaves).map(({ corner, below, above, up, down }) => {
    const to = floor === below ? above : below;
    const { x, z } = archOf(corner);
    return {
      id: `castleStair-${floor}-${corner}`, use: 'enter' as const, into: FLOORS[to].room, comes: landingOf(corner, to),
      at: [x, z] as [number, number], stand: beforeArch(corner, 0.95), reach: 1.5, label: 2.25, tall: 2.3,
      // (said outright, as a stair of the keep's ground floor stands right under one of its first)
      floor: FLOORS[floor].up ? UPPER.top : 0,
      name: CALLED[corner], verb: to === above ? up : down,
    };
  });
}
/** A place's way out by the stair in `corner` (`House.out` and `House.back`), to the floor it's left for. */
export function stairOut(floor: Floor, corner: Corner): { out: { name: string; verb: string; at: [number, number]; stand: [number, number] }; back: ReturnType<typeof landingOf>; inside: ReturnType<typeof landingOf> } {
  const { below, above, up, down } = STAIRS.find((one) => one.corner === corner && (one.below === floor || one.above === floor))!;
  const to = floor === below ? above : below;
  const { x, z } = archOf(corner);
  return {
    out: { name: CALLED[corner], verb: to === above ? up : down, at: [x, z], stand: beforeArch(corner, 0.95) },
    back: landingOf(corner, to), inside: landingOf(corner, floor),
  };
}

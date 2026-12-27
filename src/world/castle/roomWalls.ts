// How each of the keep's rooms has its walls (keep.ts builds the bare ones): the hall and the galleries panelled to the
// waist under bare stone, the rooms people live and sit in limewashed over their panelling under a carved plate, the
// armoury and the guards' plainly panelled, the kitchen left in stone; and the cases round every doorway, both sides of its wall. What's on an outer
// wall is hung on it and what's over an inner one's lowest courses on that wall's own node, so each goes as its wall is
// cut away; an inner wall's panelling stays with the courses it's on.
import type { Carved } from '../../core/carving';
import { DOORWAY, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { ceilingOf, floorOf, KEEP_DOORS, KEEP_ROOMS, type KeepRoomId } from '../../data/castleRooms';
import { Mesh, Node, Outline } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fine } from './joinery';
import type { Shell } from './keep';
import { add } from './kit';
import type { CastleMats } from './mats';
import { wainscot, wallPlate } from './panelling';
import { hungOn } from './place';
import { archLine, doorCase } from './stonework';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** how far a doorway's case runs past its edge, how far the limewash stands off the stone, and how much lower what runs
 *  along a wall across the keep is than what it meets in the corner, or their tops would lie in one plane (m) */
const CASE = 0.44, WASH = 0.007, LOWER = 0.0025;
const across = (turn: number): boolean => turn === NORTH || turn === SOUTH;

/** a stretch of the way along a wall left bare, in the keep's frame (m) */
type Gap = readonly [from: number, to: number];
/** A wall of a room, by the side of it it's on. */
type Wall = 'north' | 'south' | 'west' | 'east';
/** How a room has its walls: its panels' carving, the rail's and the plate's (none: left in stone), and where each of its
 *  walls has something built against it. */
interface Dress { panel?: Carved; rail?: Carved; plate?: Carved; gaps?: Partial<Record<Wall, readonly Gap[]>> }
/** Every room off the hall. */
const ROOMS: Record<Exclude<KeepRoomId, 'hall'>, Dress> = {
  // sorted
  armoury: { panel: 'plain', rail: 'braid' },
  bakery: {},
  // (her chimney)
  chamber: { panel: 'linen', gaps: { north: [[7.7, 10.3]] } },
  council: { panel: 'tracery', rail: 'arcade' },
  guardRoom: { panel: 'plain', rail: 'braid' },
  kitchen: {},
  // (the rolls' shelves along two of its walls)
  muniments: { panel: 'linen', rail: 'braid', gaps: { east: [[2.75, 10.5]], north: [[7.6, 15.2]] } },
  pantry: {},
  riders: { panel: 'linen', rail: 'braid', plate: 'arcade' },
  solar: { panel: 'lozenge', plate: 'vine' },
  // (the star books' cases)
  stars: { panel: 'linen', gaps: { north: [[7.6, 10.85], [11.95, 15.2]] } },
  treasury: {},
};

/** A wall's face: a point on it, which way it looks, how long it is, and the way along it (its own x) of the keep's. */
interface Face { x: number; z: number; turn: number; long: number }
const alongOf = ({ x, z, turn }: Face, at: number): number => {
  if (turn === SOUTH) return at - x;
  if (turn === NORTH) return x - at;
  return turn === EAST ? z - at : at - z;
};

/** The lengths of a face between what's built against it. */
function bare(face: Face, gaps: readonly Gap[]): [number, number][] {
  const shut = gaps.map(([from, to]) => [alongOf(face, from), alongOf(face, to)].sort((one, other) => one - other))
    .sort(([one], [other]) => one - other);
  const lengths: [number, number][] = [];
  const end = face.long / 2;
  let from = -end;
  for (const [begins, ends] of shut) {
    if (begins > from) lengths.push([from, Math.min(begins, end)]);
    from = Math.max(from, ends);
    if (from >= end) break;
  }
  if (from < end) lengths.push([from, end]);
  return lengths;
}

/** Limewash on a wall up to `high`, open at its doorways. */
function limewashed(node: Node, mats: CastleMats, long: number, high: number, doors: readonly number[]): Mesh {
  const { half, spring } = DOORWAY;
  // (from a wall's lowest courses up: over an inner one's, that's all that is on its node)
  const low = 0.005;
  const outline = new Outline();
  outline.moveTo(-long / 2, low);
  for (const door of [...doors].sort((one, other) => one - other)) {
    outline.lineTo(door - half, low);
    outline.lineTo(door - half, spring);
    const line = archLine(half, spring);
    for (let step = 1; step <= 14; step++) {
      const [x, y] = line(step / 14);
      outline.lineTo(door + x, y);
    }
    outline.lineTo(door + half, low);
  }
  outline.lineTo(long / 2, low);
  outline.lineTo(long / 2, high);
  outline.lineTo(-long / 2, high);
  const face = shapes.flat(outline);
  const { uv } = face.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.4, uv.getY(k) * 0.4);
  return fine(add(node, face, mats.limewash, 0, 0, WASH));
}

/** A room's walls dressed; `stump` is what its inner walls' lowest courses are under. */
function dressRoom(shell: Shell, stump: Node, mats: CastleMats, id: Exclude<KeepRoomId, 'hall'>): void {
  const { panel, rail, plate, gaps = {} } = ROOMS[id];
  const room = KEEP_ROOMS[id];
  const { up, west, east, north, south } = room;
  const floor = floorOf(room);
  const high = ceilingOf(room) - floor;
  const nodes = up ? shell.above : shell.inner;
  const [midX, midZ] = [(west + east) / 2, (north + south) / 2];
  const faces: Record<Wall, Face> = {
    north: { x: midX, z: north, turn: SOUTH, long: east - west }, south: { x: midX, z: south, turn: NORTH, long: east - west },
    west: { x: west, z: midZ, turn: EAST, long: south - north }, east: { x: east, z: midZ, turn: WEST, long: south - north },
  };
  for (const which of Object.keys(faces) as Wall[]) {
    const face = faces[which];
    const { x, z, turn, long } = face;
    const lies = across(turn);
    // (an outer wall takes all that's on it; an inner one its high parts, its panelling staying with its courses)
    const outer = lies ? Math.abs(z) === INSIDE.z : Math.abs(x) === INSIDE.x;
    const byHall = !lies && Math.sign(x) * turn > 0;
    const hung = outer ? shell.sides[which] : byHall ? nodes[x < 0 ? 'west' : 'east'] : nodes.between;
    const low = outer ? hung : stump;
    const doors = KEEP_DOORS.filter((door) => door.up === up && (door.along === 'x') === lies
      && Math.abs((lies ? door.z : door.x) - (lies ? z : x)) < door.thick && (door.rooms.includes(id)))
      .map((door) => (lies ? door.x : door.z));
    const taken = [...doors.map((door): Gap => [door - DOORWAY.half - CASE, door + DOORWAY.half + CASE]), ...(gaps[which] ?? [])];
    if (panel) hungOn(low, 'panelling', x, z, turn, floor, mats, (node) => {
      const y0 = lies ? -LOWER : 0;
      for (const [from, to] of bare(face, taken)) {
        wainscot(node, mats, from, to, y0, panel, rail);
      }
    });
    hungOn(hung, 'limewash', x, z, turn, floor, mats, (node) => {
      const at = doors.map((door) => alongOf(face, door));
      if (panel && panel !== 'plain') {
        limewashed(node, mats, long, high, at);
        wallPlate(node, mats, -long / 2, long / 2, high - 0.22 - (lies ? LOWER : 0), plate);
      }
      for (const door of at) {
        const way = new Node();
        way.position.x = door;
        node.add(way);
        doorCase(way, mats, DOORWAY.half, DOORWAY.spring);
      }
    });
  }
}

/** The hall's walls and the galleries': their panelling, and a case round each doorway off them. */
function dressHall(shell: Shell, group: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    const turn = side < 0 ? EAST : WEST, x = side * HALL.half;
    for (const aloft of [false, true]) {
      const floor = aloft ? UPPER.top : 0;
      const doors = KEEP_DOORS.filter((door) => door.up === aloft && Math.sign(door.x) === side && door.rooms.includes('hall')).map(({ z }) => z);
      const wall = (aloft ? shell.above : shell.inner)[side < 0 ? 'west' : 'east'];
      for (const door of doors) hungOn(wall, 'doorway', x, door, turn, floor, mats, (node) => doorCase(node, mats, DOORWAY.half, DOORWAY.spring));
      // (below, from the great stair's foot to the way out, and round the hearth; above, as far as the gallery runs)
      const [from, to] = aloft ? [UPPER.north + 0.1, UPPER.bridge[1] - 0.05] : [-7.45, INSIDE.z];
      const face: Face = { x, z: (from + to) / 2, turn, long: to - from };
      const hearth: Gap[] = side < 0 && !aloft ? [[-1.55, 1.5]] : [];
      const gaps = [...doors.map((z): Gap => [z - DOORWAY.half - CASE, z + DOORWAY.half + CASE]), ...hearth];
      hungOn(aloft ? shell.storey : group, 'panelling', x, face.z, turn, floor, mats, (node) => {
        for (const [begins, ends] of bare(face, gaps)) wainscot(node, mats, begins, ends, 0, aloft ? 'linen' : 'tracery', aloft ? 'braid' : 'arcade');
      });
    }
    // (either side of the way out)
    hungOn(shell.sides.south, 'panelling', side * 3.92, INSIDE.z, NORTH, 0, mats, (node) => wainscot(node, mats, -2.08, 2.08, -LOWER, 'tracery', 'arcade'));
  }
  // (the plate its roof's posts rise to, along all four walls)
  for (const [wall, x, z, turn, long] of [
    [shell.above.west, -HALL.half, 0, EAST, INSIDE.z * 2], [shell.above.east, HALL.half, 0, WEST, INSIDE.z * 2],
    [shell.sides.north, 0, -INSIDE.z, SOUTH, HALL.half * 2], [shell.sides.south, 0, INSIDE.z, NORTH, HALL.half * 2],
  ] as const) {
    hungOn(wall, 'plate', x, z, turn, 0, mats, (node) => wallPlate(node, mats, -long / 2, long / 2, HALL.high - (across(turn) ? LOWER : 0), 'palmette'));
  }
}

/** Every room's walls dressed: `group` is what always shows, below. */
export function dressWalls(shell: Shell, group: Node, mats: CastleMats): void {
  dressHall(shell, group, mats);
  for (const id of Object.keys(ROOMS) as (keyof typeof ROOMS)[]) dressRoom(shell, KEEP_ROOMS[id].up ? shell.storey : group, mats, id);
}

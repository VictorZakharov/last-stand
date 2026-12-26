// How each of the keep's rooms has its walls (keep.ts builds the bare ones): the hall and the galleries panelled to the
// waist under bare stone, the rooms people live and sit in limewashed over their panelling under a carved plate, the
// armoury boarded to the waist, the kitchen left in stone; and the cases round every doorway, both sides of its wall. What's on an outer
// wall is hung on it and what's over an inner one's lowest courses on that wall's own node, so each goes as its wall is
// cut away; an inner wall's panelling stays with the courses it's on.
import type { Carved } from '../../core/carving';
import { DOORWAY, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { Mesh, Node, Outline } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boarding } from './armouryWalls';
import { fine } from './joinery';
import type { Shell } from './keep';
import { add } from './kit';
import type { CastleMats } from './mats';
import { wainscot, wallPlate } from './panelling';
import { hungOn } from './place';
import { archLine, doorCase } from './stonework';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;
/** how far a doorway's case runs past its edge, how far the limewash stands off the stone, and how much lower what runs
 *  along a wall across the keep is than what it meets in the corner, or their tops would lie in one plane (m) */
const CASE = 0.44, WASH = 0.007, LOWER = 0.0025;
const across = (turn: number): boolean => turn === NORTH || turn === SOUTH;

/** a stretch of the way along a wall left bare, in the keep's frame (m) */
type Gap = readonly [from: number, to: number];
/** How a room is panelled: its panels' carving, the rail's, and where each of its walls has something built against it. */
interface Dress { panel: Carved | 'boards'; rail?: Carved; plate?: Carved; outer?: readonly Gap[]; end?: readonly Gap[]; hall?: readonly Gap[]; between?: readonly Gap[] }
/** The rooms panelled and limewashed: which side of the hall, which end of the keep, which floor. */
const ROOMS: readonly (Dress & { side: -1 | 1; way: -1 | 1; aloft: boolean })[] = [
  // the Marshal's chamber (her chimney in its north wall), and the muniment room (the rolls' shelves along two walls)
  { side: 1, way: -1, aloft: false, panel: 'linen', end: [[7.7, 10.3]] },
  { side: 1, way: 1, aloft: false, panel: 'linen', rail: 'braid', outer: [[1.5, 10.4]], between: [[7.6, 15.2]] },
  // the armoury, its stone bare over its boards
  { side: -1, way: -1, aloft: false, panel: 'boards' },
  // the solar, the riders' long room, the council chamber, the star room
  { side: -1, way: 1, aloft: true, panel: 'lozenge', plate: 'vine' },
  { side: -1, way: -1, aloft: true, panel: 'linen', rail: 'braid', plate: 'arcade' },
  { side: 1, way: -1, aloft: true, panel: 'tracery', rail: 'arcade' },
  { side: 1, way: 1, aloft: true, panel: 'linen', between: [[7.6, 10.85], [11.95, 15.2]] },
];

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

/** The rooms' walls dressed. */
function dressRoom(shell: Shell, stump: Node, mats: CastleMats, room: (typeof ROOMS)[number]): void {
  const { side, way: end, aloft, panel, rail, plate } = room;
  const floor = aloft ? UPPER.top : 0;
  const high = (aloft ? HALL.high : HALL.sideHigh) - floor;
  const doors = (aloft ? DOORWAY.above : DOORWAY.below).filter((z) => z * end > 0);
  const nodes = aloft ? shell.above : shell.inner;
  const deep = INSIDE.z - BETWEEN, wide = INSIDE.x - INNER;
  const [midX, midZ] = [side * (INNER + wide / 2), end * (BETWEEN + deep / 2)];
  const doorGaps = doors.map((z): Gap => [z - DOORWAY.half - CASE, z + DOORWAY.half + CASE]);
  // (each wall: its face, the node what's high on it is hung on, the one its panelling is, what's built against it)
  const outer = shell.sides[side < 0 ? 'west' : 'east'], ending = shell.sides[end < 0 ? 'north' : 'south'];
  const walls: [Face, Node, Node, readonly Gap[], readonly number[]][] = [
    [{ x: side * INSIDE.x, z: midZ, turn: side < 0 ? EAST : WEST, long: deep }, outer, outer, room.outer ?? [], []],
    [{ x: midX, z: end * INSIDE.z, turn: end < 0 ? SOUTH : NORTH, long: wide }, ending, ending, room.end ?? [], []],
    [{ x: side * INNER, z: midZ, turn: side < 0 ? WEST : EAST, long: deep }, side < 0 ? nodes.west : nodes.east, stump, [...doorGaps, ...(room.hall ?? [])], doors],
    [{ x: midX, z: end * BETWEEN, turn: end < 0 ? NORTH : SOUTH, long: wide }, nodes.between, stump, room.between ?? [], []],
  ];
  for (const [face, hung, low, gaps, ways] of walls) {
    const { x, z, turn, long } = face;
    hungOn(low, 'panelling', x, z, turn, floor, mats, (node) => {
      const y0 = across(turn) ? -LOWER : 0;
      for (const [from, to] of bare(face, gaps)) {
        if (panel === 'boards') boarding(node, mats, from, to, y0);
        else wainscot(node, mats, from, to, y0, panel, rail);
      }
    });
    hungOn(hung, 'limewash', x, z, turn, floor, mats, (node) => {
      const at = ways.map((door) => alongOf(face, door));
      if (panel !== 'boards') limewashed(node, mats, long, high, at);
      if (panel !== 'boards') wallPlate(node, mats, -long / 2, long / 2, high - 0.22 - (across(turn) ? LOWER : 0), plate);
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
      const doors = aloft ? DOORWAY.above : DOORWAY.below;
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
  for (const room of ROOMS) dressRoom(shell, room.aloft ? shell.storey : group, mats, room);
}

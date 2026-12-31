// Where the hero's own body can stand on each floor of a room, against what's drawn there (`lab solids` reads the
// obstacles' circles alone; `lab librarygallery` reads this too, from Kenneth's play of the library: "Not able to go
// through here (invisible wall)"). Each floor is a grid of cells. A cell is **held off** where the game moves a body
// stood there (`resolveWorld`: every circle and every wall it's kept off), **reached** where a body walking from the
// door comes to it, up the stair and on, and **clear** where nothing drawn stands nearer than his body. Three faults:
// - **an unseen wall**: a patch beside where he walks, clear, with a floor drawn under it, that he's held off;
// - **cut off**: a patch he could stand on, clear, with a floor drawn, that no way leads to;
// - **a folk's body on the other floor**: whoever walks the room below holds off no one over him.
import { Mesh, Mat4, Vec3, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { HOUSES, type RoomId } from '../../../src/data/houses';
import type { Obstacle } from '../../../src/types';
import { resolveWorld } from '../../../src/world/collision';
import { aloftAt, groundHeight, onStorey, upperFloor } from '../../../src/world/ground';
import { cellAt, gridOver, markTriangle, middleOf, patchesOf, type FloorPoint, type Grid } from './floorCells';
import { builtRoom } from './roomFrame';
import { piecesOf, roomPlace, type Piece } from './solids';

/** a cell's width (m) */
const CELL = 0.05;
/** a body moved this far or more by the game is held off (m) */
const HELD = 0.01;
/** how much clearer than his body a held off cell must be before nothing drawn explains it (m): a circle reaches past
 *  a box's side a little */
const CLEARER = 0.14;
/** the least patch that's a fault (m²): the circles round a table's corners reach past the middle of its end, 0.06 m²
 *  of it farther than that from the table */
const LEAST = 0.1;
/** a floor's drawn face lies this near its walked height (m), and faces this much up */
const FACE_NEAR = 0.06;
const FACE_UP = 0.8;
/** how far past the room's walls the grid reaches (m): a tower at its corner is walked too */
const PAST_WALLS = 2;
/** how high a step a body walks up or down from one cell to the next (m) */
const STEP = 0.36;

/** A fault found: what it is, its floor, where, how much of the floor. */
export interface FloorFault {
  what: 'an unseen wall' | 'cut off';
  up: boolean;
  at: FloorPoint;
  area: number;
  /** what holds a body off there, for an unseen wall */
  by?: string;
}

/** One floor of the room read. */
interface Storey {
  up: boolean;
  /** held off, reached, and with a floor drawn under it */
  held: Uint8Array;
  reached: Uint8Array;
  floor: Uint8Array;
  height: Float32Array;
  /** how far each cell is from anything drawn at a body's height (m) */
  clear: Float32Array;
}

/** What a room's floors read. */
export interface FloorsRead {
  lines: string[];
  faults: FloorFault[];
  /** each floor as text, a character a 20 cm square (`--map`) */
  maps: string[];
}

/** How far each cell is from the nearest marked one (m), by two passes over the grid (a chamfer, within 4%). */
function distances(grid: Grid, marked: Int32Array): Float32Array {
  const far = 1e6;
  const { columns, rows, size } = grid;
  const out = Float32Array.from(marked, (mark) => (mark ? 0 : far));
  const steps: readonly (readonly [number, number, number])[] = [
    [-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2],
    [-1, -2, Math.sqrt(5)], [1, -2, Math.sqrt(5)], [-2, -1, Math.sqrt(5)], [2, -1, Math.sqrt(5)],
  ];
  const pass = (from: number, to: number, way: 1 | -1): void => {
    for (let index = from; index !== to; index += way) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      for (const [dc, dr, far_] of steps) {
        const c = column + dc * way;
        const r = row + dr * way;
        if (c < 0 || r < 0 || c >= columns || r >= rows) continue;
        out[index] = Math.min(out[index], out[r * columns + c] + far_ * size);
      }
    }
  };
  pass(0, out.length, 1);
  pass(out.length - 1, -1, -1);
  return out;
}

/** Marks in `floor` every cell a face of `group` lies under at the height a body walks there (`height`). */
function markFloor(group: Node, grid: Grid, height: Float32Array, floor: Int32Array): void {
  const toRoom = new Mat4().copy(group.matrixWorld).invert();
  const corners = [new Vec3(), new Vec3(), new Vec3()];
  group.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return;
    const matrix = new Mat4().multiplyMatrices(toRoom, mesh.matrixWorld);
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    for (let k = 0; k + 2 < count; k += 3) {
      corners.forEach((corner, j) => {
        corner.fromBufferAttribute(position, index ? index.getX(k + j) : k + j).applyMatrix4(matrix);
      });
      const [a, b, c] = corners;
      const normal = new Vec3().subVectors(b, a).cross(new Vec3().subVectors(c, a));
      if (normal.y < FACE_UP * normal.length() || !normal.y) continue;
      // (by the height walked under its middle: a stair's treads are each a face of its own)
      const at = cellAt(grid, (a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);
      if (at < 0 || Math.abs(height[at] - (a.y + b.y + c.y) / 3) > FACE_NEAR) continue;
      markTriangle(grid, floor, a, b, c, 1);
    }
  });
}

/** Floor `up` of room `id` read on `grid`, but where its cells are reached from. */
function readStorey(id: RoomId, grid: Grid, up: boolean): Storey {
  const size = grid.columns * grid.rows;
  const radius = G.player.radius;
  const room = builtRoom(id);
  const storey: Storey = { up, held: new Uint8Array(size), reached: new Uint8Array(size), floor: new Uint8Array(size),
    height: new Float32Array(size), clear: new Float32Array(size) };
  onStorey(up, () => {
    const body = { x: 0, z: 0 };
    for (let index = 0; index < size; index++) {
      const middle = middleOf(grid, index);
      storey.height[index] = groundHeight(middle.x, middle.z);
      body.x = middle.x;
      body.z = middle.z;
      resolveWorld(body, radius);
      storey.held[index] = Math.hypot(body.x - middle.x, body.z - middle.z) > HELD ? 1 : 0;
    }
    const drawn = new Int32Array(size);
    const pieces: Piece[] = piecesOf(roomPlace(id, room));
    pieces.forEach((piece, k) => {
      if (piece.past) return;
      for (const [a, b, c] of piece.triangles) markTriangle(grid, drawn, a, b, c, k + 1);
    });
    storey.clear = distances(grid, drawn);
  });
  const floor = new Int32Array(size);
  markFloor(room.group, grid, storey.height, floor);
  storey.floor = Uint8Array.from(floor);
  return storey;
}

/** Marks what a body walking from `from` on the lower floor comes to, on each floor. */
function walkFrom(grid: Grid, storeys: readonly Storey[], from: FloorPoint): void {
  const queue: [number, number][] = [[0, cellAt(grid, from.x, from.z)]];
  storeys[0].reached[queue[0][1]] = 1;
  while (queue.length) {
    const [on, index] = queue.pop()!;
    const here = storeys[on];
    const c = index % grid.columns;
    for (const next of [index - 1, index + 1, index - grid.columns, index + grid.columns]) {
      const nc = next % grid.columns;
      if (next < 0 || next >= here.held.length || Math.abs(nc - c) > 1 || here.held[next]) continue;
      const y = here.height[next];
      if (Math.abs(y - here.height[index]) > STEP) continue;
      // (the floor he stands on follows his feet: world/ground.ts `standAt`)
      const to = storeys.length > 1 && aloftAt(y) ? 1 : 0;
      if (storeys[to].reached[next] || storeys[to].held[next]) continue;
      storeys[to].reached[next] = 1;
      queue.push([to, next]);
    }
  }
}

/** What holds a body off `at` on floor `up`: the circle it stands furthest into, or the room's walls. */
function holderAt(id: RoomId, at: FloorPoint, up: boolean): string {
  let deepest = 0;
  let name = "the room's walls or a keep-off";
  for (const obstacle of builtRoom(id).obstacles) {
    if (obstacle.aloft !== undefined && obstacle.aloft !== up) continue;
    const into = obstacle.r + G.player.radius - Math.hypot(at.x - obstacle.x, at.z - obstacle.z);
    if (obstacle.r <= 0 || into <= deepest) continue;
    deepest = into;
    name = `a circle of ${obstacle.r.toFixed(2)} m at ${placeOf(obstacle)}`;
  }
  return name;
}

/** Whether cell `index` of `storey` is walked on some floor at its height: a stair's steps are on both. */
function walked(storeys: readonly Storey[], storey: Storey, index: number): boolean {
  return storeys.some((other) => !!other.reached[index] && Math.abs(other.height[index] - storey.height[index]) < STEP);
}

/** The faults of `storey`: its patches held off or cut off with nothing drawn to say why, but round `shut`. */
function faultsOf(id: RoomId, grid: Grid, storeys: readonly Storey[], storey: Storey,
  shut: readonly FloorPoint[]): FloorFault[] {
  const radius = G.player.radius;
  const patches = (what: FloorFault['what'], cell: (index: number) => boolean): FloorFault[] => {
    const marked = Uint8Array.from(storey.held, (_, index) => (cell(index) ? 1 : 0));
    return patchesOf(grid, marked).flatMap((patch) => {
      const area = patch.length * CELL * CELL;
      if (area < LEAST) return [];
      const clearest = patch.reduce((best, index) => (storey.clear[index] > storey.clear[best] ? index : best));
      const at = middleOf(grid, clearest);
      const closed = shut.some((spot) => patch.includes(cellAt(grid, spot.x, spot.z)));
      if (what === 'cut off' && !storey.up && closed) return [];
      const by = what === 'an unseen wall' ? holderAt(id, at, storey.up) : undefined;
      return [{ what, up: storey.up, at, area, by }];
    });
  };
  const clearHere = (index: number): boolean => !!storey.floor[index] && storey.clear[index] > radius + CLEARER;
  return [
    ...patches('an unseen wall', (index) => !!storey.held[index] && clearHere(index)),
    ...patches('cut off', (index) => !storey.held[index] && clearHere(index) && !walked(storeys, storey, index)),
  ];
}

/** A floor as text: `.` reached, `#` held off by what's drawn, `!` held off with nothing drawn, `?` cut off, a space
 *  where no floor's drawn. A character is four cells a side. */
function mapOf(grid: Grid, storey: Storey): string {
  const by = 4;
  const rows: string[] = [];
  for (let row = by / 2; row < grid.rows; row += by) {
    let line = '';
    for (let column = by / 2; column < grid.columns; column += by) {
      const index = row * grid.columns + column;
      const clear = storey.clear[index] > G.player.radius + CLEARER;
      if (storey.reached[index]) line += '.';
      else if (!storey.floor[index]) line += ' ';
      else if (storey.held[index]) line += clear ? '!' : '#';
      else line += '?';
    }
    rows.push(line);
  }
  return rows.join('\n');
}

const placeOf = ({ x, z }: FloorPoint): string => `(${x.toFixed(2)}, ${z.toFixed(2)})`;
const floorName = (up: boolean): string => (up ? 'the upper floor' : 'the floor');

/** The folk's own circle in the room, which walks with him (`Obstacle.moves`), if it has one. */
function walkingBody(id: RoomId): Obstacle | undefined {
  return builtRoom(id).obstacles.find((obstacle) => obstacle.moves);
}

/** Whoever walks room `id`'s floor stood at `at` on it, and whether he holds the hero off the floor over him there. */
function holdsOverhead(id: RoomId, at: FloorPoint): boolean {
  const body = walkingBody(id);
  if (!body || !upperFloor()) return false;
  const was = { x: body.x, z: body.z, r: body.r };
  Object.assign(body, { x: at.x, z: at.z, r: 0.35 });
  const hero = { x: at.x + 0.05, z: at.z };
  onStorey(true, () => resolveWorld(hero, G.player.radius));
  Object.assign(body, was);
  return Math.hypot(hero.x - at.x - 0.05, hero.z - at.z) > HELD;
}

/** The spots a reading is told of. */
export interface FloorSpots {
  /** the floor inside the room's door */
  door: FloorPoint;
  /** a clear spot of the upper floor whoever walks below may stand under */
  over?: FloorPoint;
  /** spots of the lower floor closed off as built (a cupboard's inside) */
  shut?: readonly FloorPoint[];
}

/** Room `id`'s floors read, with the hero in it. */
export function readFloors(id: RoomId, spots: FloorSpots): FloorsRead {
  const { door, over } = spots;
  const room = builtRoom(id);
  room.group.updateMatrixWorld(true);
  const [hx, hz] = HOUSES[id].half;
  const grid = gridOver({ x: -hx, z: -hz }, { x: hx, z: hz }, CELL, PAST_WALLS);
  const body = walkingBody(id);
  const bodyWide = body?.r ?? 0;
  if (body) body.r = 0;
  const storeys = [false, ...(upperFloor() ? [true] : [])].map((up) => readStorey(id, grid, up));
  if (body) body.r = bodyWide;
  walkFrom(grid, storeys, door);
  const faults = storeys.flatMap((storey) => faultsOf(id, grid, storeys, storey, spots.shut ?? []));
  const lines = storeys.map((storey) => {
    const walked = storey.reached.reduce((sum, cell) => sum + cell, 0) * CELL * CELL;
    return `${id}, ${floorName(storey.up)}: ${walked.toFixed(1)} m² walked to from the door`;
  });
  for (const fault of faults) {
    const by = fault.by ? `, by ${fault.by}` : '';
    lines.push(`  ${fault.what} on ${floorName(fault.up)} at ${placeOf(fault.at)}, ${fault.area.toFixed(2)} m²${by}`);
  }
  if (over && holdsOverhead(id, over)) {
    const fault: FloorFault = { what: 'an unseen wall', up: true, at: over, area: 0.35 * 0.35 * Math.PI };
    faults.push(fault);
    lines.push(`  whoever walks the room below holds the hero off the upper floor over him, at ${placeOf(over)}`);
  }
  return { lines, faults, maps: storeys.map((storey) => mapOf(grid, storey)) };
}

// `lab solids`: whether what keeps bodies off in each house's room is what's drawn there (tools/lab, #1634: facts
// and what follows from them). The room's floor is a grid of 5 cm cells. A cell is drawn on where a part of the
// room stands over it between a shin's and a head's height (a table's top, a chair's legs, a bookcase's sides),
// and kept off where an obstacle's circle holds it; cells a body can't reach for the walls are left out. Two faults
// follow:
// - **walked through**: a patch drawn on and kept off by nothing, farther from every circle than `THROUGH_MOST`: a
//   body or a shot passes through what's drawn there;
// - **kept off nothing**: a circle most of whose cells have nothing drawn near them: an unseen wall a body stops at.
// What isn't furniture is left out: the folk (skinned), what glows or is seen through (it writes no depth or no
// colour, or adds its light), what's hidden, what lies on the floor (a rug) and what hangs over a head (a chandelier).
// The village out of doors is read too (`village`): its grass, plants and leaves left out (marked so as they're
// built, `asGrass`, `asClutter`, `asLeaves`), its floor read where its obstacles stand.
// `--pictures n` pictures each place's n largest patches walked through from above and aside, each named.
// `--canary` takes away the first place's obstacle standing most alone: the piece it kept bodies off must read as
// walked through.
import { Box3, Mat4, Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom, leaveRoom, readyEveryRoom } from '../../../src/game/rooms';
import { groundHeight } from '../../../src/world/ground';
import type { RoomId } from '../../../src/data/houses';
import type { Room } from '../../../src/world/rooms';
import type { Wall } from '../../../src/world/wall';
import type { Obstacle } from '../../../src/types';
import {
  cellsOfCircle, gridOver, grown, markCircle, markTriangle, middleOf, patchesOf, type FloorPoint, type Grid,
} from './floorCells';

/** Rooms to inspect for agreement between obstacles and visible furniture. */
export interface SolidsOptions {
  canary: boolean;
  /** how many of each place's largest patches walked through are pictured */
  pictures: number;
  /** the places read: the houses' rooms by id, and `village` */
  rooms: string[];
  /** spots of the village pictured from above and aside whatever is found there, each `x:z` (the world's metres) */
  spots: string[];
}

/** A place read: its group, the obstacles bodies on its floor meet, its wall, the folk walking it, and whether its
 *  floor is read round its obstacles alone (the village's, whose drawn things reach far past where bodies go). */
export interface Place {
  id: string;
  group: Node;
  obstacles: Obstacle[];
  wall: Pick<Wall, 'standsIn'>;
  folk: Node[];
  roundObstacles: boolean;
}

/** a cell's width (m) */
const CELL = 0.05;
/** what's drawn under this (m) is stepped over (the walk's grid leaves out an obstacle lower: `stands` in
 *  world/walkPath.ts); what's over the head's height hangs over a body */
const BAND = { low: 0.3, high: 1.7 };
/** a body's radius (m) for the walls: a cell no body's middle can stand on is none of the furniture's business */
const BODY = 0.3;
/** how far (m) a drawn cell may stand outside every circle: a body's own margin covers less */
const THROUGH_MOST = 0.1;
/** how near (m) a circle's cell must be to something drawn to count as kept off it */
const NEAR_DRAWN = 0.1;
/** a circle with more than this share of its reachable cells far from anything drawn keeps off nothing */
const EMPTY_MOST = 0.5;
/** ... and at least this much of the floor (m²) */
const EMPTY_AREA = 0.1;

/** A drawn triangle's corners, seen from above, in the room's frame. */
type Triangle = readonly [FloorPoint, FloorPoint, FloorPoint];

/** A mesh of the room drawn between the floor and a head's height. */
export interface Piece {
  name: string;
  /** said to be walked past: what's drawn of it is no fault where nothing keeps bodies off it */
  past: boolean;
  triangles: Triangle[];
}

/** Whether `node` is shown, every parent up to the room's group shown too. */
function shownIn(node: Node, group: Node): boolean {
  for (let at: Node | null = node; at && at !== group; at = at.parent) if (!at.visible) return false;
  return true;
}

/** Whether a mesh is furniture: drawn solid, not a body, nor grass, a plant or leaves a body walks through. */
function solidMesh(mesh: Mesh): boolean {
  if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) return false;
  const marks = mesh.userData;
  if (marks.grass || marks.clutter || marks.plant) return false;
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  // (a mesh that writes depth alone draws nothing seen: the square's plane at 0.39 m read as 4 m² walked through)
  return materials.some((material) => material && material.depthWrite !== false && material.colorWrite !== false
    && material.blending !== 2 && !material.userData.leaves && !(material.transparent && material.opacity < 0.5));
}

/** The name a piece is told by: its own, else its nearest named parent's, and the room's child it's under. */
function nameOf(mesh: Node, group: Node): string {
  let own = '';
  let top: Node = mesh;
  for (let at: Node | null = mesh; at && at !== group; at = at.parent) {
    if (!own && at.name) own = at.name;
    top = at;
  }
  const under = top !== mesh && top.name && top.name !== own ? ` in ${top.name}` : '';
  return (own || 'unnamed') + under;
}

/** The folk's bodies in the room (its keeper, Odo, Brother Hollis): they walk, and keep off no one. */
function roomFolk(room: Room): Node[] {
  const bodies = [room.keeper?.(), room.odo?.(), room.folk?.()];
  return bodies.flatMap((body) => (body ? [body.root] : []));
}

/** A part a merge took, where it stood (in the world) and the name of what it hung from. */
interface MergedPart {
  name: string;
  box: Box3;
}

/** Every part the place's merges took (dev builds keep each one's box on what it hung from: `mergedParts`). */
function mergedPartsOf(place: Place): MergedPart[] {
  const parts: MergedPart[] = [];
  place.group.traverse((node: Node) => {
    const boxes = node.userData.mergedParts as Box3[] | undefined;
    if (!boxes) return;
    const name = nameOf(node, place.group);
    for (const box of boxes) parts.push({ name: name.startsWith('unnamed') ? `a merged part ${boxSize(box)}`
      : name, box });
  });
  return parts;
}

/** A box's width, depth and height (m), in the world's axes. */
function boxSize(box: Box3): string {
  const size = box.getSize(new Vec3());
  return `(${size.x.toFixed(2)} by ${size.z.toFixed(2)}, ${size.y.toFixed(2)} high)`;
}

/** The names of the merged parts standing over `point` (the place's floor) in the band. */
function mergedNamesAt(place: Place, parts: readonly MergedPart[], point: FloorPoint): string[] {
  const names = new Set<string>();
  for (const height of [BAND.low, (BAND.low + BAND.high) / 2, BAND.high]) {
    const world = new Vec3(point.x, height, point.z).applyMatrix4(place.group.matrixWorld);
    for (const part of parts) if (part.box.containsPoint(world)) names.add(part.name);
  }
  return [...names];
}

/** Whether `node` or a parent of it is said to be walked past (`walkedPast` in src/world/solids.ts). */
function saidWalkedPast(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at.userData.walkedPast) return true;
  return false;
}

/** The outlines, in the place's floor, of what's walked past whose meshes the merge took (`walkedPast`). */
function pastOutlines(place: Place): FloorPoint[][] {
  const hulls: FloorPoint[][] = [];
  place.group.traverse((node: Node) => {
    const hull = node.userData.walkedPastHull as FloorPoint[] | undefined;
    if (hull && hull.length >= 3) hulls.push(hull);
  });
  return hulls;
}

/** Whether `node` is under one of `roots` (or is one). */
function under(node: Node, roots: readonly Node[]): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (roots.includes(at)) return true;
  return false;
}

/** Every solid mesh of the place, its triangles in the band, in the place's own frame (the folk left out). */
export function piecesOf(place: Place): Piece[] {
  const group = place.group;
  group.updateMatrixWorld(true);
  const toRoom = new Mat4().copy(group.matrixWorld).invert();
  const pieces: Piece[] = [];
  const folk = place.folk;
  const floorUnder = floorIn(group);
  group.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !shownIn(mesh, group) || !solidMesh(mesh) || under(mesh, folk)) return;
    const triangles = trianglesOf(mesh, new Mat4().multiplyMatrices(toRoom, mesh.matrixWorld), floorUnder);
    if (!triangles.length) return;
    const name = nameOf(mesh, group);
    // (a mesh no node names is told by its size seen from above: a cottage's barrel from a fence's post)
    const told = name.startsWith('unnamed') ? `${name} ${sizeOf(triangles)}` : name;
    pieces.push({ name: told, past: saidWalkedPast(mesh), triangles });
  });
  return pieces;
}

/** How high the floor a body stands on is under a point of `group`'s frame: a stair's steps are floor, walked up
 *  (`groundHeight`, the room's relief), so the band a body meets is measured over it. */
function floorIn(group: Node): (point: Vec3) => number {
  const world = new Vec3();
  return (point) => {
    world.copy(point).applyMatrix4(group.matrixWorld);
    return groundHeight(world.x, world.z);
  };
}

/** A mesh's triangles in the band over the floor under them, `matrix` taking them into the room's frame (each
 *  instance's, an instanced one's). */
function trianglesOf(mesh: Mesh, matrix: Mat4, floorUnder: (point: Vec3) => number): Triangle[] {
  const instanced = mesh as unknown as { isInstancedMesh?: boolean; count: number;
    getMatrixAt(i: number, m: Mat4): void };
  const placements: Mat4[] = [];
  if (instanced.isInstancedMesh) {
    for (let i = 0; i < instanced.count; i++) {
      const instance = new Mat4();
      instanced.getMatrixAt(i, instance);
      placements.push(new Mat4().multiplyMatrices(matrix, instance));
    }
  } else {
    placements.push(matrix);
  }
  const position = mesh.geometry.attributes.position;
  const index = mesh.geometry.index;
  const count = index ? index.count : position.count;
  const corner = (k: number) => (index ? index.getX(k) : k);
  const out: Triangle[] = [];
  for (const placement of placements) {
    for (let k = 0; k + 2 < count; k += 3) {
      const corners = [0, 1, 2].map((j) => new Vec3().fromBufferAttribute(position, corner(k + j))
        .applyMatrix4(placement)) as [Vec3, Vec3, Vec3];
      inBand(corners, floorUnder, out);
    }
  }
  return out;
}

/** a triangle longer than this (m) is cut in two before it's judged: the ground's long triangles reach a shin's
 *  height at one end, and marked whole they read the bare paving between as drawn on */
const SPLIT_LONGEST = 0.3;

/** The parts of a triangle in the band over the floor under each, seen from above, onto `out`: a long one cut in
 *  two along its longest edge till its parts are short (each judged by the floor under its own middle). */
function inBand(corners: [Vec3, Vec3, Vec3], floorUnder: (point: Vec3) => number, out: Triangle[]): void {
  const [a, b, c] = corners;
  const low = Math.min(a.y, b.y, c.y);
  const high = Math.max(a.y, b.y, c.y);
  const middle = new Vec3().addVectors(a, b).add(c).multiplyScalar(1 / 3);
  const floor = floorUnder(middle);
  // (wholly under or over the band over the floor at its middle and each corner, it's none of it)
  const floors = [floor, floorUnder(a), floorUnder(b), floorUnder(c)];
  if (high < Math.min(...floors) + BAND.low || low > Math.max(...floors) + BAND.high) return;
  const edges: [Vec3, Vec3, Vec3][] = [[a, b, c], [b, c, a], [c, a, b]];
  const [from, to, other] = edges.reduce((longest, edge) =>
    (edge[0].distanceTo(edge[1]) > longest[0].distanceTo(longest[1]) ? edge : longest));
  if (from.distanceTo(to) > SPLIT_LONGEST) {
    const half = new Vec3().addVectors(from, to).multiplyScalar(0.5);
    inBand([from, half, other], floorUnder, out);
    inBand([half, to, other], floorUnder, out);
    return;
  }
  // (over the lowest floor under it: a plinth's sides stand over the dais beside it, not over its own top)
  const under = Math.min(...floors);
  if (high < under + BAND.low || low > under + BAND.high) return;
  out.push([floorOf(a), floorOf(b), floorOf(c)]);
}

const floorOf = (point: Vec3): FloorPoint => ({ x: point.x, z: point.z });

/** How wide and deep (m) what's drawn of a piece in the band is, seen from above. */
function sizeOf(triangles: readonly Triangle[]): string {
  const min = { x: Infinity, z: Infinity };
  const max = { x: -Infinity, z: -Infinity };
  for (const triangle of triangles) {
    for (const point of triangle) {
      min.x = Math.min(min.x, point.x);
      min.z = Math.min(min.z, point.z);
      max.x = Math.max(max.x, point.x);
      max.z = Math.max(max.z, point.z);
    }
  }
  const wide = max.x - min.x;
  const deep = max.z - min.z;
  return `(${wide.toFixed(2)} by ${deep.toFixed(2)} m)`;
}

/** The obstacles a body on the floor is kept off by, as the place has them shown. */
function standingObstacles(place: Place): Obstacle[] {
  return place.obstacles.filter((o) => o.h >= 0.3 && !o.moves && o.aloft !== true);
}

/** how far (m) past its obstacles a place read round them alone is read */
const ROUND_MARGIN = 1;

/** A grid over the place's floor: round its obstacles and what's drawn, or round its obstacles alone. */
function gridOf(pieces: readonly Piece[], obstacles: readonly Obstacle[], roundObstacles: boolean): Grid {
  const min = { x: Infinity, z: Infinity };
  const max = { x: -Infinity, z: -Infinity };
  const take = (x: number, z: number) => {
    min.x = Math.min(min.x, x);
    min.z = Math.min(min.z, z);
    max.x = Math.max(max.x, x);
    max.z = Math.max(max.z, z);
  };
  if (!roundObstacles) {
    for (const piece of pieces) for (const triangle of piece.triangles) for (const p of triangle) take(p.x, p.z);
  }
  for (const o of obstacles) {
    take(o.x - o.r, o.z - o.r);
    take(o.x + o.r, o.z + o.r);
  }
  return gridOver(min, max, CELL, roundObstacles ? ROUND_MARGIN : CELL);
}

/** What one room reads. */
interface RoomRead {
  through: { area: number; worst: number; at: FloorPoint; names: string[] }[];
  empty: { obstacle: Obstacle; share: number; area: number }[];
  /** the floor drawn on (m²) and kept off (m²), both where a body reaches, and drawn by what's walked past (m²) */
  drawn: number;
  past: number;
  kept: number;
}

/** Whether `circle` lies wholly inside another of `circles`. */
function insideAnother(circle: Obstacle, circles: readonly Obstacle[]): boolean {
  return circles.some((other) => other !== circle && other.r > circle.r
    && Math.hypot(other.x - circle.x, other.z - circle.z) + circle.r <= other.r);
}

/** How far (m) a point stands outside every circle (0 inside one). */
function outsideBy(point: FloorPoint, circles: readonly Obstacle[]): number {
  let least = Infinity;
  for (const c of circles) least = Math.min(least, Math.hypot(point.x - c.x, point.z - c.z) - c.r);
  return Math.max(0, least);
}

function readPlace(place: Place, obstacles: readonly Obstacle[]): RoomRead {
  const pieces = piecesOf(place);
  const grid = gridOf(pieces, obstacles, place.roundObstacles);
  const size = grid.columns * grid.rows;
  const reached = new Uint8Array(size);
  for (let index = 0; index < size; index++) {
    const middle = middleOf(grid, index);
    reached[index] = place.wall.standsIn(middle.x, middle.z, BODY, 0.01) ? 1 : 0;
  }
  const drawnBy = new Int32Array(size);
  pieces.forEach((piece, k) => {
    for (const [a, b, c] of piece.triangles) markTriangle(grid, drawnBy, a, b, c, k + 1);
  });
  const pastBy = new Int32Array(size);
  for (const hull of pastOutlines(place)) {
    for (let k = 1; k + 1 < hull.length; k++) markTriangle(grid, pastBy, hull[0], hull[k], hull[k + 1], 1);
  }
  const drawn = new Uint8Array(size);
  const anyDrawn = new Uint8Array(size);
  let pastArea = 0;
  for (let index = 0; index < size; index++) {
    drawn[index] = drawnBy[index] && reached[index] ? 1 : 0;
    anyDrawn[index] = drawn[index];
    if (drawn[index] && (pieces[drawnBy[index] - 1].past || pastBy[index])) {
      drawn[index] = 0;
      pastArea += CELL * CELL;
    }
  }
  const through = new Uint8Array(size);
  for (let index = 0; index < size; index++) {
    if (drawn[index] && outsideBy(middleOf(grid, index), obstacles) > CELL / 2) through[index] = 1;
  }
  const mergedParts = mergedPartsOf(place);
  const throughPatches = patchesOf(grid, through).map((patch) => {
    const names = new Map<string, number>();
    let worst = 0;
    let far = patch[0];
    for (const index of patch) {
      const name = pieces[drawnBy[index] - 1].name;
      names.set(name, (names.get(name) ?? 0) + 1);
      const out = outsideBy(middleOf(grid, index), obstacles);
      if (out > worst) {
        worst = out;
        far = index;
      }
    }
    const byCount = [...names.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
    const at = middleOf(grid, far);
    // (a merged mesh's name says only that it's merged: what it took stands there by its kept boxes)
    const merged = byCount.some((name) => name.includes('merged')) ? mergedNamesAt(place, mergedParts, at) : [];
    return { area: patch.length * CELL * CELL, worst, at, names: [...merged, ...byCount].slice(0, 3) };
  });
  const nearDrawn = grown(grid, anyDrawn, NEAR_DRAWN);
  // (a circle inside another keeps off nothing of its own: the fountain's tiers' circle, for shots)
  const empty = obstacles.filter((obstacle) => !insideAnother(obstacle, obstacles)).map((obstacle) => {
    let reachable = 0;
    let far = 0;
    for (const index of cellsOfCircle(grid, obstacle)) {
      if (!reached[index]) continue;
      reachable++;
      if (!nearDrawn[index]) far++;
    }
    return { obstacle, share: reachable ? far / reachable : 0, area: far * CELL * CELL };
  });
  const kept = new Int32Array(size);
  for (const obstacle of obstacles) markCircle(grid, kept, obstacle, 1);
  let keptArea = 0;
  let drawnArea = 0;
  for (let index = 0; index < size; index++) {
    if (kept[index] && reached[index]) keptArea += CELL * CELL;
    if (drawn[index]) drawnArea += CELL * CELL;
  }
  return { through: throughPatches, empty, drawn: drawnArea, kept: keptArea, past: pastArea };
}

/** Every house's room once (a house of two rooms is one scene, its rooms one `Room`), by its id. */
function roomsRead(wanted: readonly string[]): [string, Room][] {
  const seen = new Set<Room>();
  const out: [string, Room][] = [];
  for (const [id, room] of Object.entries(G.arena.rooms)) {
    if (!room || seen.has(room) || (wanted.length && !wanted.includes(id))) continue;
    seen.add(room);
    out.push([id, room]);
  }
  return out;
}

/** A house's room as a place read. */
export function roomPlace(id: string, room: Room): Place {
  return { id, group: room.group, obstacles: room.obstacles, wall: room.wall, folk: roomFolk(room),
    roundObstacles: false };
}

/** The village as the arena shows it between runs (no room walked into), its folk its villagers' bodies. */
function villagePlace(): Place {
  const group = G.arena.shownGroup();
  const folk: Node[] = [];
  group.traverse((node: Node) => {
    if ((node as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh) folk.push(node);
  });
  return { id: 'village', group, obstacles: G.arena.obstacles, wall: G.arena.wall, folk, roundObstacles: true };
}

const cm = (m: number) => `${(m * 100).toFixed(0)} cm`;
const at = (p: FloorPoint) => `(${p.x.toFixed(2)}, ${p.z.toFixed(2)})`;

/** how far (m) a patch's camera stands from it */
const PICTURED_FROM = 3.5;

/** A patch walked through, as a line names it. */
type Patch = RoomRead['through'][number];

/** The `count` largest of `patches` pictured from above and aside, each named by its line. */
function picturedPatches(lab: Lab, place: Place, patches: readonly Patch[], count: number): Pictured[] {
  const largest = [...patches].sort((a, b) => b.area - a.area).slice(0, count);
  return largest.map((patch, k) => {
    const world = new Vec3(patch.at.x, 0, patch.at.z).applyMatrix4(place.group.matrixWorld);
    world.y = groundHeight(world.x, world.z);
    const note = `${patch.names.join(', ')} walked through at ${at(patch.at)}, ${patch.area.toFixed(2)} m²`;
    return lab.picture(`solids-${place.id}-${k + 1}`, ['plan', 'leftHigh'], [note],
      { at: world, distance: PICTURED_FROM });
  });
}

/** how far (m) a spot's camera stands from it: a court some 16 m across in the frame */
const SPOT_FROM = 25;

/** Each of `spots` (`x:z`, the village's metres) pictured from above and aside, the same views on every side. */
function picturedSpots(lab: Lab, spots: readonly string[]): Pictured[] {
  return spots.map((spot, k) => {
    const [x, z] = spot.split(':').map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error(`lab: solids: a spot is x:z, not "${spot}"`);
    const world = new Vec3(x, groundHeight(x, z), z);
    return lab.picture(`solids-spot-${k + 1}`, ['plan', 'leftHigh'], [`the village at (${spot.replace(':', ', ')})`],
      { at: world, distance: SPOT_FROM });
  });
}

/** how long (s) a room is let settle once shown (its folk seated, its furniture laid out) */
const SETTLE = 1;

/** The village shown, no room walked into, let settle. */
async function shownVillage(lab: Lab): Promise<Place> {
  leaveRoom(true);
  await lab.until(() => G.arena.room === null || G.arena.room === undefined, 600, 'the village shown');
  await lab.step(Math.round(SETTLE * 60));
  return villagePlace();
}

/** Him gone into room `id` as its door takes him in, the room let settle: what a player meets there. */
async function shownRoom(lab: Lab, id: string): Promise<void> {
  await enterRoom(id as RoomId);
  await lab.until(() => G.arena.room === id, 600, `the ${id}'s room shown`);
  await lab.step(Math.round(SETTLE * 60));
}

/** What a place read says: its lines, its problems, its patches walked through, and the canary's obstacle taken
 * away. */
export interface PlaceJudged {
  lines: string[];
  problems: string[];
  walked: Patch[];
  taken?: Obstacle;
}

/** The one of `obstacles` standing farthest from the others: a circle in a row of them is covered by the next, and
 *  taken away it left nothing to find (the library's first, a case's). */
function loneliest(obstacles: readonly Obstacle[]): Obstacle {
  const apart = (one: Obstacle): number => Math.min(...obstacles.map((other) => (other === one
    ? Infinity : Math.hypot(one.x - other.x, one.z - other.z) - one.r - other.r)));
  return obstacles.reduce((best, one) => (apart(one) > apart(best) ? one : best));
}

/** `place` as it stands shown, read and judged: with `canary`, the obstacle standing most alone taken away. */
export function judgePlace(place: Place, canary: boolean): PlaceJudged {
  const lines: string[] = [];
  const problems: string[] = [];
  const id = place.id;
  let obstacles = standingObstacles(place);
  const taken = canary ? loneliest(obstacles) : undefined;
  if (taken) obstacles = obstacles.filter((one) => one !== taken);
  const read = readPlace(place, obstacles);
  const walked = read.through.filter((patch) => patch.worst > THROUGH_MOST);
  const unseen = read.empty.filter((e) => e.share > EMPTY_MOST && e.area >= EMPTY_AREA);
  lines.push(`${id}: ${obstacles.length} circles; drawn ${read.drawn.toFixed(2)} m², kept off `
    + `${read.kept.toFixed(2)} m², walked past ${read.past.toFixed(2)} m²; ${walked.length} patches walked `
    + `through, ${unseen.length} circles keep off nothing`);
  for (const patch of walked) {
    const text = `${id}: ${patch.names.join(', ')} walked through at ${at(patch.at)}, `
      + `${patch.area.toFixed(2)} m², ${cm(patch.worst)} outside every circle`;
    lines.push(`  ${text}`);
    problems.push(text);
  }
  for (const e of unseen) {
    const o = e.obstacle;
    const text = `${id}: the circle at ${at(o)} r ${cm(o.r)} keeps off nothing drawn over `
      + `${(e.share * 100).toFixed(0)}% of it, ${e.area.toFixed(2)} m²`;
    lines.push(`  ${text}`);
    problems.push(text);
  }
  return { lines, problems, walked, taken };
}

/** Whether the canary's obstacle `taken` away was found among `problems`. */
export function canaryFound(problems: readonly string[], taken: Obstacle | undefined): boolean {
  return taken !== undefined && problems.some((p) => p.includes('walked through') && nearCanary(p, taken));
}

/** Compare the room’s collision boundaries with its furnishings. */
export async function solidsCheck(lab: Lab, options: SolidsOptions): Promise<Report> {
  await readyEveryRoom();
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let canaryTaken: Obstacle | undefined;
  const places: (() => Promise<Place>)[] = roomsRead(options.rooms).map(([id, room]) => async () => {
    await shownRoom(lab, id);
    return roomPlace(id, room);
  });
  if (options.rooms.includes('village')) places.push(() => shownVillage(lab));
  for (const show of places) {
    const place = await show();
    const judged = judgePlace(place, options.canary && !canaryTaken);
    canaryTaken ??= judged.taken;
    lines.push(...judged.lines);
    problems.push(...judged.problems);
    if (options.pictures > 0) moments.push(...picturedPatches(lab, place, judged.walked, options.pictures));
  }
  if (options.spots.length > 0) {
    await shownVillage(lab);
    moments.push(...picturedSpots(lab, options.spots));
  }
  leaveRoom(true);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const caught = canaryFound(problems, canaryTaken);
  lines.push(`canary: the obstacle most alone taken away ${caught ? 'found' : 'unseen'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: an obstacle taken away went unseen'] };
}

/** Whether a problem's place is within the canary's circle. */
function nearCanary(problem: string, taken: Obstacle): boolean {
  const match = /at \((-?[\d.]+), (-?[\d.]+)\)/.exec(problem);
  if (!match) return false;
  return Math.hypot(Number(match[1]) - taken.x, Number(match[2]) - taken.z) <= taken.r + THROUGH_MOST;
}


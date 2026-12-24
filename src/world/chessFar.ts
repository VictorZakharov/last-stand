// A chess set seen from across its room is drawn from fewer triangles. Its pieces are carved for the player sat over
// them, 109 to 178 thousand triangles a set of 32 a few centimetres tall, and from the room's door they were as many
// over some thousand pixels. Each kind of piece is simplified once (`smallIndex`, in the worker that makes a hero's),
// its vertices kept and an index of fewer triangles over them, and the resting set's merged mesh (`drawSet` in
// chessTable.ts) is drawn under its pieces' fewer while the camera stands so far off that what's left out covers less
// than `CHESS_FAR.pixels`. Come near, at the board, or with a piece apart or in the hand, every triangle is drawn.
import { Geometry, Vec3, type Mesh, type Node } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { pixelsPerMetre } from '../entities/models/heroLadder';
import { detailSettled, shadowsWhole, SMALL_ERROR, smallIndex } from '../entities/models/shadowDetail';
import { G } from '../state';
import { BOARD, tablesKept, type SetPart } from './chessTable';

/** `on`: 0 every triangle wherever he stands (for A/B). `pixels`: the most of a pixel the fewer triangles may be off a
 *  piece's surface by on the screen. `keep`: how many times that before a set drawn from fewer is drawn whole again (a
 *  camera swaying at the line would swap it back and forth) */
export const CHESS_FAR = tunable('chessFar', { on: 1, pixels: 0.35, keep: 1.15 });

/** how far from the board's middle its pieces reach (m: its corners, and the catches beside it) */
const REACH = BOARD.sq * 8;

/** A merged mesh of a set: its geometry whole, and under its pieces' fewer triangles (undefined till they're made,
 *  null where none has any). */
interface Drawn { whole: Geometry; few?: Geometry | null }
const drawn = new Map<Mesh, Drawn>();
const middle = new Vec3();

/** Both geometries of each set a move has laid anew since let go. */
function dropOld(): void {
  for (const [mesh, { whole, few }] of drawn) {
    if (mesh.parent) continue;
    whole.dispose();
    few?.dispose();
    drawn.delete(mesh);
  }
}

/** Each set shown drawn whole or from fewer triangles by how far the camera stands (a frame, in a room). */
export function stepChessFar(): void {
  dropOld();
  for (const [, { table, pool, set }] of tablesKept()) {
    if (!isShown(table.board)) continue;
    const off = errorOnScreen(table.board);
    for (const mesh of set) {
      const parts = mesh.geometry.userData.parts as SetPart[] | undefined;
      if (parts) drawAt(mesh, parts, pool, off);
    }
  }
}

/** Every set under `room` drawn whole again and its fewer triangles let go: a room let go lets go of the geometry its
 *  meshes hold, and a set last seen from the door held its fewer's. */
export function setsWhole(room: Node): void {
  dropOld();
  for (const [mesh, kept] of drawn) {
    if (!isUnder(mesh, room)) continue;
    mesh.geometry = kept.whole;
    kept.few?.dispose();
    drawn.delete(mesh);
  }
}

/** Whether `node` hangs under `root`. */
function isUnder(node: Node, root: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at === root) return true;
  return false;
}

/** How far from a board's middle the camera must be for its set to be first drawn from fewer triangles (m). */
export const farFrom = (): number => REACH + (pixelsPerMetre(1) * SMALL_ERROR) / CHESS_FAR.pixels;

/** How much of a pixel the fewer triangles may be off by at the nearest piece of `board`. */
function errorOnScreen(board: Node): number {
  const distance = board.getWorldPosition(middle).distanceTo(G.camera.position) - REACH;
  return pixelsPerMetre(distance) * SMALL_ERROR;
}

function drawAt(mesh: Mesh, parts: readonly SetPart[], pool: ReadonlyMap<string, Node[]>, off: number): void {
  const kept = drawn.get(mesh) ?? { whole: mesh.geometry };
  drawn.set(mesh, kept);
  const most = CHESS_FAR.pixels * (mesh.geometry === kept.whole ? 1 : CHESS_FAR.keep);
  const far = CHESS_FAR.on > 0 && !shadowsWhole() && off < most;
  if (far && kept.few === undefined) kept.few = fewOf(kept.whole, parts, pool);
  mesh.geometry = (far && kept.few) || kept.whole;
}

/** `whole` under its pieces' fewer triangles, null where none gives any up, undefined while they're being made. */
function fewOf(whole: Geometry, parts: readonly SetPart[], pool: ReadonlyMap<string, Node[]>):
  Geometry | null | undefined {
  // (every piece of a kind is the same shape: the first of its pool stands for them all, made once a kind)
  const shapes = parts.map(({ kind, mesh }) => meshesOf(pool.get(kind)![0])[mesh].geometry);
  const fewer = shapes.map(smallIndex);
  if (!shapes.every((shape) => detailSettled(shape, 'small'))) return undefined;
  if (!fewer.some(Boolean)) return null;
  const corners = shapes.map((shape, at) => fewer[at] ?? ownIndex(shape));
  const index = new Uint32Array(corners.reduce((sum, list) => sum + list.length, 0));
  let from = 0, vertex = 0;
  corners.forEach((list, at) => {
    for (let corner = 0; corner < list.length; corner++) index[from + corner] = list[corner] + vertex;
    from += list.length;
    vertex += shapes[at].attributes.position.count;
  });
  const few = new Geometry();
  // (the same attributes: the engine draws both from the vertices it has, `geometryId` in engine/geometry.ts)
  for (const [name, attribute] of Object.entries(whole.attributes)) few.setAttribute(name, attribute);
  few.setIndex(index);
  few.boundingSphere = whole.boundingSphere;
  few.boundingBox = whole.boundingBox;
  few.userData.parts = parts;
  return few;
}

/** `piece`'s meshes, in the order `drawSet` merges them. */
export function meshesOf(piece: Node): Mesh[] {
  const meshes: Mesh[] = [];
  piece.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
  return meshes;
}

/** `geometry`'s corners as an index of its own vertices, whether it has one or not. */
function ownIndex(geometry: Geometry): Uint32Array {
  const { index } = geometry;
  if (index) return Uint32Array.from({ length: index.count }, (_, at) => index.getX(at));
  return Uint32Array.from({ length: geometry.attributes.position.count }, (_, at) => at);
}

/** Whether `node` is drawn: it and every node over it shown. */
function isShown(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

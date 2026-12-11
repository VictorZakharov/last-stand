// Meshes cut into chunks for rays (the village's checks that send thousands: `hallFacesSteady`, `roofShowsWhatHeSees`).
// three tests a ray against a mesh's bounding sphere and then against every triangle of it, and the village's still
// meshes are merged ones, thousands of triangles across the whole place: 27 thousand rays at the hall took 55 s, the
// rays under the cottages' roofs 73 s of a check's 78, nearly all of it in triangles nowhere near the ray. A chunk is
// a mesh of the same material and matrix over the same vertices, with the triangles of one cell of a grid and a
// bounding box and sphere of its own, so three's own test throws out the chunks a ray passes by, and what a ray
// meets is what it met in the whole mesh: the same faces, points and distances, by three's own triangle test.
import { Attribute, Box3, Geometry, Mat4, Material, Mesh, Sphere, Vec3 } from './sceneApi.ts';

/** a mesh with fewer triangles than this is left whole: a chunk's own tests would cost what they save */
const LEAST_TRIANGLES = 600;
/** how many cells a mesh's longest side is cut into; the others by the same cell */
const CELLS_ALONG = 12;

/** the chunks made of each mesh, kept while its geometry and material are the same */
const kept = new WeakMap<Mesh, { of: Geometry; material: Material; chunks: Mesh[] }>();

/** Whether `mesh` is one a chunk can stand for: plain, of one material, its triangles its geometry's own. */
function plain(mesh: Mesh): boolean {
  const special = mesh as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
  if (special.isInstancedMesh || special.isSkinnedMesh || special.isBatchedMesh) return false;
  // (a mesh with a ray test of its own, one the game takes out of its picking among them: its test stays its own)
  if (mesh.raycast !== Mesh.prototype.raycast) return false;
  if (Array.isArray(mesh.material)) return false;
  const geometry = mesh.geometry;
  if (!geometry?.getAttribute('position') || geometry.morphAttributes.position?.length) return false;
  return true;
}

/** The corners of each triangle `geometry` draws, three a triangle, by its index or its vertices' order. */
function trianglesOf(geometry: Geometry): Uint32Array {
  const index = geometry.getIndex();
  const count = index ? index.count : geometry.getAttribute('position').count;
  const from = Math.max(0, geometry.drawRange.start);
  const to = Math.min(count, from + geometry.drawRange.count);
  const corners = new Uint32Array(Math.max(0, Math.floor((to - from) / 3)) * 3);
  for (let at = 0; at < corners.length; at++) corners[at] = index ? index.getX(from + at) : from + at;
  return corners;
}

/**
 * A chunk: a mesh whose matrix in the world is the mesh's it was cut from (the API's is made as it's read, a getter).
 * A class of its own, not a getter laid on each chunk (`Object.defineProperty`): that left every chunk in V8's
 * dictionary mode, and each of its reads by a ray (its geometry, its layers, its flags) went the slow way, the most
 * of `hallFacesSteady`'s 280 s.
 */
class Chunk extends Mesh {
  constructor(geometry: Geometry, material: Material, private readonly of: Mesh) {
    super(geometry, material);
    // (named as the mesh it was cut from, so a hit on it says what was met)
    this.name = of.name;
  }

  // (its own until it's handed the mesh, read as its constructor runs)
  override get matrixWorld(): Mat4 {
    return this.of ? this.of.matrixWorld : super.matrixWorld;
  }

  // (a write to it is left: three's mesh, an A/B's older side, sets its own as it's made)
  override set matrixWorld(_ignored: Mat4) {}
}

/** A chunk of `mesh`: its `corners` alone over its vertices, placed and drawn as it is, bounded by `box`. */
function chunkOf(mesh: Mesh, corners: number[], box: Box3): Mesh {
  const geometry = new Geometry();
  for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(new Attribute(Uint32Array.from(corners), 1));
  // (its own bounds: three's would be all the vertices', the whole mesh's again)
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new Sphere());
  // (the mesh's own matrix, not a copy: it follows the mesh)
  const chunk = new Chunk(geometry, mesh.material as Material, mesh);
  chunk.matrixAutoUpdate = false;
  chunk.layers.mask = mesh.layers.mask;
  chunk.userData.chunkOf = mesh;
  return chunk;
}

/** `mesh` cut into chunks by the cell each triangle's middle lies in. */
function cut(mesh: Mesh): Mesh[] {
  const position = mesh.geometry.getAttribute('position');
  const corners = trianglesOf(mesh.geometry);
  if (corners.length / 3 < LEAST_TRIANGLES) return [mesh];
  const whole = new Box3();
  const point = new Vec3();
  for (const corner of corners) whole.expandByPoint(point.fromBufferAttribute(position, corner));
  const size = whole.getSize(new Vec3());
  const cell = Math.max(size.x, size.y, size.z) / CELLS_ALONG || 1;
  const cells = new Map<string, { corners: number[]; box: Box3 }>();
  const middle = new Vec3();
  for (let at = 0; at < corners.length; at += 3) {
    const own = [corners[at], corners[at + 1], corners[at + 2]];
    middle.set(0, 0, 0);
    for (const corner of own) middle.add(point.fromBufferAttribute(position, corner));
    middle.divideScalar(3).sub(whole.min).divideScalar(cell).floor();
    const key = `${middle.x},${middle.y},${middle.z}`;
    const into = cells.get(key) ?? { corners: [], box: new Box3() };
    into.corners.push(...own);
    for (const corner of own) into.box.expandByPoint(point.fromBufferAttribute(position, corner));
    cells.set(key, into);
  }
  return [...cells.values()].map((each) => chunkOf(mesh, each.corners, each.box));
}

/** a box's six numbers in `MeshBoxes`: its least x, y, z, then its most */
const BOX_NUMBERS = 6;

/**
 * Meshes (chunks or not) by their boxes in the world as they stand now, for rays sent one at a time: each ray's
 * meshes are those whose box it passes through (`along`), by a slab test over plain numbers. Even a building's own
 * chunks are too many to send every ray at: `hallFacesSteady`'s 27 thousand rays, four more beside each, went at
 * some 1,500 chunks a ray near the hall, 200 million spheres placed and tested by the API's vectors (90 s).
 */
export class MeshBoxes {
  /** the meshes with a box of their own, in `boxes`' order */
  private readonly boxed: Mesh[] = [];
  /** their boxes, `BOX_NUMBERS` a mesh */
  private readonly boxes: Float64Array;
  /** the meshes with none (instanced, skinned): every ray is sent at these */
  private readonly unboxed: Mesh[] = [];

  constructor(meshes: Mesh[]) {
    const boxes: number[] = [];
    for (const mesh of meshes) {
      const box = worldBox(mesh);
      if (!box) {
        this.unboxed.push(mesh);
        continue;
      }
      this.boxed.push(mesh);
      boxes.push(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
    }
    this.boxes = Float64Array.from(boxes);
  }

  /** The meshes a ray from `from` along `way` (a unit vector) for `length` passes the box of, and the unboxed. */
  along(from: Vec3, way: Vec3, length: number): Mesh[] {
    const met = this.unboxed.slice();
    const origin = [from.x, from.y, from.z];
    const step = [way.x, way.y, way.z];
    const boxes = this.boxes;
    for (let at = 0; at < this.boxed.length; at++) {
      if (slabsMet(boxes, at * BOX_NUMBERS, origin, step, length)) met.push(this.boxed[at]);
    }
    return met;
  }
}

/** The world's box round `mesh`, or null where its own bounds aren't its geometry's (instanced, skinned). */
function worldBox(mesh: Mesh): Box3 | null {
  const special = mesh as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (special.isInstancedMesh || special.isSkinnedMesh) return null;
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
}

/** Whether a ray from `origin` along `step` for `length` passes the box at `at` in `boxes` (its slabs met). */
function slabsMet(boxes: Float64Array, at: number, origin: number[], step: number[], length: number): boolean {
  let near = 0;
  let far = length;
  for (let axis = 0; axis < 3; axis++) {
    const least = boxes[at + axis];
    const most = boxes[at + 3 + axis];
    if (step[axis] === 0) {
      if (origin[axis] < least || origin[axis] > most) return false;
      continue;
    }
    const first = (least - origin[axis]) / step[axis];
    const second = (most - origin[axis]) / step[axis];
    near = Math.max(near, Math.min(first, second));
    far = Math.min(far, Math.max(first, second));
    if (near > far) return false;
  }
  return true;
}

/**
 * `meshes` as chunks for rays: each plain mesh of many triangles cut by a grid, the rest as they are. A ray sent at
 * them (`Raycaster.intersectObjects(chunks, false)`) meets what it would in the meshes themselves; a hit's `object`
 * is the chunk, of the mesh's material, matrix and vertices (`userData.chunkOf` the mesh), which has no parent: see
 * to what the mesh's place in the scene says (whether it's shown) before cutting. Kept from call to call.
 */
export function rayChunks(meshes: Mesh[]): Mesh[] {
  return meshes.flatMap((mesh) => {
    if (!plain(mesh)) return [mesh];
    const before = kept.get(mesh);
    if (before && before.of === mesh.geometry && before.material === mesh.material) return before.chunks;
    const chunks = cut(mesh);
    kept.set(mesh, { of: mesh.geometry, material: mesh.material as Material, chunks });
    return chunks;
  });
}

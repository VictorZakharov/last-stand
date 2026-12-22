// A mesh met by a ray in its pose, as it's drawn and cheaply: its triangles lie in a tree of boxes (`hullTree.ts`), each
// box posed by the bones that move what's inside it, and only the few triangles the ray may meet are posed and met.
// three's own test poses every vertex first (1 to 9 ms a body); a box round each part and its triangles one by one was
// 0.4 ms a body of 30,000 triangles, 7 ms of the frame with the crosshair on a crowd of a thousand (`lab perf
// maelstrom --coming brute --foes 1000 --view third`). The aim meets a body so: met on its rigid meshes alone, the eye's
// ray over a boss's skinned limbs went on to the floor behind it, and Quarry Mark marked a small foe there.
import { BackSide, DetachedBindMode, DoubleSide, Mat4, Vec3 } from '../../engine/api/index.ts';
import type {
  Geometry, Hit, Material, Mesh, Node, Raycaster, Skeleton, SkinnedMesh,
} from '../../engine/api/index.ts';
import { hullTreeOf, type HullTree } from './hullTree.ts';

/** A ray's meeting with a mesh: what three's is, and the joint that moves what it met the most (the bone a headshot
 *  reads, combat/strikes.ts `onHead`; the mesh itself where no bone moves it). */
export interface HullHit extends Hit { joint: Node }

/** each geometry's tree: every body of a kind shares its geometry */
const TREES = new WeakMap<Geometry, HullTree>();

function treeOf(geometry: Geometry): HullTree {
  let tree = TREES.get(geometry);
  if (!tree) TREES.set(geometry, tree = hullTreeOf(geometry));
  return tree;
}

/** `geometry`'s tree made now, before a ray first meets it. */
export function readyTree(geometry: Geometry): void { treeOf(geometry); }

/** A skeleton's posing for a ray: each bone's matrix from where the mesh was built to the world now, made as it's first
 *  needed, for every mesh on it. */
class Posing {
  /** each bone's matrix (kept from test to test: made anew for each, they were most of a test's garbage), and the
   *  test it was last made for */
  private readonly mats: Mat4[] = [];
  private madeFor = new Uint32Array(0);
  private test = 0;
  private mesh: SkinnedMesh | null = null;
  private outside = false;

  /** For `mesh` now; `again`: nothing has moved since the last start, so a mesh on the same bones takes them as made. */
  start(mesh: SkinnedMesh, again: boolean): void {
    const had = this.mesh, bones = mesh.skeleton.bones.length;
    this.mesh = mesh;
    if (again && had?.skeleton === mesh.skeleton && had.bindMatrix.equals(mesh.bindMatrix)) return;
    if (bones > this.madeFor.length) { this.madeFor = new Uint32Array(bones); this.test = 0; }
    if (++this.test === 0xffffffff) { this.madeFor.fill(0); this.test = 1; }
    // (bound where it stands, the mesh's own world and the binding undone are each other's inverse)
    this.outside = mesh.bindMode === DetachedBindMode
      && !(mesh.matrixWorld.equals(IDENTITY) && mesh.bindMatrixInverse.equals(IDENTITY));
  }

  /** bone `b`'s matrix (its 16 numbers): a vertex it moves alone, from where it was built to where it's drawn */
  bone(b: number): ArrayLike<number> {
    const m = this.mats[b] ??= new Mat4();
    if (this.madeFor[b] === this.test) return m.elements;
    this.madeFor[b] = this.test;
    // (the skinning's steps: into the bone's space as bound, out by its world now)
    const mesh = this.mesh!, sk = mesh.skeleton;
    m.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]);
    if (!mesh.bindMatrix.equals(IDENTITY)) m.multiply(mesh.bindMatrix);
    if (this.outside) m.premultiply(mesh.bindMatrixInverse).premultiply(mesh.matrixWorld);
    return m.elements;
  }
}
const IDENTITY = new Mat4();

/** What poses a mesh no bone moves: its own matrix. */
class Placed {
  elements: ArrayLike<number> = IDENTITY.elements;
  bone(): ArrayLike<number> { return this.elements; }
}

/** what poses a mesh's boxes and vertices: its bones', or its own matrix */
type Poses = Posing | Placed;

/** vertex `i` of `g` as `poses` draws it, into `out` */
function vertexOf(g: Geometry, poses: Poses, i: number, out: Vec3): Vec3 {
  const { position, skinIndex: skin, skinWeight: weight } = g.attributes;
  const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
  if (poses instanceof Placed) {
    const e = poses.elements;
    return out.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
  }
  let px = 0, py = 0, pz = 0;
  for (let k = 0; k < 4; k++) {
    const w = weight.getComponent(i, k);
    if (!w) continue;
    const e = poses.bone(skin.getComponent(i, k));
    px += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
    py += w * (e[1] * x + e[5] * y + e[9] * z + e[13]);
    pz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
  }
  return out.set(px, py, pz);
}

/** the one set of bones of a mesh no bone moves: its own matrix (`Placed`) */
const ITSELF = new Uint16Array(1);

/**
 * How far along the ray it enters box `box` of `tree` as each of its bones puts it (`poses`), or -1 if it misses it
 * or enters it past `far`: in plain numbers, as it's asked of some 50 boxes a body every frame the aim is on one.
 */
function entersBox(poses: Poses, tree: HullTree, box: number, o: Vec3, d: Vec3, far: number): number {
  const at = box * 6, boxes = tree.boxes, set = tree.sets[tree.boneSet[box]], bones = set.length ? set : ITSELF;
  const mx = boxes[at], my = boxes[at + 1], mz = boxes[at + 2];
  const hx = boxes[at + 3], hy = boxes[at + 4], hz = boxes[at + 5];
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let k = 0; k < bones.length; k++) {
    const e = poses.bone(bones[k]);
    const cx = e[0] * mx + e[4] * my + e[8] * mz + e[12], rx = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz;
    const cy = e[1] * mx + e[5] * my + e[9] * mz + e[13], ry = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz;
    const cz = e[2] * mx + e[6] * my + e[10] * mz + e[14], rz = Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz;
    if (cx - rx < x0) x0 = cx - rx;
    if (cx + rx > x1) x1 = cx + rx;
    if (cy - ry < y0) y0 = cy - ry;
    if (cy + ry > y1) y1 = cy + ry;
    if (cz - rz < z0) z0 = cz - rz;
    if (cz + rz > z1) z1 = cz + rz;
  }
  // (the slabs: where the ray is within each axis's span, and whether those overlap ahead of it)
  let near = 0;
  if (Math.abs(d.x) < 1e-12) { if (o.x < x0 || o.x > x1) return -1; } else {
    const a = (x0 - o.x) / d.x, b = (x1 - o.x) / d.x;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
  }
  if (Math.abs(d.y) < 1e-12) { if (o.y < y0 || o.y > y1) return -1; } else {
    const a = (y0 - o.y) / d.y, b = (y1 - o.y) / d.y;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
  }
  if (Math.abs(d.z) < 1e-12) { if (o.z < z0 || o.z > z1) return -1; } else {
    const a = (z0 - o.z) / d.z, b = (z1 - o.z) / d.z;
    near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
  }
  return near > far ? -1 : near;
}

const posing = new Posing(), placed = new Placed();
/**
 * The posings kept while the bodies stand still (`keepPoses`), one a skeleton met: its bones are made once for every ray
 * within it, not again for each. The bow's preview casts five rays at a body at every step of its path a foe is near,
 * each posing the same bones anew: 3.8 ms of the hero's 6.2 a frame while Lancewood Shot was drawn on the lent 4080.
 */
let kept: Map<Skeleton, Posing> | null = null;
/** posings a scope used, kept for the next (each holds its arrays) */
const spare: Posing[] = [];

/** Keep each skeleton's posing from ray to ray until `false` (nothing may move between): see `kept`. */
export function keepPoses(on: boolean): void {
  if (on) {
    kept ??= new Map();
    return;
  }
  if (!kept) return;
  for (const one of kept.values()) spare.push(one);
  kept = null;
}

/** What poses `mesh` for a ray: its skeleton's posing (the one kept for it while poses are kept, or where `again`), or
 *  its own matrix. */
function posesOf(mesh: Mesh, again: boolean): Poses {
  if (!(mesh as SkinnedMesh).isSkinnedMesh) {
    placed.elements = mesh.matrixWorld.elements;
    return placed;
  }
  const skinned = mesh as SkinnedMesh;
  if (!kept) {
    posing.start(skinned, again);
    return posing;
  }
  let one = kept.get(skinned.skeleton);
  const had = one !== undefined;
  if (!one) kept.set(skinned.skeleton, one = spare.pop() ?? new Posing());
  one.start(skinned, had);
  return one;
}

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3(), _p = new Vec3();
/**
 * Where `by`'s ray first meets `mesh` as it's drawn now (within `by.near` to `by.far`), or null: by its geometry, or by
 * `geometry` on its bones. `again`: nothing has moved since the ray before it, at a mesh of the same body.
 */
export function hullHit(mesh: Mesh, by: Raycaster, geometry = mesh.geometry, again = false): HullHit | null {
  const ray = by.ray, o = ray.origin, d = ray.direction, skinned = (mesh as SkinnedMesh).isSkinnedMesh;
  const side = ((Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material).side;
  const cull = side !== DoubleSide;
  // (a rigid mesh mirrored by its matrix shows the faces wound the other way)
  const turned = (side === BackSide) !== (!skinned && cull && mesh.matrixWorld.determinant() < 0);
  const tree = treeOf(geometry), { past, held, first, corners, count } = tree;
  const poses = posesOf(mesh, again);
  let best: HullHit | null = null, far = by.far;
  for (let box = 0; box < count;) {
    if (entersBox(poses, tree, box, o, d, far) < 0) { box = past[box]; continue; }
    for (let k = first[box] * 3, end = k + held[box] * 3; k < end; k += 3) {
      const a = vertexOf(geometry, poses, corners[k], _a);
      const b = vertexOf(geometry, poses, corners[k + 1], _b);
      const c = vertexOf(geometry, poses, corners[k + 2], _c);
      const hit = turned ? ray.intersectTriangle(c, b, a, cull, _p) : ray.intersectTriangle(a, b, c, cull, _p);
      if (!hit) continue;
      const distance = o.distanceTo(hit);
      if (distance < by.near || distance > far) continue;
      far = distance;
      best ??= { distance, point: new Vec3(), object: mesh, joint: mesh };
      best.distance = distance;
      best.point.copy(hit);
      if (skinned) best.joint = (mesh as SkinnedMesh).skeleton.bones[tree.bone[box]] ?? mesh;
    }
    box++;
  }
  return best;
}

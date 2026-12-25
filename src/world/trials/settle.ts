// Loose stones set down on what's under them, as a heap is laid (round 23, Kenneth: "some rocks seem floaty"): each
// piece dropped straight down, or raised out, till the highest point under its foot meets it, lowest piece first, each
// one laid becoming ground for the next. Laid by a height worked out from its own size (the ruins' fallen stones at
// half their smaller side whatever way they were turned, the rubble's slabs stacked by a step a slab), a stone turned
// onto its side hung 10 to 20 cm over the court, and a slab hung over the stones it was meant to lie on.
import { Attribute, boundsOf, type Box3, Geometry, type Material, Mesh, type Node, Raycaster, Vec3 } from '../../engine/api/index.ts';

/** a piece's foot: its points within this of its lowest (m), at most `FOOT_POINTS` of them, and how far over a point a
 *  ray down starts (m: under what overhangs it, over what it's sunk into) */
const FOOT = 0.04, FOOT_POINTS = 24, OVER = 0.6;

/** Whether `object` is a solid surface a stone may lie on: a plain mesh, opaque, not grass or a tree. */
export function isSolid(object: Node): object is Mesh {
  const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)) return false;
  if (mesh.userData.grass || mesh.userData.tree || mesh.userData.noSettle) return false;
  const material = mesh.material as Material;
  return !material.transparent && material.depthWrite;
}

/** a mesh of more triangles than this is cut to those over the area before rays are sent at it */
const CUT_OVER = 3000;

/** The triangles of `mesh` over `area` seen from above, as a mesh of the world's (a ray straight down in `area` meets
 *  the same as on the whole). The village's land is one mesh of the hills and the river's banks round it: met whole by
 *  every ray under every stone, the ruins took twice as long to lay as on flat ground (`npm run stalls -- --scenario
 *  boot --cpu-slowdown 4 --js`, 10.2 s of the walls' step to main's 4.7). */
function cutTo(mesh: Mesh, area: Box3): Mesh {
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry;
  const seen = new Float32Array(position.count * 3), p = new Vec3();
  for (let i = 0; i < position.count; i++) p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(seen, i * 3);
  const kept: number[] = [], corners = index ? index.count : position.count;
  for (let i = 0; i < corners; i += 3) {
    const a = (index ? index.getX(i) : i) * 3, b = (index ? index.getX(i + 1) : i + 1) * 3, c = (index ? index.getX(i + 2) : i + 2) * 3;
    if (Math.max(seen[a], seen[b], seen[c]) < area.min.x || Math.min(seen[a], seen[b], seen[c]) > area.max.x) continue;
    if (Math.max(seen[a + 2], seen[b + 2], seen[c + 2]) < area.min.z || Math.min(seen[a + 2], seen[b + 2], seen[c + 2]) > area.max.z) continue;
    for (const at of [a, b, c]) kept.push(seen[at], seen[at + 1], seen[at + 2]);
  }
  return new Mesh(new Geometry().setAttribute('position', new Attribute(new Float32Array(kept), 3)), mesh.material);
}

/** The solids under `place` whose boxes reach into `area` (the world's), but `leave`'s; of a big one, what lies over or
 *  under `area` alone, so a ray that isn't straight down needs an area as wide as it goes. */
export function solidsIn(place: Node, area: Box3, leave: ReadonlySet<Node>): Mesh[] {
  const found: Mesh[] = [];
  place.updateWorldMatrix(true, true);
  place.traverse((object) => {
    if (leave.has(object) || !isSolid(object) || !object.visible) return;
    const box = boundsOf(object);
    if (!box.intersectsBox(area)) return;
    const { index, attributes } = object.geometry;
    found.push((index ?? attributes.position).count > CUT_OVER * 3 ? cutTo(object, area) : object);
  });
  return found;
}

/** A piece's foot: up to `FOOT_POINTS` of its points (the world's) within `FOOT` of its lowest. */
export function footOf(piece: Mesh): Vec3[] {
  piece.updateWorldMatrix(true, false);
  const position = piece.geometry.attributes.position, all: Vec3[] = [];
  let lowest = Infinity;
  for (let i = 0; i < position.count; i++) {
    const p = new Vec3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(piece.matrixWorld);
    all.push(p);
    lowest = Math.min(lowest, p.y);
  }
  const foot = all.filter((p) => p.y <= lowest + FOOT);
  const every = Math.max(1, Math.floor(foot.length / FOOT_POINTS));
  return foot.filter((_p, i) => i % every === 0);
}

const _ray = new Raycaster(), _down = new Vec3(0, -1, 0), _from = new Vec3();
/** How far `piece`'s foot stands over what's under it (m: its least gap; under 0 sunk in), or null over nothing. */
export function gapUnder(piece: Mesh, grounds: readonly Mesh[]): number | null {
  let least: number | null = null;
  for (const p of footOf(piece)) {
    _ray.set(_from.copy(p).setY(p.y + OVER), _down);
    const hit = _ray.intersectObjects(grounds as Mesh[], false)[0];
    if (!hit) continue;
    const gap = p.y - hit.point.y;
    if (least === null || gap < least) least = gap;
  }
  return least;
}

/** Each of `pieces` set down onto `grounds` (and the pieces laid before it), lowest first, yielding per piece so boot's
 *  "Raising the walls" keeps painting. Each piece's parent is level (turned about the upright alone), so its place's
 *  height is the world's less its parent's. */
export function* settleOntoSteps(pieces: readonly Mesh[], grounds: readonly Mesh[]): Generator<void, void, undefined> {
  const laid = [...grounds];
  const lowestOf = (piece: Mesh): number => Math.min(...footOf(piece).map((p) => p.y));
  const ordered = pieces.map((piece) => ({ piece, low: lowestOf(piece) })).sort((a, b) => a.low - b.low);
  for (const { piece } of ordered) {
    const gap = gapUnder(piece, laid);
    if (gap !== null) {
      piece.position.y -= gap;
      piece.updateMatrix();
      piece.updateWorldMatrix(false, false);
    }
    laid.push(piece);
    yield;
  }
}

/** Each of `pieces` set down onto `grounds` synchronously. */
export function settleOnto(pieces: readonly Mesh[], grounds: readonly Mesh[]): void {
  for (const _ of settleOntoSteps(pieces, grounds)) { /* run synchronously */ }
}

// Loose stones set down on what's under them, as a heap is laid (round 23, Kenneth: "some rocks seem floaty"): each
// piece dropped straight down, or raised out, till the highest point under its foot meets it, lowest piece first, each
// one laid becoming ground for the next. Laid by a height worked out from its own size (the ruins' fallen stones at
// half their smaller side whatever way they were turned, the rubble's slabs stacked by a step a slab), a stone turned
// onto its side hung 10 to 20 cm over the court, and a slab hung over the stones it was meant to lie on.
import { boundsOf, type Box3, type Material, type Mesh, type Node, Raycaster, Vec3 } from '../../engine/api/index.ts';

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

/** The solids under `place` whose boxes reach into `area` (the world's), but `leave`'s. */
export function solidsIn(place: Node, area: Box3, leave: ReadonlySet<Node>): Mesh[] {
  const found: Mesh[] = [];
  place.updateWorldMatrix(true, true);
  place.traverse((object) => {
    if (leave.has(object) || !isSolid(object) || !object.visible) return;
    const box = boundsOf(object);
    if (box.intersectsBox(area)) found.push(object);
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

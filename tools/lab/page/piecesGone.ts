// A hero's pieces drawn as nothing at all (`lab bothways`): shown and drawn on their own, but on a rung with none of
// their triangles left. His pieces' fewer triangles are made once, as he's built, and the mage's hood was still a cloth
// with every point at nought then: past 3 m its lining, its roll and its gold cords were never drawn, and he read 2.5%
// apart from himself whole, less than the thin lines a rung may lose.
import type { Lab } from './lab';
import { Geometry, Attribute, type Mesh, type Node } from './sceneApi.ts';
import { farPool } from '../../../src/entities/models/farDetail';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import { pieceName } from './heroApart';

/** the largest side of a piece a rung may let go whole (m): a rivet, a stud, a stitch */
const LET_GO = 0.02;

/** Whether `mesh` is shown, and so is every node over it. */
function isShown(mesh: Mesh): boolean {
  for (let at: Node | null = mesh; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** `geometry`'s box's largest side (m). */
function largestSide(geometry: Geometry): number {
  const position = geometry.attributes.position;
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let point = 0; point < position.count; point++) {
    [position.getX(point), position.getY(point), position.getZ(point)].forEach((value, axis) => {
      low[axis] = Math.min(low[axis], value);
      high[axis] = Math.max(high[axis], value);
    });
  }
  return Math.max(...high.map((value, axis) => value - low[axis]));
}

/** His pieces shown and drawn on their own now. */
function piecesApart(lab: Lab): Mesh[] {
  const pieces: Mesh[] = [];
  lab.player.model.root.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && isShown(mesh) && farPool.drawnApart?.(mesh) !== false) pieces.push(mesh);
  });
  return pieces;
}

/** The names of his pieces drawn as nothing now, though larger than a rung lets go whole; and how many were read. */
export function piecesGone(lab: Lab): { gone: string[]; read: number } {
  const pieces = piecesApart(lab);
  const gone = pieces.filter((mesh) => {
    const { index, attributes } = mesh.geometry;
    return (index ?? attributes.position).count === 0 && largestSide(wholeGeometryOf(mesh)) > LET_GO;
  });
  return { gone: gone.map((mesh) => pieceName(lab, mesh)), read: pieces.length };
}

/** The canary: `piecesGone` with one of his pieces, the largest, drawn from no triangle. */
export function piecesGonePlanted(lab: Lab): { gone: string[]; read: number } {
  const sides = piecesApart(lab).map((mesh) => ({ mesh, side: largestSide(wholeGeometryOf(mesh)) }));
  const { mesh } = sides.reduce((largest, one) => (one.side > largest.side ? one : largest));
  const drawn = mesh.geometry;
  const none = new Geometry();
  none.setAttribute('position', drawn.attributes.position);
  none.setIndex(new Attribute(new Uint32Array(0), 1));
  mesh.geometry = none;
  try {
    return piecesGone(lab);
  } finally {
    mesh.geometry = drawn;
  }
}

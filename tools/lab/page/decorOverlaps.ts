// Shared by the geometry regression test and the full room check.
import { type LitMaterial, type Material, type Mesh, type Node, Vec3 } from './sceneApi.ts';
import { eachPairOnce, overlapsOf } from './coplanar';

/** the least area two parts may lie on each other before it's a flicker seen (m²: 0.2 mm square) */
const SEEN_AREA = 4e-8;

/** A piece's parts: their meshes' triangles in its frame (nine numbers each) and each triangle's mesh. */
export interface Drawn {
  meshes: Mesh[];
  triangles: number[];
  owners: number[];
}

/** Every mesh of `root` and its triangles in `root`'s frame. */
export function drawnOf(root: Node): Drawn {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const drawn: Drawn = { meshes: [], triangles: [], owners: [] };
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const owner = drawn.meshes.push(mesh) - 1;
    const toPiece = mesh.matrixWorld.clone().premultiply(toRoot);
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const corner = new Vec3();
    for (let i = 0; i < count; i++) {
      corner.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(toPiece);
      drawn.triangles.push(corner.x, corner.y, corner.z);
      if (i % 3 === 2) drawn.owners.push(owner);
    }
  });
  return drawn;
}

/** A material's name in a line: its colour. */
export const nameOf = (material: Material): string => `#${(material as LitMaterial).color?.getHexString() ?? '?'}`;

/** The pairs of parts in different materials lying on each other, each named by its colours, area and where. */
export function overlapping(drawn: Drawn): string[] {
  const found: string[] = [];
  for (const overlap of eachPairOnce(overlapsOf(drawn.triangles, drawn.owners))) {
    if (overlap.area < SEEN_AREA) continue;
    const a = drawn.meshes[overlap.a].material as Material;
    const b = drawn.meshes[overlap.b].material as Material;
    if (a === b) continue;
    const at = overlap.at.map((v) => (v * 100).toFixed(1)).join(', ');
    const pair = `${overlap.a} ${nameOf(a)} on ${overlap.b} ${nameOf(b)}`;
    found.push(`${pair} (${(overlap.area * 1e6).toFixed(1)} mm² at ${at} cm)`);
  }
  return found;
}

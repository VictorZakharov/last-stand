// What goes into a shut book in Brother Hollis's hands (#1799): every drawn face of the room (a shelf's board, his
// table, the ladder) and every other book of his table's stack, against the book's own box, each frame. The rounds'
// other readings hold the book to his hands alone: laid down, its low corner went through the book under it, and put
// in a gap, its foot went through the board's edge, and nothing said so.
import { InstancedMesh, Mat4, Mesh, Node, Vec3 } from './sceneApi.ts';

/** A drawn mesh's triangles where they stand (world, nine numbers each), and the box round them. */
interface Faces {
  name: string;
  corners: Float32Array;
  least: Vec3;
  most: Vec3;
}

/** The deepest a book went into something, and into what. */
export interface Through {
  deep: number;
  into: string;
}

const AXES = [new Vec3(1, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, 1)];

/** A mesh's name, or its nearest named parent's. */
function nameOf(mesh: Node): string {
  for (let node: Node | null = mesh; node; node = node.parent) if (node.name) return node.name;
  return 'a part with no name';
}

/** A mesh's triangles as it stands now. */
function facesOf(mesh: Mesh): Faces {
  mesh.updateWorldMatrix(true, false);
  const { index, attributes } = mesh.geometry;
  const count = index ? index.count : attributes.position.count;
  const corners = new Float32Array(count * 3);
  const least = new Vec3(Infinity, Infinity, Infinity);
  const most = new Vec3(-Infinity, -Infinity, -Infinity);
  const point = new Vec3();
  for (let i = 0; i < count; i++) {
    point.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    point.toArray(corners, i * 3);
    least.min(point);
    most.max(point);
  }
  return { name: nameOf(mesh), corners, least, most };
}

/** How far a triangle and a box (its half sizes, round the middle of its own frame) go into each other: the least they
 *  overlap along any way that could part them, 0 where one does. */
export function triangleIntoBox(triangle: readonly Vec3[], half: Vec3): number {
  const [a, b, c] = triangle;
  const edges = [b.clone().sub(a), c.clone().sub(b), a.clone().sub(c)];
  const ways = [...AXES, edges[0].clone().cross(edges[1])];
  for (const edge of edges) for (const axis of AXES) ways.push(edge.clone().cross(axis));
  let least = Infinity;
  for (const way of ways) {
    const length = way.length();
    if (length < 1e-9) continue;
    way.divideScalar(length);
    const reach = Math.abs(way.x) * half.x + Math.abs(way.y) * half.y + Math.abs(way.z) * half.z;
    const along = [a.dot(way), b.dot(way), c.dot(way)];
    const overlap = Math.min(reach - Math.min(...along), reach + Math.max(...along));
    if (overlap <= 0) return 0;
    least = Math.min(least, overlap);
  }
  return least;
}

/** The drawn faces of a room that stay where they are, read once: all but its rows of books (each stands hard by the
 *  next, and the one he takes is among them) and what `moves`. */
export function standingFaces(room: Node, moves: (node: Node) => boolean): Faces[] {
  const faces: Faces[] = [];
  const visit = (node: Node) => {
    if (!node.visible || moves(node)) return;
    const mesh = node as Mesh;
    if (mesh.isMesh && !(mesh as InstancedMesh).isInstancedMesh) faces.push(facesOf(mesh));
    for (const child of node.children) visit(child);
  };
  visit(room);
  return faces;
}

/** How deep a book goes into any of `standing`, or of the `others` of its stack. */
export function bookThrough(book: Mesh, standing: readonly Faces[], others: readonly Mesh[]): Through {
  book.updateWorldMatrix(true, false);
  book.geometry.computeBoundingBox();
  const box = book.geometry.boundingBox!;
  const scale = new Vec3().setFromMatrixScale(book.matrixWorld);
  const half = box.getSize(new Vec3()).multiply(scale).multiplyScalar(0.5);
  const middle = box.getCenter(new Vec3()).multiply(scale);
  // (the world into the book's own frame, its sizes kept as metres)
  const metres = new Mat4().makeScale(scale.x, scale.y, scale.z);
  const intoBook = metres.multiply(book.matrixWorld.clone().invert());
  const centre = box.getCenter(new Vec3()).applyMatrix4(book.matrixWorld);
  const far = half.length();
  const worst: Through = { deep: 0, into: '' };
  const triangle = [new Vec3(), new Vec3(), new Vec3()];
  for (const faces of [...standing, ...others.map(facesOf)]) {
    if (apart(faces, centre, far)) continue;
    const { corners } = faces;
    for (let i = 0; i < corners.length; i += 9) {
      if (triangleApart(corners, i, centre, far)) continue;
      triangle.forEach((corner, k) => corner.fromArray(corners, i + k * 3).applyMatrix4(intoBook).sub(middle));
      const deep = triangleIntoBox(triangle, half);
      if (deep <= worst.deep) continue;
      worst.deep = deep;
      worst.into = faces.name;
    }
  }
  return worst;
}

/** Whether a mesh's box is past `far` of a point. */
function apart({ least, most }: Faces, at: Vec3, far: number): boolean {
  return AXES.some((_, k) => least.getComponent(k) > at.getComponent(k) + far
    || most.getComponent(k) < at.getComponent(k) - far);
}

/** Whether the triangle at `i` is past `far` of a point, along one axis. */
function triangleApart(corners: Float32Array, i: number, at: Vec3, far: number): boolean {
  for (let k = 0; k < 3; k++) {
    const middle = at.getComponent(k);
    const [a, b, c] = [corners[i + k], corners[i + 3 + k], corners[i + 6 + k]];
    if (Math.min(a, b, c) > middle + far || Math.max(a, b, c) < middle - far) return true;
  }
  return false;
}

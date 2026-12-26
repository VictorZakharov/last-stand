// What goes into a shut book in Brother Hollis's hands (#1799): every drawn face of the room (a shelf's board, his
// table, the ladder) and every other book of his table's stack, against the book's own box, each frame; his clothes in it
// too; and the room's faces his arms go through as they reach. The rounds' other readings hold the book to his hands
// alone: laid down, its low corner went through the book under it, put in a gap, its foot went through the board's edge,
// his lapels stood through it, and his hand went out through the case's side, and nothing said so.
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

/** How deep any point of `meshes` is in a book (his clothes, as they're posed now), and whose. */
export function pointsInBook(book: Mesh, meshes: readonly Mesh[]): Through {
  book.updateWorldMatrix(true, false);
  const box = book.geometry.boundingBox!;
  const scale = new Vec3().setFromMatrixScale(book.matrixWorld);
  const intoBook = book.matrixWorld.clone().invert();
  const worst: Through = { deep: 0, into: '' };
  const toBook = new Mat4();
  const point = new Vec3();
  for (const mesh of meshes) {
    toBook.multiplyMatrices(intoBook, mesh.matrixWorld);
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(toBook);
      if (!box.containsPoint(point)) continue;
      const depths = [0, 1, 2].map((k) => scale.getComponent(k)
        * Math.min(point.getComponent(k) - box.min.getComponent(k), box.max.getComponent(k) - point.getComponent(k)));
      const deep = Math.min(...depths);
      if (deep <= worst.deep) continue;
      worst.deep = deep;
      worst.into = nameOf(mesh);
    }
  }
  return worst;
}

/** The first of `standing` a limb goes through, its joints given from the shoulder's end to the fingertip: each stretch
 *  between two of them against every face near it. Empty for none. */
export function limbThrough(joints: readonly Vec3[], standing: readonly Faces[]): string {
  const [a, b, c] = [new Vec3(), new Vec3(), new Vec3()];
  for (let k = 1; k < joints.length; k++) {
    const middle = joints[k - 1].clone().lerp(joints[k], 0.5);
    const far = joints[k - 1].distanceTo(joints[k]) / 2;
    for (const faces of standing) {
      if (apart(faces, middle, far)) continue;
      const { corners } = faces;
      for (let i = 0; i < corners.length; i += 9) {
        if (triangleApart(corners, i, middle, far)) continue;
        a.fromArray(corners, i);
        b.fromArray(corners, i + 3);
        c.fromArray(corners, i + 6);
        if (crosses(joints[k - 1], joints[k], a, b, c)) return faces.name;
      }
    }
  }
  return '';
}

/** Points along the middle of a slight thing (a quill, a candle), from one end to the other (world). */
export function pointsAlong(thing: Mesh, count = 13): Vec3[] {
  thing.updateWorldMatrix(true, false);
  thing.geometry.computeBoundingBox();
  const { min, max } = thing.geometry.boundingBox!;
  const size = max.clone().sub(min);
  const long = (['x', 'y', 'z'] as const).reduce((a, b) => (size[b] > size[a] ? b : a));
  const [from, to] = [min.clone().lerp(max, 0.5), min.clone().lerp(max, 0.5)];
  from[long] = min[long];
  to[long] = max[long];
  const at = (share: number) => from.clone().lerp(to, share).applyMatrix4(thing.matrixWorld);
  return Array.from({ length: count }, (_, k) => at(k / (count - 1)));
}

/** How deep the deepest of `points` is in a limb `round` thick about the line from `from` to `to` (m; 0 for none). */
export function deepInLimb(from: Vec3, to: Vec3, round: number, points: readonly Vec3[]): number {
  const way = to.clone().sub(from);
  const depths = points.map((point) => {
    const along = Math.max(0, Math.min(1, point.clone().sub(from).dot(way) / way.lengthSq()));
    return round - point.distanceTo(from.clone().addScaledVector(way, along));
  });
  return Math.max(0, ...depths);
}

/** Whether the stretch from `from` to `to` goes through the triangle `a`, `b`, `c`, from either side. */
export function crosses(from: Vec3, to: Vec3, a: Vec3, b: Vec3, c: Vec3): boolean {
  const way = to.clone().sub(from);
  const [ab, ac] = [b.clone().sub(a), c.clone().sub(a)];
  const turned = way.clone().cross(ac);
  const facing = ab.dot(turned);
  if (Math.abs(facing) < 1e-12) return false;
  const start = from.clone().sub(a);
  const u = start.dot(turned) / facing;
  if (u < 0 || u > 1) return false;
  const swept = start.cross(ab);
  const v = way.dot(swept) / facing;
  if (v < 0 || u + v > 1) return false;
  const along = ac.dot(swept) / facing;
  return along >= 0 && along <= 1;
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

// Face harness: a hero's meshes as the page's own measures read them (beard.ts, hair.ts, shoulders.ts, neck.ts): the
// face's found, what shows, what hangs under what, and a mesh's triangles with each corner placed where the measure
// wants it. Run in the page by bodyMeasures.mjs.
import { LitMaterial, Mat4, Mesh, Node, Vec3 } from '../../src/engine/api/index.ts';
import { HEAD_MM } from '../../src/entities/models/head';

/** A point: x (his left +), y (up) and z (forward), in the measure's own units. */
export type Point = [number, number, number];

/** The face's frame starts this far (mm) behind the head's own middle. */
const FACE_BACK = 5;

/** The head's skin among the meshes under `root` (the last one named so), or null. */
export function faceOf(root: Node): Mesh | null {
  let face: Mesh | null = null;
  root.traverse((node) => {
    if (node.name === 'face') face = node as Mesh;
  });
  return face;
}

/** Whether `node` hangs under `ancestor`, or is it. */
export function isUnder(node: Node, ancestor: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (at === ancestor) return true;
  }
  return false;
}

/** Whether `node` shows: it and everything it hangs under. */
export function isShown(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (!at.visible) return false;
  }
  return true;
}

/** A mesh's material. */
export const materialOf = (mesh: Mesh): LitMaterial => mesh.material as LitMaterial;

/** Whether a mesh of the head is skin painted by its vertices alone, with no picture on it: an ear. */
export const isPaintedSkin = (mesh: Mesh): boolean => !!mesh.geometry.attributes.color && !materialOf(mesh).map;

/** What places a mesh's vertex `index` for a measure. */
export type Place = (mesh: Mesh, index: number) => Point;

/** Vertices as they're posed now, placed in `frame` (the inverse of a node's world matrix), in metres. */
export function placeIn(frame: Mat4): Place {
  const vertex = new Vec3();
  return (mesh, index) => {
    mesh.getVertexPosition(index, vertex);
    vertex.applyMatrix4(mesh.matrixWorld).applyMatrix4(frame);
    return [vertex.x, vertex.y, vertex.z];
  };
}

/** Vertices as they're posed now, in the face's own frame (`headSDF`'s millimetres) on the head `head`. */
export function placeOnFace(head: Node): Place {
  const place = placeIn(head.matrixWorld.clone().invert());
  return (mesh, index) => {
    const [x, y, z] = place(mesh, index);
    return [x / HEAD_MM, y / HEAD_MM, z / HEAD_MM + FACE_BACK];
  };
}

/** `visit` called with each triangle of `mesh`, its corners placed by `place`. */
export function eachTriangle(mesh: Mesh, place: Place, visit: (a: Point, b: Point, c: Point) => void): void {
  const { index, attributes } = mesh.geometry;
  const count = index ? index.count : attributes.position.count;
  const corner = (at: number): Point => place(mesh, index ? index.getX(at) : at);
  for (let at = 0; at + 2 < count; at += 3) visit(corner(at), corner(at + 1), corner(at + 2));
}

// The walls inside the keep on any of its floors, off that floor's plan (data/castlePlans.ts): dressed stone, pierced by
// round-topped doorways, their lowest courses apart from the rest so a floor is seen into from above.
import { DOORWAY } from '../../data/castleKeep';
import type { FloorPlan, InnerWall } from '../../data/castlePlans';
import { Geometry, LitMaterial, Mat4, Mesh, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxWithUV } from '../propKit';

/** how high the courses left of an inner wall are, seen from above, and of an outer one (m) */
export const LEFT = { inner: 1.0, outer: 0.35 };
/** metres of wall a repeat of its stones covers, as ward.ts' `TEXEL` */
export const TEXEL = 0.5;
/** the same in a doorway's own faces */
const REVEAL = 1.15;

/** What stops a body, and the camera: an outline of the walls'. (`inner`: between two rooms, floor either side of it;
 *  `aloft`: on that floor of the two alone) */
export interface Solid { geometry: Geometry; at: Mat4; name: string; inner?: true; aloft?: boolean }

/** A wall from `from` to `to` (x) and `low` to `high` (y), `thick` deep about z = 0, open at a doorway about each of
 *  `doors`, each from its `floor`. */
export function pierced(from: number, to: number, low: number, high: number, thick: number, doors: readonly number[], floor = 0,
  door: { half: number; spring: number } = DOORWAY): Geometry {
  const { half } = door;
  const spring = floor + door.spring;
  if (high <= spring + half) throw new Error('keep: a pierced wall stands over its doorways');
  const outline = new shapes.Outline();
  outline.moveTo(from, low);
  for (const middle of [...doors].sort((one, other) => one - other)) {
    outline.lineTo(middle - half, low);
    outline.lineTo(middle - half, spring);
    outline.absarc(middle, spring, half, Math.PI, 0, true);
    outline.lineTo(middle + half, low);
  }
  outline.lineTo(to, low);
  outline.lineTo(to, high);
  outline.lineTo(from, high);
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -thick / 2);
  // (its outline's metres to the stones' repeats)
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  // (a doorway's own faces in smaller stones, their courses up its jambs and on round its head: a wall's are longer than it's
  // deep, and one with no joint to it read as a smear)
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i)];
    const by = doors.find((middle) => Math.abs(x - middle) < half + 0.001);
    if (Math.abs(normal.getZ(i)) > 0.5 || by === undefined || y > spring + half + 0.001) continue;
    const up = y > spring ? spring + half * Math.atan2(y - spring, Math.abs(x - by)) : y;
    uv.setXY(i, position.getZ(i) * REVEAL, up * REVEAL);
  }
  return geometry;
}

/** A length of wall from `from` to `to` (x) and `low` to `high` (y), its stones laid on from the walls' beside and
 *  under it. */
export function courses(from: number, to: number, low: number, high: number, thick: number): Geometry {
  const geometry = boxWithUV(to - from, high - low, thick, TEXEL);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + from * TEXEL, uv.getY(i) + low * TEXEL);
  return geometry.translate((from + to) / 2, (low + high) / 2, 0);
}

/** The lengths of wall between `doors` along `from` to `to`: each its middle and how long it is. */
function lengths(from: number, to: number, doors: readonly number[]): { middle: number; long: number }[] {
  const { half } = DOORWAY;
  const edges = [from, ...[...doors].sort((one, other) => one - other).flatMap((door) => [door - half, door + half]), to];
  const found = [];
  for (let k = 0; k < edges.length; k += 2) found.push({ middle: (edges[k] + edges[k + 1]) / 2, long: edges[k + 1] - edges[k] });
  return found;
}

export function put(parent: Node, geometry: Geometry, material: LitMaterial, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** the walls' nodes on a floor: the great hall's two, and the one all between the rooms share */
export type InnerNodes = Record<InnerWall['node'], Node>;
/** A floor's walls to be built: the nodes of what's over their lowest courses and what those are under (`stump`), the
 *  floor's height, the walls' head, what they're of. */
export interface InnerBuild { nodes: InnerNodes; stump: Node; floor: number; high: number; stone: LitMaterial; solids: Solid[] }

/** The walls between a floor's rooms: their lowest courses, and the rest over them. The great hall's two stand with their
 *  inner face to it at z = 0 of their own nodes and the hall to +z, so a door's z runs the other way to the east; the ones
 *  between the rooms all share a node in the keep's own frame. */
export function* innerWalls(plan: FloorPlan, up: boolean, { nodes, stump, floor, high, stone, solids }: InnerBuild): Generator<void> {
  const { half, spring } = DOORWAY;
  for (const wall of plan.walls) {
    if (wall.up !== up) continue;
    const { node: which, along, at, from, to, thick, doors } = wall;
    // (a body's kept off by a wall from the ground up whichever floor it's on: its outline's read from there)
    const cut = floor + LEFT.inner;
    const side = which === 'west' ? -1 : 1;
    // (the wall's own frame: x along it, its middle at z = 0)
    const frame = (parent: Node): Node => {
      const node = new Node();
      if (which === 'between') {
        node.position.set(along === 'x' ? 0 : at, 0, along === 'x' ? at : 0);
        node.rotation.y = along === 'x' ? 0 : -Math.PI / 2;
      } else node.position.z = -thick / 2;
      parent.add(node);
      return node;
    };
    const over = frame(nodes[which]);
    const left = new Node();
    left.position.copy(nodes[which].position);
    left.rotation.copy(nodes[which].rotation);
    stump.add(left);
    const under = frame(left);
    const turned = which === 'between' ? doors : doors.map((z) => side * z);
    const placed = new Mat4().makeRotationY(along === 'x' ? 0 : -Math.PI / 2).setPosition(along === 'x' ? 0 : at, 0, along === 'x' ? at : 0);
    if (which !== 'between') over.updateMatrix();
    const matrix = which === 'between' ? placed : new Mat4().multiplyMatrices(nodes[which].matrix, over.matrix);
    const name = plan.nameOf(wall);
    const solid = (long: number, middle: number, low: number, top: number): void => {
      solids.push({ geometry: shapes.box(long, top - low, thick).translate(middle, (top + low) / 2, 0), at: matrix.clone(), name, inner: true, aloft: up });
    };
    put(over, turned.length ? pierced(from, to, cut, high, thick, turned, floor) : courses(from, to, cut, high, thick), stone);
    for (const { middle, long } of lengths(from, to, turned)) {
      put(under, courses(middle - long / 2, middle + long / 2, floor, cut, thick), stone);
      solid(long, middle, 0, high);
    }
    for (const door of turned) solid(half * 2, door, floor + spring + half * 0.8, high);
    yield;
  }
}

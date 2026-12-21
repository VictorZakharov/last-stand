// A prop as a table of its parts, the facts it's made of (#1634's pilot, after `footprint.ts`): each row a box of
// a size, standing at a place, of a wood, playing a role (a seat, a back, a leg, a rail), mirrored across the prop
// where it has a twin. Everything else follows from the rows: the geometry, its extent, the circles that keep bodies
// and shots off it, the seat along the rows that are sat on and the way it's sat on (away from its back, where it has
// one). A row changed, its circles, its seat and its facing follow; a prop added is its rows.
import { Box3, Material, mergeGeometries, Mesh, Node, Vec3, type Geometry } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import type { OutlineTarget } from '../ui/overlay/outline';
import { circlesOver, seatOver, type Laid } from './footprint';
import { boxWithUV } from './propKit';
import type { Seat } from './seatKit';

/** What a part does: sat on, leant on, stood on, or holding the rest together. */
export type Role = 'seat' | 'back' | 'leg' | 'rail';

/** A part: a box `size` (x, y, z: x along the prop) standing with its foot's middle `at`, in `wood` (the first wood
 *  where left out), twinned across the prop's middle along `mirror` where it has a twin. */
export interface Row {
  size: readonly [number, number, number];
  at: readonly [number, number, number];
  role: Role;
  mirror?: 'x' | 'z';
  wood?: string;
}

/** A prop's rows, its texture's density (`boxWithUV`'s texel), and how far off its line and short of its ends it's
 *  sat on, where it is (`SatOn`). */
export interface Prop {
  rows: readonly Row[];
  texel: number;
  sat?: { sit: number; ends: number };
}

/** A prop as placed: what's added to its parent (outlined as a seat), what's sat on, and its seat. */
export interface Placed {
  root: Node;
  top: Mesh[];
  seat?: Seat;
}

/** Each row, its twin after it where it has one. */
export function partsOf(rows: readonly Row[]): Row[] {
  return rows.flatMap((row) => row.mirror ? [row, twinOf(row)] : [row]);
}

function twinOf(row: Row): Row {
  const [x, y, z] = row.at;
  const at = row.mirror === 'x' ? [-x, y, z] as const : [x, y, -z] as const;
  return { ...row, at, mirror: undefined };
}

function boxOf(row: Row, texel: number): Geometry {
  const [w, h, d] = row.size;
  const [x, y, z] = row.at;
  return boxWithUV(w, h, d, texel, true).translate(x, y + h / 2, z);
}

/** The box round a prop's parts (those playing `role` alone, where given), in its own frame, from its rows. */
export function extentOfRows(rows: readonly Row[], role?: Role): Box3 {
  const box = new Box3();
  for (const row of partsOf(rows)) {
    if (role && row.role !== role) continue;
    const [w, h, d] = row.size;
    const [x, y, z] = row.at;
    box.expandByPoint(new Vec3(x - w / 2, y, z - d / 2));
    box.expandByPoint(new Vec3(x + w / 2, y + h, z + d / 2));
  }
  return box;
}

/** The way a body sat on a prop faces, in its own frame: away from its back, across its length; none (either way)
 *  where it has no back. */
export function facingOf(rows: readonly Row[]): { x: number; z: number } | undefined {
  const back = extentOfRows(rows, 'back');
  if (back.isEmpty()) return undefined;
  const seat = extentOfRows(rows, 'seat');
  const along = seat.max.x - seat.min.x >= seat.max.z - seat.min.z;
  const away = seat.getCenter(new Vec3()).sub(back.getCenter(new Vec3()));
  return along ? { x: 0, z: Math.sign(away.z) } : { x: Math.sign(away.x), z: 0 };
}

/** A prop of one wood as one geometry, to be shared by every place it stands (its parts no longer told apart). */
export function geometryOfProp(prop: Prop): Geometry {
  const parts = partsOf(prop.rows).map((row) => boxOf(row, prop.texel));
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

/** A prop's parts, a mesh each, in a group of its own (each in its wood, `woods` by name, the first where a row names
 *  none), its seat's meshes kept apart as `top`. */
export function meshesOfProp(prop: Prop, woods: Readonly<Record<string, Material>>): { group: Node; top: Mesh[] } {
  const group = new Node();
  const top: Mesh[] = [];
  const first = Object.values(woods)[0];
  for (const row of partsOf(prop.rows)) {
    const mesh = new Mesh(boxOf(row, prop.texel), row.wood ? woods[row.wood] : first);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    if (row.role === 'seat') top.push(mesh);
  }
  return { group, top };
}

/** A prop laid `at`: its circles into `obstacles`, and its seat where it's sat on (its meshes `top`, outlined as
 *  `outline`). */
export function laidProp(prop: Prop, at: Laid, obstacles: Obstacle[], top: Node[],
  outline?: OutlineTarget[]): Seat | undefined {
  const circles = circlesOver(extentOfRows(prop.rows), at);
  obstacles.push(...circles);
  if (!prop.sat) return undefined;
  const how = { ...prop.sat, faces: facingOf(prop.rows) };
  return seatOver(extentOfRows(prop.rows, 'seat'), at, how, circles, top, outline);
}

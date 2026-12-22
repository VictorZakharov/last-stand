// A prop as a table of its parts, the facts it's made of (#1634's pilots, after `footprint.ts`): each row a part of a
// shape (a box, a rod, a disc, a ring, a turned piece) in a wood, playing a role (a seat, a back, a leg, a rail),
// mirrored across the prop where it has twins. Everything else follows from the rows: the geometry, its extent, the
// circles that keep bodies and shots off it, the seat along the rows that are sat on and the way it's sat on (away
// from its back, where it has one), and what's wrong with it (`propFaults.ts`: a part that floats, two faces in one
// plane). What stands on legs is said by its frame (`propFrames.ts`), and a prop added is its rows (`data/joinery.ts`).
import { Box3, Material, mergeGeometries, Mesh, Node, Vec2, Vec3, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Obstacle } from '../types';
import type { OutlineTarget } from '../ui/overlay/outline';
import { circlesOver, seatOver, type Laid } from './footprint.ts';
import { boxWithUV } from './propKit.ts';
import type { Seat } from './seatKit';

/** What a part does: sat on, leant on, stood on, or holding the rest together. */
export type Role = 'seat' | 'back' | 'leg' | 'rail';

type P3 = readonly [number, number, number];

/** A box `size` (x, y, z: x along the prop) standing with its foot's middle `at`. */
export interface BoxShape { size: P3; at: P3 }
/** A round piece `from` a point `to` another, `r` round (at each end, where it tapers); `open`: its ends in other parts,
 *  not drawn. */
export interface RodShape { from: P3; to: P3; r: number | readonly [number, number]; sides: number; open?: boolean }
/** A flat round face, looking up. */
export interface DiscShape { disc: number; at: P3; sides: number }
/** A hoop lying flat, `ring` round to its middle and `thick` through. */
export interface RingShape { ring: number; thick: number; at: P3; sides: readonly [number, number] }
/** A piece turned on a lathe: its outline from its foot up, each point its radius and its height over `at`. */
export interface TurnedShape { turned: readonly (readonly [number, number])[]; at: P3; sides: number }
/** A shape no other says, made as `made` makes it, in the prop's own frame. */
export interface MadeShape { made: () => Geometry }

export type Shape = BoxShape | RodShape | DiscShape | RingShape | TurnedShape | MadeShape;

/** A part: its shape, in `wood` (the first wood where left out), its twins across the prop's middle along `mirror`
 *  (`xz`: one in each quarter), and whether it casts a shadow (it does unless told). */
export type Row = Shape & { role: Role; mirror?: 'x' | 'z' | 'xz'; wood?: string; casts?: false };

/** A prop's rows, its boxes' texture's density (`boxWithUV`'s texel), and how far off its line and short of its ends
 *  it's sat on, where it is (`SatOn`). */
export interface Prop {
  rows: readonly Row[];
  texel: number;
  sat?: { sit: number; ends: number };
}

/** Each row, its twins after it where it has them. */
export function partsOf(rows: readonly Row[]): Row[] {
  return rows.flatMap((row) => {
    const { mirror } = row;
    if (!mirror) return [row];
    const sides = mirror === 'x' ? [[1, 1], [-1, 1]] : mirror === 'z' ? [[1, 1], [1, -1]]
      : [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    return sides.map(([sx, sz]) => twinOf(row, sx, sz));
  });
}

function twinOf(row: Row, sx: number, sz: number): Row {
  const across = ([x, y, z]: P3): P3 => [x * sx, y, z * sz];
  if ('made' in row) throw new Error('a part made by its own hand has no twin: make both');
  if ('from' in row) return { ...row, from: across(row.from), to: across(row.to), mirror: undefined };
  return { ...row, at: across(row.at), mirror: undefined };
}

const UP = new Vec3(0, 1, 0);

/** A rod's radii at its two ends. */
export const endsOf = ({ r }: RodShape): readonly [number, number] => typeof r === 'number' ? [r, r] : r;

/** A part's geometry, in the prop's frame. */
export function shapeOf(row: Row, texel: number): Geometry {
  if ('made' in row) return row.made();
  if ('size' in row) {
    const [w, h, d] = row.size;
    return boxWithUV(w, h, d, texel, true).translate(row.at[0], row.at[1] + h / 2, row.at[2]);
  }
  if ('from' in row) {
    const from = new Vec3(...row.from);
    const along = new Vec3(...row.to).sub(from);
    const [foot, top] = endsOf(row);
    const stick = new Node();
    stick.position.copy(from).addScaledVector(along, 0.5);
    const rod = shapes.cylinder(top, foot, along.length(), row.sides, 1, row.open);
    stick.quaternion.setFromUnitVectors(UP, along.normalize());
    stick.updateMatrix();
    return rod.applyMatrix4(stick.matrix);
  }
  if ('disc' in row) return shapes.circle(row.disc, row.sides).rotateX(-Math.PI / 2).translate(...row.at);
  if ('ring' in row) return shapes.torus(row.ring, row.thick, ...row.sides).rotateX(Math.PI / 2).translate(...row.at);
  return shapes.lathe(row.turned.map(([r, y]) => new Vec2(r, y)), row.sides).translate(...row.at);
}

/** The box round a prop's parts (those playing `role` alone, where given), in its own frame, from its rows. */
export function extentOfRows(rows: readonly Row[], role?: Role): Box3 {
  const box = new Box3();
  for (const row of partsOf(rows)) {
    if (role && row.role !== role) continue;
    if ('size' in row) {
      const [w, h, d] = row.size;
      const [x, y, z] = row.at;
      box.expandByPoint(new Vec3(x - w / 2, y, z - d / 2));
      box.expandByPoint(new Vec3(x + w / 2, y + h, z + d / 2));
      continue;
    }
    const geometry = shapeOf(row, 1);
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
    geometry.dispose();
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
  const parts = partsOf(prop.rows).map((row) => shapeOf(row, prop.texel));
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

/** A prop's parts, a mesh each, added to `into` with its middle over `at` (each in its wood, `woods` by name, the first
 *  where a row names none); its seat's meshes returned. */
export function drawRows(into: Node, prop: Prop, woods: Readonly<Record<string, Material>>, at: P3 = [0, 0, 0]): Mesh[] {
  const top: Mesh[] = [];
  const first = Object.values(woods)[0];
  for (const row of partsOf(prop.rows)) {
    const wood = row.wood ? woods[row.wood] : first;
    if (!wood) throw new Error(`a prop's part is of ${row.wood}, and it was given none`);
    const mesh = new Mesh(shapeOf(row, prop.texel), wood);
    mesh.position.set(...at);
    mesh.castShadow = row.casts ?? true;
    mesh.receiveShadow = true;
    into.add(mesh);
    if (row.role === 'seat') top.push(mesh);
  }
  return top;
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

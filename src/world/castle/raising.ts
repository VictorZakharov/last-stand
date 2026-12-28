// What the castle's walls are raised in: each stretch, tower and turret in a node of its own frame, so it's left out alone
// when it stands between the eye and him (`Cut`, cutaway.ts), and what a body meets of it on either floor (`Solid`).
import { inFrame, type Frame, type Spot } from '../../data/castlePlan';
import { Mat4, Node, type Geometry, type Material, type Mesh, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import { Laid } from './eased';
import type { CastleMats } from './mats';
import { put, TEXEL } from './wallwork';

/** how high the courses left of a cut wall stand over the ground (m) */
export const STUMP = 0.45;

/** Something a body, an arrow or the camera meets, on one floor of the two alone where it's `aloft` or not; a `line` keeps a
 *  body off and nothing else. The camera passes a turret wall while the stair at that ring corner is open. */
export interface Solid { geometry: Geometry; at: Mat4; name: string; aloft?: boolean; line?: boolean; turret?: number }

/** A part seen through while it hides him: its outline from above (convex), how high it stands, what it stands on, with which
 *  it goes, and how much of it is left then (cutaway.ts' `LEFT`); `goes`: nothing, once what it stands on is seen through. */
export interface Cut { name: string; node: Node; outline: readonly Spot[]; top: number; on?: Node; left?: number; opens?: boolean; goes?: boolean }

/** The walls as they're raised under `group`; `perches`: spots on their merlons, for the ravens. */
export interface Raising { group: Node; mats: CastleMats; cuts: Cut[]; solids: Solid[]; perches: Vec3[] }

/** a box's reach in its frame: x, then y, then z, each from and to (m) */
export interface Reach { x: readonly [number, number]; y: readonly [number, number]; z: readonly [number, number] }

/** `node` stood in `frame`, `y` up. */
export function stoodIn(node: Node, { x, z, turn }: Frame, y = 0): Node {
  node.position.set(x, y, z);
  node.rotation.y = turn;
  return node;
}
/** A node in `frame` that always shows. */
export function kept({ group }: Raising, name: string, frame: Frame, y = 0): Node {
  const node = stoodIn(new Node(), frame, y);
  node.name = name;
  group.add(node);
  return node;
}
/** A node in `frame` that's left out while what's inside `outline` (its frame's own) under `top` hides him. */
export function cuttable(raising: Raising, name: string, frame: Frame, outline: readonly Spot[], top: number): Node {
  const node = kept(raising, name, frame);
  raising.cuts.push({ name, node, outline: outline.map(([left, out]) => inFrame(frame, left, out)), top });
  return node;
}
/** the outline of a box from (x0, z0) to (x1, z1), and of a drum of radius `r` */
export const boxed = (x0: number, x1: number, z0: number, z1: number): Spot[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const rounded = (r: number, x = 0, z = 0): Spot[] =>
  Array.from({ length: 12 }, (_, k) => [x + Math.sin((TAU * k) / 12) * r, z + Math.cos((TAU * k) / 12) * r] as const);

/** What's met of a box in `frame`. */
export function meetBox({ solids }: Raising, frame: Frame, name: string, { x, y, z }: Reach,
  how: Pick<Solid, 'aloft' | 'line' | 'turret'> = {}): void {
  const geometry = shapes.box(x[1] - x[0], y[1] - y[0], z[1] - z[0]).translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2);
  solids.push({ geometry, at: new Mat4().makeRotationY(frame.turn).setPosition(frame.x, 0, frame.z), name, ...how });
}
/** What's met of a drum. */
export function meetDrum({ solids }: Raising, name: string, x: number, z: number, r: number, high: number, aloft?: boolean): void {
  solids.push({ geometry: shapes.cylinder(r, r, high, 20).translate(0, high / 2, 0), at: new Mat4().makeTranslation(x, 0, z), name, aloft });
}

const ALONG = new Vec3(1, 0, 0);
/** A square bar from `a` to `b`, `wide` and `high` across. */
export function bar(node: Node, a: Vec3, b: Vec3, wide: number, high: number, material: Material): Mesh {
  const along = b.clone().sub(a);
  const mesh = put(node, boxWithUV(along.length(), high, wide, 0.7, true), material, 0, 0, 0);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.copy(new Quat().setFromUnitVectors(ALONG, along.normalize()));
  return mesh;
}

/** A flat of `geometry` laid in the great slabs, their picture four metres wide and two deep whatever its shape. */
export function slabbed(parent: Node, { flags }: CastleMats, geometry: Geometry, x: number, y: number, z: number): Mesh {
  const flat = geometry.rotateX(-Math.PI / 2);
  const { position, uv } = flat.attributes;
  for (let k = 0; k < position.count; k++) uv.setXY(k, (position.getX(k) + x) / 2, -(position.getZ(k) + z) / 2);
  const mesh = put(parent, flat, flags, x, y, z);
  mesh.castShadow = false;
  return mesh;
}

/** A sector of a wall round (0, 0) between two radii, from `y0` to `y1`, `from` one way to `to` another (rad, 0 along +z and on
 *  toward +x): its faces, its top, its foot and its two ends. */
export function ringWall(room: number, r: number, y0: number, y1: number, from = 0, to = TAU): Geometry {
  const laid = new Laid();
  const whole = to - from > TAU - 1e-4;
  const sides = Math.max(2, Math.ceil(((to - from) / TAU) * 26));
  const spot = (out: number, y: number, way: number): Vec3 => new Vec3(Math.sin(way) * out, y, Math.cos(way) * out);
  const ways = Array.from({ length: sides + 1 }, (_, k) => from + ((to - from) * k) / sides);
  for (const [out, face] of [[r, 1], [room, -1]] as const) {
    const rows = [y0, y1].map((y) => ways.map((way) => laid.corner(spot(out, y, way), new Vec3(Math.sin(way) * face, 0, Math.cos(way) * face),
      way * r * TEXEL, y * TEXEL)));
    for (let k = 1; k <= sides; k++) {
      const middle = (ways[k - 1] + ways[k]) / 2;
      laid.quad(rows[0][k - 1], rows[0][k], rows[1][k], rows[1][k - 1], new Vec3(Math.sin(middle) * face, 0, Math.cos(middle) * face));
    }
  }
  for (const [y, up] of [[y1, 1], [y0, -1]] as const) {
    const facing = new Vec3(0, up, 0);
    const [inner, outer] = [room, r].map((out) => ways.map((way) => laid.corner(spot(out, y, way), facing, way * r * TEXEL, out * TEXEL)));
    for (let k = 1; k <= sides; k++) laid.quad(inner[k - 1], inner[k], outer[k], outer[k - 1], facing);
  }
  if (!whole) {
    for (const [way, side] of [[from, -1], [to, 1]] as const) {
      const facing = new Vec3(Math.cos(way) * side, 0, -Math.sin(way) * side);
      const [a, b, c, d] = [[room, y0], [r, y0], [r, y1], [room, y1]].map(([out, y]) => laid.corner(spot(out, y, way), facing, out * TEXEL, y * TEXEL));
      laid.quad(a, b, c, d, facing);
    }
  }
  return laid.geometry();
}

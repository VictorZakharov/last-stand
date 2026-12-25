// The keep's stone balustrades (storey.ts' galleries, greatStair.ts' flights) and the plates and beams they stand on.
import { Mesh, Node, Vec2, Vec3, type Geometry, type Mat4, type Material, type Outline } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxWithUV } from '../propKit';
import { add, block } from './kit';
import type { CastleMats } from './mats';

/** a turned baluster, its foot at 0 */
const BALUSTER = [[0.062, 0], [0.062, 0.07], [0.036, 0.11], [0.072, 0.28], [0.032, 0.56], [0.056, 0.68], [0.062, 0.8]] as const;
let made: Geometry | null = null;
/** The balustrades: their height, how far apart their balusters and at most their posts are (m), and a baluster. */
export const RAIL = {
  high: 0.98, gap: 0.27, newels: 2.6,
  turned: (): Geometry => (made ??= shapes.lathe(BALUSTER.map(([r, y]) => new Vec2(r, y)), 9)).clone(),
};
/** the stairs' closed strings: how thick, and how far their tops stand over the steps' edges (m) */
export const STRING = { thick: 0.26, over: 0.1 };
/** metres of wall a repeat of its stones covers, as keep.ts' */
const TEXEL = 0.5;

/** A solid that keeps a body off alone, on the upper floor (`aloft`), the lower, or both. */
export interface KeepOff { geometry: Geometry; at: Mat4; name: string; aloft?: boolean }

/** An outline's plate, `thick` deep about z = 0, its stones laid as the walls'. */
export function plate(outline: Outline, thick: number): Geometry {
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** A box from `a` to `b`, `wide` across and `high`, its middle on the line. */
export function beam(parent: Node, a: Vec3, b: Vec3, wide: number, high: number, material: Material): Mesh {
  const along = b.clone().sub(a);
  const mesh = add(parent, boxWithUV(wide, high, along.length(), 0.7, true), material);
  mesh.position.copy(a).addScaledVector(along, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), along.normalize());
  return mesh;
}

/** A post of a balustrade: stone, with a moulded cap and a gilt ball. */
export function newel(parent: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const side = 0.22, high = RAIL.high + 0.12;
  block(parent, side, high - 0.005, side, x, y + 0.005, z, mats.marble);
  block(parent, side + 0.07, 0.112, side + 0.07, x, y + 0.003, z, mats.marble);
  block(parent, side + 0.07, 0.06, side + 0.07, x, y + high, z, mats.marble);
  add(parent, shapes.sphere(0.085, 14, 10), mats.gold, x, y + high + 0.13, z);
}

/** A balustrade from `a` to `b` (on the floor or up a stair's string), its posts between them, not at them. */
export function balustrade(parent: Node, mats: CastleMats, a: Vec3, b: Vec3): void {
  const along = b.clone().sub(a);
  const flat = Math.hypot(along.x, along.z);
  const lift = (by: number): [Vec3, Vec3] => [a.clone().add(new Vec3(0, by, 0)), b.clone().add(new Vec3(0, by, 0))];
  beam(parent, ...lift(0.045), 0.17, 0.05, mats.marble);
  beam(parent, ...lift(RAIL.high - 0.07), 0.12, 0.08, mats.marble);
  beam(parent, ...lift(RAIL.high), 0.2, 0.07, mats.marble);
  const posts = along.y ? 0 : Math.max(0, Math.ceil(flat / RAIL.newels) - 1);
  for (let k = 1; k <= posts; k++) {
    const at = a.clone().addScaledVector(along, k / (posts + 1));
    newel(parent, mats, at.x, at.y, at.z);
  }
  const count = Math.max(1, Math.round(flat / RAIL.gap));
  for (let k = 0; k < count; k++) {
    const share = (k + 0.5) / count;
    if (posts && Math.abs(((share * (posts + 1)) % 1) - 0.5) > 0.5 - 0.17 / (flat / (posts + 1))) continue;
    const at = a.clone().addScaledVector(along, share);
    add(parent, RAIL.turned(), mats.marble, at.x, at.y + 0.06, at.z);
  }
}

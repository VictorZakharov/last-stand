// The village's ground: a disk lying flat, `radius` m round the middle, with rectangular holes cut in it where
// something goes down under the ground (the ruins' sunken stair, world/places/ruins.ts, built in its hole). Its uvs
// are the plain disk's (`shapes.circle`'s, laid flat: a share of the disk across x and -z), so its maps lie as they did.
import type { Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

/** a hole: x0, z0, x1, z1 (m, x0 < x1, z0 < z1) */
export type GroundHole = readonly [number, number, number, number];

/** The ground's disk, `segments` round its rim, with `holes` and whatever `outlines` (x, z) enclose cut
 *  out of it, lying flat (its normals up). */
export function groundDisk(radius: number, segments: number, holes: readonly GroundHole[],
  outlines: readonly (readonly (readonly [number, number])[])[] = []): Geometry {
  const rim = new shapes.Outline();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    if (i === 0) rim.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    else rim.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  // (in the outline's plane y is the world's -z, as the disk is laid flat by a turn about x)
  for (const [x0, z0, x1, z1] of holes) {
    const hole = new shapes.Path();
    hole.moveTo(x0, -z0);
    hole.lineTo(x0, -z1);
    hole.lineTo(x1, -z1);
    hole.lineTo(x1, -z0);
    hole.lineTo(x0, -z0);
    rim.holes.push(hole);
  }
  for (const outline of outlines) {
    const hole = new shapes.Path();
    outline.forEach(([x, z], k) => (k ? hole.lineTo(x, -z) : hole.moveTo(x, -z)));
    hole.closePath();
    rim.holes.push(hole);
  }
  const g = shapes.flat(rim);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (radius * 2) + 0.5, p.getY(i) / (radius * 2) + 0.5);
  return g.rotateX(-Math.PI / 2);
}

// Shared by the farm and cottage wardrobes, including cap crowns and hat bands.
import { Vec2, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, mulberry } from '../../util';

/** A sleeve's piece on a joint (hanging along -y): a lathe through `profile` ([radius, y], bottom to top), with soft
 *  folds round it. */
export function sleeve(profile: [number, number][], folds: number, seed: number): Geometry {
  const ph = mulberry(seed)() * 6;
  const g = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const f = 1 + folds * Math.sin(a * 5 + ph + y * 11) * clamp(-y / 0.2, 0.3, 1);
    p.setXYZ(i, x * f, y, z * f);
  }
  g.computeVertexNormals();
  return g;
}

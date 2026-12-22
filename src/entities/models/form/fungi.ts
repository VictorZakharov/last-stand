// Bracket fungi, on whatever they grow from (the Sporecaller's mantle, the Barkhide Hulk's flank).
import { mergeGeometries, Vec3, type Geometry } from '../../../engine/api/index.ts';
import { lathe, taperTube } from '../shapes';
import type { Tone } from './bodyForm';
import { tinted } from './pieces';
import { mixed } from './robes';

const GILL: Tone = [0.62, 0.48, 0.31];
const SHELF: Tone = [0.32, 0.13, 0.05];
const SHELF_EDGE: Tone = [0.68, 0.44, 0.23];

/** `geometry` with each vertex's tone by where it is. */
export function toned(geometry: Geometry, tone: (at: Vec3) => Tone): Geometry {
  tinted(geometry, 1);
  const { position, color } = geometry.attributes;
  const at = new Vec3();
  for (let i = 0; i < position.count; i++) color.setXYZ(i, ...tone(at.fromBufferAttribute(position, i)));
  return geometry;
}

/** A bracket fungus of radius `r`: a low cap banded brown and tan, pale underneath, on a short stalk. */
export function shelf(r: number): Geometry {
  const cap = lathe([[0.16 * r, 0.02 * r], [0.7 * r, 0.05 * r], [0.97 * r, 0.1 * r], [r, 0.17 * r], [0.86 * r, 0.28 * r], [0.55 * r, 0.4 * r], [0.001, 0.47 * r]], 11);
  toned(cap, ({ x, y, z }) => {
    const out = Math.hypot(x, z) / r;
    if (y < 0.12 * r) return GILL;
    const ring = 0.5 + 0.5 * Math.sin(out * 21);
    return out > 0.9 ? SHELF_EDGE : mixed(mixed(SHELF, [0.1, 0.035, 0.015], ring * 0.8), SHELF_EDGE, out * out * 0.3);
  });
  const stalk = tinted(taperTube([new Vec3(0, -0.45 * r, 0), new Vec3(0, 0.08 * r, 0)], (t) => r * (0.2 + 0.1 * t), 2, 6), GILL);
  return mergeGeometries([cap, stalk].map((part) => (part.index ? part.toNonIndexed() : part)))!;
}

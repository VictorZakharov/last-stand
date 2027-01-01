// A reusable, unit-height evergreen for distant ground. Each radial spray has
// a folded ridge and a hanging tip. No cutout cards or per-tree materials.
import { Attribute, Geometry } from '../engine/api/index.ts';
import { mulberry, TAU } from '../util';

const cache = new Map<number, Geometry>();
export function conifer(seed: number): Geometry {
  const id = Math.floor(seed) % 6, kept = cache.get(id);
  if (kept) return kept;
  const rng = mulberry(861 + id), p: number[] = [];
  const point = (a: number, r: number, h: number) => [Math.sin(a) * r, h, Math.cos(a) * r];
  for (let j = 0; j < 6; j++) {
    const a = TAU * j / 6;
    p.push(...point(a, 0.021, 0), ...point(a + TAU / 6, 0.021, 0), 0, 0.96, 0);
  }
  const trunk = 0.13 + 0.09 * rng(), width = 0.18 + 0.06 * rng();
  for (let k = 0; k < 8; k++) {
    const u = k / 8, y = trunk + (1 - trunk) * u, angle = 2.4 * k + rng();
    const spokes = 7 - Math.floor(3 * u);
    for (let j = 0; j < spokes; j++) {
      const a = angle + TAU * j / spokes, r = width * (1 - u) ** 0.77 * (0.77 + 0.37 * rng());
      const tip = point(a, r, y - r * (0.14 + rng() * 0.28));
      const ridge = point(a, r * 0.46, y + 0.054);
      const top = [0, Math.min(1, y + (1 - u) * 0.13 + 0.097), 0];
      for (const sign of [-1, 1]) {
        const wing = point(a + sign * 4.1 / spokes, r * 0.76, y - r * 0.12);
        const side = [0, y - 0.015, 0];
        const one = sign > 0 ? wing : ridge, two = sign > 0 ? ridge : wing;
        p.push(...tip, ...one, ...two, ...two, ...one, ...top,
          ...tip, ...(sign > 0 ? side : wing), ...(sign > 0 ? wing : side));
      }
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(Float32Array.from(p), 3));
  geo.computeVertexNormals();
  cache.set(id, geo);
  return geo;
}

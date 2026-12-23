// Small bodies carved through rings of their own, in mm: Hollis's glass swan (chessGlass.ts), Pip's plumage
// (finchPlumage.ts).
import { floats, Geometry } from '../engine/api/index.ts';

type Section = [x: number, y: number, z: number, radiusX: number, radiusZ: number, angle?: number];

/** A body lofted through `rows` of rings, `sides` round each, tilted `tilt` or each its own angle. The rings share
 *  their seam, and the grain is projected across the blank, so one cut runs on into the next. */
export function carving(rows: Section[], sides: number, tilt = 0): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (const [x, y, z, w, d, angle = tilt] of rows) {
    const first = pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides, r = d * Math.cos(a);
      const px = x + w * Math.sin(a), py = y - r * Math.sin(angle), pz = z + r * Math.cos(angle);
      pos.push(px / 1000, py / 1000, pz / 1000);
      uv.push((px + pz * 0.65) / 70, py / 70);
      if (first) {
        const p = first + i, q = first + (i + 1) % sides;
        index.push(p - sides, q - sides, p, q - sides, q, p);
      }
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

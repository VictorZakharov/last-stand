// Shared surfaces of the Wardens, in statue coordinates (+z toward the island, y from 0 to 34).
import { floats, Geometry } from '../../engine/api/index.ts';

/** A fold's shade travels with its crest and valley, even when the whole piece is turned. */
export type Point = [x: number, y: number, z: number, shade?: number];

/** Joined rows. The columns run right, the rows up, seen from outside (reverse on the mirrored half).
 *  Keep the grid indexed through weathering and the final merge. Separate grids give a cut a hard edge. */
export function panel(rows: Point[][], reverse = false, cap = false): Geometry {
  const pos: number[] = [], colour: number[] = [], uv: number[] = [], index: number[] = [];
  const width = rows[0].length;
  for (const [j, row] of rows.entries()) {
    for (const [i, [x, y, z, shade = 1]] of row.entries()) {
      pos.push(x, y, z);
      colour.push(shade, shade, shade);
      uv.push(i / (width - 1), j / (rows.length - 1));
      if (i && j) {
        const d = j * width + i, a = d - width - 1;
        const b = reverse ? d - 1 : a + 1, c = reverse ? a + 1 : d - 1;
        index.push(a, b, c, c, b, d);
      }
    }
  }
  if (cap) {
    const start = (rows.length - 1) * width;
    for (let i = 1; i < width - 2; i++) index.push(start, start + i, start + i + 1);
  }
  const g = new Geometry().setIndex(index);
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}

/** A cut diamond set into a raised border, repeated on the mantle and cuffs. */
export function diamond(x: number, y: number, z: number, r: number): Geometry {
  const rim = [[1, -0.32, 0.45], [1, 0, 0.7], [0.87, 0.14, 1.8], [0.67, 0.14, 1.35],
    [0.59, 0.04, 0.2], [0.52, 0.12, 1.2], [0.04, 0.49, 1.6]];
  const corners = [[0, 1], [-1, 0], [0, -1], [1, 0], [0, 1]];
  const cut = panel(rim.map(([scale, out, shade]) => corners.map(([u, v]): Point =>
    [x + r * u * scale, y + r * v * scale * 1.28, z + r * out, shade])), false, true).toNonIndexed();
  cut.computeVertexNormals();
  return cut;
}

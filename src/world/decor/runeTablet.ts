// The Rune Tablet (data/decor.ts; an artifact): a slab of slate from the crypt's deepest wall, its top broken off
// slantwise, cut with a column of runes still faintly lit from within, stood upright in two iron brackets on a walnut
// base.
import { Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the base's height; the tablet's width, thickness and height at its tallest corner (m) */
const BASE = 0.022;
const TABLET = { wide: 0.15, thick: 0.026, high: 0.25 };
/** each rune's strokes in its own cell (x across, y up, -1 to 1), three to a row, four rows */
const RUNES: readonly (readonly [number, number, number, number][])[] = [
  [[0, -1, 0, 1], [0, 0.4, 0.7, 1], [0, 0, 0.7, 0.4]],
  [[-0.6, -1, -0.6, 1], [0.6, -1, 0.6, 1], [-0.6, 0.6, 0.6, -0.2]],
  [[-0.7, 1, 0.7, -1], [0.7, 1, -0.7, -1]],
  [[0, -1, 0, 1], [-0.7, 0.5, 0, 1], [0.7, 0.5, 0, 1]],
  [[-0.6, -1, -0.6, 1], [-0.6, 1, 0.6, 0.2], [0.6, 0.2, -0.6, -0.4]],
  [[0, -1, 0, 1], [-0.7, -0.4, 0.7, 0.4]],
  [[-0.7, -1, 0, 1], [0, 1, 0.7, -1], [-0.4, -0.2, 0.4, -0.2]],
  [[-0.6, 1, 0.6, 1], [0, 1, 0, -1], [-0.6, -1, 0.6, -1]],
  [[-0.6, -1, -0.6, 1], [-0.6, 0, 0.6, 1], [-0.6, 0, 0.6, -1]],
  [[0, -1, 0, 1], [0, -0.2, 0.7, -0.8]],
];

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const { wide, thick, high } = TABLET;
  // (the base, and the slot it stands in)
  slab(g, 0.2, BASE, 0.09, [0, 0, 0], F.walnut);
  slab(g, wide + 0.008, 0.003, thick + 0.008, [0, BASE, 0], F.ebony);
  // (the tablet: its outline in the face, broken across its top in a ragged slant, chipped at its sides)
  const w = wide / 2;
  const outline = [
    new Vec2(-w, 0), new Vec2(w, 0), new Vec2(w, high * 0.62), new Vec2(w - 0.004, high * 0.66),
    new Vec2(w * 0.55, high * 0.74), new Vec2(w * 0.4, high * 0.71), new Vec2(w * 0.05, high * 0.84),
    new Vec2(-w * 0.2, high * 0.82), new Vec2(-w * 0.45, high * 0.95), new Vec2(-w * 0.62, high * 0.93),
    new Vec2(-w + 0.004, high), new Vec2(-w, high * 0.97), new Vec2(-w - 0.002, high * 0.4), new Vec2(-w, high * 0.36),
  ];
  const face = shapes.extrude(new shapes.Outline(outline), { depth: thick, bevelEnabled: false });
  part(g, face, F.slate, [0, BASE + 0.003, -thick / 2]);
  // (the runes: glowing strokes standing a hair proud of its face, in three columns, the top rows as far as the break leaves)
  const front = thick / 2 + 0.0008;
  const cell = 0.03;
  RUNES.forEach((strokes, k) => {
    const col = k % 3, row = Math.floor(k / 3);
    const cx = (col - 1) * cell * 1.45;
    const cy = BASE + 0.03 + row * cell * 1.55 + cell / 2;
    for (const [x0, y0, x1, y1] of strokes) {
      const ax = cx + x0 * cell * 0.4, ay = cy + y0 * cell * 0.4;
      const bx = cx + x1 * cell * 0.4, by = cy + y1 * cell * 0.4;
      const long = Math.hypot(bx - ax, by - ay);
      part(g, shapes.box(long + 0.0022, 0.0022, 0.0012), F.rune, [(ax + bx) / 2, (ay + by) / 2, front],
        [0, 0, Math.atan2(by - ay, bx - ax)]);
    }
  });
  // (a border cut round the runes: a thin line of iron inlay, under the break)
  for (const y of [BASE + 0.014, BASE + 0.03 + 4 * cell * 1.55 - 0.006]) {
    part(g, shapes.box(wide - 0.024, 0.002, 0.001), F.pewter, [0, y, front]);
  }
  // (the brackets: an iron strap up each side, bent round the tablet's edge, riveted)
  for (const side of [-1, 1]) {
    const x = side * (w + 0.003);
    part(g, shapes.box(0.004, 0.07, thick + 0.01), F.steel, [x, BASE + 0.035, 0]);
    for (const z of [-1, 1]) {
      part(g, shapes.box(0.012, 0.07, 0.003), F.steel, [x - side * 0.004, BASE + 0.035, z * (thick / 2 + 0.0015)]);
      part(g, shapes.sphere(0.0024, 8, 6), F.steel, [x - side * 0.006, BASE + 0.05, z * (thick / 2 + 0.003)]);
    }
    part(g, shapes.box(0.022, 0.004, thick + 0.01), F.steel, [x + side * 0.009, BASE + 0.002, 0]);
  }
}

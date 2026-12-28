// The keep's windows from outside, a kind for each storey and one over its door: a pair of lights under one head, a great one
// of three with a rose, square ones with a mullion, small barred ones low down. One lancet everywhere, seven across and three
// up, read as a stamp (from the owner: "need to make facade more interesting and less repetitive").
import { floats, type Geometry, type LitMaterial, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { glaze } from './glazing';
import { board, fine, framed, SECTIONS, trim } from './joinery';
import type { CastleMats } from './mats';
import { archLine, moulded, windowCase, type Profile } from './stonework';
import { opening, put, TEXEL } from './wallwork';

/** a light's own moulding within a larger window's head */
const LIGHT_MOULD: Profile = [[-0.012, 0], [-0.012, 0.045], [0.02, 0.06], [0.055, 0.045], [0.06, 0]];
/** how far off the wall a traceried window's plate is, and its glass over that (m) */
const PLATE = 0.022;
const ON_PLATE = 0.006;

/** The part of the glass's sheet a flat piece shows, its own middle at that part's: `u` and `v` of cell `cell`, half of each. */
function glazedBy(shape: Geometry, cell: number, u: number, v: number, wide: number, high: number, halfWide: number, halfHigh: number): Geometry {
  const { position } = shape.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = ((cell % 3) + u + (position.getX(i) / halfWide) * wide) / 3;
    uv[i * 2 + 1] = (2 - Math.floor(cell / 3) + v + (position.getY(i) / halfHigh) * high) / 3;
  }
  shape.setAttribute('uv', floats(uv, 2));
  return shape;
}

/** A pane of plain quarries `wide` by `high`: the glass over an emblem's own round. */
const quarries = (wide: number, high: number, cell: number): Geometry => glazedBy(shapes.plane(wide, high), cell, 0.5, 0.86, 0.33, 0.13, wide / 2, high / 2);

/** One round-headed light of a larger window, its emblem in it. */
function light(node: Node, mats: CastleMats, x: number, half: number, high: number, glass: LitMaterial, emblem: number): void {
  const one = framed(node, x, 0, PLATE);
  fine(put(one, glaze(opening(half, high), emblem, 0, half, high, false), glass, 0, 0, ON_PLATE));
  fine(put(one, moulded(archLine(half, high), LIGHT_MOULD, 12), mats.trim, 0, 0, 0));
  for (const side of [-1, 1]) fine(board(one, 0.05, high, 0.05, side * (half + 0.02), 0, 0.025, mats.trim, { ease: 0.01, texel: TEXEL }));
  for (const share of [0.2, 0.72]) fine(put(one, shapes.box(half * 2, 0.018, 0.018), mats.iron, 0, share * (high + half), 0.02));
}

/** A round of glass in a window's head: an emblem's own medallion, in a ring of stone. */
function roundel(node: Node, mats: CastleMats, x: number, y: number, r: number, glass: LitMaterial, emblem: number): void {
  const one = framed(node, x, y, PLATE);
  fine(put(one, glazedBy(shapes.circle(r, 24), emblem, 0.5, 0.465, 0.34, 0.17, r, r), glass, 0, 0, ON_PLATE));
  fine(put(one, shapes.torus(r + 0.025, 0.04, 6, 28), mats.trim, 0, 0, 0.012));
}

/** Two lights and a round under one head, `half` wide each side of x and `high` to its spring from its sill at y. */
export function twinWindow(wall: Node, mats: CastleMats, x: number, y: number, half: number, high: number, glass: LitMaterial, emblems: readonly number[]): void {
  windowCase(wall, mats, x, y, half, high);
  const node = framed(wall, x, y, 0);
  fine(put(node, opening(half, high), mats.trim, 0, 0, PLATE));
  const each = half / 2 - 0.075;
  for (const side of [-1, 1]) light(node, mats, side * (half / 2), each, high - each * 0.35, glass, emblems[side > 0 ? 1 : 0]);
  roundel(node, mats, 0, high + half * 0.52, half * 0.27, glass, emblems[2]);
}

/** The great window over the door: three lights, and a rose of eight petals in its head. */
export function greatWindow(wall: Node, mats: CastleMats, y: number, glass: LitMaterial): void {
  const [half, high] = [1.55, 2.15];
  windowCase(wall, mats, 0, y, half, high);
  const node = framed(wall, 0, y, 0);
  fine(put(node, opening(half, high), mats.trim, 0, 0, PLATE));
  for (const [x, up, emblem] of [[-1, 1.72, 3], [0, 1.4, 0], [1, 1.72, 6]] as const) light(node, mats, x, 0.42, up, glass, emblem);
  const rose = high + 0.63;
  roundel(node, mats, 0, rose, 0.36, glass, 8);
  for (let k = 0; k < 8; k++) {
    const angle = (TAU * k) / 8;
    const petal = framed(node, Math.sin(angle) * 0.575, rose + Math.cos(angle) * 0.575, PLATE);
    fine(put(petal, glazedBy(shapes.circle(0.15, 14), k % 2 ? 5 : 1, 0.5, 0.86, 0.2, 0.08, 0.15, 0.15), glass, 0, 0, ON_PLATE));
    fine(put(petal, shapes.torus(0.165, 0.03, 5, 16), mats.trim, 0, 0, 0.01));
  }
  fine(put(node, shapes.torus(0.79, 0.045, 6, 40), mats.trim, 0, rose, PLATE + 0.012));
  for (const side of [-1, 1]) roundel(node, mats, side * 1.04, high + 0.42, 0.17, glass, side > 0 ? 5 : 1);
}

/** A square-headed window of `lights` lights between stone mullions, a transom across them, a label over it returned down
 *  its sides. */
export function mullioned(wall: Node, mats: CastleMats, x: number, y: number, lights: number, glass: LitMaterial, cell = 6): void {
  const [each, mullion, high] = [0.44, 0.11, 1.42];
  const wide = lights * each + (lights - 1) * mullion;
  const node = framed(wall, x, y, 0);
  for (let k = 0; k < lights; k++) {
    const at = (k - (lights - 1) / 2) * (each + mullion);
    for (const row of [0, 1]) fine(put(node, quarries(each, high / 2, cell), glass, at, (row + 0.5) * (high / 2), 0.02));
    if (k) board(node, mullion, high, 0.1, at - (each + mullion) / 2, 0, 0.05, mats.trim, { ease: 0.03, texel: TEXEL }).castShadow = false;
  }
  board(node, wide, 0.08, 0.084, 0, high / 2 - 0.04, 0.042, mats.trim, { ease: 0.025, texel: TEXEL }).castShadow = false;
  for (const side of [-1, 1]) {
    board(node, 0.17, high + 0.17, 0.13, side * (wide / 2 + 0.085), 0, 0.065, mats.trim, { ease: 0.03, texel: TEXEL });
    board(node, 0.09, 0.42, 0.2, side * (wide / 2 + 0.22), high - 0.22, 0.1, mats.trim, { ease: 0.025, texel: TEXEL });
  }
  board(node, wide, 0.17, 0.132, 0, high, 0.066, mats.trim, { ease: 0.03, texel: TEXEL });
  board(node, wide + 0.53, 0.11, 0.24, 0, high + 0.2, 0.12, mats.trim, { ease: 0.035, texel: TEXEL });
  trim(node, SECTIONS.rail, wide + 0.36, 0.14, 0.05, 0.12, 0, -0.12, 0, mats.trim);
}

/** A small barred light low in the wall, deep in its splay under a heavy lintel. */
export function barred(wall: Node, mats: CastleMats, x: number, y: number): void {
  const [half, high] = [0.36, 0.8];
  const node = framed(wall, x, y, 0);
  fine(board(node, half * 2, high, 0.012, 0, 0, 0.006, mats.dark, { ease: 0 }));
  for (let k = 0; k < 3; k++) fine(put(node, shapes.cylinder(0.017, 0.017, high, 6), mats.iron, (k - 1) * 0.2, high / 2, 0.075));
  for (const up of [0.27, 0.55]) fine(board(node, half * 2, 0.03, 0.012, 0, up, 0.075, mats.iron, { ease: 0 }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const long = k % 2 ? 0.34 : 0.24;
      fine(board(node, long, high / 3 - 0.008, 0.15, side * (half + long / 2), k * (high / 3), 0.055, mats.trim, { ease: 0.012, texel: TEXEL }));
    }
  }
  board(node, half * 2 + 0.7, 0.26, 0.2, 0, high, 0.08, mats.trim, { ease: 0.025, texel: TEXEL });
  board(node, half * 2 + 0.5, 0.14, 0.22, 0, -0.14, 0.09, mats.trim, { ease: 0.03, texel: TEXEL });
}

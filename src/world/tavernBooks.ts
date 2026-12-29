// The Ember & Oak's books: each its boards round a block of pages, a rounded spine with raised bands, gilt lines and a
// title's label, a ribbon in some, no two of one size. A row's books stand by their own breadths, and one leaning rests
// its head on the last. From Kenneth's list of 24 Dec 2026: "books going through eachother. fix. I want more detailed models".
import { type Geometry, Node } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import { blend, cord, mottle, paintsOf, shade, skin, stand, tone } from './tavernSculpt';

export const DYES = ['#6e2418', '#28483a', '#2b3c60', '#7a5826', '#4c2648', '#56331f', '#23464a', '#7e3a20'];

/** how thick a board is, how far it stands past the pages, how round a spine bows (its share of the book's breadth) */
const BOARD = 0.0032, SQUARE = 0.004, BOW = 0.3;
/** each skin here runs up and then to the right, so it's turned to face out */
const OUT = { flipped: true };
/** a closed prism of `rings` ([x, y, z] by corner) is a skin of hard edges: a box's six faces, coloured by `colour` */
function slab(w: number, h: number, d: number, colour: (across: number, up: number, face: number) => readonly [number, number, number], nu = 1, nv = 1): Geometry[] {
  const [a, b, c] = [w / 2, h / 2, d / 2];
  const faces: [(u: number, v: number) => readonly [number, number, number], number, number][] = [
    [(u, v) => [a, -b + u * h, c - v * d], nu, nv], [(u, v) => [-a, -b + u * h, -c + v * d], nu, nv],
    [(u, v) => [-a + v * w, -b + u * h, c], nu, 1], [(u, v) => [a - v * w, -b + u * h, -c], nu, 1],
    [(u, v) => [-a + v * w, b, c - u * d], 1, nv], [(u, v) => [-a + v * w, -b, -c + u * d], 1, nv],
  ];
  return faces.map(([at, n, m], face) => skin(n, m, at, (u, v) => colour(v, u, face), OUT));
}

/** A book stood up in a node of its own, its spine toward +z, its foot at y 0, `w` thick, `h` high, `d` deep. */
export function book(g: Node, M: Mats, w: number, h: number, d: number, dye: string, seed: number): Node {
  const { satin, matt } = paintsOf(M), one = new Node(), hide = tone(dye), gilt = tone('#c9a052'), rng = mulberry(seed);
  g.add(one);
  const worn = (u: number, v: number): readonly [number, number, number] => {
    const edge = Math.min(u, 1 - u, v, 1 - v);
    return shade(blend(hide, tone('#b08a5c'), edge < 0.02 ? 0.05 : 0), 0.9 + 0.12 * mottle(u * 13 + seed, v * 11, seed));
  };
  for (const s of [-1, 1]) for (const face of slab(BOARD, h, d, worn, 3, 3)) stand(one, face, satin, s * (w - BOARD) / 2, h / 2, 0);
  // (the pages: laid sheets, their edges lined, hollow toward the fore-edge)
  const inner = w - BOARD * 2, sheets = (across: number, up: number, face: number) => shade(tone('#dccfae'), face === 4 || face === 5 || face === 3 ? 0.78 + 0.2 * Math.abs(Math.sin(across * inner * 2600)) : 0.8 + up * 0.1);
  const lines = Math.max(6, Math.round(inner / 0.0024));
  one.add(new Node());
  const block = [...slab(inner, h - SQUARE * 2, d - SQUARE - 0.003, sheets).slice(0, 2),
    skin(1, lines, (u, v) => [inner / 2 - v * inner, -h / 2 + SQUARE + u * (h - SQUARE * 2), -d / 2 + SQUARE + 0.0035 * Math.sin(v * Math.PI)], (_, v) => shade(tone('#dccfae'), Math.round(v * lines) % 2 ? 0.7 : 1), OUT),
    skin(1, lines, (u, v) => [-inner / 2 + v * inner, h / 2 - SQUARE, d / 2 - 0.003 - u * (d - SQUARE - 0.003)], (_, v) => shade(tone('#dccfae'), Math.round(v * lines) % 2 ? 0.7 : 1), OUT)];
  for (const face of block) stand(one, face, matt, 0, h / 2, 0);
  // (the spine: bowed, its bands raised, gilt either side of each, its label between two of them)
  const bands = h > 0.2 ? [0.12, 0.3, 0.5, 0.7, 0.88] : [0.14, 0.38, 0.62, 0.86], bow = w * BOW + 0.002, rows = 56, label = tone(rng() > 0.5 ? '#7a1f18' : '#1f2420');
  const near = (u: number): number => Math.min(...bands.map((b) => Math.abs(u - b))) * h;
  stand(one, skin(rows, 6, (u, v) => {
    const a = (v - 0.5) * Math.PI, raised = 0.0019 * Math.max(0, 1 - near(u) / 0.0034), capped = 1 - 0.25 * Math.max(0, 1 - Math.min(u, 1 - u) * h / 0.003);
    return [Math.sin(a) * (w / 2 + raised * 0.5), u * h, d / 2 - 0.0005 + Math.cos(a) * (bow + raised) * capped];
  }, (u, v) => {
    const s = Math.abs(v - 0.5) * 2, line = near(u), [low, up] = [bands[bands.length - 2] + 0.03, bands[bands.length - 1] - 0.03];
    if (line > 0.0044 && line < 0.0066) return shade(gilt, 0.95);
    if (u > low && u < up && s < 0.86) {
      const row = ((u - low) / (up - low)) * 4;
      if (row < 0.35 || row > 3.65) return gilt;
      // (its title two lines of gilt, the second shorter)
      return Math.abs(row - 1.5) < 0.24 && s < 0.4 || Math.abs(row - 2.5) < 0.24 && s < 0.7 ? gilt : label;
    }
    if (Math.abs(u - (bands[1] + bands[2]) / 2) * h < 0.004 && s < 0.2) return gilt;
    return shade(blend(hide, tone('#b08a5c'), line < 0.002 ? 0.3 : 0), (0.7 + 0.32 * Math.cos((v - 0.5) * 2.6)) * (0.94 + 0.1 * mottle(u * 40, v * 9, seed)));
  }, OUT), satin);
  if (rng() > 0.55) stand(one, cord([[w * 0.1, h - 0.006, d * 0.3], [w * 0.12, h * 0.5, -d / 2 + 0.004], [w * 0.12, -0.012, -d / 2 - 0.002], [w * 0.2, -0.018, -d / 2 - 0.008]], 0.0014, tone('#9c2f26'), 4), matt, 0, h * 0.02, 0, false);
  return one;
}

/** A book's own size, by `rng`: its thickness, height and depth (m). */
const sizeOf = (rng: () => number): [number, number, number] => [0.02 + rng() * 0.024, 0.165 + rng() * 0.07, 0.115 + rng() * 0.025];

/** Books lying one on another at (x, y, z), each turned a little, the broadest lowest. */
export function bookPile(g: Node, M: Mats, x: number, y: number, z: number, colours: readonly string[], seed: number): void {
  const rng = mulberry(seed), sizes = colours.map(() => sizeOf(rng)).sort((a, b) => b[1] * b[2] - a[1] * a[2]);
  let up = y;
  colours.forEach((colour, k) => {
    const [w, h, d] = sizes[k], lying = new Node();
    lying.position.set(x, up + w / 2, z);
    lying.rotation.y = (rng() - 0.5) * 0.8 + (k % 2 ? 0.25 : 0);
    g.add(lying);
    const one = book(lying, M, w, h * 0.92, d, colour, seed + k * 7);
    one.rotation.z = Math.PI / 2;
    one.position.x = (h * 0.92) / 2;
    up += w + 0.0006;
  });
}

/** Books stood in a row on a shelf at y from x `from` to at most `to`, the last leaning back on them. */
export function bookRow(g: Node, M: Mats, from: number, to: number, y: number, z: number, seed: number): void {
  const rng = mulberry(seed), gap = 0.0012;
  let x = from, last = 0, before = -1;
  for (let k = 0; ; k++) {
    const [w, h, d] = sizeOf(rng), dye = DYES[Math.floor(rng() * DYES.length)], dyeAgain = DYES.indexOf(dye) === before;
    if (x + w + 0.075 > to && k > 1) {
      // (the last one leans: its foot out along the shelf, its upper edge against the one before it)
      const lean = 0.2, foot = x + Math.min(last * Math.tan(lean), h * Math.sin(lean));
      if (foot + w * Math.cos(lean) <= to + 0.02) {
        const one = book(g, M, w, h, d, dye, seed + k * 11);
        // (turned about its lower inner corner, which stays on the shelf)
        one.rotation.z = lean;
        one.position.set(foot + (w / 2) * Math.cos(lean), y + (w / 2) * Math.sin(lean), z);
      }
      return;
    }
    if (x + w > to) return;
    // (never two of a colour side by side)
    book(g, M, w, h, d, dyeAgain ? DYES[(before + 3) % DYES.length] : dye, seed + k * 11).position.set(x + w / 2, y, z);
    x += w + gap;
    last = h;
    before = dyeAgain ? (before + 3) % DYES.length : DYES.indexOf(dye);
  }
}

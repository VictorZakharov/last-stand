// The keep's books: shut, piled, and open at a page.
import { Node, Vec3, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { Laid } from './eased';
import { board, fine, framed, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { PAINTED, PAPER_SHEET } from './papers';
import { patchIn } from './sheet';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A shut book lying at y, its spine to -x: two boards, a rounded spine with raised bands and its pages between. */
function shutBook(node: Node, mats: CastleMats, wide: number, thick: number, deep: number, y: number, turn: number, x: number, z: number, cover: Paint): void {
  const book = framed(node, x, y, z, turn);
  for (const up of [0, thick - 0.006]) board(book, wide, 0.006, deep, 0, up, 0, cover, { ease: 0.002 });
  fine(board(book, wide - 0.014, thick - 0.012, deep - 0.016, 0.001, 0.006, 0, mats.page));
  const spine = fine(add(book, shapes.cylinder(thick / 2, thick / 2, deep, 7, 1, false, Math.PI, Math.PI).rotateX(Math.PI / 2), cover, -wide / 2, thick / 2, 0));
  spine.scale.x = 0.62;
  for (const along of [-0.3, 0, 0.3]) {
    const band = fine(add(book, shapes.torus(thick / 2 + 0.001, 0.0028, 4, 6, Math.PI).rotateZ(Math.PI / 2), mats.gold, -wide / 2, thick / 2, along * deep));
    band.scale.x = 0.62;
  }
  fine(board(book, wide * 0.5, 0.0012, 0.006, 0.01, thick, deep * 0.28, mats.gold, { ease: 0 }));
  fine(board(book, wide * 0.5, 0.0012, 0.006, 0.01, thick, -deep * 0.28, mats.gold, { ease: 0 }));
}

/** A loose leaf lifted from the gutter. Each face samples its half of the illuminator's spread. */
export function turningLeaf(parent: Node, mats: CastleMats, wide: number, deep: number, fromRight = false): Node {
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, fromRight ? PAINTED.ledger : PAINTED.pages);
  const laid = new Laid();
  for (const side of [1, -1]) {
    let edge: number[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, bow = Math.sin(Math.PI * t) * 0.012;
      const normal = V(-side * Math.cos(Math.PI * t) * 0.038 / wide, side, 0).normalize();
      const u = (u0 + u1 + (fromRight ? -side : side) * t * (u1 - u0)) / 2;
      const line = [laid.corner(V(t * wide, bow, deep / 2), normal, u, v1),
        laid.corner(V(t * wide, bow, -deep / 2), normal, u, v0)];
      if (edge.length) laid.quad(edge[0], edge[1], line[1], line[0], V(0, side, 0));
      edge = line;
    }
  }
  const leaf = add(parent, laid.geometry(), mats.painted);
  leaf.name = 'turning leaf';
  return leaf;
}

/** A pile of books lying one on another, each turned a little. */
export function bookPile(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, seed: number): void {
  const rng = mulberry(seed);
  let up = y;
  for (let k = 0; k < count; k++) {
    const thick = 0.032 + rng() * 0.036;
    const size = 1 - k * 0.025 + rng() * 0.1;
    const cover = [mats.crimson, mats.velvet, mats.leather, mats.leather, mats.leaf][Math.floor(rng() * 5)];
    shutBook(node, mats, 0.19 * size, thick, 0.26 * size, up, (rng() - 0.5) * 0.9, x + (rng() - 0.5) * 0.02, z + (rng() - 0.5) * 0.02, cover);
    up += thick;
  }
}

/** Height of an open page at a fraction of its width out from the gutter. */
export const swell = (share: number): number => 0.007 + 0.03 * Math.sin(Math.min(1, share * 1.35) * Math.PI * 0.72) * (1 - share * 0.55);

/** An open book lying at y (read from +z), `wide` across both its pages, a ribbon between them. */
export function openBook(node: Node, mats: CastleMats, wide: number, deep: number, x: number, y: number, z: number, turn = 0,
  leaves: 'pages' | 'letter' | 'ledger' = 'pages'): Mesh {
  const book = framed(node, x, y, z, turn);
  board(book, wide + 0.02, 0.006, deep + 0.016, 0, 0, 0, mats.leather, { ease: 0.002 });
  const { u0, v0, u1, v1 } = patchIn(PAPER_SHEET, PAINTED[leaves]);
  const steps = 7;
  const [pages, edges] = [new Laid(), new Laid()];
  for (const side of [-1, 1]) {
    let before: number[] = [];
    let rimmed: number[][] = [];
    for (let k = 0; k <= steps; k++) {
      const share = k / steps;
      const [px, py] = [side * share * (wide / 2), swell(share)];
      const lean = V(side * (swell(share - 0.05) - swell(share + 0.05)) * 4, 1, 0).normalize();
      // (a spread is painted across both its leaves, a written leaf on each)
      const u = leaves !== 'letter' ? (u0 + u1) / 2 + side * share * ((u1 - u0) / 2) : side < 0 ? u1 - share * (u1 - u0) : u0 + share * (u1 - u0);
      const line = [pages.corner(V(px, py, -deep / 2), lean, u, v1), pages.corner(V(px, py, deep / 2), lean, u, v0)];
      if (before.length) pages.quad(before[0], before[1], line[1], line[0], V(0, 1, 0));
      before = line;
      const rim = [-1, 1].map((end) => {
        const way = V(0, 0, end);
        return [edges.corner(V(px, 0.005, (end * deep) / 2), way, 0, 0), edges.corner(V(px, py, (end * deep) / 2), way, 0, 0.02)];
      });
      if (rimmed.length) rim.forEach(([foot, head], end) => edges.quad(rimmed[end][0], foot, head, rimmed[end][1], V(0, 0, end ? 1 : -1)));
      rimmed = rim.map((line) => [...line]);
    }
    const far = side * (wide / 2), high = swell(1), way = V(side, 0, 0);
    edges.quad(edges.corner(V(far, 0.005, -deep / 2), way, 0, 0), edges.corner(V(far, 0.005, deep / 2), way, 0, 0), edges.corner(V(far, high, deep / 2), way, 0, 0),
      edges.corner(V(far, high, -deep / 2), way, 0, 0), way);
  }
  const spread = add(book, pages.geometry(), mats.painted);
  fine(add(book, edges.geometry(), mats.page));
  bent(book, [V(0.004, 0.012, -deep / 2 + 0.01), V(0.006, 0.013, 0), V(0.004, 0.012, deep / 2), V(0.012, -0.004, deep / 2 + 0.03),
    V(0.02, -0.03, deep / 2 + 0.034)], 0.003, mats.madder, 8, 4);
  return spread;
}

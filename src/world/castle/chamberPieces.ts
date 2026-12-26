// The Marshal's chamber's own furniture: her bed under its tester, the linen Nell folds, her letters nobody has opened,
// her washstand (keepRooms.ts and dressing.ts stand them), and the desk Perrin writes at in the muniment room.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { coverlet, pillow, ticking } from './bedding';
import { desk } from './casework';
import { curtain, valance } from './drapery';
import { newOutline, sawnOut } from './eased';
import { board, boss, crest, cushion, fine, framed, frieze, padded, relief, SECTIONS, stud, trim, turned } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { rest } from './rest';
import { bookPile, BOWL, candle, casket, chamberstick, FLASK, jug, openBook, rolls, sheetOf, vessel } from './wares';

const HALF_PI = Math.PI / 2;

/** The Marshal's bed, its head to -z: four carved posts, a tester with its valance, curtains drawn back, made up and turned down. */
export function greatBed(node: Node, mats: CastleMats): void {
  rest(node, { kind: 'bed', height: 0.7 });
  const [half, long] = [0.95, 1.15];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const [x, z] = [side * half, end * long];
      board(node, 0.125, 0.62, 0.125, x, 0.03, z, mats.timber, { ease: 0.012 });
      turned(node, 'bun', 0.075, 0.04, x, 0, z, mats.timber, 12);
      for (const [turn, dx, dz] of [[side * HALF_PI, side, 0], [end < 0 ? Math.PI : 0, 0, end]]) boss(node, mats, 'rosette', 0.05, x + dx * 0.0625, 0.55, z + dz * 0.0625, { turn });
      turned(node, 'leg', 0.075, 0.72, x, 0.65, z, mats.timber, 13);
      turned(node, 'post', 0.056, 1.05, x, 1.37, z, mats.timber, 12);
      for (const y of [1.365, 2.4]) fine(add(node, shapes.torus(0.06, 0.012, 5, 16).rotateX(HALF_PI), mats.gold, x, y, z));
      curtain(node, mats, mats.velvet, side * (half + 0.01), 0.36, end * (long - 0.17), 2.04, 0.115);
    }
    board(node, 0.05, 0.34, long * 2 - 0.1, side * (half - 0.01), 0.2, 0, mats.timber);
    frieze(node, mats, 'palmette', long * 2 - 0.4, 0.22, side * (half + 0.015), 0.37, 0, { turn: side * HALF_PI });
  }
  // --- its head: velvet under a row of lancets, the device on its crest; its foot carved ---
  board(node, 1.8, 1.36, 0.06, 0, 0.2, -long, mats.timber);
  padded(node, 1.5, 0.42, 0, 0.98, -long + 0.034, mats.velvet);
  for (let k = 0; k < 17; k++) for (const up of [-1, 1]) stud(node, (k - 8) * 0.092, 0.98 + up * 0.215, -long + 0.034, 0.008, mats.gold);
  frieze(node, mats, 'arcade', 1.66, 0.24, 0, 1.36, -long + 0.03);
  board(node, 1.76, 0.07, 0.09, 0, 1.52, -long + 0.01, mats.timber);
  crest(node, 1.7, 0.46, 0.06, 0, 1.58, -long, mats.timber);
  boss(node, mats, 'star', 0.13, 0, 1.86, -long + 0.03);
  board(node, 1.8, 0.5, 0.06, 0, 0.2, long, mats.timber);
  for (const turn of [0, Math.PI]) frieze(node, mats, 'arcade', 1.66, 0.25, 0, 0.5, long + (turn ? -0.03 : 0.03), { turn });
  crest(node, 1.7, 0.2, 0.06, 0, 0.69, long, mats.timber);
  // --- its tester: a cornice about a ceiling of blue with a gilt star, and the valance hung in it ---
  board(node, half * 2 + 0.1, 0.05, long * 2 + 0.1, 0, 2.44, 0, mats.timber);
  trim(node, SECTIONS.cornice, half * 2 + 0.1, long * 2 + 0.1, 0.09, 0.15, 0, 2.43, -long - 0.05, mats.timber, false);
  for (const end of [-1, 1]) {
    valance(node, mats, mats.blue, half * 2 + 0.12, 0.3, 0, 2.44, end * (long + 0.068), end < 0 ? Math.PI : 0);
    valance(node, mats, mats.blue, long * 2 + 0.12, 0.3, end * (half + 0.068), 2.44, 0, end * HALF_PI);
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) turned(node, 'finial', 0.06, 0.18, side * half, 2.56, end * long, mats.gold, 11);
  // --- made up ---
  ticking(node, mats, 1.78, 0.22, 2.18, 0.44, 0);
  coverlet(node, mats, mats.velvet, 1.8, 0.675, 1.52, 0.33, 0.17);
  for (const side of [-1, 1]) {
    pillow(node, mats, 0.78, 0.2, 0.46, side * 0.43, 0.76, -0.82);
    pillow(node, mats, 0.5, 0.15, 0.34, side * 0.38, 0.81, -0.56, mats.crimson);
  }
  for (let k = 0; k < 3; k++) board(node, 1.5 - k * 0.02, 0.028, 0.4 - k * 0.016, 0, 0.695 + k * 0.026, 0.86, k % 2 ? mats.madder : mats.blanket, { ease: 0.013 });
}

/** A folded sheet lying on y: its folds one over another, hemmed. */
export function folded(node: Node, mats: CastleMats, wide: number, deep: number, x: number, y: number, z: number, layers: number, hem: Parameters<typeof board>[7] = mats.canvas): void {
  // (its section: a layer to a fold, each pair joined round at the front, the free edges behind drawn a little unevenly)
  const thick = 0.0125, high = layers * thick;
  const section = newOutline();
  section.moveTo(deep / 2 - 0.02, 0);
  for (let k = 0; k < layers; k++) {
    const back = -deep / 2 + ((k * 7 + layers) % 5) * 0.0022;
    if (k === 0) section.lineTo(back, 0);
    section.lineTo(back - 0.0035, thick * (k + 0.5));
    section.lineTo(back, thick * (k + 1));
  }
  section.lineTo(deep / 2 - 0.02, high);
  const folds = Math.ceil(layers / 2);
  for (let k = folds - 1; k >= 0; k--) {
    const [low, top] = [(high * k) / folds, (high * (k + 1)) / folds];
    const out = deep / 2 + ((k * 5) % 3) * 0.002;
    section.quadraticCurveTo(out, top, out, (low + top) / 2);
    section.quadraticCurveTo(out, low, deep / 2 - 0.02, low);
  }
  const cloth = add(node, sawnOut(section, wide, 5, 0.004).rotateY(-HALF_PI), mats.canvas, x, y, z);
  cloth.name = 'folded linen';
  fine(board(node, wide * 0.985, 0.0025, 0.022, x, y + high + 0.0004, z + deep * 0.36, hem, { ease: 0 }));
}

/** What's on the linen table, its top at y, but the corner Nell folds: what's done in a pile, lavender on it, a smoothing iron. */
export function linenThings(node: Node, mats: CastleMats, y: number): void {
  for (let k = 0; k < 5; k++) folded(node, mats, 0.42 - (k % 3) * 0.012, 0.34, 0.58 + ((k * 3) % 4 - 1.5) * 0.006, y + k * 0.049, 0.08, 4, k % 2 ? mats.blanket : mats.madder);
  for (let k = 0; k < 7; k++) {
    const stalk = fine(add(node, shapes.cylinder(0.0022, 0.0022, 0.2, 4).rotateZ(HALF_PI), mats.leaf, 0.56, y + 0.256, 0.05 + k * 0.007));
    stalk.rotation.y = (k - 3) * 0.05;
    fine(add(node, shapes.sphere(0.008, 6, 4), mats.blanket, 0.47 - Math.abs(k - 3) * 0.004, y + 0.258, 0.044 + k * 0.009)).scale.set(2.6, 1, 1);
  }
  const iron = framed(node, -0.62, y, 0.12, 0.5);
  add(iron, shapes.cylinder(0.055, 0.058, 0.035, 3), mats.iron, 0, 0.018, 0).scale.set(0.85, 1, 1.6);
  for (const end of [-1, 1]) fine(drum(iron, 0.006, 0.006, 0.05, 0, 0.034, end * 0.04, mats.iron, 6));
  fine(add(iron, shapes.capsule(0.013, 0.08, 2, 7).rotateX(HALF_PI), mats.planks, 0, 0.09, 0));
  folded(node, mats, 0.3, 0.24, -0.62, y, -0.2, 3, mats.madder);
}

/** Her letters on her table, its top at y: a drift of them unopened, a box, a glass, her light. */
export function letters(node: Node, mats: CastleMats, y: number): void {
  for (let k = 0; k < 9; k++) {
    const [x, z] = [-0.3 + ((k * 5) % 7 - 3) * 0.024, 0.03 + ((k * 3) % 5 - 2) * 0.022];
    const one = framed(node, x, y + k * 0.0052, z, k * 0.63);
    fine(board(one, 0.19, 0.0045, 0.12, 0, 0, 0, mats.page, { ease: 0.002 }));
    if (k < 7) continue;
    fine(drum(one, 0.014, 0.017, 0.004, 0, 0.0045, 0, mats.red, 9));
    for (const side of [-1, 1]) fine(board(one, 0.1, 0.0006, 0.002, side * 0.045, 0.0046, 0.028, mats.timber, { ease: 0 })).rotation.y = side * 0.55;
  }
  sheetOf(node, mats, 'letter', 0.21, 0.29, 0.02, y, 0.1, 0.25);
  casket(node, mats, 0.27, 0.16, 0.19, 0.31, y, -0.14, -0.2);
  jug(node, 0.08, y, -0.19, mats.pewter, 0.6, 0.85);
  chamberstick(node, mats, 0.5, y, 0.1, 0.17);
}

/** Her washstand's basin and ewer on its top at y, a towel over its rail. */
export function washing(node: Node, mats: CastleMats, y: number): void {
  vessel(node, BOWL.map(([r, up]) => [r * 1.3, up * 1.5] as const), -0.16, y, 0, mats.glazed, 24);
  fine(add(node, shapes.circle(0.2, 20).rotateX(-HALF_PI), mats.water, -0.16, y + 0.098, 0));
  jug(node, 0.28, y, -0.04, mats.glazed, 0.5, 1.25);
  fine(board(node, 0.09, 0.03, 0.055, 0.2, y, 0.17, mats.wax, { ease: 0.012 }));
  board(node, 0.34, 0.012, 0.03, 0, y - 0.17, 0.302, mats.timber);
  for (const [deep, long] of [[0.312, 0.34], [0.286, 0.27]]) board(node, 0.26, long, 0.012, 0, y - 0.16 - long, deep, mats.canvas, { ease: 0.005 });
  fine(board(node, 0.264, 0.02, 0.018, 0, y - 0.46, 0.312, mats.madder, { ease: 0.004 }));
}

/** Perrin's desk with his ledger open on it, his ink, his rolls and what he copies from: its top at y, he's at +z. */
export function writingDesk(node: Node, mats: CastleMats, y: number): void {
  desk(node, mats, 2.0, 0.95, y);
  openBook(node, mats, 0.6, 0.42, 0, y + 0.003, 0.2);
  rolls(node, mats, -0.68, y + 0.002, -0.3, 8, 0.34);
  bookPile(node, mats, 0.72, y + 0.002, -0.24, 3, 6);
  sheetOf(node, mats, 'letter', 0.2, 0.28, -0.52, y + 0.003, 0.2, 0.3);
  sheetOf(node, mats, 'letter', 0.2, 0.28, -0.5, y + 0.005, 0.17, 0.08);
  vessel(node, FLASK.map(([r, up]) => [r * 0.7, up * 0.42] as const), 0.42, y + 0.002, 0.16, mats.dark, 11);
  vessel(node, [[0, 0], [0.034, 0], [0.036, 0.01], [0.026, 0.02], [0.03, 0.06], [0.026, 0.06], [0, 0.03]], 0.42, y + 0.002, -0.02, mats.gold, 11);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3;
    const quill = fine(add(node, shapes.plane(0.022, 0.2).translate(0, 0.12, 0), mats.canvas, 0.42 + Math.cos(angle) * 0.01, y + 0.02, -0.02 + Math.sin(angle) * 0.01));
    quill.rotation.set(Math.sin(angle) * 0.22, angle, -Math.cos(angle) * 0.22);
  }
  for (const [x, z, high] of [[0.76, 0.08, 0.2], [0.86, 0.2, 0.13]]) {
    drum(node, 0.03, 0.045, 0.014, x, y + 0.002, z, mats.gold, 12);
    candle(node, mats, x, y + 0.014, z, high);
  }
  casket(node, mats, 0.2, 0.12, 0.13, -0.22, y + 0.002, -0.3, 0.12);
}

/** A window's box seat (its frame: the wall's face at z = 0): carved, a squab on it and a pillow in each corner. */
export function windowSeat(node: Node, mats: CastleMats, velvet: Parameters<typeof board>[7] = mats.velvet): void {
  rest(node, { kind: 'bench', height: 0.55, span: 0.42, depth: 0.31 });
  board(node, 1.66, 0.4, 0.52, 0, 0.02, 0.27, mats.timber);
  trim(node, SECTIONS.foot, 1.66, 0.53, 0.03, 0.1, 0, 0, 0, mats.timber);
  for (let k = -1; k <= 1; k++) relief(node, mats, k ? 'lozenge' : 'palmette', k ? 0.28 : 0.86, 0.26, k * 0.62, 0.26, 0.53);
  for (const side of [-1, 1]) relief(node, mats, 'lozenge', 0.28, 0.28, side * 0.83, 0.26, 0.27, { turn: side * HALF_PI });
  board(node, 1.74, 0.045, 0.6, 0, 0.42, 0.3, mats.planks);
  trim(node, SECTIONS.rail, 1.72, 0.58, 0.018, 0.04, 0, 0.422, 0, mats.timber);
  for (const side of [-1, 1]) {
    cushion(node, mats, 0.8, 0.09, 0.5, side * 0.41, 0.462, 0.31, velvet);
    const propped = pillowProp(node, mats, side * 0.62, side < 0 ? mats.madder : mats.canvas);
    propped.rotation.set(-0.5, side * -0.35, side * -0.05);
  }
}
/** A pillow in a corner, low enough to clear the curtain's hem. */
function pillowProp(node: Node, mats: CastleMats, x: number, cover: Parameters<typeof board>[7]): Node {
  const propped = framed(node, x, 0.625, 0.24);
  pillow(propped, mats, 0.36, 0.13, 0.34, 0, 0, 0, cover);
  return propped;
}

// The Marshal's chamber's own furniture: her bed under its tester, the linen Nell folds, her letters nobody has opened,
// her washstand (keepRooms.ts and dressing.ts stand them), and the desk Perrin writes at in the muniment room.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { bookPile, openBook } from './bound';
import { coverlet, pillow, ticking } from './bedding';
import { desk } from './casework';
import { feather } from './clothing';
import { curtain, valance } from './drapery';
import { board, boss, crest, cushion, fine, framed, frieze, padded, relief, SECTIONS, stud, trim, turned } from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { overhead } from './overhead';
import { rest } from './rest';
import { bent, BOWL, candle, casket, chamberstick, jug, rolls, sheetOf, vessel } from './wares';
import { foldedUp, overAnEdge, wovenPatch } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

const HALF_PI = Math.PI / 2;

/** The Marshal's bed, its head to -z: four carved posts, a tester with its valance, curtains drawn back, made up and turned down;
 *  the hero's to lie on unless it's `kept`. */
export function greatBed(node: Node, mats: CastleMats, kept = false): void {
  if (!kept) rest(node, { kind: 'bed', height: 0.7, side: 1.01 });
  const [half, long] = [0.95, 1.15];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const [x, z] = [side * half, end * long];
      board(node, 0.125, 0.62, 0.125, x, 0.03, z, mats.timber, { ease: 0.012 });
      turned(node, 'bun', 0.075, 0.04, x, 0, z, mats.timber, 12);
      for (const [turn, dx, dz] of [[side * HALF_PI, side, 0], [end < 0 ? Math.PI : 0, 0, end]]) boss(node, mats, 'rosette', 0.05, x + dx * 0.0625, 0.55,
        z + dz * 0.0625, { turn });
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
  const tester = overhead(node);
  board(tester, half * 2 + 0.1, 0.05, long * 2 + 0.1, 0, 2.44, 0, mats.timber);
  trim(tester, SECTIONS.cornice, half * 2 + 0.1, long * 2 + 0.1, 0.09, 0.15, 0, 2.43, -long - 0.05, mats.timber, false);
  for (const end of [-1, 1]) {
    valance(tester, mats, mats.blue, half * 2 + 0.12, 0.3, 0, 2.44, end * (long + 0.068), end < 0 ? Math.PI : 0);
    valance(tester, mats, mats.blue, long * 2 + 0.12, 0.3, end * (half + 0.068), 2.44, 0, end * HALF_PI);
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) turned(tester, 'finial', 0.06, 0.18, side * half, 2.56, end * long, mats.gold, 11);
  // --- made up ---
  ticking(node, mats, 1.78, 0.22, 2.18, 0.44, 0);
  coverlet(node, mats, mats.velvet, 1.8, 0.675, 1.52, 0.33, 0.17);
  for (const side of [-1, 1]) {
    pillow(node, mats, 0.78, 0.2, 0.46, side * 0.43, 0.76, -0.82);
    pillow(node, mats, 0.5, 0.15, 0.34, side * 0.38, 0.81, -0.56, mats.crimson);
  }
  foldedUp(node, mats, 'red', 1.5, 0.42, 0.085, 3, 0, 0.695, 0.84);
}

/** What's on the linen table, its top at y, but the corner Nell folds: what's done in a pile, lavender on it, a smoothing iron. */
export function linenThings(node: Node, mats: CastleMats, y: number): void {
  // (a sheet still to fold, spread over the edge; five done)
  overAnEdge(framed(node, -0.02, 0, 0), mats.woollen, y, -0.38, 0.4, { wide: 0.78, drop: 0.27, folds: 4, deep: 0.03, seed: 2, patch: wovenPatch('linen', 0.2, 1) });
  for (let k = 0; k < 5; k++) foldedUp(node, mats, 'linen', 0.4 - (k % 3) * 0.01, 0.31, 0.049, 3, 0.62 + ((k * 3) % 4 - 1.5) * 0.006, y + k * 0.049, 0.08,
    ((k * 2) % 3 - 1) * 0.03);
  for (let k = 0; k < 7; k++) {
    const stalk = fine(add(node, shapes.cylinder(0.0022, 0.0022, 0.2, 4).rotateZ(HALF_PI), mats.leaf, 0.6, y + 0.254, 0.05 + k * 0.007));
    stalk.rotation.y = (k - 3) * 0.05;
    fine(add(node, shapes.sphere(0.008, 6, 4), mats.blanket, 0.51 - Math.abs(k - 3) * 0.004, y + 0.256, 0.044 + k * 0.009)).scale.set(2.6, 1, 1);
  }
  // A mending kit beside the finished pile, with a thread left trailing to the pin cushion.
  const sewing = framed(node, 0.54, y, -0.337, 0.09);
  for (const side of [-1, 1]) {
    const spool = framed(sewing, side * 0.045, 0, 0);
    for (const h of [0, 0.074]) fine(drum(spool, 0.038, 0.037, 0.009, 0, h, 0, mats.timber, 11));
    fine(drum(spool, 0.026, 0.03, 0.065, 0, 0.009, 0, side < 0 ? mats.madder : mats.canvas, 11));
    fine(drum(spool, 0.007, 0.007, 0.004, 0, 0.083, 0, mats.dark, 8));
  }
  const pad = framed(sewing, -0.146, 0.034, 0);
  fine(add(pad, shapes.sphere(0.055, 10, 6), mats.velvet)).scale.y = 0.63;
  for (let k = -1; k <= 1; k++) {
    const pin = framed(pad, k * 0.017, 0.018, k * k * 0.015);
    pin.rotation.z = -k * 0.38;
    fine(drum(pin, 0.0016, 0.0016, 0.05, 0, 0, 0, mats.steel, 4));
    fine(add(pin, shapes.sphere(0.005, 6, 4), k ? mats.gold : mats.page, 0, 0.05, 0));
    if (!k) {
      pin.name = 'linen pin';
      keepApart(pin);
    }
  }
  fine(bent(sewing, [V(-0.045, 0.038, 0.029), V(-0.088, 0.012, 0.059), V(-0.129, 0.003, 0.056),
    V(-0.159, 0.017, 0.036)], 0.0018, mats.madder, 10, 4));
  const iron = framed(node, -0.62, y, 0.12, 0.5);
  add(iron, shapes.cylinder(0.055, 0.058, 0.035, 3), mats.iron, 0, 0.018, 0).scale.set(0.85, 1, 1.6);
  for (const end of [-1, 1]) fine(drum(iron, 0.006, 0.006, 0.05, 0, 0.034, end * 0.04, mats.iron, 6));
  fine(add(iron, shapes.capsule(0.013, 0.08, 2, 7).rotateX(HALF_PI), mats.planks, 0, 0.09, 0));
  foldedUp(node, mats, 'linen', 0.28, 0.24, 0.04, 3, -0.64, y, -0.2, 0.06);
  foldedUp(node, mats, 'linen', 0.27, 0.23, 0.038, 3, -0.635, y + 0.04, -0.2, -0.04);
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
  fine(add(node, shapes.circle(0.2, 20).rotateX(-HALF_PI), mats.pool, -0.16, y + 0.098, 0));
  jug(node, 0.28, y, -0.04, mats.glazed, 0.5, 1.25);
  fine(board(node, 0.09, 0.03, 0.055, 0.2, y, 0.17, mats.wax, { ease: 0.012 }));
  board(node, 0.34, 0.012, 0.03, 0, y - 0.17, 0.302, mats.timber);
  for (const [deep, long] of [[0.312, 0.34], [0.286, 0.27]]) board(node, 0.26, long, 0.012, 0, y - 0.154 - long, deep, mats.canvas, { ease: 0.005 });
  fine(board(node, 0.264, 0.02, 0.018, 0, y - 0.46, 0.312, mats.madder, { ease: 0.004 }));
}

/** The open ledger under Perrin's hand, kept separate from the desk for the studio. */
export function openRegister(node: Node, mats: CastleMats, y: number): void {
  const spread = openBook(node, mats, 0.6, 0.42, 0, y + 0.003, 0.2, 0, 'ledger');
  if (import.meta.env.DEV) {
    spread.name = 'riders register';
    keepApart(spread);
  }
}

/** Perrin's desk, ink, rolls and what he copies from. The top is at y, Perrin at +z. */
export function writingDesk(node: Node, mats: CastleMats, y: number): void {
  desk(node, mats, 2.0, 0.95, y);
  rolls(node, mats, -0.68, y + 0.002, -0.3, 8, 0.34);
  bookPile(node, mats, 0.72, y + 0.002, -0.24, 3, 6);
  sheetOf(node, mats, 'letter', 0.2, 0.28, -0.52, y + 0.003, 0.2, 0.3);
  sheetOf(node, mats, 'letter', 0.2, 0.28, -0.5, y + 0.005, 0.17, 0.08);
  // A low, broad inkstand with a bronze lip. The working nib clears the rim on both strokes.
  const well = framed(node, 0.37, y, 0.29, 0);
  vessel(well, [[0, 0], [0.058, 0], [0.059, 0.007], [0.048, 0.014], [0.052, 0.045], [0.043, 0.059],
    [0.039, 0.073], [0.03, 0.079], [0.027, 0.078], [0.026, 0.05], [0, 0.049]], 0, 0, 0, mats.glazed, 14);
  fine(add(well, shapes.torus(0.035, 0.006, 5, 14).rotateX(Math.PI / 2), mats.copper, 0, 0.076, 0));
  add(well, shapes.circle(0.027, 14).rotateX(-Math.PI / 2), mats.dark, 0, 0.073, 0);
  for (let k = 0; k < 8; k++) fine(stud(well, Math.sin(k * Math.PI / 4) * 0.051, 0.041,
    Math.cos(k * Math.PI / 4) * 0.051, 0.004, mats.copper));
  vessel(node, [[0, 0], [0.034, 0], [0.036, 0.01], [0.026, 0.02], [0.03, 0.06], [0.026, 0.06], [0, 0.03]], 0.42, y + 0.002, -0.02, mats.gold, 11);
  for (const [lean, back] of [[0.05, -0.03], [-0.035, -0.05]]) {
    feather(node, mats, [V(0.42, y + 0.022, -0.02), V(0.42 + lean * 0.4, y + 0.07, -0.02 + back * 0.4), V(0.42 + lean, y + 0.13, -0.02 + back),
      V(0.42 + lean * 1.9, y + 0.175, -0.02 + back * 2.2)], 0.0125);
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
    cushion(node, mats, 0.785, 0.09, 0.5, side * 0.41, 0.462, 0.31, velvet);
    const propped = pillowProp(node, mats, side * 0.62, side < 0 ? mats.madder : mats.ochre);
    propped.rotation.set(-0.5, side * -0.35, side * -0.05);
  }
}
/** A pillow in a corner, low enough to clear the curtain's hem. */
function pillowProp(node: Node, mats: CastleMats, x: number, cover: Parameters<typeof board>[7]): Node {
  const propped = framed(node, x, 0.64, 0.23);
  pillow(propped, mats, 0.34, 0.2, 0.32, 0, 0, 0, cover);
  return propped;
}

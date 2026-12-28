// The great hall's own furniture: the Marshal's seat, the long tables laid for the garrison, their benches, and the rings
// of candles over them (keepRooms.ts stands them). Each is built about its own middle on the floor, the room to +z.
import { SERVING_CUP } from '../../data/castleKeep';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { keepApart } from '../rooms';
import { glove } from './clothing';
import { newOutline, quatrefoil, sawnOut } from './eased';
import { cheese, fruitBowl, loaf } from './food';
import { board, boss, crest, cushion, fine, framed, frieze, padded, relief, roundFrieze, SECTIONS, stud, trim, turned } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { rest } from './rest';
import { tableRunner } from './rugs';
import { trencher } from './tableService';
import { bent, candle, chain, chamberstick, CUP, dish, jug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The Marshal's seat: carved and gilt, high-backed, its velvet the garrison's blue, her gloves on its arm as she left them. */
export function marshalsSeat(node: Node, mats: CastleMats): void {
  rest(node, { kind: 'chair', height: 0.575, depth: 0.1 });
  const [half, back] = [0.47, -0.34];
  board(node, 0.94, 0.4, 0.68, 0, 0.02, 0, mats.timber);
  trim(node, SECTIONS.foot, 0.93, 0.67, 0.045, 0.1, 0, 0, -0.335, mats.timber, false);
  relief(node, mats, 'palmette', 0.76, 0.2, 0, 0.255, 0.34);
  for (const side of [-1, 1]) relief(node, mats, 'lozenge', 0.27, 0.27, side * half, 0.25, 0.02, { turn: (side * Math.PI) / 2 });
  board(node, 0.96, 0.045, 0.74, 0, 0.42, 0.01, mats.planks);
  cushion(node, mats, 0.8, 0.13, 0.62, 0, 0.457, 0.035, mats.velvet);
  // --- its back: velvet between two posts, a pair of lancets over it and the star on its crest ---
  board(node, 0.86, 1.86, 0.05, 0, 0.44, back, mats.timber);
  padded(node, 0.66, 0.86, 0, 1.03, back + 0.03, mats.velvet);
  for (let k = 0; k < 13; k++) for (const side of [-1, 1]) stud(node, side * 0.335, 0.63 + k * 0.067, back + 0.03, 0.008, mats.gold);
  for (const y of [0.565, 1.5]) board(node, 0.8, 0.075, 0.035, 0, y, back + 0.035, mats.timber);
  frieze(node, mats, 'vine', 0.76, 0.062, 0, 1.5375, back + 0.0525);
  for (const side of [-1, 1]) relief(node, mats, 'tracery', 0.37, 0.543, side * 0.192, 1.86, back + 0.025);
  board(node, 0.856, 0.1, 0.05, 0, 2.15, back + 0.02, mats.timber);
  frieze(node, mats, 'arcade', 0.8, 0.08, 0, 2.2, back + 0.045);
  crest(node, 0.856, 0.44, 0.055, 0, 2.264, back, mats.timber);
  boss(node, mats, 'star', 0.13, 0, 2.53, back + 0.0275);
  fine(add(node, shapes.torus(0.136, 0.012, 6, 26), mats.gold, 0, 2.53, back + 0.03));
  for (const side of [-1, 1]) {
    board(node, 0.092, 0.82, 0.092, side * half, 0, back, mats.timber);
    turned(node, 'post', 0.05, 1.42, side * half, 0.82, back, mats.timber, 12);
    turned(node, 'finial', 0.062, 0.2, side * half, 2.236, back, mats.gold, 12);
    // (an arm: a carved rail under it, a turned post before it, a gilt knob to close a hand on)
    board(node, 0.035, 0.2, 0.56, side * half, 0.46, 0.02, mats.timber);
    for (const out of [-1, 1]) frieze(node, mats, 'arcade', 0.52, 0.15, side * half + out * 0.0175, 0.565, 0.02, { turn: (out * Math.PI) / 2 });
    turned(node, 'short', 0.05, 0.29, side * half, 0.463, 0.33, mats.timber, 12);
    board(node, 0.125, 0.05, 0.78, side * half, 0.75, 0.02, mats.timber, { ease: 0.014 });
    boss(node, mats, 'rosette', 0.05, side * half, 0.775, 0.41);
    turned(node, 'knob', 0.042, 0.075, side * half, 0.8, 0.345, mats.gold, 12);
  }
  glove(node, mats, 0.46, 0.8, 0.13, 0.35, 1);
  glove(node, mats, 0.485, 0.812, -0.03, -0.12, -1);
}

/** where a long table's top is (m) */
const TOP = 0.85;

/** What one of the garrison eats off: a dish, a cup, a knife and a spoon, and at some a heel of bread. */
function place(node: Node, mats: CastleMats, side: number, along: number, kind: number): void {
  const one = framed(node, side * 0.33, TOP, along, side < 0 ? -Math.PI / 2 : Math.PI / 2);
  dish(one, mats, kind % 3 ? mats.pewter : mats.timber);
  board(one, 0.013, 0.003, 0.115, 0.165, 0, -0.03, mats.steel, { ease: 0 });
  fine(board(one, 0.016, 0.011, 0.085, 0.165, 0, 0.07, mats.leather, { ease: 0.004 }));
  fine(add(one, shapes.sphere(0.019, 7, 4), mats.pewter, -0.16, 0.007, -0.055)).scale.set(1, 0.32, 1.45);
  fine(pole(one, V(-0.16, 0.008, -0.03), V(-0.16, 0.006, 0.1), 0.0035, mats.pewter, 5));
  vessel(one, CUP, 0.13, 0, -0.17, mats.pewter, 10);
  if (kind % 2) fine(add(one, shapes.sphere(0.05, 8, 6), mats.bread, 0.02, 0.03, 0)).scale.set(1.1, 0.62, 0.8);
}

/** One of the trestles a long table stands on: two turned legs on a sled, a carved board between them. */
function trestle(node: Node, mats: CastleMats, z: number, deep: number): void {
  const one = framed(node, 0, 0, z);
  board(one, deep - 0.1, 0.075, 0.2, 0, 0.03, 0, mats.timber, { ease: 0.016 });
  for (const side of [-1, 1]) {
    board(one, 0.14, 0.03, 0.22, side * (deep / 2 - 0.13), 0, 0, mats.timber);
    turned(one, 'leg', 0.06, TOP - 0.29, side * 0.3, 0.105, 0, mats.timber, 11);
  }
  board(one, 0.42, TOP - 0.31, 0.036, 0, 0.105, 0, mats.timber);
  for (const turn of [0, Math.PI]) relief(one, mats, 'tracery', 0.35, 0.51, 0, 0.375, turn ? -0.018 : 0.018, { turn });
  board(one, deep - 0.14, 0.085, 0.16, 0, TOP - 0.2, 0, mats.timber, { ease: 0.014 });
}

/** One of the hall's long tables, `long` along z, laid for twelve: `seed` says how. */
export function hallTable(node: Node, mats: CastleMats, long: number, seed: number): void {
  laidTable(node, mats, long, seed);
  servingPieces(node, mats);
}

/** Only the fixed woodwork, food and place settings travel from the worker. */
export function laidTable(node: Node, mats: CastleMats, long: number, seed: number): void {
  const deep = 1.05;
  const rng = mulberry(seed);
  for (let k = -1; k <= 1; k++) board(node, deep / 3 - 0.008, 0.058, long - 0.26, k * (deep / 3 - 0.003), TOP - 0.058, 0, mats.planks);
  for (const end of [-1, 1]) board(node, deep - 0.03, 0.057, 0.13, 0, TOP - 0.058, end * (long / 2 - 0.07), mats.timber);
  trim(node, SECTIONS.rail, deep - 0.03, long - 0.02, 0.024, 0.05, 0, TOP - 0.056, -long / 2 + 0.01, mats.timber, false);
  for (const side of [-1, 1]) {
    board(node, 0.026, 0.12, long - 0.5, side * 0.41, TOP - 0.178, 0, mats.timber);
    frieze(node, mats, 'arcade', long - 0.56, 0.1, side * 0.423, TOP - 0.118, 0, { turn: (side * Math.PI) / 2 });
    board(node, 0.82, 0.12, 0.026, 0, TOP - 0.178, side * (long / 2 - 0.25), mats.timber);
    frieze(node, mats, 'arcade', 0.76, 0.1, 0, TOP - 0.118, side * (long / 2 - 0.237), { turn: side < 0 ? Math.PI : 0 });
  }
  for (const end of [-1, 0, 1]) trestle(node, mats, end * (long / 2 - 0.75), deep);
  for (const side of [-1, 1]) board(node, 0.05, 0.09, long - 1.5, side * 0.13, 0.12, 0, mats.timber);
  tableRunner(node, mats, 0.32, TOP, long, 0.24);
  for (const side of [-1, 1]) for (let k = 0; k < 6; k++) place(node, mats, side, (k - 2.5) * 0.98, k + (side > 0 ? 3 : 0) + seed);
  for (const side of [-1, 1]) {
    const { x, radius, level } = SERVING_CUP;
    const z = SERVING_CUP.z - (side > 0 ? 0.235 : 0);
    const rim = level - TOP + 0.004;
    vessel(node, [[0, 0], [0.04, 0], [0.041, 0.008], [0.019, 0.02], [0.017, 0.032], [0.05, 0.052], [0.062, 0.085], [radius, rim], [radius - 0.006, rim],
      [0.054, 0.085], [0, 0.06]], side * x, TOP, z, mats.pewter, 16);
    if (side > 0) fine(add(node, shapes.circle(1, 16).rotateX(-Math.PI / 2), mats.crimson, x, level, z)).scale.setScalar(radius - 0.007);
  }
  const down = [-2.35, -1.55, -0.72, 0, 0.78, 1.5, 2.4];
  down.forEach((along, k) => {
    const kind = (k + seed) % 7;
    if (k % 3 === 1) chamberstick(node, mats, 0, TOP + 0.006, along, 0.12 + rng() * 0.07);
    else if (kind % 3 === 0) {
      board(node, 0.27, 0.018, 0.4, 0, TOP + 0.006, along, mats.planks);
      loaf(node, mats, 0, TOP + 0.024, along, Math.PI / 2 + (rng() - 0.5) * 0.5);
    } else if (kind % 3 === 1) {
      board(node, 0.29, 0.018, 0.3, 0, TOP + 0.006, along, mats.timber);
      cheese(node, mats, 0.11, 0.075, 0, TOP + 0.024, along, 0.9);
    } else fruitBowl(node, mats, 0, TOP + 0.006, along);
    if (k % 3 !== 1) jug(node, 0.02, TOP + 0.006, along + 0.34, k % 2 ? mats.clay : mats.pewter, rng() * TAU, 0.95);
  });
}

/** The page wipes one setting, moves the other and fills both cups. Only
 *  the placed table knows which side of the hall it is on. */
export function servingPieces(node: Node, mats: CastleMats): void {
  const west = node.position.x < 0;
  if (west) framed(node, 0, TOP, 0).name = 'west setting';
  else trencher(node, mats, TOP);
  const { x, z, level } = SERVING_CUP;
  const drink = fine(add(node, shapes.circle(1, 16).rotateX(-Math.PI / 2), mats.pool, -x, level - 0.045, z));
  drink.name = west ? 'west cup' : 'east cup';
  drink.scale.setScalar(0.026);
  keepApart(drink);
}

/** One of their benches, `long` along z: a moulded plank on three ends sawn to an ogee. */
export function hallBench(node: Node, mats: CastleMats, long: number): void {
  const [wide, high] = [0.34, 0.48];
  board(node, wide - 0.03, 0.05, long, 0, high - 0.05, 0, mats.planks);
  trim(node, SECTIONS.rail, wide - 0.03, long, 0.018, 0.044, 0, high - 0.047, -long / 2, mats.timber, false);
  for (const side of [-1, 1]) {
    board(node, 0.022, 0.085, long - 0.3, side * 0.115, high - 0.135, 0, mats.timber);
    frieze(node, mats, 'braid', long - 0.34, 0.066, side * 0.126, high - 0.0925, 0, { turn: (side * Math.PI) / 2 });
  }
  const end = newOutline();
  end.moveTo(-0.15, 0);
  end.quadraticCurveTo(-0.15, 0.1, -0.1, 0.16);
  end.quadraticCurveTo(-0.07, 0.24, -0.13, high - 0.05);
  end.lineTo(0.13, high - 0.05);
  end.quadraticCurveTo(0.07, 0.24, 0.1, 0.16);
  end.quadraticCurveTo(0.15, 0.1, 0.15, 0);
  end.lineTo(0.06, 0);
  end.quadraticCurveTo(0, 0.09, -0.06, 0);
  end.lineTo(-0.15, 0);
  end.holes.push(quatrefoil(0, 0.23, 0.038));
  const reach = long / 2 - Math.min(0.55, long * 0.17);
  for (const at of long < 1.9 ? [-1, 1] : [-1, 0, 1]) add(node, sawnOut(end, 0.055, 4), mats.timber, 0, 0, at * reach);
  board(node, 0.05, 0.05, reach * 2 + 0.1, 0, 0.13, 0, mats.timber);
}

/** One band of iron and gilt `r` across half of it at `y`, `count` candles out from it (none where they're `lit` false). */
export function candleBand(node: Node, mats: CastleMats, r: number, y: number, count: number, lit = true): void {
  const band = [[r - 0.012, 0], [r + 0.012, 0], [r + 0.012, 0.075], [r - 0.012, 0.075], [r - 0.012, 0]] as const;
  vessel(node, band, 0, y, 0, mats.iron, 40);
  for (const up of [0.004, 0.071]) fine(add(node, shapes.torus(r + 0.012, 0.007, 4, 40).rotateX(Math.PI / 2), mats.gold, 0, y + up, 0));
  roundFrieze(node, mats, 'pearls', r + 0.0135, 0.05, y + 0.012, 48);
  for (let k = 0; k < count; k++) {
    const angle = (TAU * k) / count;
    const arm = framed(node, 0, y, 0, -angle);
    bent(arm, [V(r + 0.01, 0.02, 0), V(r + 0.07, -0.03, 0), V(r + 0.125, 0.01, 0), V(r + 0.12, 0.075, 0)], 0.009, mats.iron, 7, 5);
    vessel(arm, [[0, 0], [0.02, 0.004], [0.052, 0.018], [0.056, 0.03], [0.05, 0.028], [0.024, 0.016], [0.023, 0.034], [0, 0.03]], r + 0.12, 0.07, 0, mats.iron, 10);
    if (lit) candle(arm, mats, r + 0.12, 0.092, 0, 0.13);
    if (k % 2) turned(arm, 'finial', 0.02, 0.075, r, 0.072, 0, mats.gold, 7);
  }
}

/** A crown of eight candles on three chains, `high` over it to what it hangs from. */
export function candleCrown(node: Node, mats: CastleMats, high: number): void {
  candleBand(node, mats, 0.5, 0, 8);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * (k + 0.25)) / 3;
    chain(node, mats, V(Math.cos(angle) * 0.5, 0.07, Math.sin(angle) * 0.5), V(Math.cos(angle) * 0.03, 0.78, Math.sin(angle) * 0.03), 0.1);
  }
  turned(node, 'finial', 0.07, 0.2, 0, -0.04, 0, mats.gold, 12);
  turned(node, 'post', 0.024, 0.66, 0, 0.14, 0, mats.iron, 9);
  drum(node, 0.05, 0.038, 0.045, 0, 0.77, 0, mats.gold, 14);
  chain(node, mats, V(0, 0.81, 0), V(0, high, 0), 0.12);
}

/** Two rings of candles hung by three chains from the hall's beams, `high` over the lower ring. */
export function candleRing(node: Node, mats: CastleMats, high: number): void {
  for (const [r, y, count] of [[0.95, 0, 12], [0.5, 0.46, 6]]) candleBand(node, mats, r, y, count);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * (k + 0.25)) / 3;
    const out = (r: number, y: number): Vec3 => V(Math.cos(angle) * r, y, Math.sin(angle) * r);
    chain(node, mats, out(0.95, 0.07), out(0.5, 0.47), 0.1);
    chain(node, mats, out(0.5, 0.53), out(0.03, 1.72), 0.1);
  }
  turned(node, 'finial', 0.09, 0.26, 0, 0.34, 0, mats.gold, 14);
  turned(node, 'post', 0.03, 1.2, 0, 0.58, 0, mats.iron, 9);
  drum(node, 0.06, 0.045, 0.05, 0, 1.7, 0, mats.gold, 14);
  chain(node, mats, V(0, 1.75, 0), V(0, high, 0), 0.12);
}

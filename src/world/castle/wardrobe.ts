// What the Marshal's chamber keeps of hers: her winter cloak over its rail by the fire, her hat and her sword belt on the
// posts, and the table she dressed at, its glass, its brushes and her chain of office as she left them.
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { hat } from './clothing';
import { newOutline, sawnOut } from './eased';
import { table } from './furniture';
import { board, boss, crest, cushion, fine, framed, frieze, pull, stud, turned } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, candle, casket, chain, FLASK, vessel } from './wares';
import { overAnEdge, overARail, wovenPatch } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A rail on two turned posts with her cloak thrown over it, lined in crimson and hemmed in fur, her hat on one post and
 *  her sword belt hung on the other. */
export function cloakRail(node: Node, mats: CastleMats): void {
  const [half, high] = [0.58, 1.38];
  for (const side of [-1, 1]) {
    const x = side * half;
    board(node, 0.09, 0.055, 0.5, x, 0.03, 0, mats.timber, { ease: 0.012 });
    for (const end of [-1, 1]) turned(node, 'bun', 0.036, 0.034, x, 0, end * 0.2, mats.timber, 10);
    board(node, 0.082, 0.14, 0.082, x, 0.084, 0, mats.timber);
    for (const turn of [0, Math.PI]) boss(node, mats, 'rosette', 0.03, x, 0.155, turn ? -0.0412 : 0.0412, { turn });
    turned(node, 'post', 0.034, high - 0.3, x, 0.224, 0, mats.timber, 12);
    board(node, 0.074, 0.076, 0.074, x, high - 0.076, 0, mats.timber);
    turned(node, 'finial', 0.038, 0.11, x, high, 0, mats.gold, 11);
  }
  pole(node, V(-half, high - 0.038, 0), V(half, high - 0.038, 0), 0.02, mats.planks, 10);
  board(node, half * 2 - 0.08, 0.1, 0.028, 0, 0.3, 0, mats.timber);
  for (const turn of [0, Math.PI]) frieze(node, mats, 'vine', half * 2 - 0.12, 0.08, 0, 0.35, turn ? -0.0142 : 0.0142, { turn });
  overARail(node, mats.pleated, high - 0.036, 0, 0.026, { wide: 0.92, front: 0.98, back: 0.76, folds: 5, deep: 0.075, seed: 3, shaded: true, lining: mats.crimson, hem: mats.fur });
  hat(framed(node, -half, 0, 0), mats, mats.crimson, high + 0.012);
  // --- her sword belt, its buckle and its strap's end hanging ---
  const x = half;
  const loop = [V(x - 0.05, high - 0.02, 0.05), V(x - 0.02, high + 0.012, 0), V(x + 0.03, high - 0.02, -0.05), V(x + 0.05, high - 0.4, -0.07), V(x, high - 0.66, 0),
    V(x - 0.06, high - 0.42, 0.07), V(x - 0.05, high - 0.02, 0.05)];
  const belt = bent(node, loop, 0.013, mats.leather, 40, 6);
  belt.name = 'sword belt';
  for (let k = 0; k < 5; k++) stud(framed(node, x - 0.05, high - 0.16 - k * 0.055, 0.07, -0.5), 0, 0, 0.012, 0.009, mats.gold);
  const buckle = fine(add(node, shapes.torus(0.03, 0.006, 6, 16), mats.gold, x - 0.056, high - 0.47, 0.082));
  buckle.scale.y = 1.3;
}

/** A looking glass swung between two posts: an oval of polished steel in a gilt frame, its foot on y. */
function glass(node: Node, mats: CastleMats, y: number): void {
  const [wide, tall] = [0.155, 0.215];
  const middle = y + 0.33;
  for (const side of [-1, 1]) {
    board(node, 0.05, 0.03, 0.2, side * 0.2, y, 0, mats.timber, { ease: 0.01 });
    turned(node, 'post', 0.017, 0.4, side * 0.2, y + 0.03, 0, mats.timber, 10);
    turned(node, 'finial', 0.02, 0.06, side * 0.2, y + 0.43, 0, mats.gold, 9);
    fine(drum(framed(node, side * 0.183, middle, 0), 0.012, 0.012, 0.02, 0, -0.01, 0, mats.gold, 9));
  }
  board(node, 0.4, 0.022, 0.05, 0, y + 0.03, 0, mats.timber);
  const swung = framed(node, 0, middle, 0);
  swung.rotation.x = -0.12;
  const oval = (r: number): InstanceType<typeof shapes.Path> => {
    const line = new shapes.Path();
    line.absellipse(0, 0, wide * r, tall * r, 0, TAU, true, 0);
    return line;
  };
  const frame = newOutline();
  frame.absellipse(0, 0, wide, tall, 0, TAU, false, 0);
  frame.holes.push(oval(0.84));
  add(swung, sawnOut(frame, 0.024, 26, 0.005), mats.gold);
  const plate = add(swung, shapes.circle(1, 40).scale(wide * 0.86, tall * 0.86, 1), mats.steel, 0, 0, 0.004);
  fine(plate).name = 'looking glass';
  fine(add(swung, shapes.circle(1, 28).scale(wide * 0.98, tall * 0.98, 1).rotateY(Math.PI), mats.timber, 0, 0, -0.0135));
  boss(swung, mats, 'star', 0.03, 0, tall - 0.012, 0.0145);
}

/** A hairbrush on its back at (x, y, z): an oval of walnut on a turned handle, its bristles up. */
function brush(node: Node, mats: CastleMats, x: number, y: number, z: number, turn: number): void {
  const one = framed(node, x, y, z, turn);
  add(one, shapes.sphere(1, 14, 8).scale(0.034, 0.011, 0.052), mats.timber, 0, 0.011, 0);
  const handle = vessel(one, [[0, 0], [0.008, 0.004], [0.006, 0.03], [0.011, 0.075], [0.007, 0.1], [0, 0.106]], 0, 0.011, 0.045, mats.timber, 9);
  handle.rotation.x = Math.PI / 2;
  fine(add(one, shapes.cylinder(0.027, 0.029, 0.014, 14).scale(1, 1, 1.5), mats.sack, 0, 0.026, 0));
}

/** The table she dressed at, its back to the wall and its front to +z: a carved table with a drawer, a runner of linen over
 *  its edge, the glass, brushes, a casket open on her chain, two flasks and a candle; a stool with a cushion before it. */
export function dressingTable(node: Node, mats: CastleMats): void {
  const [y, back] = [0.78, 0.27];
  const top = framed(node, 0, 0, back);
  table(top, mats, 1.2, 0.5, y);
  for (const side of [-1, 1]) pull(top, mats, side * 0.2, y - 0.095, 0.162 + 0.012, 0.018);
  const runner = framed(top, 0, 0, 0);
  overAnEdge(runner, mats.woollen, y, -0.23, 0.25, { wide: 0.44, drop: 0.24, folds: 2, deep: 0.012, seed: 5, patch: wovenPatch('linen', 0.3, 1) });
  const stand = framed(top, 0, y + 0.003, -0.12);
  glass(stand, mats, 0);
  crest(stand, 0.3, 0.05, 0.02, 0, 0.03, 0.026, mats.timber);
  casket(top, mats, 0.2, 0.1, 0.14, -0.42, y, -0.08, 0.25);
  // (her chain of office laid before it, link by link, its star at the middle)
  chain(top, mats, V(-0.5, y + 0.008, 0.1), V(-0.36, y + 0.008, 0.16), 0.026);
  chain(top, mats, V(-0.36, y + 0.008, 0.16), V(-0.27, y + 0.008, 0.07), 0.026);
  const badge = framed(top, -0.36, y + 0.006, 0.18);
  badge.rotation.x = -Math.PI / 2;
  boss(badge, mats, 'star', 0.032, 0, 0, 0.004);
  brush(top, mats, 0.14, y + 0.004, 0.12, 0.5);
  for (const [x, z, size, of] of [[0.33, -0.1, 0.62, mats.glazed], [0.41, -0.03, 0.5, mats.madder]] as const) {
    vessel(top, FLASK.map(([r, up]) => [r * size, up * size] as const), x, y, z, of, 14);
  }
  vessel(top, [[0, 0], [0.04, 0], [0.043, 0.008], [0.035, 0.014], [0.062, 0.03], [0.066, 0.034], [0.03, 0.02], [0, 0.018]], 0.42, y, 0.14, mats.pewter, 18);
  for (let k = 0; k < 5; k++) fine(add(top, shapes.torus(0.011, 0.0026, 5, 14).rotateX(Math.PI / 2 - 0.25), mats.gold, 0.405 + (k % 3) * 0.014,
    y + 0.024 + k * 0.002, 0.13 + (k % 2) * 0.018));
  drum(top, 0.03, 0.044, 0.014, 0.52, y, -0.12, mats.gold, 14);
  candle(top, mats, 0.52, y + 0.014, -0.12, 0.17);
  // --- its stool ---
  const seat = framed(node, 0.05, 0, back + 0.62, 0.1);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) turned(seat, 'leg', 0.026, 0.36, side * 0.17, 0.02, end * 0.13, mats.timber, 9);
    fine(board(seat, 0.024, 0.026, 0.23, side * 0.17, 0.1, 0, mats.timber));
  }
  fine(board(seat, 0.31, 0.026, 0.024, 0, 0.11, 0, mats.timber));
  board(seat, 0.42, 0.045, 0.34, 0, 0.375, 0, mats.timber, { ease: 0.012 });
  for (const turn of [0, Math.PI]) frieze(seat, mats, 'braid', 0.36, 0.03, 0, 0.398, turn ? -0.1702 : 0.1702, { turn });
  cushion(seat, mats, 0.4, 0.07, 0.32, 0, 0.42, 0, mats.crimson);
}

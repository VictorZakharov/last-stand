// The riders' trunks, each his own: coopered, covered in hide, painted, woven of withies; and what each left on it.
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bookPile } from './bound';
import { openHelm } from './armouryPieces';
import { boots, glove } from './clothing';
import { newOutline, sawnOut } from './eased';
import { chest } from './furniture';
import { board, boss, fine, framed, pull, SECTIONS, stud, trim, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import { lute } from './lute';
import type { CastleMats } from './mats';
import { bent, chamberstick, CUP, sheetOf, vessel } from './wares';
import { foldedUp, overARail, wovenPatch, type Woven } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a trunk (m); its flat lid's top */
const TRUNK = { wide: 0.78, deep: 0.48, high: 0.4, top: 0.485 };

/** A trunk covered in hide: a low arched lid, rows of nails about a lozenge of them, two straps buckled over it. */
function hideTrunk(node: Node, mats: CastleMats): void {
  const { wide, deep, high } = TRUNK;
  for (const side of [-1, 1]) board(node, 0.06, 0.05, deep + 0.03, side * (wide / 2 - 0.12), 0, 0, mats.timber, { ease: 0.01 });
  board(node, wide, high - 0.05, deep, 0, 0.05, 0, mats.leather, { ease: 0.016 });
  const lid = newOutline();
  lid.moveTo(-deep / 2 - 0.008, 0);
  lid.lineTo(-deep / 2 - 0.008, 0.045);
  lid.quadraticCurveTo(0, 0.13, deep / 2 + 0.008, 0.045);
  lid.lineTo(deep / 2 + 0.008, 0);
  add(node, sawnOut(lid, wide + 0.012, 9, 0.008).rotateY(Math.PI / 2), mats.leather, 0, high + 0.004, 0);
  const front = deep / 2;
  const nails = (points: readonly (readonly [number, number])[]): void => points.forEach(([x, y]) => stud(node, x, y, front + 0.0005, 0.0075, mats.gold));
  nails(Array.from({ length: 15 }, (_, k) => [(k / 14 - 0.5) * (wide - 0.06), 0.08] as const));
  nails(Array.from({ length: 15 }, (_, k) => [(k / 14 - 0.5) * (wide - 0.06), high - 0.03] as const));
  nails(Array.from({ length: 12 }, (_, k) => {
    const turn = (k / 12) * 4, side = Math.floor(turn), share = turn - side;
    const corner = [[0, 0.095], [0.1, 0], [0, -0.095], [-0.1, 0]];
    const [[ax, ay], [bx, by]] = [corner[side], corner[(side + 1) % 4]];
    return [ax + (bx - ax) * share, 0.225 + ay + (by - ay) * share] as const;
  }));
  for (const side of [-1, 1]) {
    const x = side * wide * 0.3;
    const line = [V(x, 0.12, front + 0.006), V(x, high + 0.02, front + 0.012), V(x, high + 0.06, front + 0.004), V(x, high + 0.097, 0),
      V(x, high + 0.06, -front - 0.004), V(x, 0.2, -front - 0.006)];
    fine(add(node, shapes.tube(new shapes.CatmullRom3(line), 30, 0.006, 5), mats.timber));
    fine(board(node, 0.034, high - 0.13, 0.007, x, 0.11, front + 0.004, mats.timber, { ease: 0.002 }));
    fine(add(node, shapes.torus(0.02, 0.0045, 5, 14), mats.gold, x, 0.3, front + 0.011)).scale.y = 1.25;
    // (a handle of rope at either end)
    fine(bent(node, [V(side * (wide / 2 + 0.002), 0.28, -0.09), V(side * (wide / 2 + 0.035), 0.24, -0.05), V(side * (wide / 2 + 0.035), 0.24, 0.05),
      V(side * (wide / 2 + 0.002), 0.28, 0.09)], 0.009, mats.sack, 12, 6));
  }
}

/** A painted coffer: walnut rails about panels of one dye, a gilt star or a rosette on each, a flat moulded lid. */
function paintedCoffer(node: Node, mats: CastleMats, paint: Paint): void {
  const { wide, deep, high } = TRUNK;
  for (const side of [-1, 1]) for (const end of [-1, 1]) turned(node, 'bun', 0.045, 0.04, side * (wide / 2 - 0.07), 0, end * (deep / 2 - 0.07), mats.timber, 10);
  board(node, wide - 0.03, high - 0.04, deep - 0.03, 0, 0.04, 0, paint);
  trim(node, SECTIONS.foot, wide - 0.03, deep - 0.03, 0.022, 0.06, 0, 0.035, -deep / 2 + 0.015, mats.timber, false);
  for (const turn of [0, 1, 2, 3]) {
    const long = turn % 2 ? deep : wide;
    const face = framed(node, 0, 0, 0, (turn * Math.PI) / 2);
    const out = (turn % 2 ? wide : deep) / 2 - 0.015;
    const panels = turn % 2 ? 1 : 3;
    fine(board(face, long - 0.04, 0.05, 0.02, 0, high - 0.05, out, mats.timber, { ease: 0.004 }));
    for (let k = 0; k <= panels; k++) fine(board(face, 0.045, high - 0.14, 0.018, (k / panels - 0.5) * (long - 0.075), 0.095, out, mats.timber, { ease: 0.004 }));
    for (let k = 0; k < panels; k++) {
      const x = ((k + 0.5) / panels - 0.5) * (long - 0.075);
      boss(face, mats, k % 2 || panels === 1 ? 'star' : 'rosette', 0.052, x, 0.225, out + 0.001);
      for (const [w, h, y] of [[(long - 0.075) / panels - 0.08, 0.005, 0.11], [(long - 0.075) / panels - 0.08, 0.005, 0.335]]) fine(board(face, w, h, 0.003,
        x, y, out + 0.0012, mats.wornGold, { ease: 0 }));
    }
  }
  board(node, wide - 0.004, 0.05, deep - 0.004, 0, high, 0, mats.timber);
  trim(node, SECTIONS.rail, wide - 0.03, deep - 0.03, 0.025, 0.045, 0, high + 0.002, -deep / 2 + 0.015, mats.timber, false);
  board(node, wide - 0.1, 0.036, deep - 0.1, 0, high + 0.05, 0, paint, { ease: 0.012 });
  for (const side of [-1, 1]) pull(framed(node, side * (wide / 2 - 0.014), 0, 0, (side * Math.PI) / 2), mats, 0, 0.33, 0, 0.034);
  // (its lock)
  fine(board(node, 0.07, 0.09, 0.01, 0, high - 0.085, deep / 2 + 0.006, mats.iron, { ease: 0.003 }));
  fine(add(node, shapes.circle(0.009, 8), mats.dark, 0, high - 0.04, deep / 2 + 0.0118));
}

/** A hamper: withies woven round its stakes, a rim plaited at its foot and its head, a lid on leather hinges. */
function hamper(node: Node, mats: CastleMats): void {
  const { wide, deep, high } = TRUNK;
  const [halfX, halfZ] = [wide / 2 - 0.02, deep / 2 - 0.02];
  board(node, halfX * 2 - 0.02, high - 0.02, halfZ * 2 - 0.02, 0, 0.01, 0, mats.sack, { ease: 0.02 });
  const round = (y: number, out: number, r: number, wave: number, material: Paint): void => {
    const points: Vec3[] = [];
    const turns = 36;
    for (let k = 0; k < turns; k++) {
      const angle = (k / turns) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const reach = 1 / Math.max(Math.abs(c) ** 6 + Math.abs(s) ** 6, 1e-6) ** (1 / 6);
      const lift = 0.004 * (k % 2 ? 1 : -1) * wave;
      points.push(V(c * reach * (halfX + out + lift), y, s * reach * (halfZ + out + lift)));
    }
    points.push(points[0].clone());
    fine(add(node, shapes.tube(new shapes.CatmullRom3(points), 72, r, 5), material));
  };
  for (let row = 0; row < 9; row++) round(0.045 + row * 0.037, 0, 0.0155, row % 2 ? 1 : -1, row === 3 || row === 5 ? mats.madder : mats.withy);
  round(0.018, 0.006, 0.021, 0, mats.withy);
  round(high - 0.015, 0.006, 0.021, 0, mats.withy);
  board(node, halfX * 2 + 0.03, 0.035, halfZ * 2 + 0.03, 0, high + 0.008, 0, mats.sack, { ease: 0.014 });
  for (let k = 0; k < 11; k++) fine(pole(node, V(-halfX - 0.01, high + 0.046, (k / 10 - 0.5) * (halfZ * 2)), V(halfX + 0.01, high + 0.046,
    (k / 10 - 0.5) * (halfZ * 2)), 0.0145, mats.withy, 5));
  round(high + 0.03, 0.014, 0.018, 0, mats.withy);
  for (const side of [-1, 1]) {
    fine(board(node, 0.04, 0.13, 0.008, side * 0.2, high - 0.09, halfZ + 0.022, mats.leather, { ease: 0.002 }));
    fine(add(node, shapes.torus(0.018, 0.004, 5, 12), mats.gold, side * 0.2, high - 0.03, halfZ + 0.029));
  }
}

/** a coopered lid's round, for what's thrown over it: its middle (y) and its radius (m) */
const DOME = { y: 0.432, r: 0.262 };

/** A cloth thrown over a coopered lid. */
function thrownOver(node: Node, mats: CastleMats, cloth: Woven, x: number): void {
  overARail(framed(node, x, 0, 0, 0.03), mats.woollen, DOME.y, 0, DOME.r, { wide: 0.46, front: 0.2, back: 0.24, folds: 3, deep: 0.03, seed: x * 9 + 2,
    patch: wovenPatch(cloth) });
}

/** A rider's trunk, by his number, and what he left on it. */
export function ridersTrunk(node: Node, mats: CastleMats, number: number): void {
  const top = TRUNK.top;
  switch (number % 9) {
    case 0:
      chest(node, mats, 0, 0, TRUNK.wide);
      return thrownOver(node, mats, 'red', 0.1);
    case 1:
      hideTrunk(node, mats);
      return boots(node, mats, 0.56, 0.02, 0.38);
    case 2:
      paintedCoffer(node, mats, mats.paintBlue);
      bookPile(node, mats, -0.16, top, 0, 2, number + 5);
      return void vessel(node, CUP, 0.16, top, 0.04, mats.steel, 14);
    case 3:
      hamper(node, mats);
      foldedUp(node, mats, 'linen', 0.36, 0.27, 0.05, 3, -0.08, 0.466, 0, 0.06);
      return foldedUp(node, mats, 'blue', 0.34, 0.26, 0.05, 3, -0.07, 0.516, 0.005, -0.05);
    case 4:
      paintedCoffer(node, mats, mats.paintRed);
      return lute(framed(node, 0.02, top, 0.02, 1.35), mats);
    case 5:
      hideTrunk(node, mats);
      return boots(node, mats, 0.56, 0.02, 0.34);
    case 6:
      chest(node, mats, 0, 0, TRUNK.wide);
      return thrownOver(node, mats, 'blue', -0.09);
    case 7:
      paintedCoffer(node, mats, mats.paintGreen);
      sheetOf(node, mats, 'letter', 0.19, 0.26, -0.08, top, 0, 0.3);
      glove(node, mats, 0.14, top, 0.02, 0.5, 1);
      glove(node, mats, 0.2, top + 0.012, -0.03, 0.2, -1);
      return chamberstick(node, mats, -0.31, top, 0.12, 0.1);
    default:
      hamper(node, mats);
      return openHelm(node, mats, 0.04, 0.545, 0, 3.4);
  }
}

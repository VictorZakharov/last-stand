// The kitchen's working walls: the crocks' long shelves with the copper moulds over them, the cook's tools on their rail,
// the stone sink and its drainer, the bread peels crossed over the tuns, and a low bench where the roots are peeled.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { stoodDish } from './casework';
import { newOutline, sawnOut } from './eased';
import { crock } from './food';
import { board, fine, framed, frieze, raked, stud, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bucket } from './stores';
import { bent, jug, mug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A shelf on two sawn brackets, `wide` and `deep`, its top at y. */
function bracketed(node: Node, mats: CastleMats, wide: number, deep: number, y: number): void {
  board(node, wide, 0.035, deep, 0, y - 0.035, deep / 2, mats.planks);
  frieze(node, mats, 'pearls', wide - 0.04, 0.026, 0, y - 0.018, deep);
  for (const side of [-1, 1]) {
    const cut = newOutline();
    cut.moveTo(0, 0);
    cut.quadraticCurveTo(0.03, 0.12, deep * 0.82, 0.17);
    cut.lineTo(deep * 0.82, 0.2);
    cut.lineTo(0, 0.2);
    add(node, sawnOut(cut, 0.04, 5), mats.timber, side * (wide / 2 - 0.24), y - 0.235, 0.002).rotation.y = -Math.PI / 2;
  }
}

/** A copper mould hung by its ring: a fluted dome, its crown a rose. */
function mould(node: Node, mats: CastleMats, x: number, y: number, r: number): void {
  const one = framed(node, x, y - r, 0.03);
  const flutes = 8;
  const dome = shapes.sphere(r, flutes * 3, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const { position } = dome.attributes;
  for (let k = 0; k < position.count; k++) {
    const angle = Math.atan2(position.getY(k), position.getX(k));
    const out = Math.hypot(position.getX(k), position.getY(k)) / r;
    const cut = 1 + 0.09 * out * Math.cos(angle * flutes);
    position.setXYZ(k, position.getX(k) * cut, position.getY(k) * cut, position.getZ(k) * 0.62);
  }
  dome.computeVertexNormals();
  fine(add(one, dome, mats.copper));
  fine(add(one, shapes.torus(r * 1.03, 0.006, 4, 18), mats.copper, 0, 0, 0.004));
  fine(add(one, shapes.torus(0.014, 0.004, 4, 10), mats.iron, 0, r + 0.012, 0));
  stud(node, x, y + 0.004, 0.03, 0.007, mats.iron);
}

/** The crocks' shelves, `wide` about x, the lower at y: jars under cloth and lid by turns, and a row of moulds over them. */
export function crockShelves(node: Node, mats: CastleMats, wide: number, y: number): void {
  const rng = mulberry(64);
  const glazes: readonly Paint[] = [mats.glazed, mats.clay, mats.canvas, mats.clay, mats.pewter];
  for (const [level, up] of [0, 0.52].entries()) {
    bracketed(node, mats, wide, 0.3, y + up);
    let x = -wide / 2 + 0.14;
    for (let k = 0; x < wide / 2 - 0.12; k++) {
      const [r, high] = [0.062 + rng() * 0.036, 0.13 + rng() * 0.13];
      crock(node, mats, x + r, y + up, 0.15 + (rng() - 0.5) * 0.04, r, high, glazes[(k * 2 + level) % glazes.length],
        (['cloth', 'lid', 'open'] as const)[(k + level) % 3]);
      x += r * 2 + 0.035 + rng() * 0.05;
    }
  }
  const count = Math.round(wide / 0.34);
  board(node, wide - 0.1, 0.06, 0.03, 0, y + 1.19, 0.015, mats.timber);
  for (let k = 0; k < count; k++) mould(node, mats, ((k + 0.5) / count - 0.5) * (wide - 0.16), y + 1.21, [0.115, 0.085, 0.1][k % 3]);
}

/** The cook's tools on an iron rail at y, `wide` about x: ladles, a skimmer, a fork, spoons, a whisk and a sieve. */
export function toolRail(node: Node, mats: CastleMats, wide: number, y: number): void {
  pole(node, V(-wide / 2, y, 0.07), V(wide / 2, y, 0.07), 0.009, mats.iron, 7);
  for (const side of [-1, 0, 1]) {
    fine(pole(node, V(side * (wide / 2 - 0.05), y, 0), V(side * (wide / 2 - 0.05), y, 0.07), 0.008, mats.iron, 6));
    stud(node, side * (wide / 2 - 0.05), y, 0.004, 0.022, mats.iron);
  }
  const kinds = ['ladle', 'skimmer', 'fork', 'spoon', 'ladle', 'whisk', 'spoon', 'sieve'] as const;
  kinds.forEach((kind, k) => {
    const one = framed(node, ((k + 0.5) / kinds.length - 0.5) * (wide - 0.12), y, 0.085);
    one.rotation.z = ((k * 7) % 5 - 2) * 0.012;
    fine(add(one, shapes.torus(0.012, 0.0028, 4, 9, Math.PI * 1.4), mats.iron, 0, -0.003, -0.008));
    const wood = kind === 'spoon';
    const long = kind === 'sieve' ? 0.12 : 0.27 + (k % 3) * 0.03;
    const shaft: Paint = wood ? mats.planks : mats.iron;
    fine(pole(one, V(0, -0.015, 0), V(0, -long, 0), wood ? 0.0085 : 0.0055, shaft, 6));
    const end = -long;
    if (kind === 'ladle') fine(add(one, shapes.sphere(0.046, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), k ? mats.copper : mats.pewter, 0, end + 0.005, 0.034));
    else if (kind === 'skimmer') {
      fine(add(one, shapes.cylinder(0.06, 0.052, 0.008, 16).rotateX(Math.PI / 2), mats.copper, 0, end - 0.055, 0));
      for (let hole = 0; hole < 8; hole++) stud(one, Math.cos((TAU * hole) / 8) * 0.032, end - 0.055 + Math.sin((TAU * hole) / 8) * 0.032, 0.0045, 0.004, mats.dark);
    } else if (kind === 'fork') {
      for (const side of [-1, 1]) fine(bent(one, [V(0, end + 0.01, 0), V(side * 0.024, end - 0.015, 0), V(side * 0.022, end - 0.12, 0.004)], 0.0045, mats.iron, 6, 5));
    } else if (kind === 'spoon') fine(add(one, shapes.sphere(1, 9, 6).scale(0.03, 0.045, 0.01), mats.planks, 0, end - 0.035, 0));
    else if (kind === 'whisk') {
      for (let wire = 0; wire < 5; wire++) {
        const angle = (Math.PI * wire) / 5;
        const [cos, sin] = [Math.cos(angle) * 0.036, Math.sin(angle) * 0.036];
        fine(bent(one, [V(0, end, 0), V(cos, end - 0.09, sin), V(0, end - 0.15, 0), V(-cos, end - 0.09, -sin), V(0, end, 0)], 0.0022, mats.pewter, 14, 3));
      }
    } else {
      fine(add(one, shapes.torus(0.1, 0.014, 5, 22), mats.planks, 0, end - 0.1, 0));
      fine(add(one, shapes.circle(0.098, 22), mats.sack, 0, end - 0.1, 0.002));
    }
  });
}

/** The sink: a trough of stone on two piers with water in it, a grooved drainer with plates stood on it, its pail under. */
export function sink(node: Node, mats: CastleMats): void {
  const [wide, deep, top] = [1.05, 0.56, 0.86];
  const middle = 0.3;
  for (const side of [-1, 1]) board(node, 0.17, top - 0.26, deep - 0.06, side * (wide / 2 - 0.12), 0, middle, mats.trim, { ease: 0.012 });
  board(node, wide, 0.07, deep, 0, top - 0.27, middle, mats.trim, { ease: 0.014 });
  for (const side of [-1, 1]) {
    board(node, wide, 0.22, 0.07, 0, top - 0.2, middle + side * (deep / 2 - 0.035), mats.trim, { ease: 0.014 });
    board(node, 0.07, 0.22, deep - 0.13, side * (wide / 2 - 0.035), top - 0.2, middle, mats.trim, { ease: 0.012 });
  }
  frieze(node, mats, 'arcade', wide - 0.12, 0.11, 0, top - 0.1, middle + deep / 2, { material: mats.carvedStone });
  fine(board(node, wide - 0.14, 0.008, deep - 0.14, 0, top - 0.075, middle, mats.water, { ease: 0 }));
  // (what's in to soak, and the cloth over its edge)
  stoodDish(node, mats, -0.2, top - 0.12, middle - 0.05, mats.glazed, 1.3);
  const cloth = board(node, 0.26, 0.2, 0.012, 0.3, top - 0.17, middle + deep / 2 + 0.01, mats.blue, { ease: 0.005 });
  cloth.rotation.x = 0.03;
  fine(board(node, 0.26, 0.012, 0.1, 0.3, top + 0.0005, middle + deep / 2 - 0.03, mats.blue, { ease: 0.005 }));
  // --- the drainer beside it, on a turned leg ---
  const drain = framed(node, wide / 2 + 0.36, 0, middle);
  board(drain, 0.7, 0.045, deep - 0.04, 0, top - 0.055, 0, mats.planks);
  for (let k = 0; k < 6; k++) fine(board(drain, 0.62, 0.012, 0.014, 0, top - 0.011, -0.19 + k * 0.076, mats.planks, { ease: 0.003 }));
  for (const side of [-1, 1]) turned(drain, 'post', 0.034, top - 0.055, 0.29, 0, side * 0.19, mats.timber, 9);
  board(drain, 0.05, 0.06, 0.4, 0.29, 0.2, 0, mats.timber);
  for (const z of [-0.11, 0.03]) pole(drain, V(-0.28, top + 0.075, z), V(0.12, top + 0.075, z), 0.008, mats.planks, 6);
  for (let k = 0; k < 5; k++) {
    const plate = fine(vessel(drain, [[0, 0], [0.075, 0], [0.12, 0.014], [0.122, 0.018], [0.075, 0.009], [0, 0.008]], -0.23 + k * 0.078, top + 0.12, -0.04,
      k % 2 ? mats.glazed : mats.pewter, 18));
    plate.rotation.z = Math.PI / 2 - 0.12;
  }
  mug(drain, 0.23, top, 0.1, mats.clay, 0.6);
  jug(drain, 0.23, top, -0.1, mats.clay, 2.2, 0.85);
  bucket(node, mats, 0.02, 0, middle + 0.02);
}

/** A roller towel and a shelf of mugs over the sink, its shelf at y. */
export function overSink(node: Node, mats: CastleMats, y: number): void {
  bracketed(node, mats, 1.5, 0.22, y);
  for (let k = 0; k < 6; k++) mug(node, -0.6 + k * 0.17, y, 0.11, k % 3 === 1 ? mats.pewter : mats.clay, k * 1.3);
  jug(node, 0.5, y, 0.11, mats.glazed, 0.7, 0.9);
  const roller = framed(node, 0.95, y - 0.3, 0);
  for (const side of [-1, 1]) board(roller, 0.03, 0.12, 0.13, side * 0.21, -0.06, 0.065, mats.timber);
  pole(roller, V(-0.2, 0, 0.09), V(0.2, 0, 0.09), 0.018, mats.planks, 8);
  for (const z of [0.068, 0.111]) fine(board(roller, 0.33, 0.52, 0.006, 0, -0.5, z, mats.canvas, { ease: 0.002 }));
  for (const up of [-0.44, -0.4]) fine(board(roller, 0.33, 0.012, 0.0075, 0, up, 0.1115, mats.blue, { ease: 0 }));
}

/** Two bread peels crossed on their pegs, a sieve on either side of them, their crossing at y. */
export function peels(node: Node, mats: CastleMats, y: number): void {
  for (const side of [-1, 1]) {
    const one = framed(node, 0, y, 0.045 + (side + 1) * 0.018);
    one.rotation.z = side * 0.72;
    pole(one, V(0, -0.78, 0), V(0, 0.42, 0), 0.016, mats.planks, 8);
    const pan = newOutline();
    pan.moveTo(-0.03, 0.38);
    pan.quadraticCurveTo(-0.15, 0.44, -0.15, 0.56);
    pan.lineTo(-0.14, 0.86);
    pan.quadraticCurveTo(0, 0.92, 0.14, 0.86);
    pan.lineTo(0.15, 0.56);
    pan.quadraticCurveTo(0.15, 0.44, 0.03, 0.38);
    add(one, sawnOut(pan, 0.018, 6), mats.planks);
    stud(node, side * 0.3, y - 0.36, 0.09, 0.012, mats.iron);
    const hoop = framed(node, side * 1.02, y + 0.16, 0.05);
    vessel(hoop, [[0.2, 0], [0.208, 0], [0.208, 0.085], [0.2, 0.085], [0.2, 0.002]], 0, 0, 0, mats.planks, 26).rotation.x = Math.PI / 2;
    fine(add(hoop, shapes.circle(0.2, 26), mats.sack, 0, 0, 0.012));
    for (let k = -3; k <= 3; k++) fine(board(hoop, 0.004, Math.sqrt(0.04 - (k * 0.05) ** 2) * 2, 0.003, k * 0.05, -Math.sqrt(0.04 - (k * 0.05) ** 2), 0.015,
      mats.leather, { ease: 0 }));
    stud(node, side * 1.02, y + 0.375, 0.05, 0.01, mats.iron);
  }
}

/** A turnip lying at (x, y, z): white below, purple at its shoulder, its leaves cut to a stub. */
function turnip(node: Node, mats: CastleMats, x: number, y: number, z: number, r: number, lean: number): void {
  const one = framed(node, x, y + r * 0.92, z, lean * 3);
  one.rotation.z = lean;
  fine(add(one, shapes.sphere(r, 12, 8, 0, TAU, Math.PI * 0.42, Math.PI * 0.58), mats.canvas));
  fine(add(one, shapes.sphere(r * 1.004, 12, 5, 0, TAU, 0, Math.PI * 0.44), mats.turnip));
  fine(pole(one, V(0, -r * 0.9, 0), V(r * 0.2, -r * 1.5, 0), r * 0.09, mats.canvas, 5));
  for (const side of [-1, 0, 1]) fine(pole(one, V(side * r * 0.12, r * 0.9, 0), V(side * r * 0.35, r * 1.4, side * r * 0.1), r * 0.09, mats.leaf, 5));
}

/** Where the roots are peeled: a low bench on raked legs, those done in a bowl of water, those to do heaped by a knife. */
export function peelingBench(node: Node, mats: CastleMats): void {
  const high = 0.56;
  board(node, 1.15, 0.055, 0.48, 0, high - 0.055, 0, mats.planks);
  for (const x of [-0.42, 0.42]) for (const z of [-0.14, 0.14]) raked(node, 'post', 0.032, V(x * 1.14, 0, z * 1.35), V(x, high - 0.055, z), mats.timber, 9);
  for (const x of [-0.45, 0.45]) board(node, 0.045, 0.05, 0.3, x, 0.17, 0, mats.timber);
  vessel(node, [[0, 0], [0.12, 0], [0.15, 0.03], [0.205, 0.11], [0.21, 0.118], [0.198, 0.116], [0.14, 0.036], [0, 0.03]], -0.32, high, 0.02, mats.clay, 22);
  fine(add(node, shapes.circle(0.19, 20).rotateX(-Math.PI / 2), mats.pool, -0.32, high + 0.1, 0.02));
  for (const [x, z] of [[-0.38, 0.05], [-0.27, -0.04], [-0.3, 0.1]]) fine(add(node, shapes.sphere(0.045, 10, 7), mats.canvas, x, high + 0.098, z));
  const heap: readonly (readonly [number, number, number, number])[] = [[0.14, 0, -0.08, 0.05], [0.26, 0, -0.03, 0.056], [0.38, 0, -0.1, 0.047],
    [0.31, 0, 0.09, 0.052], [0.17, 0, 0.07, 0.045], [0.24, 0.075, 0.02, 0.05]];
  heap.forEach(([x, up, z, r], k) => turnip(node, mats, x, high + up, z, r, ((k * 5) % 4 - 1.5) * 0.4));
  const knife = framed(node, 0.0, high + 0.004, 0.17, 0.5);
  fine(board(knife, 0.12, 0.003, 0.022, 0.06, 0, 0, mats.steel, { ease: 0 }));
  fine(board(knife, 0.085, 0.014, 0.018, -0.042, 0, 0, mats.timber, { ease: 0.004 }));
  for (let k = 0; k < 6; k++) {
    const curl = fine(add(node, shapes.torus(0.02 + (k % 3) * 0.006, 0.0035, 3, 9, 4.2), k % 2 ? mats.turnip : mats.canvas, 0.02 + (k % 3) * 0.05 - 0.05,
      high + 0.005, -0.16 + Math.floor(k / 3) * 0.05));
    curl.rotation.set(Math.PI / 2, 0, k * 1.7);
  }
}

// The gardener's things by the north bed (garden.ts): his barrow with its load of leaf mould, the tools laid in it, his
// copper can and a stack of pots.
import { byFountain } from '../../data/castleGarden';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { standing } from '../solids';
import type { Planting } from './greenery';
import { board, fine, framed, stud, turned } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { cartWheel } from './smithy';
import { bucket } from './stores';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The barrow (its wheel to +z, its handles to -z). */
function barrow(node: Node, mats: CastleMats): void {
  for (const s of [-1, 1]) {
    // (a shaft each side from the wheel's axle to a handle, a leg under it)
    pole(node, V(s * 0.13, 0.25, 0.86), V(s * 0.3, 0.5, -0.62), 0.03, mats.timber, 7);
    pole(node, V(s * 0.3, 0.5, -0.62), V(s * 0.315, 0.54, -0.98), 0.021, mats.planks, 8);
    board(node, 0.055, 0.42, 0.065, s * 0.265, 0, -0.36, mats.timber, { ease: 0.01 });
    fine(bent(node, [V(s * 0.265, 0.12, -0.33), V(s * 0.25, 0.25, -0.18), V(s * 0.235, 0.37, -0.05)], 0.014, mats.iron, 6, 5));
    // (its side: two planks leaning out, held by staves)
    const side = framed(node, s * 0.27, 0.43, -0.02);
    side.rotation.z = -s * 0.2;
    for (const y of [0, 0.15]) board(side, 0.026, 0.144, 0.92 + y * 0.35, 0, y, 0, mats.planks, { ease: 0.007 });
    for (const z of [-0.36, 0, 0.36]) {
      board(side, 0.022, 0.33, 0.05, s * 0.024, -0.03, z, mats.timber, { ease: 0.006 });
      for (const y of [0.05, 0.22]) stud(framed(side, s * 0.036, y, z, (s * Math.PI) / 2), 0, 0, 0, 0.009, mats.iron);
    }
  }
  board(node, 0.36, 0.05, 0.05, 0, 0.33, -0.34, mats.timber, { ease: 0.01 });
  for (let k = 0; k < 4; k++) board(node, 0.128, 0.028, 0.88, (k - 1.5) * 0.132, 0.405, -0.02, mats.planks, { ease: 0.006 });
  for (const [z, lean, high] of [[0.43, 0.26, 0.36], [-0.46, -0.12, 0.27]]) {
    const end = framed(node, 0, 0.43, z);
    end.rotation.x = lean;
    for (let k = 0; k < 2; k++) board(end, 0.55 + k * 0.05, high / 2 - 0.006, 0.026, 0, (k * high) / 2, 0, mats.planks, { ease: 0.007 });
  }
  cartWheel(framed(node, 0, 0.235, 0.86, Math.PI / 2), mats, 0.235);
  pole(node, V(-0.17, 0.235, 0.86), V(0.17, 0.235, 0.86), 0.017, mats.iron, 7);
  // --- its load, his spade and his fork in it ---
  add(node, shapes.sphere(0.36, 14, 6, 0, TAU, 0, Math.PI / 2).scale(0.74, 0.55, 1.12), mats.earth, 0, 0.5, 0);
  tool(node, mats, V(0.14, 0.62, 0.16), V(0.2, 0.86, -0.98), false);
  tool(node, mats, V(-0.12, 0.66, 0.1), V(-0.14, 0.82, -1.0), true);
}

/** A spade, or a `fork`, its head in at `from` and its handle's end at `to`. */
function tool(node: Node, mats: CastleMats, from: Vec3, to: Vec3, fork: boolean): void {
  const laid = new Node();
  laid.position.copy(from);
  laid.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  node.add(laid);
  const long = from.distanceTo(to);
  pole(laid, V(0, 0, 0), V(0, long, 0), 0.015, mats.planks, 7);
  turned(framed(laid, -0.055, long, 0), 'short', 0.014, 0.11, 0, 0, 0, mats.planks, 7).rotation.z = -Math.PI / 2;
  fine(add(laid, shapes.cylinder(0.02, 0.022, 0.16, 8), mats.iron, 0, 0.05, 0));
  if (!fork) {
    board(laid, 0.17, 0.26, 0.009, 0, -0.27, 0, mats.steel, { ease: 0.002 });
    return;
  }
  board(laid, 0.17, 0.02, 0.016, 0, -0.03, 0, mats.iron, { ease: 0.004 });
  for (let k = 0; k < 4; k++) fine(pole(laid, V((k - 1.5) * 0.05, -0.02, 0), V((k - 1.5) * 0.048, -0.27, 0.02), 0.006, mats.steel, 5));
}

/** A clay pot `size` round at its lip, on y. */
function pot(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number): void {
  vessel(node, [[0, 0], [0.64, 0], [0.86, 1.4], [1, 1.42], [1, 1.78], [0.88, 1.78], [0.84, 1.5], [0, 1.5]].map(([r, up]) => [r * size, up * size] as [number,
    number]), x, y, z, mats.clay, 14);
}

/** The gardener's barrow by the bed, his can, a pail of cuttings and his pots. */
export function gardenersThings(yard: Yard, planting: Planting): void {
  const { mats, group, obstacles } = yard;
  const [bx, bz] = byFountain(-10.6, 8.6);
  const cart = at(yard, 'gardener barrow', bx, bz, 2.5);
  barrow(cart, mats);
  standing(cart, group, obstacles);
  const rng = mulberry(29);
  for (let k = 0; k < 9; k++) planting.tuft(bx + Math.sin(k * 2.4) * 0.2, 0.68 + rng() * 0.05, bz + Math.cos(k * 2.4) * 0.22, 0.24, k % 3 ? 0x6d9150 : 0x8a7a45);
  const can = at(yard, 'watering can', bx + 1.0, bz + 0.7, 0.8);
  vessel(can, [[0, 0], [0.145, 0], [0.15, 0.012], [0.138, 0.03], [0.13, 0.25], [0.138, 0.262], [0.12, 0.275], [0.075, 0.295], [0, 0.297]], 0, 0, 0, mats.copper, 20);
  for (const y of [0.05, 0.215]) fine(add(can, shapes.torus(0.137, 0.005, 5, 20).rotateX(Math.PI / 2), mats.copper, 0, y, 0));
  bent(can, [V(0, 0.06, 0.12), V(0, 0.12, 0.23), V(0, 0.29, 0.35), V(0, 0.35, 0.43)], 0.018, mats.copper, 10, 8);
  fine(add(can, shapes.cylinder(0.055, 0.02, 0.06, 14).rotateX(1.0), mats.copper, 0, 0.365, 0.455));
  bent(can, [V(0, 0.25, 0.1), V(0, 0.41, 0.07), V(0, 0.42, -0.06), V(0, 0.27, -0.15), V(0, 0.12, -0.13)], 0.011, mats.copper, 12, 7);
  bucket(can, mats, 0.45, 0, 0.1);
  standing(can, group, obstacles);
  // (his pots: a nest of them on its side, three stood, one planted up)
  const pots = at(yard, 'garden pots', bx + 0.4, bz + 1.35, 0.3);
  const nest = framed(pots, -0.1, 0.105, 0.32, 1.1);
  nest.rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k++) pot(nest, mats, 0, k * 0.055, 0, 0.1);
  for (const [x, y, z, size] of [[0.22, 0, 0, 0.12], [0.22, 0.2, 0, 0.11], [-0.12, 0, -0.06, 0.13]]) pot(pots, mats, x, y, z, size);
  standing(pots, group, obstacles);
  const planted = V(-0.12, 0.27, -0.06).applyAxisAngle(V(0, 1, 0), 0.3);
  planting.tuft(bx + 0.4 + planted.x, planted.y, bz + 1.35 + planted.z, 0.32, 0x5f8f38);
  for (let k = 0; k < 4; k++) planting.flower(bx + 0.4 + planted.x + Math.sin(k * 1.7) * 0.07, 0.36 + k * 0.012,
    bz + 1.35 + planted.z + Math.cos(k * 1.7) * 0.07, 0.1, 0xe0a326, 0.4, k * 1.7);
}

// The armourer's work away from his bench: a shoulder being planished over its stake, and mail scoured in its barrel.
import { valueNoise3 } from '../../core/patterns';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { boxUVs } from '../rockGeo';
import { gathered } from './drapery';
import { board, fine, framed, stud } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { basket, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the mail in the barrel's door has this many of its map's tiles a metre, as a shirt laid in folds has */
const RINGS = 2.7;

/** A steel dome with a rolled gilt edge, lying open side down at (x, y, z). */
function pauldron(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number, lames: number): Node {
  const one = framed(node, x, y, z);
  for (let k = 0; k < lames; k++) {
    const [w, h, d] = [size * (1 - k * 0.1), size * (0.62 - k * 0.05), size * (1.12 - k * 0.08)];
    const lame = framed(one, 0, k * size * 0.17, k * size * -0.02);
    add(lame, shapes.sphere(1, 22, 8, 0, TAU, 0, Math.PI * 0.5).scale(w, h, d), mats.steel);
    fine(add(lame, shapes.torus(1, 0.045, 5, 26).rotateX(Math.PI / 2), mats.wornGold)).scale.set(w, 0.1, d);
  }
  return one;
}

/** An oak stump with a ball stake let into it, a half-made shoulder on the stake; hammers hung round it, the lames cut out
 *  for the next one in a basket at its foot. */
export function planishing(node: Node, mats: CastleMats): void {
  const outline = [[0.27, 0], [0.265, 0.03], [0.245, 0.09], [0.235, 0.3], [0.24, 0.52], [0.236, 0.55]] as const;
  vessel(node, outline, 0, 0, 0, mats.bark, 20);
  add(node, shapes.circle(0.236, 20).rotateX(-Math.PI / 2), mats.crumb, 0, 0.55, 0);
  for (const y of [0.12, 0.45]) vessel(node, [[0.238, -0.017], [0.249, -0.017], [0.249, 0.017], [0.238, 0.017]], 0, y, 0, mats.cast, 22);
  // --- the stake: a square foot, a waist, a ball for its head ---
  board(node, 0.09, 0.045, 0.09, 0, 0.55, 0, mats.cast, { ease: 0.008 });
  vessel(node, [[0.036, 0], [0.026, 0.05], [0.022, 0.15], [0.03, 0.2], [0.05, 0.225], [0.062, 0.262], [0.056, 0.3], [0.03, 0.325], [0, 0.332]], 0, 0.593, 0,
    mats.steel, 18);
  const work = pauldron(node, mats, 0.02, 0.81, -0.045, 0.165, 4);
  work.rotation.set(0.62, 0.5, 0.12);
  // (the hammer's marks on it: a row of small flats not yet smoothed)
  for (let k = 0; k < 9; k++) {
    const [turn, up] = [0.5 + (k % 5) * 0.23, 0.55 + Math.floor(k / 5) * 0.24];
    const mark = fine(add(work, shapes.circle(0.0095, 8), mats.pewter));
    const out = V(Math.sin(turn) * Math.cos(up) * 0.165, Math.sin(up) * 0.165 * 0.62, Math.cos(turn) * Math.cos(up) * 0.165 * 1.12);
    mark.position.copy(out).multiplyScalar(1.006);
    mark.lookAt(mark.position.clone().multiplyScalar(2).applyQuaternion(work.quaternion).add(work.position));
  }
  // --- its hammers, head up, in a leather band round the stump ---
  vessel(node, [[0.238, -0.03], [0.247, -0.03], [0.247, 0.03], [0.238, 0.03]], 0, 0.34, 0, mats.leather, 22);
  for (const [turn, head] of [[0.5, 0], [0.95, 1], [1.4, 0], [2.1, 1]] as const) {
    const hung = framed(node, Math.sin(turn) * 0.262, 0.2, Math.cos(turn) * 0.262, turn);
    fine(pole(hung, V(0, 0, 0), V(0, 0.27, 0), 0.0095, mats.planks, 7));
    if (head) fine(add(hung, shapes.cylinder(0.02, 0.02, 0.1, 10).rotateZ(Math.PI / 2), mats.steel, 0, 0.27, 0));
    else fine(board(hung, 0.11, 0.032, 0.032, 0, 0.255, 0, mats.cast, { ease: 0.006 }));
  }
  basket(node, mats, 0.44, 0, 0.16, mats.leather, 0.8);
  for (let k = 0; k < 4; k++) {
    const lame = pauldron(node, mats, 0.41 + (k % 2) * 0.07, 0.19 + k * 0.022, 0.12 + (k % 3) * 0.05, 0.085, 1);
    lame.rotation.set(0.5 - k * 0.3, k * 1.3, 0.3);
  }
}

/** The scouring barrel on its cradle, turned by a crank: sand and vinegar in it, and a mail shirt drawn half out at its door. */
export function scouringBarrel(node: Node, mats: CastleMats): void {
  const [axle, long] = [0.62, 0.84];
  for (const side of [-1, 1]) {
    const x = side * (long / 2 + 0.09);
    for (const end of [-1, 1]) board(framed(node, x, 0, end * 0.17), 0.07, axle - 0.02, 0.07, 0, 0.03, 0, mats.timber, { ease: 0.01 });
    board(node, 0.085, 0.06, 0.6, x, 0, 0, mats.timber, { ease: 0.012 });
    board(node, 0.085, 0.1, 0.44, x, axle - 0.05, 0, mats.timber, { ease: 0.012 });
    fine(add(node, shapes.cylinder(0.036, 0.036, 0.1, 12).rotateZ(Math.PI / 2), mats.cast, x, axle, 0));
  }
  board(node, long + 0.13, 0.05, 0.06, 0, 0.12, 0, mats.timber);
  // --- the barrel: twelve staves about its axle, three hoops, its ends in ---
  const cask = framed(node, 0, axle, 0);
  cask.rotation.x = 0.35;
  const [r, belly] = [0.265, 0.045];
  const staves = 14;
  for (let k = 0; k < staves; k++) {
    // (two staves off it: its door)
    if (k === 0 || k === 1) continue;
    const turn = (TAU * k) / staves;
    const stave = shapes.box(long, 2 * (r + belly) * Math.tan(Math.PI / staves) - 0.004, 0.022, 8, 1, 1);
    const { position } = stave.attributes;
    for (let at = 0; at < position.count; at++) {
      const share = 1 - ((position.getX(at) * 2) / long) ** 2;
      position.setXYZ(at, position.getX(at), position.getY(at) * (0.86 + 0.14 * share), position.getZ(at) + r + belly * share);
    }
    stave.computeVertexNormals();
    add(cask, stave.rotateX(-turn), k % 3 ? mats.planks : mats.timber);
  }
  for (const x of [-0.33, 0, 0.33]) {
    const out = r + belly * (1 - ((x * 2) / long) ** 2) + 0.02;
    vessel(cask, [[out - 0.003, -0.02], [out + 0.005, -0.02], [out + 0.005, 0.02], [out - 0.003, 0.02]], x, 0, 0, mats.cast, 28).rotation.z = Math.PI / 2;
  }
  for (const side of [-1, 1]) add(cask, shapes.circle(r - 0.004, 24).rotateY((side * Math.PI) / 2), mats.planks, side * (long / 2 - 0.05), 0, 0);
  fine(pole(node, V(-long / 2 - 0.16, axle, 0), V(long / 2 + 0.2, axle, 0), 0.021, mats.cast, 9));
  // --- its crank ---
  const crank = framed(node, long / 2 + 0.2, axle, 0);
  crank.rotation.x = 0.7;
  fine(board(crank, 0.022, 0.25, 0.034, 0, -0.02, 0, mats.cast, { ease: 0.005 }));
  fine(add(crank, shapes.cylinder(0.018, 0.021, 0.13, 10).rotateZ(Math.PI / 2), mats.planks, 0.075, 0.21, 0));
  stud(framed(crank, 0.012, 0, 0, Math.PI / 2), 0, 0, 0, 0.022, mats.steel);
  // --- the shirt half out of it, over its edge and down; the sand it's rolled in, in a pail ---
  const shirt = framed(node, -0.05, 0, 0.345, 0.06);
  gathered(shirt, mats.mail, 0, 0.34, 0, 0.52, (down) => 0.17 + 0.05 * down, { folds: 6, deep: 0.16, flat: 0.28, rows: 10 });
  // (what's still in the door: a heap of it, folded on itself)
  for (const [x, y, z, w, h, d, seed] of [[-0.05, 0.86, 0.2, 0.24, 0.075, 0.17, 1], [-0.13, 0.83, 0.05, 0.17, 0.07, 0.13, 5], [0.08, 0.84, 0.08, 0.16, 0.06,
    0.13, 9]]) {
    const heap = shapes.sphere(1, 26, 16);
    const { position } = heap.attributes;
    for (let k = 0; k < position.count; k++) {
      const [ax, ay, az] = [position.getX(k), position.getY(k), position.getZ(k)];
      const swell = 0.78 + 0.5 * valueNoise3(ax * 2.6 + seed, ay * 4 + seed, az * 2.6, 8);
      position.setXYZ(k, x + ax * w * swell, y + ay * h * swell, z + az * d * swell);
    }
    heap.computeVertexNormals();
    boxUVs(heap);
    // (its rings the size of the shirt's)
    const { uv } = heap.attributes;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * RINGS, uv.getY(k) * RINGS);
    add(node, heap, mats.mail);
  }
  vessel(node, [[0, 0], [0.11, 0], [0.135, 0.2], [0.14, 0.2], [0.13, 0.19], [0.126, 0.16]], 0.24, 0, 0.5, mats.planks, 16);
  for (const y of [0.05, 0.15]) vessel(node, [[0.11, -0.01], [0.1185 + y * 0.12, -0.01], [0.1195 + y * 0.12, 0.01], [0.11, 0.01]], 0.24, y, 0.5, mats.cast, 18);
  fine(add(node, shapes.circle(0.127, 18).rotateX(-Math.PI / 2), mats.straw, 0.24, 0.165, 0.5));
}

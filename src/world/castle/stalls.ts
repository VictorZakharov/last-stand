// The traders and the watch in the ward: the supply wagon in from the village, the provisions counter by the gate, the
// dyer's stall facing the arch, the bowyer's bench by the sand, and the board of the watch's orders.
import { PLACES } from '../../data/castle';
import { Node, Vec2, Vec3, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { arrow } from './arrow';
import { valance } from './drapery';
import { apple, cabbage, cheese, ham, loaf, onions } from './food';
import { board, fine, framed, panel, stud, turned, type Paint } from './joinery';
import { add, at, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { slates, SMALL_SLATE } from './roofing';
import { cartWheel } from './wheel';
import { barrel, bucket, coopered, crate, sack } from './stores';
import { basket, bent, chain, jug, logs, sheetOf, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** how much of a bolt's cloth one repeat of its weave covers (m) */
const WEAVE = 0.9;

/** A bolt's weave laid round it by the metre: a turned piece's own goes by its profile's points, and smears a pattern. */
function lapped(bolt: Mesh): void {
  const { position, uv } = bolt.geometry.attributes;
  for (let k = 0; k < uv.count; k++) {
    const [x, along, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    uv.setXY(k, uv.getX(k) * Math.round((TAU * 0.15) / WEAVE + 0.5), (along - Math.sign(along) * Math.hypot(x, z)) / WEAVE);
  }
}

/** A supply wagon, its shafts resting on their props. */
export function wagon(yard: Yard): void {
  const { mats: m } = yard;
  const cart = nook(yard, PLACES.wagon).at('supply wagon', 0, 0);
  for (let k = 0; k < 6; k++) board(cart, 0.226, 0.05, 2.35, (k - 2.5) * 0.232, 0.72, 0, m.planks);
  for (const z of [-0.95, 0, 0.95]) board(cart, 1.36, 0.08, 0.09, 0, 0.64, z, m.timber);
  board(cart, 1.5, 0.12, 0.13, 0, 0.53, 0, m.timber, { ease: 0.016 });
  fine(pole(cart, V(-1.02, 0.59, 0), V(1.02, 0.59, 0), 0.035, m.iron, 9));
  for (const s of [-1, 1]) {
    board(cart, 0.09, 0.087, 2.2, s * 0.5, 0.63, 0, m.timber);
    const wheel = framed(cart, s * 0.88, 0.6, 0, (s * Math.PI) / 2);
    cartWheel(wheel, m, 0.6);
    fine(pole(wheel, V(0, 0, 0.12), V(0, 0, 0.17), 0.03, m.iron, 8));
    fine(pole(wheel, V(0, -0.055, 0.155), V(0, 0.055, 0.155), 0.008, m.iron, 5));
    for (let k = 0; k < 3; k++) {
      board(cart, 0.036, 0.142, 2.34, s * 0.68, 0.78 + k * 0.151, 0, m.planks);
      board(cart, 1.32, 0.142, 0.036, 0, 0.775 + k * 0.151, s * 1.15, m.planks);
    }
    board(cart, 0.07, 0.04, 2.42, s * 0.68, 1.232, 0, m.timber);
    board(cart, 1.42, 0.04, 0.07, 0, 1.226, s * 1.15, m.timber);
    for (const z of [-1, -0.32, 0.32, 1]) {
      board(cart, 0.05, 0.58, 0.07, s * 0.722, 0.66, z, m.timber);
      const face = framed(cart, s * 0.747, 0, z, (s * Math.PI) / 2);
      for (const y of [0.84, 0.99, 1.14]) stud(face, 0, y, 0, 0.011, m.iron);
    }
    for (const x of [-0.45, 0.45]) {
      board(cart, 0.07, 0.56, 0.05, x, 0.68, s * 1.19, m.timber);
      const face = framed(cart, x, 0, s * 1.215, s > 0 ? 0 : Math.PI);
      for (const y of [0.84, 0.99, 1.14]) stud(face, 0, y, 0, 0.011, m.iron);
    }
    // (its shafts, a hook and a trace on each, propped)
    bent(cart, [V(s * 0.46, 0.68, 0.7), V(s * 0.47, 0.66, 1.3), V(s * 0.5, 0.5, 2.1), V(s * 0.52, 0.46, 2.55)], 0.042, m.timber, 9, 8);
    fine(vessel(framed(cart, s * 0.52, 0.462, 2.5, 0), [[0.044, -0.02], [0.05, 0], [0.044, 0.02]], 0, 0, 0, m.iron, 9)).rotation.x = Math.PI / 2;
    board(cart, 0.07, 0.5, 0.08, s * 0.49, 0, 2.06, m.timber);
    chain(cart, m, V(s * 0.48, 0.6, 1.5), V(s * 0.56, 0.22, 1.62), 0.07);
    barrel(cart, m, s * 0.31, -0.69, 0.89, 0.77);
    sack(cart, m, s * 0.32, 0.77, 0.67, 0.93);
  }
  crate(cart, m, -0.02, 0.77, -0.06, 0.58);
  // (bales of cloth over the crate, strapped down)
  for (let i = 0; i < 3; i++) {
    const [z, material] = [-0.53 + i * 0.25, i === 2 ? m.blue : m.canvas];
    const bale = framed(cart, 0, 1.46, z);
    fine(vessel(bale, [[0, -0.61], [0.03, -0.606], [0.034, -0.6], [0.06, -0.606], [0.064, -0.6], [0.09, -0.606], [0.118, -0.59], [0.121, -0.4],
      [0.112, -0.38], [0.121, -0.36], [0.121, 0.36], [0.112, 0.38], [0.121, 0.4], [0.118, 0.59],
      [0.09, 0.606], [0.064, 0.6], [0.06, 0.606], [0.034, 0.6], [0.03, 0.606], [0, 0.61]], 0, 0, 0, material, 14)).rotation.z = Math.PI / 2;
    for (const x of [-0.38, 0.38]) fine(add(bale, shapes.torus(0.119, 0.011, 5, 14).rotateY(Math.PI / 2), m.leather, x, 0, 0));
  }
  for (const x of [-0.5, 0.5]) fine(bent(cart, [V(x, 1.25, -1.17), V(x, 1.5, -0.7), V(x, 1.6, -0.28), V(x, 1.52, 0.12), V(x, 1.27, 0.32)], 0.01, m.sack, 12, 5));
  bucket(cart, m, 0.0, 0.28, -0.86);
  // (hung from a hook under the bed by two turns of rope)
  fine(add(cart, shapes.torus(0.03, 0.007, 5, 12), m.cast, 0, 0.72, -0.86));
  for (const x of [-1, 1]) fine(pole(cart, V(x * 0.15, 0.5, -0.86), V(x * 0.012, 0.7, -0.86), 0.01, m.sack, 5));
  stand(yard, cart);
}

/** A stall's striped cloth over its frame: `strips` widths sewn together, `wide` across, from `back` to `front` (z) and
 *  falling `drop` from y, sagging `sag` between, a scalloped valance along its front. */
function fly(node: Node, mats: CastleMats, cloths: readonly [Paint, Paint], strips: number, wide: number, [back, front]: readonly [number, number], y: number,
  drop: number, sag: number): void {
  const each = wide / strips;
  for (let k = 0; k < strips; k++) {
    const x = (k - (strips - 1) / 2) * each;
    const cloth = shapes.plane(each, front - back, 1, 9).rotateX(-Math.PI / 2);
    const { position } = cloth.attributes;
    for (let i = 0; i < position.count; i++) {
      const share = position.getZ(i) / (front - back) + 0.5;
      position.setY(i, y - drop * share - sag * Math.sin(share * Math.PI));
    }
    cloth.computeVertexNormals();
    add(node, cloth, cloths[k % 2], x, 0, (front + back) / 2);
    valance(node, mats, cloths[k % 2], each, 0.26, x, y - drop, front + 0.006);
    fine(add(node, shapes.sphere(0.016, 6, 5), mats.gold, x, y - drop - 0.27, front + 0.012));
    if (k) fine(bent(node, Array.from({ length: 5 }, (_, n) => V(x - each / 2, y - (drop * n) / 4 - sag * Math.sin((n / 4) * Math.PI) + 0.004,
      back + ((front - back) * n) / 4)), 0.006, mats.straw, 6, 4));
  }
}

/** A trader's scales on y: a turned stand, a beam, two brass pans on chains, weights by it. */
function scales(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const one = framed(node, x, y, z, 0.4);
  turned(one, 'bun', 0.075, 0.03, 0, 0, 0, mats.timber, 12);
  turned(one, 'pillar', 0.022, 0.32, 0, 0.03, 0, mats.gold, 10);
  const beam = framed(one, 0, 0.355, 0);
  beam.rotation.z = 0.07;
  fine(bent(beam, [V(-0.17, -0.012, 0), V(-0.08, 0.008, 0), V(0, 0.012, 0), V(0.08, 0.008, 0), V(0.17, -0.012, 0)], 0.006, mats.gold, 10, 6));
  for (const side of [-1, 1]) {
    const [px, py] = [side * 0.168, 0.343 + side * 0.012];
    for (let k = 0; k < 3; k++) {
      const angle = (TAU * k) / 3;
      fine(pole(one, V(px, py, 0), V(px + Math.cos(angle) * 0.062, py - 0.2, Math.sin(angle) * 0.062), 0.0017, mats.gold, 3));
    }
    fine(vessel(one, [[0, -0.018], [0.04, -0.012], [0.066, 0.004], [0.064, 0.006], [0.038, -0.006], [0, -0.01]], px, py - 0.205, 0, mats.gold, 14));
  }
  for (let k = 0; k < 4; k++) turned(one, 'knob', 0.012 + k * 0.003, 0.03 + k * 0.008, 0.13 + k * 0.04, 0, 0.09, mats.iron, 8);
}

/** The provisions counter, its fly well above the hero. */
export function provisions(yard: Yard): void {
  const { mats: m } = yard;
  const counter = nook(yard, PLACES.provisions).at('provisions', 0, 0);
  const top = 0.9;
  for (let k = 0; k < 5; k++) board(counter, 3.2, 0.05, 0.198, 0, top - 0.05, (k - 2) * 0.202, m.planks);
  for (const s of [-1, 1]) {
    board(counter, 0.08, 0.06, 1.02, s * 1.6, top - 0.055, 0, m.timber);
    for (const z of [-0.39, 0.39]) turned(counter, 'leg', 0.055, top - 0.14, s * 1.46, 0.09, z, m.timber, 10);
    board(counter, 0.09, 0.09, 0.92, s * 1.46, 0, 0, m.timber);
    board(counter, 0.105, 2.52, 0.105, s * 1.62, 0, -0.47, m.timber, { ease: 0.014 });
    board(counter, 0.24, 0.1, 0.24, s * 1.62, 0, -0.47, m.trim, { ease: 0.02 });
    turned(counter, 'finial', 0.055, 0.17, s * 1.62, 2.52, -0.47, m.gold, 9);
    pole(counter, V(s * 1.62, 2.44, -0.9), V(s * 1.62, 2.05, 1.12), 0.032, m.timber, 7);
    bent(counter, [V(s * 1.62, 1.62, -0.44), V(s * 1.62, 1.95, -0.2), V(s * 1.62, 2.14, 0.5)], 0.03, m.timber, 7, 7);
  }
  for (const [y, z] of [[2.41, -0.88], [2.02, 1.1]]) pole(counter, V(-1.85, y, z), V(1.85, y, z), 0.028, m.timber, 7);
  // (its front: framed panels between stiles)
  board(counter, 2.95, 0.64, 0.02, 0, 0.12, 0.37, m.planks);
  for (const y of [0.09, 0.73]) board(counter, 2.95, 0.09, 0.05, 0, y, 0.39, m.timber);
  for (let k = 0; k <= 4; k++) board(counter, 0.08, 0.6, 0.048, (k - 2) * 0.718, 0.15, 0.39, m.timber);
  for (let k = 0; k < 4; k++) panel(counter, m, 'lozenge', 0.56, 0.48, (k - 1.5) * 0.718, 0.2, 0.381, { wide: 0.03, deep: 0.014 });
  board(counter, 2.8, 0.03, 0.7, 0, 0.14, -0.05, m.planks);
  fly(counter, m, [m.red, m.canvas], 11, 3.8, [-0.92, 1.15], 2.46, 0.42, 0.09);
  // --- what's laid out: trays tipped to the buyer, scales, a cheese, a ham and strings of onions hung over ---
  const rng = mulberry(523);
  for (let tray = 0; tray < 3; tray++) {
    const box = framed(counter, (tray - 1) * 0.72 + 0.36, top + 0.02, 0.16);
    box.rotation.x = 0.2;
    board(box, 0.64, 0.02, 0.5, 0, 0, 0, m.planks);
    for (const s of [-1, 1]) {
      board(box, 0.64, 0.1, 0.02, 0, 0, s * 0.25, m.timber);
      board(box, 0.02, 0.1, 0.5, s * 0.32, 0, 0, m.timber);
    }
    for (let j = 0; j < 20; j++) {
      const upper = j >= 15;
      const px = upper ? (j % 5 - 2) * 0.115 : ((j % 5) - 2) * 0.118 + (Math.floor(j / 5) % 2) * 0.02;
      const pz = upper ? -0.04 + (j % 2) * 0.1 : (Math.floor(j / 5) - 1) * 0.145;
      const y = (upper ? 0.155 : 0.07) + rng() * 0.01;
      if (tray === 0) apple(box, m, px, y, pz, j % 4 === 1 ? m.leaf : m.red, 0.052);
      else if (tray === 1 && j < 8) cabbage(box, m, ((j % 4) - 1.5) * 0.155, 0.025 + (j > 3 ? 0.012 : 0), (Math.floor(j / 4) - 0.5) * 0.22, 0.083);
      else if (tray === 2) {
        const pear = fine(add(box, shapes.lathe([[0, -0.05], [0.03, -0.044], [0.047, -0.012], [0.036, 0.024], [0.018, 0.05],
          [0, 0.056]].map(([r, up]) => new Vec2(r, up)), 9), m.hay, px, y, pz));
        pear.rotation.set(rng() * 1.6 - 0.8, rng() * 3, rng() * 1.6 - 0.8);
      }
    }
  }
  scales(counter, m, -1.18, top, 0.2);
  cheese(counter, m, 0.15, 0.1, -0.85, top, -0.24, 0.9);
  cheese(counter, m, 0.13, 0.09, -0.83, top + 0.1, -0.25);
  for (let k = 0; k < 3; k++) loaf(counter, m, -0.35 + k * 0.27, top, -0.3, 0.2 + k * 0.2, 1);
  jug(counter, 0.62, top, -0.3, m.clay, 0.4);
  jug(counter, 0.86, top, -0.32, m.glazed, 2.2, 0.9);
  onions(counter, m, 1.15, top, -0.3, 6);
  basket(counter, m, -0.9, 0.17, -0.05, m.bread, 1);
  basket(counter, m, 0.8, 0.17, -0.05, m.red, 1);
  for (let k = 0; k < 4; k++) {
    const x = -1.2 + k * 0.8;
    fine(pole(counter, V(x, 2.36, -0.8), V(x, 2.0, -0.8), 0.005, m.sack, 4));
    if (k % 2) ham(counter, m, x, 1.86, -0.8, 0.18);
    else for (let n = 0; n < 9; n++) fine(add(counter, shapes.sphere(0.036, 8, 6), n % 3 ? m.bread : m.straw, x + Math.sin(n * 2.4) * 0.036, 2.02 - n * 0.046,
      -0.8 + Math.cos(n * 2.4) * 0.036));
  }
  stand(yard, counter, { h: 1.1 });
}

/** The order to keep the pass closed and the pinned map of the road, under a little slate roof. */
export function orders(yard: Yard): void {
  const { mats: m } = yard;
  const node = nook(yard, PLACES.orders).at('watch orders', 0, 0);
  for (const x of [-1, 1]) {
    board(node, 0.3, 0.2, 0.3, x, 0, 0, m.trim, { ease: 0.03 });
    board(node, 0.13, 2.1, 0.13, x, 0.18, 0, m.timber, { ease: 0.016 });
    bent(node, [V(x * 0.93, 1.94, 0), V(x * 0.84, 2.1, 0), V(x * 0.62, 2.2, 0)], 0.03, m.timber, 6, 7);
    for (const y of [0.24, 2.08]) board(node, 0.142, 0.045, 0.142, x, y, 0, m.iron, { ease: 0.005 });
    board(node, 0.08, 0.09, 0.78, x, 2.24, 0, m.timber);
  }
  board(node, 2.3, 0.09, 0.09, 0, 2.2, 0, m.timber);
  for (let row = 0; row < 5; row++) board(node, 1.9, 0.236, 0.032, 0, 0.8 + row * 0.24, 0, m.planks);
  for (const y of [0.75, 1.96]) board(node, 1.94, 0.07, 0.08, 0, y, 0, m.timber);
  for (const s of [-1, 1]) board(node, 0.06, 1.2, 0.07, s * 0.93, 0.78, 0, m.timber);
  // (its roof: two slopes, their ridge along it)
  for (const s of [-1, 1]) {
    // (turned about, then tipped in its own frame: a node each)
    const slope = framed(framed(node, 0, 2.56, 0, s > 0 ? 0 : Math.PI), 0, 0, 0);
    slope.rotation.x = 0.56;
    board(slope, 2.44, 0.022, 0.52, 0, -0.02, 0.26, m.boards, { ease: 0 });
    slates(slope, m, 2.5, 0.56, 60 + s, SMALL_SLATE);
    // (one slope's bargeboards a hair further out, where they cross at the ridge)
    for (const end of [-1, 1]) board(slope, 0.03, 0.1, 0.56, end * (1.238 + (s > 0 ? 0.002 : 0)), -0.08, 0.27, m.timber);
  }
  board(node, 2.52, 0.045, 0.1, 0, 2.565, 0, m.lead, { ease: 0.016 });
  for (const s of [-1, 1]) turned(node, 'finial', 0.045, 0.16, s * 1.2, 2.6, 0, m.gold, 9);
  // --- what's pinned to it ---
  const pinned = (what: 'letter' | 'chart' | 'pages', wide: number, high: number, x: number, y: number, tilt: number, seal: boolean): void => {
    const sheet = framed(node, x, y, 0.02);
    sheet.rotation.set(Math.PI / 2, 0, tilt, 'XYZ');
    const laid = framed(sheet, 0, 0, 0);
    sheetOf(laid, m, what, wide, high, 0, 0, 0);
    for (const s of [-1, 1]) fine(add(laid, shapes.sphere(0.011, 7, 5), m.iron, s * (wide / 2 - 0.03), 0.016, -high / 2 + 0.03));
    if (seal) {
      fine(vessel(laid, [[0, 0], [0.03, 0], [0.034, 0.006], [0.022, 0.012], [0, 0.009]], wide * 0.2, 0.004, high * 0.34, m.red, 12));
      for (const s of [-1, 1]) fine(board(laid, 0.016, 0.002, 0.09, wide * 0.2 + s * 0.012, 0.003, high * 0.34 + 0.06, m.red, { ease: 0 }));
    }
  };
  pinned('letter', 0.36, 0.56, -0.66, 1.44, 0.03, true);
  pinned('chart', 0.72, 0.58, -0.02, 1.4, -0.02, false);
  pinned('letter', 0.28, 0.42, 0.6, 1.54, -0.06, true);
  pinned('letter', 0.24, 0.36, 0.76, 1.22, 0.08, false);
  pinned('letter', 0.2, 0.28, -0.42, 1.08, -0.1, false);
  stand(yard, node, { h: 2.2 });
}

/** The dyer's stall facing the arch: bolts of cloth on their spindles, skeins hung to dry, a vat steeping. */
export function dyer(yard: Yard): void {
  const { mats: m } = yard;
  const frame = nook(yard, PLACES.dyer).at('cloth merchant', 0, 0);
  const top = 0.94;
  for (const s of [-1, 1]) {
    board(frame, 0.22, 0.1, 0.22, 1.46 * s, 0, -0.46, m.trim, { ease: 0.02 });
    board(frame, 0.1, 2.54, 0.1, 1.46 * s, 0, -0.46, m.timber, { ease: 0.014 });
    turned(frame, 'finial', 0.052, 0.16, 1.46 * s, 2.54, -0.46, m.gold, 9);
    turned(frame, 'leg', 0.055, top - 0.14, 1.36 * s, 0.09, 0.34, m.timber, 10);
    board(frame, 0.09, 0.09, 0.86, 1.36 * s, 0, 0, m.timber);
    pole(frame, V(1.46 * s, 2.46, -0.78), V(1.46 * s, 2.1, 1.03), 0.032, m.timber, 7);
    bent(frame, [V(1.46 * s, 1.6, -0.42), V(1.46 * s, 1.95, -0.2), V(1.46 * s, 2.18, 0.44)], 0.03, m.timber, 7, 7);
  }
  for (const [y, z] of [[2.42, -0.76], [2.07, 1.01]]) pole(frame, V(-1.66, y, z), V(1.66, y, z), 0.028, m.timber, 7);
  for (let k = 0; k < 4; k++) board(frame, 3.05, 0.05, 0.22, 0, top - 0.05, (k - 1.5) * 0.224, m.planks);
  board(frame, 2.75, 0.66, 0.02, 0, 0.14, 0.3, m.planks);
  for (const y of [0.1, 0.78]) board(frame, 2.75, 0.08, 0.05, 0, y, 0.32, m.timber);
  board(frame, 2.72, 0.03, 0.6, 0, 0.16, -0.05, m.planks);
  // (a woven valley hung over the counter's front, to be felt)
  const hung = framed(frame, -0.6, 0, 0);
  fine(board(hung, 1.22, 0.74, 0.012, 0, 0.17, 0.462, m.valley, { front: { u0: 0, u1: 1, v0: 0, v1: 1 }, ease: 0 }));
  fine(board(hung, 1.22, 0.012, 0.36, 0, top + 0.001, 0.285, m.blue, { ease: 0 }));
  for (let k = 0; k < 21; k++) fine(pole(hung, V((k / 20 - 0.5) * 1.2, 0.17, 0.462), V((k / 20 - 0.5) * 1.2, 0.11, 0.466), 0.006, m.straw, 4));
  const spare = framed(frame, 0.72, 0, 0);
  for (let k = 0; k < 3; k++) panel(spare, m, 'lozenge', 0.38, 0.5, (k - 1) * 0.4, 0.21, 0.311, { wide: 0.028, deep: 0.014 });
  fly(frame, m, [m.blue, m.canvas], 9, 3.4, [-0.8, 1.06], 2.46, 0.38, 0.06);
  const dyes = [m.blue, m.red, m.straw, m.leaf, m.canvas, m.wine, m.carpet];
  for (let k = 0; k < 7; k++) {
    const x = -1.14 + 0.376 * k, r = 0.145 + (k % 2) * 0.02, y = top + r + 0.002;
    const bolt = vessel(frame, [[0.03, -0.32], [0.05, -0.328], [0.07, -0.32], [0.09, -0.328], [r * 0.82, -0.32], [r * 0.95, -0.326], [r, -0.316], [r, 0.316],
      [r * 0.95, 0.326], [r * 0.82, 0.32], [0.09, 0.328], [0.07, 0.32], [0.05, 0.328], [0.03, 0.32]], x, y, 0.03, dyes[k], 18);
    bolt.rotation.x = Math.PI / 2;
    lapped(bolt);
    for (const z of [-0.18, 0.24]) fine(add(frame, shapes.torus(r, 0.009, 5, 18), m.leather, x, y, z));
    fine(pole(frame, V(x, y, -0.35), V(x, y, 0.41), 0.03, m.timber, 8));
    fine(add(frame, shapes.sphere(0.036, 9, 6), m.gold, x, y, 0.41));
    // (the end of the bolt, drawn off it)
    fine(board(frame, 0.006, r + 0.02, 0.6, x + r - 0.003, y - r - 0.002, 0.03, dyes[k], { ease: 0 }));
  }
  pole(frame, V(-1.5, 2.24, -0.42), V(1.5, 2.24, -0.42), 0.02, m.timber, 7);
  for (let k = 0; k < 8; k++) {
    const x = -1.2 + k * 0.34, dye = dyes[(k * 3) % 5];
    for (let n = 0; n < 3; n++) fine(add(frame, shapes.torus(0.07 + n * 0.008, 0.018, 5, 14).scale(0.66, 2.1, 1), dye, x, 2.08 - n * 0.006, -0.42 + (n - 1) * 0.03));
    fine(add(frame, shapes.torus(0.05, 0.012, 5, 10).rotateX(Math.PI / 2), m.canvas, x, 1.96, -0.42));
  }
  // (the vat beside it, a length steeping, the stick across it)
  const vat = framed(frame, 1.98, 0, 0.2);
  coopered(vat, m, [[0.3, 0], [0.33, 0.25], [0.35, 0.55]], 0, 0, 0, { hoops: [0.08, 0.46], wood: m.planks, iron: m.iron, staves: 16 });
  fine(add(vat, shapes.circle(0.33, 18).rotateX(-Math.PI / 2), m.wine, 0, 0.47, 0));
  pole(vat, V(-0.44, 0.565, 0.06), V(0.46, 0.565, -0.06), 0.016, m.planks, 7);
  for (const [x, z] of [[-0.08, 0.03], [0.1, 0.0]]) fine(add(vat, shapes.torus(0.05, 0.02, 5, 10).scale(1.4, 1, 1), m.wine, x, 0.555, z));
  stand(yard, frame, { h: 2.12 });
}

/** The bowyer's bench outside the sand: bows strung and unstrung, staves seasoning, a sheaf being fletched. */
export function bowyer(yard: Yard): void {
  const { mats: m } = yard;
  const bench = nook(yard, PLACES.bowyer).at('bowyer', 0, 0);
  const top = 0.9;
  for (let k = 0; k < 4; k++) board(bench, 2.56, 0.07, 0.196, 0, top - 0.07, (k - 1.5) * 0.2, m.planks, { ease: 0.012 });
  for (const s of [-1, 1]) {
    for (const z of [-0.29, 0.29]) pole(bench, V(s * 1.14, 0, z * 1.12), V(s * 1.05, top - 0.06, z), 0.042, m.timber, 8);
    board(bench, 0.08, 0.07, 0.72, s * 1.06, top - 0.135, 0, m.timber);
    board(bench, 0.05, 0.05, 0.6, s * 1.1, 0.26, 0, m.timber);
    board(bench, 0.09, 1.86, 0.07, s * 1.2, 0, -0.42, m.timber, { ease: 0.012 });
    turned(bench, 'finial', 0.045, 0.13, s * 1.2, 1.86, -0.42, m.timber, 8);
  }
  board(bench, 2.1, 0.05, 0.05, 0, 0.26, 0, m.timber);
  for (const y of [1.1, 1.68]) board(bench, 2.5, 0.08, 0.05, 0, y, -0.42, m.timber);
  /** a bow on pegs: `drawn` strung, its limbs round and tapering to their nocks */
  const bow = (x: number, y: number, strung: boolean): void => {
    const long = 0.86;
    const limb = (share: number): number => y - share * share * (strung ? 0.2 : 0.05);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const [from, to] = [k / 6, (k + 1) / 6];
        const mesh = pole(bench, V(x + s * from * long, limb(from), -0.36), V(x + s * to * long, limb(to), -0.36), 0.018 - k * 0.0018, m.lime, 7);
        mesh.castShadow = false;
      }
      fine(add(bench, shapes.sphere(0.012, 6, 5), m.dark, x + s * long, limb(1), -0.36));
      fine(pole(bench, V(x + s * 0.3, y - 0.03, -0.4), V(x + s * 0.3, y - 0.02, -0.32), 0.009, m.timber, 6));
    }
    const grip = fine(vessel(bench, [[0.018, -0.07], [0.022, -0.06], [0.021, 0], [0.022, 0.06], [0.018, 0.07]], x, y, -0.36, m.leather, 8));
    grip.rotation.z = Math.PI / 2;
    if (strung) fine(pole(bench, V(x - long, limb(1), -0.352), V(x + long, limb(1), -0.352), 0.0028, m.canvas, 4));
  };
  bow(0, 1.62, true);
  bow(0.05, 1.32, true);
  bow(-0.05, 1.18, false);
  // --- the bench: a sheaf being fletched, feathers, glue, a drawknife and its shavings ---
  for (let k = 0; k < 7; k++) arrow(bench, m, V(0.28, top + 0.008, -0.02 + k * 0.05), V(-0.5, top + 0.008, -0.03 + k * 0.053), k % 2 ? m.blue : m.red);
  for (let k = 0; k < 9; k++) {
    const feather = fine(add(bench, shapes.sphere(1, 6, 4).scale(0.014, 0.004, 0.06), k % 3 ? m.canvas : m.red, -0.86 + (k % 3) * 0.05,
      top + 0.005 + k * 0.002, 0.06 + Math.floor(k / 3) * 0.05));
    feather.rotation.y = 0.4 + k * 0.35;
  }
  vessel(bench, [[0, 0], [0.05, 0], [0.066, 0.03], [0.06, 0.075], [0.066, 0.085], [0.058, 0.085], [0.052, 0.05], [0, 0.045]], -0.92, top, -0.2, m.copper, 14);
  fine(pole(bench, V(-0.92, top + 0.05, -0.2), V(-0.86, top + 0.2, -0.16), 0.006, m.planks, 5));
  const knife = framed(bench, 0.5, top + 0.02, -0.18, 0.25);
  board(knife, 0.3, 0.003, 0.034, 0, 0, 0, m.steel, { ease: 0 });
  for (const s of [-1, 1]) turned(knife, 'short', 0.014, 0.1, s * 0.15, 0, 0.0, m.timber, 7).rotation.x = Math.PI / 2;
  for (let k = 0; k < 16; k++) {
    const curl = fine(add(bench, shapes.torus(0.018 + (k % 3) * 0.006, 0.004, 3, 8, 4.5), m.planks, 0.1 + Math.sin(k * 2.4) * 0.5, k < 6 ? top + 0.008 : 0.01,
      k < 6 ? -0.2 + (k % 3) * 0.04 : 0.5 + Math.cos(k * 1.7) * 0.2));
    curl.rotation.set(k, k * 1.3, 0);
  }
  // --- the quiver full, and the staves leant to season ---
  const quiver = framed(bench, 0.84, top, 0.12);
  vessel(quiver, [[0, 0], [0.085, 0], [0.095, 0.03], [0.088, 0.05], [0.1, 0.24], [0.108, 0.27], [0.098, 0.27], [0.088, 0.2], [0, 0.18]], 0, 0, 0, m.leather, 14);
  for (const y of [0.05, 0.23]) fine(add(quiver, shapes.torus(0.099 - (0.23 - y) * 0.05, 0.006, 5, 16).rotateX(Math.PI / 2), m.gold, 0, y, 0));
  for (let k = 0; k < 12; k++) {
    const angle = k * 2.4, r = 0.02 + (k / 12) * 0.05;
    const foot = V(Math.cos(angle) * r, 0.1, Math.sin(angle) * r);
    arrow(quiver, m, foot, V(foot.x * 1.9, 0.68 + (k % 3) * 0.03, foot.z * 1.9), k % 2 ? m.canvas : m.red);
  }
  for (let k = 0; k < 5; k++) pole(bench, V(-1.42 - k * 0.05, 0, -0.3 + k * 0.03), V(-1.24 + k * 0.012, 1.76, -0.4), 0.02, k % 2 ? m.lime : m.planks, 6);
  stand(yard, bench);
}

/** The night's wood stacked between stakes. */
export function woodpile(node: Node, mats: CastleMats): void {
  const wood = framed(node, 0, 0.08, -0.36);
  logs(wood, mats, 1.45, 5);
  for (const z of [-0.2, 0.18]) board(node, 1.6, 0.08, 0.09, 0, 0, z, mats.timber);
  for (const side of [-1, 1]) for (const z of [-0.2, 0.18]) pole(node, new Vec3(side * 0.8, 0, z), new Vec3(side * 0.84, 0.98, z), 0.032, mats.timber, 7);
}

/** where stores have been set down till they're wanted: under the terrace and by the gate */
const SET_DOWN = [[9.8, 2.05, 0.02], [17.4, 1.42, 0.05], [-0.9, 22.0, 2.91]] as const;
/** where the kitchen's wood is stacked, behind the keep */
const WOOD = [-25.15, -50.4, 0.98] as const;
/** Barrels, crates and sacks as a cart left them, no two heaps alike: the barrels in one node, the rest in another. */
function setDown(casks: Node, goods: Node, mats: CastleMats, nth: number): void {
  const flip = nth % 2 ? -1 : 1;
  barrel(casks, mats, -0.98 * flip, 0);
  barrel(casks, mats, -0.28 * flip, 0.06, 0.94);
  if (nth !== 1) barrel(casks, mats, -0.66 * flip, 0.62, 0.86);
  crate(goods, mats, 0.56 * flip, 0, 0.02, 0.66, 0.08 * flip);
  crate(goods, mats, 0.6 * flip, 0.67, 0.02, 0.44, 0.4 + nth);
  if (nth !== 2) crate(goods, mats, 1.36 * flip, 0, 0.0, 0.56, -0.15);
  sack(goods, mats, 0.5 * flip, 0, 0.72, 0.92);
  sack(goods, mats, 1.08 * flip, 0, 0.68, 1);
}

export function* supplies(yard: Yard): Generator<void> {
  const m = yard.mats;
  for (const [nth, [x, z, turn]] of SET_DOWN.entries()) {
    const [casks, goods] = ['barrels set down', 'stores set down'].map((name) => at(yard, name, x, z, turn));
    setDown(casks, goods, m, nth);
    // (stood round apart: as one, the floor before the barrels was shut)
    stand(yard, casks);
    stand(yard, goods);
    yield;
  }
  const wood = at(yard, 'kitchen wood', ...WOOD);
  woodpile(wood, m);
  stand(yard, wood);
  yield;
}

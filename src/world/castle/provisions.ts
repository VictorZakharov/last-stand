// The stores brought in before the slide. Keep the goods by the watch, off the patrol's path
// and clear of the carrier's yoke all the way from the well to the cook.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { standing, walkedPast } from '../solids';
import { Planting, type GreenMats } from './greenery';
import { add, at, barrel, block, crate, drum, pole, sack, type Yard } from './kit';

const v = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** A supply wagon, its shafts resting on a trestle. */
function wagon(yard: Yard): void {
  const { mats: m, group, obstacles } = yard;
  const cart = at(yard, 'supply wagon', -8.35, -3.75, 0.81);
  block(cart, 1.38, 0.11, 2.35, 0, 0.66, 0, m.planks);
  pole(cart, v(-1, 0.59, 0), v(1, 0.59, 0), 0.084, m.timber);
  for (const s of [-1, 1]) {
    const wheel = new Node();
    wheel.position.set(s * 0.88, 0.59, 0);
    wheel.rotation.y = s * Math.PI / 2;
    cart.add(wheel);
    add(wheel, shapes.torus(0.544, 0.052, 6, 28), m.timber);
    add(wheel, shapes.torus(0.589, 0.012, 5, 28), m.iron);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      pole(wheel, v(0, 0, 0), v(Math.sin(a) * 0.53, Math.cos(a) * 0.53, 0), 0.023, m.planks, 5);
    }
    add(wheel, shapes.cylinder(0.09, 0.12, 0.18, 10).rotateX(Math.PI / 2), m.iron, 0, 0, 0.04);
    add(wheel, shapes.sphere(0.047, 8, 6), m.gold, 0, 0, 0.13);
    for (let k = 0; k < 3; k++) {
      block(cart, 0.065, 0.13, 2.34, s * 0.68, 0.78 + k * 0.151, 0, m.planks);
      block(cart, 1.28, 0.134, 0.07, 0, 0.775 + k * 0.151, s * 1.14, m.timber);
    }
    for (const z of [-1, -0.32, 0.32, 1]) {
      block(cart, 0.067, 0.54, 0.07, s * 0.72, 0.71, z, m.timber);
      for (const y of [0.82, 1.14]) add(cart, shapes.sphere(0.022, 6, 4), m.iron, s * 0.756, y, z);
    }
    pole(cart, v(s * 0.44, 0.68, 0.36), v(s * 0.51, 0.42, 2.45), 0.052, m.timber);
    block(cart, 0.09, 0.45, 0.11, s * 0.49, 0, 2.08, m.timber);
    barrel(cart, m, s * 0.31, -0.69, 0.89, 0.77);
    sack(cart, m, s * 0.32, 0.77, 0.67, 0.93);
  }
  crate(cart, m, -0.02, 0.77, -0.06, 0.58);
  for (let i = 0; i < 3; i++) {
    add(cart, shapes.cylinder(0.12, 0.12, 1.21, 12).rotateZ(Math.PI / 2), i === 2 ? m.blue : m.canvas, 0, 1.46, -0.53 + i * 0.25);
    for (const x of [-0.4, 0.4]) add(cart, shapes.torus(0.119, 0.014, 5, 12).rotateY(Math.PI / 2), m.leather, x, 1.46, -0.53 + i * 0.25);
  }
  standing(cart, group, obstacles);
}

/** A cloth-covered counter, its fruit in slatted boxes. The fly is well above the hero. */
function provisions(yard: Yard): void {
  const { group, obstacles, mats: m } = yard;
  const counter = at(yard, 'provisions', 9.55, 14.65, Math.PI + 0.22);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      block(counter, 0.096, 0.88, 0.096, s * 1.42, 0, f * 0.35, m.timber);
    }
    block(counter, 0.115, 2.6, 0.115, s * 1.58, 0, -0.39, m.timber);
    pole(counter, v(s * 1.58, 2.53, -0.91), v(s * 1.58, 2.12, 0.95), 0.047, m.timber);
    pole(counter, v(s * 1.58, 1.58, -0.39), v(s * 1.58, 2.15, 0.54), 0.04, m.timber);
  }
  block(counter, 3.14, 0.1, 1.02, 0, 0.8, 0, m.planks);
  for (let k = 0; k < 5; k++) block(counter, 3.05, 0.132, 0.055, 0, 0.08 + k * 0.143, 0.36, m.boards);
  for (const x of [-1.4, 0, 1.4]) {
    block(counter, 0.094, 0.785, 0.051, x, 0.012, 0.403, m.timber);
    for (const y of [0.175, 0.661]) add(counter, shapes.sphere(0.021, 6, 4), m.iron, x, y, 0.43);
  }
  for (let k = 0; k < 11; k++) {
    const colour = k % 2 ? m.canvas : m.red, x = (k - 5) * 0.34;
    const cloth = shapes.box(0.34, 0.032, 2.28, 1, 1, 12);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setY(i, p.getY(i) - z * 0.22 - 0.1 * (1 - z * z));
    }
    cloth.computeVertexNormals();
    add(counter, cloth, colour, x, 2.4, 0);
    add(counter, shapes.box(0.34, 0.125, 0.032), colour, x, 2.11, 1.14);
    add(counter, shapes.circle(0.17, 10, Math.PI, Math.PI), colour, x, 2.057, 1.159);
  }
  const rng = mulberry(523);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.74;
    for (const s of [-1, 1]) {
      block(counter, 0.68, 0.14, 0.035, x, 0.9, s * 0.33, m.timber);
      block(counter, 0.038, 0.15, 0.6, x + s * 0.31, 0.9, 0, m.planks);
    }
    for (let j = 0; j < 21; j++) {
      const more = j >= 16;
      const px = x + (more ? (j % 3) - 1 : j % 4 - 1.5) * 0.134;
      const z = (more ? 0.08 - 0.16 * (j % 2) : (Math.floor(j / 4) - 1.5) * 0.14);
      const y = (more ? 1.09 : 0.99) + rng() * 0.026;
      add(counter, shapes.sphere(0.075, 8, 5), [m.red, m.leaf, m.straw, m.ham][i], px, y, z).scale.y = 0.89 + 0.31 * rng();
      if (j % 3 === 1) add(counter, shapes.sphere(0.025, 6, 4).scale(1.5, 0.25, 0.7), m.leaf, px + 0.015, y + 0.075, z).rotation.z = 0.6;
    }
  }
  standing(counter, group, obstacles, { h: 1.1 });
}

/** The order to keep the pass closed and the pinned map of the road. */
function board(yard: Yard): void {
  const { group, obstacles, mats: m } = yard;
  const node = at(yard, 'watch orders', -4.16, 9.35, 2.22);
  for (const x of [-1, 1]) {
    block(node, 0.13, 2.29, 0.14, x, 0, 0, m.timber);
    block(node, 0.25, 0.24, 0.26, x, 0, 0, m.stone);
    drum(node, 0.115, 0.115, 0.051, x, 2.03, 0, m.gold, 8);
  }
  block(node, 2.02, 1.22, 0.08, 0, 0.79, 0, m.boards);
  for (const y of [0.75, 1.95]) block(node, 2.12, 0.08, 0.13, 0, y, 0, m.timber);
  add(node, shapes.box(2.38, 0.08, 0.64), m.slate, 0, 2.27, 0).rotation.x = 0.24;
  for (let i = 0; i < 3; i++) {
    const x = [-0.68, -0.04, 0.63][i], h = 1.47 - 0.09 * i;
    add(node, shapes.box(i === 1 ? 0.73 : 0.417, 0.59, 0.008), i === 1 ? m.chart : m.ledger, x, h, 0.046).rotation.z = 0.07 * (1 - i);
    for (const s of [-1, 1]) add(node, shapes.sphere(0.018, 6, 5), m.iron, x + s * 0.15, h + 0.25, 0.053);
    add(node, shapes.cylinder(0.047, 0.046, 0.019, 9).rotateX(Math.PI / 2), m.red, x + 0.11, h - 0.185, 0.057);
  }
  standing(node, group, obstacles, { h: 2.2 });
}

/** Dyers' stall facing the arch. Cloth bolts sit on spindles with brass finials, a sample
 * of the valley pattern hangs over the rail and the buyer can compare the skeins. */
function dyer(yard: Yard): void {
  const { mats: m, obstacles, group } = yard;
  const frame = at(yard, 'cloth merchant', 4.75, 1.12, -1.36);
  for (const side of [-1, 1]) {
    block(frame, 0.125, 2.59, 0.14, 1.43 * side, 0, -0.39, m.timber);
    block(frame, 0.135, 0.91, 0.12, 1.34 * side, 0, 0.32, m.timber);
    pole(frame, v(1.43 * side, 2.58, -0.63), v(1.43 * side, 2.18, 0.98), 0.038, m.timber);
    pole(frame, v(1.43 * side, 1.5, -0.39), v(1.43 * side, 2.25, 0.62), 0.033, m.timber);
    add(frame, shapes.sphere(0.08, 10, 6), m.gold, 1.43 * side, 2.15, 1.02);
  }
  block(frame, 2.93, 0.76, 0.7, 0, 0.1, 0, m.boards);
  block(frame, 3.03, 0.079, 0.89, 0, 0.86, 0, m.planks);
  add(frame, shapes.plane(1.22, 0.754), m.valley, -0.51, 0.49, 0.46);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.365;
    const cloth = i % 2 ? m.canvas : m.blue;
    add(frame, shapes.box(0.364, 0.038, 1.96).rotateX(0.237), cloth, x, 2.41, 0.12);
    add(frame, shapes.cone(0.215, 0.27, 4).rotateY(Math.PI / 4).rotateZ(Math.PI).scale(1.17, 1, 0.075),
      cloth, x, 2.046, 1.061);
    add(frame, shapes.sphere(0.023, 6, 4), m.gold, x, 1.915, 1.062);
  }
  const dyes = [m.blue, m.red, m.straw, m.leaf, m.canvas, m.wine, m.carpet];
  for (let k = 0; k < 7; k++) {
    const x = -1.14 + 0.376 * k, y = 1.094 + (k % 2) * 0.025;
    const r = y - 0.939;
    add(frame, shapes.cylinder(r, r, 0.65, 16).rotateX(Math.PI / 2), dyes[k], x, y, 0.03);
    for (const z of [-0.185, 0.245]) add(frame, shapes.torus(r, 0.012, 5, 16), m.leather, x, y, z);
    add(frame, shapes.cylinder(0.052, 0.052, 0.735, 10).rotateX(Math.PI / 2), m.lime, x, y, 0.03);
    add(frame, shapes.sphere(0.041, 8, 6), m.gold, x, y, 0.398);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (1.22 - i * 0.22);
      pole(frame, v(x, 2.437, -0.33), v(x, 2.1, -0.33), 0.012, m.sack);
      add(frame, shapes.torus(0.088, 0.032, 6, 14).scale(0.7, 1.74, 1), dyes[3 + i * side], x, 1.97, -0.33);
      block(frame, 0.19, 0.057, 0.09, x, 1.945, -0.33, m.canvas);
    }
  }
  standing(frame, group, obstacles, { h: 2.12 });
}

/** Fletching bench outside the sand. The strung bows, arrows and target belong together. */
function bowyer(yard: Yard): void {
  const { group, mats: m, obstacles } = yard;
  const bench = at(yard, 'bowyer', -6.62, 15.56, Math.PI - 0.35);
  for (const s of [-1, 1]) {
    for (const z of [-0.27, 0.27]) block(bench, 0.09, 0.81, 0.1, s * 1.13, 0, z, m.timber);
    block(bench, 0.094, 1.77, 0.081, s * 1.16, 0, -0.34, m.timber);
  }
  block(bench, 2.52, 0.096, 0.795, 0, 0.807, 0, m.planks);
  block(bench, 2.44, 0.1, 0.079, 0, 1.612, -0.294, m.planks);
  for (let n = 0; n < 2; n++) {
    const y = 1.22 + n * 0.37;
    for (let i = -5; i < 5; i++) {
      const end = (k: number) => v(k * 0.19, y - k * k * 0.009, -0.212);
      pole(bench, end(i), end(i + 1), 0.018, Math.abs(i + 0.5) < 1 ? m.leather : m.lime, 7);
    }
    pole(bench, v(-0.95, y - 0.225, -0.212), v(0.95, y - 0.225, -0.212), 0.003, m.canvas, 4);
    for (const sign of [-1, 1]) pole(bench, v(sign * 0.33, 1.666, -0.28), v(sign * 0.33, y - 0.06, -0.212), 0.008, m.sack);
  }
  for (let k = 0; k < 6; k++) {
    const z = -0.009 + k * 0.066;
    pole(bench, v(-0.72, 0.917, z), v(0.19, 0.917, z), 0.008, m.lime, 5);
    add(bench, shapes.cone(0.024, 0.092, 4).rotateZ(-Math.PI / 2), m.steel, 0.23, 0.919, z);
    add(bench, shapes.box(0.11, 0.038, 0.007), k % 2 ? m.blue : m.red, -0.614, 0.933, z);
  }
  drum(bench, 0.14, 0.11, 0.26, 0.78, 0.903, 0.14, m.leather);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, x = 0.78 + 0.15 * Math.sin(a), z = 0.14 + 0.15 * Math.cos(a), y = 1.61 + i * 0.018;
    pole(bench, v(0.78, 0.965, 0.14), v(x, y, z), 0.009, m.lime, 5);
    add(bench, shapes.sphere(1, 6, 4).scale(0.032, 0.089, 0.009).rotateY(a), i % 2 ? m.canvas : m.red, x, y - 0.079, z);
  }
  standing(bench, group, obstacles);
}

/** Herbs, marigolds and roses in the ward. Draw all the tufts together and the flowers together. */
export function dressWard(yard: Yard, green: GreenMats): void {
  wagon(yard);
  provisions(yard);
  board(yard);
  dyer(yard);
  bowyer(yard);
  const { mats: m, group } = yard;
  const planting = new Planting(734);
  const rng = mulberry(184);
  const colours = [0xf0b83c, 0xb82433, 0xf6d486, 0xcc4725];
  for (const [x, z] of [[-4.75, -14.8], [4.75, -14.8], [-5.85, -1.12], [4.35, -1.12], [9.5, 2.48],
    [-4.45, 14.4], [5.1, 15.8], [-12.8, -10.35], [15.72, 6.98], [10.72, -14.6]]) {
    const planter = at(yard, 'flower tub', x, z);
    drum(planter, 0.46, 0.36, 0.45, 0, 0, 0, m.planks, 12);
    drum(planter, 0.424, 0.42, 0.018, 0, 0.436, 0, m.earth, 12);
    for (const y of [0.09, 0.39]) add(planter, shapes.cylinder(0.38 + y * 0.23, 0.38 + y * 0.23, 0.04, 12, 1, true),
      m.iron, 0, y, 0);
    yard.obstacles.push({ x, z, r: 0.46, h: 0.64 });
    walkedPast(planter);
    for (let k = 0; k < 34; k++) {
      const r = 0.45 * Math.sqrt(rng()), a = rng() * TAU;
      const px = x + r * Math.sin(a), pz = z + r * Math.cos(a), y = 0.75 - 0.47 * r + rng() * 0.11;
      planting.tuft(px, y - 0.12, pz, 0.42, k % 2 ? 0x547439 : 0x789841);
      planting.flower(px, y + 0.052, pz, 0.115, colours[k % 4], 1.7 * r, a);
    }
  }
  for (const [x, z, wide, deep] of [[-15, -3.2, 2.4, 4.3], [14.2, -1.2, 1, 5.3],
    [-10.4, -13.6, 3.8, 1.7], [14.5, 13, 2.4, 3.2], [14.9, -14, 2.3, 2.5], [-8, -3.6, 1.8, 1.4]]) {
    // Broken clusters along the foot of the buildings, with the worn approaches left bare.
    for (let k = 0; k < 10; k++) {
      const a = TAU * rng();
      const cx = x + (rng() - 0.5) * wide + Math.cos(a) * wide * 0.68;
      const cz = z + (rng() - 0.5) * deep + Math.sin(a) * deep * 0.67;
      for (let n = 0; n < 8; n++) {
        const size = 0.12 + rng() * 0.23;
        planting.tuft(cx + (rng() - 0.5) * 0.8, size * 0.19, cz + (rng() - 0.5) * 0.44, size,
          n % 2 ? 0x827e42 : 0x887643);
      }
    }
  }
  planting.build(group, green);
}

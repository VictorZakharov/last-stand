// The star room's instruments and the council's model of Highwarden (upperRooms.ts stands them): the great glass on its
// three legs, the orrery whose worlds go round, and the ward in limewood.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { keepApart } from '../rooms';
import { roundTable } from './furniture';
import { board, fine, framed, frieze, raked, roundFrieze, stud, turned } from './joinery';
import { add, block, drum, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { bent, sheetOf, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const HALF_PI = Math.PI / 2;

/** The great glass, looking up to +z: leather and brass on a turned tripod, a scale to read its height by, its finder over it. */
export function telescope(node: Node, mats: CastleMats): void {
  const feet = [0, 1, 2].map((k) => {
    const angle = (TAU * k) / 3 + 0.5;
    const [foot, head] = [V(Math.cos(angle) * 0.52, 0.03, Math.sin(angle) * 0.52), V(Math.cos(angle) * 0.06, 1.15, Math.sin(angle) * 0.06)];
    raked(node, 'leg', 0.042, foot, head, mats.timber, 11);
    turned(node, 'bun', 0.036, 0.036, foot.x, 0, foot.z, mats.gold, 9);
    return foot.lerp(head, 0.36);
  });
  feet.forEach((from, k) => fine(raked(node, 'post', 0.013, from, feet[(k + 1) % 3], mats.gold, 7)));
  vessel(node, [[0, 0], [0.17, 0], [0.185, 0.012], [0.185, 0.026], [0.175, 0.026], [0.17, 0.014], [0, 0.012]], 0, 0.44, 0, mats.timber, 20);
  sheetOf(node, mats, 'chart', 0.2, 0.14, 0, 0.455, 0, 0.7);
  vessel(node, [[0, 0], [0.1, 0], [0.115, 0.02], [0.1, 0.045], [0.06, 0.06], [0.055, 0.1], [0.075, 0.115], [0.075, 0.13], [0, 0.13]], 0, 1.12, 0, mats.gold, 20);
  // --- the fork it swings in, its scale and the wheel that turns it ---
  for (const side of [-1, 1]) {
    board(node, 0.02, 0.2, 0.06, side * 0.135, 1.22, 0, mats.gold, { ease: 0.005 });
    stud(framed(node, side * 0.145, 1.38, 0, side * HALF_PI), 0, 0, 0, 0.03, mats.gold);
  }
  board(node, 0.284, 0.022, 0.056, 0, 1.225, 0, mats.gold, { ease: 0.005 });
  add(node, shapes.torus(0.244, 0.012, 6, 30, Math.PI).rotateY(HALF_PI).rotateX(Math.PI), mats.gold, 0.11, 1.38, 0);
  for (let k = -9; k <= 9; k++) {
    const angle = k * 0.155;
    const tick = fine(board(node, 0.014, k % 3 ? 0.022 : 0.042, 0.005, 0.11, 0, 0, mats.iron, { ease: 0 }));
    tick.position.set(0.124, 1.38 - Math.cos(angle) * 0.244, Math.sin(angle) * 0.244);
    tick.rotation.x = -angle;
  }
  add(node, shapes.cylinder(0.02, 0.02, 0.4, 10).rotateZ(HALF_PI), mats.gold, 0, 1.38, 0);
  const wheel = framed(node, -0.21, 1.38, 0, HALF_PI);
  add(wheel, shapes.torus(0.085, 0.009, 6, 22), mats.gold);
  for (let k = 0; k < 3; k++) fine(add(wheel, shapes.cylinder(0.006, 0.006, 0.17, 6), mats.gold)).rotation.z = (TAU * k) / 6;
  // --- its tube ---
  const tube = framed(node, 0, 1.38, 0);
  tube.rotation.x = HALF_PI - 0.55;
  add(tube, shapes.cylinder(0.102, 0.076, 1.3, 24, 1, true), mats.leather, 0, 0.2, 0);
  for (const y of [-0.44, -0.12, 0.2, 0.52, 0.84]) {
    const r = 0.077 + (y + 0.45) * 0.02;
    vessel(tube, [[r - 0.004, -0.022], [r + 0.009, -0.018], [r + 0.012, 0], [r + 0.009, 0.018], [r - 0.004, 0.022]], 0, y, 0, mats.gold, 24);
  }
  vessel(tube, [[0.096, 0.84], [0.112, 0.87], [0.112, 0.95], [0.118, 0.965], [0.106, 0.965], [0.1, 0.88], [0, 0.875]], 0, 0, 0, mats.gold, 24);
  fine(add(tube, shapes.sphere(0.12, 18, 5, 0, TAU, 0, 0.8), mats.water, 0, 0.8, 0));
  const eyepiece = [[0.072, -0.45], [0.055, -0.47], [0.05, -0.6], [0.057, -0.61], [0.057, -0.63], [0.042, -0.64], [0.038, -0.78], [0.05, -0.8],
    [0.054, -0.84], [0.034, -0.85], [0, -0.83]] as const;
  vessel(tube, eyepiece.map(([r, y]) => [r, y] as const).reverse(), 0, 0, 0, mats.gold, 18);
  const finder = framed(tube, 0, 0, -0.145);
  add(finder, shapes.cylinder(0.022, 0.018, 0.46, 12), mats.gold, 0, 0.02, 0);
  for (const y of [-0.13, 0.17]) {
    board(finder, 0.016, 0.02, 0.07, 0, y - 0.01, 0.04, mats.gold, { ease: 0.003 });
    fine(add(finder, shapes.torus(0.026, 0.006, 5, 14).rotateX(HALF_PI), mats.gold, 0, y, 0));
  }
}

/** The orrery: on a carved table a gilt sun, six worlds on their geared arms, one of them ringed and two with moons, and
 *  the great circles they run in. */
export function orrery(yard: Yard, node: Node, mats: CastleMats): void {
  roundTable(node, mats, 0.85, 0.74);
  vessel(node, [[0, 0], [0.24, 0], [0.25, 0.02], [0.19, 0.04], [0.12, 0.07], [0.05, 0.1], [0.04, 0.16], [0, 0.16]], 0, 0.74, 0, mats.wornGold, 26);
  roundFrieze(node, mats, 'pearls', 0.251, 0.018, 0.742, 36);
  turned(node, 'post', 0.028, 0.44, 0, 0.88, 0, mats.wornGold, 12);
  add(node, shapes.sphere(0.115, 24, 16), mats.wornGold, 0, 1.4, 0);
  for (let k = 0; k < 14; k++) {
    const angle = (TAU * k) / 14;
    const ray = fine(add(node, shapes.cone(0.014, k % 2 ? 0.05 : 0.085, 5), mats.wornGold, Math.sin(angle) * 0.14, 1.4 + Math.cos(angle) * 0.14, 0));
    ray.rotation.z = -angle;
  }
  const worlds: { arm: Node; pace: number }[] = [];
  const kinds = [mats.pewter, mats.cheese, mats.water, mats.madder, mats.copper, mats.glazed];
  const sizes = [0.028, 0.042, 0.045, 0.036, 0.066, 0.056];
  kinds.forEach((material, k) => {
    const r = 0.22 + k * 0.1;
    const arm = new Node();
    arm.position.y = 0.9 + k * 0.06;
    arm.rotation.y = k * 1.7;
    node.add(arm);
    const up = 0.5 - k * 0.06;
    // (the wheel that drives it, its arm, its post and the world on it)
    vessel(arm, [[0.03, -0.006], [0.1 - k * 0.01, -0.006], [0.1 - k * 0.01, 0.006], [0.03, 0.006]], 0, 0, 0, mats.wornGold, 20);
    for (let tooth = 0; tooth < 12; tooth++) {
      const angle = (TAU * tooth) / 12;
      fine(board(arm, 0.012, 0.01, 0.012, Math.cos(angle) * (0.104 - k * 0.01), -0.005, Math.sin(angle) * (0.104 - k * 0.01), mats.wornGold,
        { ease: 0 })).rotation.y = -angle;
    }
    pole(arm, V(0.08, 0, 0), V(r, 0, 0), 0.0065, mats.wornGold, 7);
    fine(add(arm, shapes.sphere(0.013, 8, 6), mats.wornGold, r, 0, 0));
    pole(arm, V(r, 0, 0), V(r, up - sizes[k], 0), 0.005, mats.wornGold, 6);
    add(arm, shapes.sphere(sizes[k], 14, 9), material, r, up, 0);
    if (k === 5) fine(vessel(arm, [[0.072, -0.002], [0.1, -0.002], [0.1, 0.002], [0.072, 0.002], [0.072, -0.002]], r, up, 0, mats.wornGold, 28)).rotation.z = 0.42;
    if (k === 2 || k === 4) {
      for (let moon = 0; moon < (k === 4 ? 2 : 1); moon++) {
        const out = sizes[k] + 0.035 + moon * 0.02;
        const angle = moon * 2.4 + 0.6;
        const at = V(r + Math.cos(angle) * out, up + 0.01, Math.sin(angle) * out);
        fine(pole(arm, V(r, up - sizes[k] * 0.4, 0), at, 0.0022, mats.wornGold, 4));
        fine(add(arm, shapes.sphere(0.012, 9, 7), mats.pewter, at.x, at.y, at.z));
      }
    }
    worlds.push({ arm, pace: 0.5 / (k + 1.2) });
  });
  // --- the great circles, the widest a broad band with its hours cut in it, held on four posts ---
  const band = [[0.8, -0.018], [0.845, -0.016], [0.85, 0], [0.845, 0.016], [0.8, 0.018], [0.795, 0], [0.8, -0.018]] as const;
  vessel(node, band, 0, 1.12, 0, mats.timber, 56);
  roundFrieze(node, mats, 'braid', 0.851, 0.026, 1.107, 56);
  for (let k = 0; k < 24; k++) {
    const angle = (TAU * k) / 24;
    fine(board(node, k % 6 ? 0.018 : 0.034, 0.003, 0.004, Math.cos(angle) * 0.822, 1.138, Math.sin(angle) * 0.822, mats.wornGold, { ease: 0 })).rotation.y = -angle;
  }
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4 + Math.PI / 4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    turned(node, 'post', 0.022, 0.36, cos * 0.72, 0.745, sin * 0.72, mats.wornGold, 9);
    bent(node, [V(cos * 0.72, 1.1, sin * 0.72), V(cos * 0.76, 1.125, sin * 0.76), V(cos * 0.8, 1.12, sin * 0.8)], 0.009, mats.wornGold, 5, 6);
  }
  for (const [r, tilt] of [[0.78, 0.18], [0.76, -0.24]]) add(node, shapes.torus(r, 0.0085, 4, 48).rotateX(HALF_PI + tilt), mats.wornGold, 0, 1.4, 0);
  fine(add(node, shapes.torus(0.79, 0.008, 4, 48), mats.wornGold, 0, 1.4, 0)).rotation.y = 0.6;
  yard.updaters.push((_dt, t) => worlds.forEach(({ arm, pace }, k) => { arm.rotation.y = k * 1.7 + t * pace; }));
  for (const { arm } of worlds) keepApart(arm, true);
}

/** A run of the model's wall from (x0, z0) to (x1, z1), its merlons along it. */
function wallRun(node: Node, mats: CastleMats, floor: number, x0: number, z0: number, x1: number, z1: number): void {
  const long = Math.hypot(x1 - x0, z1 - z0);
  const run = framed(node, (x0 + x1) / 2, floor - (x0 === x1 ? 0.002 : 0.004), (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0));
  block(run, long, 0.115, 0.05, 0, 0, 0, mats.lime);
  fine(block(run, long, 0.01, 0.062, 0, 0.104, 0, mats.lime));
  const merlons = Math.round(long / 0.052);
  for (let k = 0; k < merlons; k++) for (const side of [-1, 1]) fine(block(run, 0.028, 0.028, 0.012, ((k + 0.5) / merlons - 0.5) * long, 0.114, side * 0.024,
    mats.lime));
}

/** Highwarden in limewood, as the council's table has it: its walls, its towers, the keep, the ward's roofs and the hill. */
export function model(node: Node, mats: CastleMats, y: number): void {
  // (the hill, its foot rough, the road winding up to the gate)
  vessel(node, [[0.86, 0], [0.84, 0.018], [0.78, 0.03], [0.74, 0.046], [0.66, 0.05], [0, 0.05]], 0, y, 0, mats.modelTurf, 34);
  const floor = y + 0.05;
  fine(add(node, shapes.circle(0.56, 30).rotateX(-HALF_PI), mats.modelEarth, 0, floor + 0.001, 0)).scale.set(0.73, 1, 0.73);
  bent(node, [V(0, floor - 0.004, 0.45), V(0.04, floor - 0.006, 0.56), V(-0.1, floor - 0.012, 0.66), V(-0.06, y + 0.03, 0.79)], 0.018, mats.modelEarth, 12, 5);
  for (let k = 0; k < 26; k++) {
    const angle = k * 2.4 + 0.5, r = 0.6 + ((k * 7) % 10) * 0.017;
    if (Math.sin(angle) > 0.7 && Math.abs(Math.cos(angle)) < 0.35) continue;
    const high = 0.045 + (k % 4) * 0.009;
    fine(add(node, shapes.cone(0.018, high, 6), mats.modelTurf, Math.cos(angle) * r, floor + high / 2 - 0.004, Math.sin(angle) * r));
  }
  const edge = 0.42;
  wallRun(node, mats, floor, -edge, -edge, edge, -edge);
  wallRun(node, mats, floor, -edge, edge, -0.12, edge);
  wallRun(node, mats, floor, 0.12, edge, edge, edge);
  for (const side of [-1, 1]) wallRun(node, mats, floor, side * edge, edge, side * edge, -edge);
  for (const x of [-0.43, 0.43]) for (const z of [-0.43, 0.43]) tower(node, mats, x, floor, z, 0.068, 0.2, true);
  // --- the gate between its towers ---
  for (const x of [-0.12, 0.12]) tower(node, mats, x, floor, 0.44, 0.052, 0.19, false);
  block(node, 0.19, 0.15, 0.07, 0, floor, 0.435, mats.modelStone);
  fine(block(node, 0.09, 0.088, 0.012, 0, floor + 0.002, 0.467, mats.timber));
  fine(add(node, shapes.cylinder(0.045, 0.045, 0.012, 12, 1, false, HALF_PI, Math.PI).rotateX(HALF_PI), mats.timber, 0, floor + 0.09, 0.467));
  // --- the keep: its hall, its great tower, a turret at each corner, windows down its sides ---
  block(node, 0.38, 0.3, 0.26, 0, floor, -0.27, mats.modelStone);
  fine(block(node, 0.4, 0.016, 0.28, 0, floor + 0.29, -0.27, mats.modelStone));
  block(node, 0.16, 0.18, 0.13, 0, floor + 0.3, -0.29, mats.modelStone);
  fine(block(node, 0.178, 0.014, 0.148, 0, floor + 0.47, -0.29, mats.modelStone));
  for (const x of [-0.19, 0.19]) for (const z of [-0.15, -0.39]) tower(node, mats, x, floor, z, 0.04, 0.36, true);
  for (let k = -2; k <= 2; k++) for (const up of [0.07, 0.175]) fine(block(node, 0.022, 0.06, 0.008, k * 0.059, floor + up, -0.139,
    k || up > 0.1 ? mats.blue : mats.timber));
  for (let k = 0; k < 8; k++) fine(block(node, 0.024, 0.022, 0.016, -0.077 + (k % 4) * 0.051, floor + 0.484, k < 4 ? -0.222 : -0.358, mats.modelStone));
  drum(node, 0.004, 0.004, 0.24, 0, floor + 0.48, -0.29, mats.gold, 6);
  fine(block(node, 0.12, 0.062, 0.005, 0.064, floor + 0.65, -0.29, mats.madder));
  // --- the ward's own roofs: the smithy, the stable, the kitchen, the well ---
  for (const [x, z, wide, deep, turn] of [[-0.3, -0.12, 0.12, 0.17, 0], [0.3, -0.02, 0.12, 0.32, 0], [-0.27, 0.22, 0.15, 0.11, HALF_PI]]) {
    const house = framed(node, x, floor, z, turn);
    block(house, wide, 0.05, deep, 0, 0, 0, mats.modelStone);
    const roof = add(house, shapes.cylinder(wide * 0.66, wide * 0.66, deep + 0.02, 3).rotateX(HALF_PI), mats.planks, 0, 0.066, 0);
    roof.scale.y = 0.6;
    fine(block(house, 0.02, 0.05, 0.02, wide * 0.2, 0.085, deep * 0.25, mats.modelStone));
  }
  vessel(node, [[0.03, 0], [0.032, 0.022], [0.024, 0.022], [0.022, 0.008], [0, 0.008]], 0.07, floor, 0.12, mats.modelStone, 12);
  frieze(node, mats, 'pearls', 0.3, 0.016, 0, y + 0.012, 0.852);
}
/** One of the model's towers: a drum, a corbelled head, a slate cone or a ring of merlons. */
function tower(node: Node, mats: CastleMats, x: number, y: number, z: number, r: number, high: number, roofed: boolean): void {
  vessel(node, [[r * 1.12, 0], [r, 0.02], [r * 0.95, high * 0.8], [r * 1.14, high * 0.88], [r * 1.14, high], [0, high]], x, y, z, mats.modelStone, 14);
  if (roofed) {
    add(node, shapes.cone(r * 1.26, r * 2.1, 14), mats.blue, x, y + high + r * 1.05, z);
    fine(add(node, shapes.sphere(r * 0.12, 6, 5), mats.gold, x, y + high + r * 2.12, z));
    return;
  }
  for (let k = 0; k < 7; k++) {
    const angle = (TAU * k) / 7;
    fine(block(node, 0.018, 0.024, 0.012, x + Math.sin(angle) * r * 1.04, y + high - 0.001, z + Math.cos(angle) * r * 1.04, mats.modelStone)).rotation.y = angle;
  }
}

// What the watchers of the star room work with besides the great glass: a ring of stars let into the floor about the
// orrery, a brass quadrant on its pillar, the chest their charts lie flat in, and the steps to the upper shelves.
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid } from './eased';
import { board, boss, fine, framed, frieze, pull, SECTIONS, stud, trim, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, sheetOf, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const UP = V(0, 1, 0);

/** The floor's inlay about (0, 0): between two pale lines a ring of long and short points, light on dark, a star at each
 *  of the year's twelve houses. Each piece is cut to its place, none laid over another. */
export function starFloor(node: Node, mats: CastleMats): void {
  const laid = new Map<Paint, Laid>();
  const of = (paint: Paint): Laid => {
    const held = laid.get(paint) ?? new Laid();
    laid.set(paint, held);
    return held;
  };
  const y = 0.0024;
  const at = (into: Laid, r: number, turn: number, high = y): number => {
    const [x, z] = [Math.sin(turn) * r, Math.cos(turn) * r];
    return into.corner(V(x, high, z), UP, x * 0.9, z * 0.9);
  };
  const ring = (paint: Paint, from: number, to: number): void => {
    const sides = 72;
    for (let k = 0; k < sides; k++) {
      const [a, b] = [(TAU * k) / sides, (TAU * (k + 1)) / sides];
      const into = of(paint);
      // (laid over the points' ends, which run in under it)
      into.quad(at(into, from, a, y + 0.002), at(into, from, b, y + 0.002), at(into, to, b, y + 0.002), at(into, to, a, y + 0.002), UP);
    }
  };
  ring(mats.crumb, 2.06, 2.09);
  ring(mats.timber, 2.09, 2.13);
  ring(mats.timber, 2.68, 2.72);
  ring(mats.crumb, 2.72, 2.75);
  // --- the points: each half of one in its own wood, so it stands up from the floor; the dark ground between ---
  const [low, high] = [2.13, 2.68];
  const points = 48;
  const step = TAU / points;
  for (let k = 0; k < points; k++) {
    const middle = k * step;
    const tip = k % 4 === 0 ? high : k % 2 === 0 ? 2.56 : 2.42;
    const [light, shade] = [of(mats.crumb), of(mats.planks)];
    light.triangle(at(light, low, middle - step / 2), at(light, low, middle), at(light, tip, middle), UP);
    shade.triangle(at(shade, low, middle), at(shade, low, middle + step / 2), at(shade, tip, middle), UP);
    const next = (k + 1) % 4 === 0 ? high : (k + 1) % 2 === 0 ? 2.56 : 2.42;
    const ground = of(mats.darkWood);
    const between = middle + step / 2;
    ground.triangle(at(ground, low, between), at(ground, next, middle + step), at(ground, high, between), UP);
    ground.triangle(at(ground, low, between), at(ground, high, between), at(ground, tip, middle), UP);
    if (tip < high) ground.triangle(at(ground, tip, middle), at(ground, high, between), at(ground, high, middle), UP);
    if (next < high) ground.triangle(at(ground, next, middle + step), at(ground, high, middle + step), at(ground, high, between), UP);
  }
  for (const [paint, into] of laid) fine(add(node, into.geometry(), paint)).name = 'star floor';
}

/** A brass quadrant on a carved pillar, its plane across x: a quarter of a ring marked in degrees, braced to its corner,
 *  the sights swung up it and a plumb line hung down it. */
export function quadrant(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.27, 0], [0.275, 0.03], [0.24, 0.045], [0.2, 0.07], [0.09, 0.09], [0.07, 0.14], [0, 0.14]], 0, 0, 0, mats.timber, 28);
  for (let k = 0; k < 3; k++) {
    const turn = (TAU * k) / 3;
    turned(node, 'bun', 0.045, 0.03, Math.sin(turn) * 0.19, 0.045, Math.cos(turn) * 0.19, mats.gold, 10);
  }
  turned(node, 'leg', 0.062, 0.86, 0, 0.13, 0, mats.timber, 15);
  vessel(node, [[0, 0.98], [0.09, 0.985], [0.1, 1.0], [0.1, 1.02], [0.05, 1.035], [0.04, 1.08], [0, 1.08]], 0, 0, 0, mats.gold, 20);
  const r = 0.72;
  const frame = framed(node, -0.3, 1.1, 0);
  const on = (angle: number, out: number, z = 0): Vec3 => V(Math.cos(angle) * out, Math.sin(angle) * out, z);
  const quarter = (out: number, thick: number, wide: number): void => {
    const limb = shapes.ring(out - wide / 2, out + wide / 2, 40, 1, 0, Math.PI / 2);
    add(frame, limb, mats.gold, 0, 0, thick / 2);
    add(frame, shapes.ring(out - wide / 2, out + wide / 2, 40, 1, Math.PI / 2, Math.PI / 2).rotateY(Math.PI), mats.gold, 0, 0, -thick / 2);
    fine(add(frame, shapes.torus(out + wide / 2, thick / 2, 5, 40, Math.PI / 2), mats.gold));
    fine(add(frame, shapes.torus(out - wide / 2, thick / 2, 5, 40, Math.PI / 2), mats.gold));
  };
  quarter(r, 0.014, 0.075);
  for (const angle of [0, Math.PI / 2]) fine(pole(frame, on(angle, 0), on(angle, r + 0.03), 0.0125, mats.gold, 8));
  for (const angle of [Math.PI / 6, Math.PI / 3]) fine(pole(frame, on(angle, 0.03), on(angle, r - 0.03), 0.0065, mats.gold, 6));
  fine(add(frame, shapes.torus(0.34, 0.0065, 5, 26, Math.PI / 2), mats.gold));
  for (let k = 0; k <= 45; k++) {
    const angle = (k / 45) * (Math.PI / 2);
    const long = k % 5 ? 0.018 : 0.042;
    const tick = fine(board(frame, long, 0.0032, 0.002, 0, 0, 0, mats.dark, { ease: 0 }));
    const middle = on(angle, r + 0.034 - long / 2, 0.0085);
    tick.position.copy(middle);
    tick.rotation.z = angle;
  }
  boss(frame, mats, 'star', 0.05, 0.02, 0.02, 0.022);
  // --- the sights, set at the height of the pole star; the plumb line ---
  const sights = framed(frame, 0, 0, 0.026);
  sights.rotation.z = 0.86;
  fine(board(sights, r + 0.12, 0.022, 0.006, (r + 0.12) / 2 - 0.05, -0.011, 0, mats.steel, { ease: 0.002 }));
  for (const x of [0.06, r - 0.02]) {
    fine(board(sights, 0.006, 0.05, 0.04, x, 0.011, 0.012, mats.gold, { ease: 0.001 }));
    stud(framed(sights, x + 0.0035, 0.038, 0.012, Math.PI / 2), 0, 0, 0, 0.004, mats.dark);
  }
  turned(sights, 'knob', 0.017, 0.035, r + 0.02, 0.008, 0.006, mats.gold, 9);
  fine(pole(frame, V(0.004, 0, 0.034), V(0.004, -0.52, 0.034), 0.0014, mats.canvas, 4));
  vessel(frame, [[0, -0.6], [0.016, -0.57], [0.02, -0.545], [0.008, -0.525], [0, -0.52]], 0.004, 0, 0.034, mats.gold, 12);
}

/** A sphere of rings on a turned foot, the earth at its middle, its foot at (x, y, z). */
function armillary(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const one = framed(node, x, y, z, 0.5);
  vessel(one, [[0, 0], [0.075, 0], [0.08, 0.01], [0.05, 0.02], [0.018, 0.045], [0.022, 0.075], [0.012, 0.1], [0, 0.1]], 0, 0, 0, mats.timber, 18);
  const ball = framed(one, 0, 0.24, 0);
  ball.rotation.z = 0.41;
  const r = 0.135;
  fine(add(ball, shapes.torus(r, 0.0052, 5, 40), mats.gold));
  fine(add(ball, shapes.torus(r - 0.004, 0.0042, 5, 40).rotateY(Math.PI / 2), mats.gold));
  for (const [up, size] of [[0, 1], [0.055, 0.912], [-0.055, 0.912]]) fine(add(ball, shapes.torus((r - 0.004) * size, 0.0036, 5, 36).rotateX(Math.PI / 2),
    mats.gold, 0, up, 0));
  const zodiac = [[r - 0.012, -0.013], [r - 0.008, -0.013], [r - 0.008, 0.013], [r - 0.012, 0.013], [r - 0.012, -0.013]] as const;
  fine(vessel(ball, zodiac, 0, 0, 0, mats.wornGold, 36)).rotation.x = 0.41;
  fine(pole(ball, V(0, -r - 0.018, 0), V(0, r + 0.018, 0), 0.003, mats.steel, 5));
  add(ball, shapes.sphere(0.027, 16, 12), mats.velvet);
}

/** The chart chest, its back to the wall and its front to +z: six shallow drawers with their labels, one drawn out on a
 *  chart, and on its top a sphere of rings, a chart weighted open and a pair of dividers. */
export function chartChest(node: Node, mats: CastleMats): void {
  const [wide, deep, high] = [1.24, 0.74, 0.86];
  const middle = deep / 2;
  for (const side of [-1, 1]) for (const z of [0.1, deep - 0.09]) turned(node, 'bun', 0.05, 0.07, side * (wide / 2 - 0.09), 0, z, mats.timber, 11);
  board(node, wide, high - 0.11, deep, 0, 0.07, middle, mats.timber);
  trim(node, SECTIONS.foot, wide, deep, 0.024, 0.08, 0, 0.07, 0, mats.timber);
  for (const side of [-1, 1]) {
    const pilaster = frieze(node, mats, 'vine', high - 0.24, 0.05, side * (wide / 2 - 0.034), 0.48, deep + 0.0008);
    pilaster.rotation.z = Math.PI / 2;
  }
  board(node, wide + 0.07, 0.038, deep + 0.035, 0, high - 0.04, middle + 0.015, mats.planks, { ease: 0.012 });
  const each = 0.1;
  for (let k = 0; k < 6; k++) {
    const y = 0.165 + k * (each + 0.008);
    const drawn = k === 4 ? 0.2 : 0;
    const front = deep + drawn;
    board(node, wide - 0.15, each, drawn + 0.016, 0, y, deep + (drawn + 0.016) / 2 - 0.002, mats.planks, { ease: 0.004 });
    for (const side of [-1, 1]) {
      pull(node, mats, side * 0.32, y + each * 0.42, front + 0.015, 0.018);
      fine(board(node, 0.105, 0.045, 0.004, side * 0.12, y + 0.03, front + 0.0145, mats.gold, { ease: 0.001 }));
      fine(board(node, 0.088, 0.03, 0.002, side * 0.12, y + 0.0375, front + 0.0182, mats.page, { ease: 0 }));
    }
    if (drawn) {
      fine(board(node, wide - 0.19, 0.004, drawn - 0.02, 0, y + each - 0.002, deep + drawn / 2, mats.planks, { ease: 0 }));
      sheetOf(node, mats, 'chart', 0.62, 0.17, -0.12, y + each + 0.003, deep + drawn / 2 + 0.003);
    }
  }
  sheetOf(node, mats, 'chart', 0.62, 0.44, 0.18, high, middle + 0.04, -0.07);
  for (const [x, z] of [[-0.09, 0.2], [0.46, 0.17], [0.47, 0.56], [-0.08, 0.59]]) vessel(node, [[0, 0], [0.022, 0], [0.024, 0.008], [0.014, 0.018],
    [0.008, 0.03], [0.012, 0.038], [0, 0.043]], x, high + 0.002, z, mats.gold, 12);
  armillary(node, mats, -0.4, high - 0.002, 0.3);
  const dividers = framed(node, 0.26, high + 0.009, 0.44, 0.9);
  for (const side of [-1, 1]) fine(pole(dividers, V(0, 0, 0), V(side * 0.055, -0.002, 0.15), 0.0036, side < 0 ? mats.gold : mats.steel, 5));
  fine(add(dividers, shapes.sphere(0.009, 10, 8), mats.gold));
}

/** Four steps to the upper shelves, climbed toward -z: carved sides, leather on the treads, a post to hold at the top. */
export function librarySteps(node: Node, mats: CastleMats): void {
  const [wide, rise, run] = [0.5, 0.215, 0.2];
  for (let k = 0; k < 4; k++) {
    const [y, z] = [rise * (k + 1), 0.32 - k * run];
    board(node, wide, 0.034, run + 0.035, 0, y - 0.034, z, mats.planks, { ease: 0.009 });
    fine(board(node, wide - 0.08, 0.004, run - 0.03, 0, y - 0.0005, z, mats.leather, { ease: 0.001 }));
    for (const side of [-1, 1]) stud(framed(node, side * (wide / 2 - 0.03), y - 0.017, z, 0), 0, 0, (run + 0.035) / 2, 0.006, mats.gold);
    const under = y - 0.034;
    for (const side of [-1, 1]) board(node, 0.034, under, run - 0.004, side * (wide / 2 - 0.028), 0, z, mats.timber, { ease: 0.004 });
    fine(board(node, wide - 0.1, rise - 0.036, 0.016, 0, y - rise, z + run / 2 - 0.02, mats.timber, { ease: 0.003 }));
    frieze(node, mats, 'arcade', wide - 0.11, 0.09, 0, y - rise / 2 - 0.02, z + run / 2 - 0.0112);
  }
  turned(node, 'post', 0.027, 0.86, wide / 2 - 0.03, rise * 4, -0.34, mats.timber, 11);
  turned(node, 'finial', 0.032, 0.1, wide / 2 - 0.03, rise * 4 + 0.86, -0.34, mats.gold, 10);
  fine(bent(node, [V(wide / 2 - 0.03, rise * 4 + 0.7, -0.34), V(wide / 2 - 0.02, rise * 4 + 0.5, -0.1), V(wide / 2 - 0.03, rise * 2 + 0.6, 0.1),
    V(wide / 2 - 0.03, rise * 2, 0.12)], 0.0125, mats.timber, 18, 7));
}

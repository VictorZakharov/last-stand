// Maud's smithy against the ward's west wall: the forge of dressed stones under its hood and its stack, the great bellows
// on their lever, the anvil out in front, what she quenches in, her bench and her tools, coal, bar iron and the wheel.
import { PLACES, WARD } from '../../data/castle';
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { buildFire } from '../fire';
import { standing, walkedPast } from '../solids';
import { grindstone, vice } from './armouryPieces';
import { newOutline, sawnOut } from './eased';
import { bellows, forge } from './forge';
import { board, fine, framed, stud, turned, type Paint } from './joinery';
import { add, at, block, light, pole, type Yard } from './kit';
import { workbench } from './kitchenPieces';
import type { CastleMats } from './mats';
import { leanTo } from './roofing';
import { bent, chain, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const FORGE_LIGHT = { color: 0xff7a30, intensity: 13.5, reach: 8 };

/** The anvil on its block, its horn to +z, its face at 0.84; a hammer and tongs hung on the block (the shoe she's
 *  at is in her tongs: `smithTools.ts`). */
function anvil(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.335, 0], [0.33, 0.04], [0.315, 0.12], [0.305, 0.4], [0.3, 0.5], [0.285, 0.52]], 0, 0, 0, mats.bark, 16);
  fine(add(node, shapes.circle(0.287, 16).rotateX(-Math.PI / 2), mats.planks, 0, 0.521, 0));
  for (const y of [0.09, 0.43]) {
    fine(vessel(node, [[0.3, -0.026], [0.334 - y * 0.06, -0.026], [0.334 - y * 0.06, 0.026], [0.3, 0.026]], 0, y, 0, mats.iron, 18));
    for (let k = 0; k < 6; k++) stud(framed(node, 0, y, 0, (TAU * k) / 6), 0, 0, 0.334 - y * 0.06, 0.013, mats.iron);
  }
  // (its body sawn from its side: feet, waist, table)
  const side = newOutline();
  side.moveTo(-0.17, 0);
  side.lineTo(0.17, 0);
  side.lineTo(0.165, 0.05);
  side.quadraticCurveTo(0.08, 0.07, 0.075, 0.14);
  side.quadraticCurveTo(0.08, 0.2, 0.17, 0.225);
  side.lineTo(0.17, 0.285);
  side.lineTo(0.12, 0.312);
  side.lineTo(-0.27, 0.312);
  side.lineTo(-0.27, 0.255);
  side.quadraticCurveTo(-0.1, 0.22, -0.078, 0.14);
  side.quadraticCurveTo(-0.08, 0.07, -0.165, 0.05);
  side.lineTo(-0.17, 0);
  const body = add(node, sawnOut(side, 0.105, 5, 0.008), mats.iron, 0.0525, 0.521, 0);
  body.rotation.y = -Math.PI / 2;
  for (const by of [-1, 1]) {
    const foot = framed(node, by * 0.05, 0.521, 0);
    foot.rotation.z = by * 0.3;
    board(foot, 0.09, 0.05, 0.3, by * 0.03, -0.012, 0, mats.iron, { ease: 0.014 });
  }
  board(node, 0.112, 0.012, 0.386, 0, 0.829, -0.075, mats.steel, { ease: 0.003 });
  const horn = add(node, shapes.lathe([[0.056, 0], [0.054, 0.06], [0.042, 0.17], [0.022, 0.26], [0.006, 0.3], [0, 0.302]].map(([r, y]) => new Vec2(r, y)),
    14), mats.iron, 0, 0.776, 0.165);
  horn.rotation.x = Math.PI / 2 - 0.05;
  // (its hammer marks a hand's breadth, as on the rest of it: a whole tile round it glittered)
  const { uv } = horn.geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.3, uv.getY(k) * 0.3);
  fine(board(node, 0.024, 0.003, 0.024, 0, 0.8405, -0.225, mats.dark, { ease: 0 }));
  // (what hangs on the block)
  hammer(framed(node, 0.32, 0.45, -0.08, Math.PI / 2 + 0.2), mats, 0.34, 1);
  tongs(framed(node, 0.29, 0.46, 0.16, Math.PI / 3), mats, 0.4);
}

/** A hammer hung head up against a face at z = 0, its handle `long` down from it, its head `heavy` by the smallest. */
function hammer(node: Node, mats: CastleMats, long: number, heavy: number): void {
  fine(add(node, shapes.cylinder(0.011, 0.014, long, 7), mats.planks, 0, -long / 2, 0.025));
  fine(board(node, 0.085 * heavy, 0.032 * heavy, 0.034 * heavy, 0, -0.012, 0.025, mats.iron, { ease: 0.005 }));
  const peen = fine(add(node, shapes.cone(0.019 * heavy, 0.05 * heavy, 4).rotateZ(Math.PI / 2), mats.steel, -0.06 * heavy, 0.004, 0.025));
  peen.rotation.y = 0;
}

/** Tongs hung by their jaws, `long` down. */
function tongs(node: Node, mats: CastleMats, long: number): void {
  for (const side of [-1, 1]) {
    fine(bent(node, [V(-side * 0.012, 0, 0.02), V(-side * 0.022, -0.05, 0.02), V(side * 0.004, -0.1, 0.02 + side * 0.004), V(side * 0.022, -long * 0.6, 0.02),
      V(side * 0.03, -long, 0.02)], 0.0062, mats.iron, 9, 5));
  }
  stud(node, 0, -0.1, 0.028, 0.012, mats.steel);
}

/** A horseshoe flat against a face at z, its heels up. */
export function shoe(node: Node, x: number, y: number, z: number, size: number, material: Paint): void {
  const iron = fine(add(node, shapes.torus(0.062 * size, 0.012 * size, 5, 16, 4.6), material, x, y, z));
  iron.rotation.z = Math.PI / 2 + (TAU - 4.6) / 2;
  iron.scale.set(1, 1.12, 0.6);
}

/** Her bench along the wall (its frame: the wall behind at z = -0.55), and the rail of tools over it. */
function bench(node: Node, mats: CastleMats): void {
  const top = 0.92;
  workbench(node, mats, 2.6, 0.72, top, 3);
  vice(framed(node, -1.0, top, 0.33), mats);
  for (let k = 0; k < 7; k++) {
    const iron = framed(node, 0.62 + (k % 3) * 0.13, top + 0.012 + Math.floor(k / 3) * 0.02, 0.05 + ((k * 5) % 7) * 0.02, k * 1.3);
    iron.rotation.x = -Math.PI / 2;
    shoe(iron, 0, 0, 0, 1, mats.iron);
  }
  // (a blade half drawn out, its tang bare; files, a dish of nails, a leather apron over the end)
  const blade = framed(node, -0.2, top + 0.006, 0.12, 0.12);
  board(blade, 0.74, 0.008, 0.05, 0, 0, 0, mats.steel, { ease: 0.003 });
  board(blade, 0.15, 0.008, 0.018, 0.44, 0, 0, mats.iron, { ease: 0.003 });
  for (let k = 0; k < 3; k++) {
    const file = framed(node, -0.32 + k * 0.05, top + 0.008, -0.16, 0.9 + k * 0.12);
    fine(board(file, 0.2, 0.008, 0.02, 0, 0, 0, mats.iron, { ease: 0 }));
    fine(turned(file, 'short', 0.012, 0.09, 0.1, 0.004, 0, mats.planks, 7)).rotation.z = -Math.PI / 2;
  }
  vessel(node, [[0, 0], [0.07, 0], [0.1, 0.035], [0.094, 0.036], [0.066, 0.01], [0, 0.008]], 0.3, top, -0.18, mats.copper, 14);
  for (let k = 0; k < 10; k++) stud(node, 0.3 + Math.cos(k * 2.4) * 0.006 * k, top + 0.014, -0.18 + Math.sin(k * 2.4) * 0.006 * k, 0.007, mats.iron);
  // --- the rail ---
  const wall = framed(node, 0, 0, -0.55);
  for (const y of [1.62, 2.02]) board(wall, 2.7, 0.1, 0.035, 0, y, 0.0175, mats.timber);
  for (const x of [-1.3, 0, 1.3]) board(wall, 0.09, 0.62, 0.03, x, 1.56, 0.015, mats.timber);
  for (let k = 0; k < 6; k++) {
    const hang = framed(wall, -1.12 + k * 0.2, 2.09, 0.04);
    pole(hang, V(0, -0.02, -0.01), V(0, 0, 0.055), 0.006, mats.iron, 5);
    if (k % 2) tongs(hang, mats, 0.46 - k * 0.02);
    else hammer(hang, mats, 0.32 + k * 0.02, 1 + k * 0.16);
  }
  for (let k = 0; k < 7; k++) shoe(wall, 0.2 + k * 0.17, 2.07, 0.045, 0.86 + (k % 3) * 0.12, k === 3 ? mats.gold : mats.iron);
  for (let k = 0; k < 6; k++) {
    // (chisels and punches in their strap)
    const x = 0.24 + k * 0.09;
    fine(add(wall, shapes.cylinder(0.009, 0.006 + (k % 3) * 0.004, 0.2, 6), k % 2 ? mats.iron : mats.steel, x, 1.68, 0.05));
  }
  fine(board(wall, 0.62, 0.035, 0.012, 0.46, 1.68, 0.062, mats.leather, { ease: 0.003 }));
}

/** A trough of planks strapped in iron, `wide` by `deep`, water in it. */
function plankTrough(node: Node, mats: CastleMats, wide: number, deep: number, high: number): void {
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) board(node, wide, high / 3 - 0.006, 0.045, 0, 0.05 + (row * (high - 0.05)) / 3, side * (deep / 2 - 0.022), mats.planks,
      { ease: 0.006 });
    board(node, 0.045, high - 0.05, deep - 0.09, side * (wide / 2 - 0.06), 0.046, 0, mats.planks, { ease: 0.006 });
    board(node, 0.08, 0.06, deep + 0.1, side * wide * 0.36, 0, 0, mats.timber);
    for (const at of [-1, 1]) {
      board(node, 0.05, high - 0.04, 0.012, at * wide * 0.36, 0.05, side * (deep / 2 + 0.004), mats.iron, { ease: 0.003 });
      for (const y of [0.14, high - 0.09]) stud(framed(node, 0, 0, 0, side > 0 ? 0 : Math.PI), at * wide * 0.36, y, deep / 2 + 0.011, 0.01, mats.iron);
    }
    board(node, wide + 0.03, 0.035, 0.07, 0, high, side * (deep / 2 - 0.02), mats.timber);
  }
  board(node, wide - 0.14, 0.02, deep - 0.09, 0, 0.055, 0, mats.dark, { ease: 0 });
  add(node, shapes.plane(wide - 0.16, deep - 0.09).rotateX(-Math.PI / 2), mats.pool, 0, high - 0.08, 0);
}

/** Coal in its boarded bay, a shovel stood in it. */
function coals(node: Node, mats: CastleMats): void {
  const rng = mulberry(67);
  for (const side of [-1, 1]) {
    board(node, 0.09, 0.62, 0.09, side * 0.5, 0, 0.42, mats.timber);
    for (let row = 0; row < 3; row++) board(node, 0.03, 0.17, 0.9, side * 0.466, 0.02 + row * 0.18, 0, mats.planks);
  }
  for (let row = 0; row < 2; row++) board(node, 0.95, 0.16, 0.03, 0, 0.02 + row * 0.17, 0.42, mats.planks);
  for (let k = 0; k < 46; k++) {
    const [x, z] = [(rng() - 0.5) * 0.7, (rng() - 0.5) * 0.6 - 0.04];
    const lump = add(node, shapes.icosahedron(0.05 + rng() * 0.05, 0), mats.dark, x, 0.34 - z * 0.3 + rng() * 0.07 - Math.abs(x) * 0.18, z);
    lump.rotation.set(rng() * 3, rng() * 3, 0);
    lump.castShadow = false;
  }
  block(node, 0.86, 0.32, 0.8, 0, 0, 0, mats.dark);
  const shovel = framed(node, 0.12, 0.5, 0.05);
  shovel.rotation.set(-0.35, 0.4, 0.12);
  pole(shovel, V(0, 0, 0), V(0, 0.9, 0), 0.016, mats.planks, 7);
  turned(shovel, 'short', 0.016, 0.13, -0.065, 0.92, 0, mats.planks, 7).rotation.z = -Math.PI / 2;
  board(shovel, 0.2, 0.26, 0.012, 0, -0.24, 0, mats.iron, { ease: 0.004 });
}

/** Bar iron stood in a rack against the wall, and the wheel she's to tyre. */
function stock(node: Node, mats: CastleMats): void {
  board(node, 0.95, 0.07, 0.06, 0, 1.05, 0.05, mats.timber);
  board(node, 0.95, 0.12, 0.3, 0, 0, 0.17, mats.timber);
  for (let k = 0; k < 9; k++) {
    const x = -0.4 + k * 0.1;
    const long = 1.5 + ((k * 7) % 5) * 0.12;
    const bar = k % 3 === 2 ? pole(node, V(x, 0.1, 0.24), V(x, long, 0.04), 0.012, mats.cast, 6) : board(framedLean(node, x), 0.034, long, 0.012, 0, 0, 0,
      mats.cast, { ease: 0 });
    fine(bar);
  }
}
/** A frame leaning back to the wall at x, as the bars do. */
function framedLean(node: Node, x: number): Node {
  const lean = framed(node, x, 0.1, 0.24);
  lean.rotation.x = -0.125;
  return lean;
}

/** A cart's wheel, its hub at the frame's middle, its face to +z. */
export function cartWheel(node: Node, mats: CastleMats, r: number): void {
  const spokes = 12;
  const rim = vessel(node, [[r - 0.085, -0.035], [r - 0.012, -0.035], [r - 0.012, 0.035], [r - 0.085, 0.035], [r - 0.085, -0.035]], 0, 0, 0, mats.timber, 32);
  rim.rotation.x = Math.PI / 2;
  const tyre = vessel(node, [[r - 0.012, -0.032], [r, -0.03], [r, 0.03], [r - 0.012, 0.032]], 0, 0, 0, mats.iron, 32);
  tyre.rotation.x = Math.PI / 2;
  const hub = vessel(node, [[0, -0.12], [0.06, -0.12], [0.075, -0.09], [0.1, -0.04], [0.1, 0.04], [0.075, 0.09], [0.062, 0.15], [0, 0.15]], 0, 0, 0, mats.timber, 12);
  hub.rotation.x = Math.PI / 2;
  for (const z of [-0.075, 0.075, 0.13]) fine(add(node, shapes.torus(z > 0.1 ? 0.066 : 0.082, 0.009, 5, 14), mats.iron, 0, 0, z));
  for (let k = 0; k < spokes; k++) {
    const angle = (TAU * k) / spokes;
    const out = V(Math.cos(angle), Math.sin(angle), 0);
    const spoke = vessel(node, [[0.024, 0], [0.026, (r - 0.16) * 0.3], [0.017, (r - 0.16) * 0.55], [0.022, r - 0.16]], out.x * 0.09, out.y * 0.09, 0, mats.planks, 6);
    spoke.quaternion.setFromUnitVectors(V(0, 1, 0), out);
    if (k % 2) fine(board(framedAt(node, angle), 0.012, 0.05, 0.078, r - 0.05, -0.025, 0, mats.iron, { ease: 0 }));
  }
}
/** A frame turned about z by `angle`, its x out along a spoke. */
function framedAt(node: Node, angle: number): Node {
  const frame = framed(node, 0, 0, 0);
  frame.rotation.z = angle;
  return frame;
}

/** Her sign at the eaves: a gilt shoe and a hammer on a board, on two chains. */
function sign(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) chain(node, mats, V(side * 0.3, 0.02, 0), V(side * 0.3, 0.2, 0), 0.05);
  board(node, 0.86, 0.5, 0.035, 0, -0.48, 0, mats.leather);
  for (const face of [0, Math.PI]) {
    const front = framed(node, 0, 0, 0, face);
    shoe(front, -0.02, -0.235, 0.024, 2.3, mats.gold);
    hammer(framed(front, -0.02, -0.1, 0.02), mats, 0.3, 1.5);
  }
  for (const y of [-0.49, 0]) board(node, 0.92, 0.045, 0.055, 0, y - 0.01, 0, mats.timber);
}

/** The smithy built, its fire lit: the forge's light is one of the ward's two that cast. */
export function smithy(yard: Yard): void {
  const { mats, group, updaters, obstacles } = yard;
  const z = PLACES.smithy[1];
  const roof = at(yard, 'smithy', -WARD.half, z, Math.PI / 2);
  leanTo(roof, mats, 7.4, 4.1, 'slates', 4);
  sign(framed(roof, -2.36, 2.36, 4.1 + 0.12), mats);
  walkedPast(roof);
  for (const post of [-3.55, -1.18, 1.18, 3.55]) obstacles.push({ x: -WARD.half + 3.95, z: z - post, r: 0.17, h: 2.5 });
  const [fx, fz] = PLACES.forge;
  const hearth = at(yard, 'forge', fx, fz);
  forge(hearth, mats);
  standing(hearth, group, obstacles, { h: 1.8 });
  buildFire(group, {
    at: V(fx + 0.2, 0.95, fz), radius: 0.42, height: 0.6, dish: 0.05, clearance: 0.95,
    light: light(yard, FORGE_LIGHT, fx + 1.62, 1.72, fz + 0.95, true), intensity: FORGE_LIGHT.intensity, smoke: 0.4,
    smokeColour: 0x3a3634, embers: 2.5, glow: 0.8,
  }, updaters);
  const lung = at(yard, 'bellows', fx - 0.1, fz - 1.68, 0);
  bellows(lung, mats);
  standing(lung, group, obstacles);
  const [ax, az] = PLACES.anvil;
  const struck = at(yard, 'anvil', ax, az);
  anvil(struck, mats);
  standing(struck, group, obstacles, { h: 0.84, one: true });
  const trough = at(yard, 'quenching trough', ax - 1.2, az + 2.0, 0.15);
  plankTrough(trough, mats, 1.2, 0.5, 0.52);
  // (a pair laid across its rims)
  const laid = framed(trough, 0.31, 0.575, 0.3, 0.16);
  laid.rotation.x = Math.PI / 2;
  tongs(laid, mats, 0.6);
  standing(trough, group, obstacles);
  const along = at(yard, 'smith bench', -WARD.half + 0.55, z + 2.2, Math.PI / 2);
  bench(along, mats);
  standing(along, group, obstacles, { h: 0.95 });
  const wheel = at(yard, 'smith grindstone', -15.9, z + 2.75, 0.1);
  grindstone(wheel, mats);
  standing(wheel, group, obstacles);
  const bay = at(yard, 'coal', -WARD.half + 0.62, z - 3.05, Math.PI / 2);
  coals(bay, mats);
  standing(bay, group, obstacles);
  const bars = at(yard, 'bar iron', -WARD.half + 0.02, z + 0.35, Math.PI / 2);
  stock(bars, mats);
  standing(bars, group, obstacles);
  const spare = at(yard, 'a wheel to be tyred', -WARD.half + 0.24, z + 4.35, Math.PI / 2);
  const leant = framed(spare, 0, 0.6, 0);
  leant.rotation.x = -0.2;
  cartWheel(leant, mats, 0.6);
  standing(spare, group, obstacles);
}

// The armoury's furniture: the harnesses on their stands (Odo's own, shopArms.ts, in the castle's steel over a blue
// skirt), the racks of spears, swords and crossbows, the helms' shelf, Bram's bench, the wheel, the brazier and the butt.
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { armour } from '../shopArms';
import { gathered } from './drapery';
import { newOutline, sawnOut } from './eased';
import { board, crest, fine, framed, frieze, raked, SECTIONS, stud, trim, turned, type Paint } from './joinery';
import { add, drum, pole } from './kit';
import { workbench } from './kitchenPieces';
import type { CastleMats } from './mats';
import { bent, sword, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A harness on its stand, the garrison's blue under its fauld. */
export function harness(node: Node, mats: CastleMats): void {
  node.add(armour({ timber: mats.timber, brass: mats.gold, dark: mats.dark }, { plate: mats.steel, iron: mats.iron, hideDark: mats.leather }, undefined, true));
  gathered(node, mats.blue, 0, 0.36, 0, 0.4, (down) => 0.16 + down * 0.09, { folds: 9, deep: 0.13, rows: 2, flat: 0.76 });
  drum(node, 0.25, 0.285, 0.058, 0, 0, 0, mats.timber, 12);
}

/** A spear leant from its foot at `from` to its head at `to`: ash, a socketed leaf of steel, a tassel under it. */
export function leantSpear(node: Node, mats: CastleMats, from: Vec3, to: Vec3): void {
  const along = to.clone().sub(from);
  const one = framed(node, from.x, from.y, from.z);
  one.quaternion.setFromUnitVectors(V(0, 1, 0), along.clone().normalize());
  const long = along.length();
  vessel(one, [[0, 0], [0.013, 0], [0.018, 0.05], [0.018, long * 0.6], [0.015, long]], 0, 0, 0, mats.planks, 7);
  vessel(one, [[0.018, 0], [0.021, 0.015], [0.017, 0.1], [0.012, 0.13]], 0, long - 0.05, 0, mats.steel, 8);
  const leaf = newOutline();
  leaf.moveTo(-0.008, 0);
  leaf.quadraticCurveTo(-0.05, 0.075, 0, 0.27);
  leaf.quadraticCurveTo(0.05, 0.075, 0.008, 0);
  add(one, sawnOut(leaf, 0.012, 5, 0.005), mats.steel, 0, long + 0.06, 0);
  fine(vessel(one, [[0.018, 0.02], [0.034, -0.06], [0.03, -0.075], [0.014, 0]], 0, long - 0.09, 0, mats.madder, 8));
}

/** The spears' rack against a wall: a notched rail over a footboard between two carved ends, `count` spears in it. */
export function spearRack(node: Node, mats: CastleMats, wide: number, count: number): void {
  for (const side of [-1, 1]) {
    board(node, 0.085, 1.5, 0.3, (side * wide) / 2, 0, 0.19, mats.timber, { ease: 0.012 });
    crest(node, 0.288, 0.16, 0.073, (side * wide) / 2, 1.48, 0.19, mats.timber).rotation.y = Math.PI / 2;
    const face = framed(node, side * (wide / 2 + 0.0425), 0.8, 0.19, (side * Math.PI) / 2);
    frieze(face, mats, 'vine', 1.2, 0.2, 0, 0, 0).rotation.z = Math.PI / 2;
  }
  const step = (wide - 0.4) / (count - 1);
  board(node, wide - 0.08, 0.1, 0.05, 0, 1.3, 0.08, mats.timber);
  board(node, wide - 0.08, 0.09, 0.05, 0, 1.3, 0.3, mats.timber);
  frieze(node, mats, 'braid', wide - 0.14, 0.066, 0, 1.345, 0.325);
  board(node, wide - 0.08, 0.1, 0.3, 0, 0, 0.2, mats.timber);
  trim(node, SECTIONS.foot, wide + 0.08, 0.35, 0.03, 0.09, 0, 0, 0.01, mats.timber);
  for (let k = 0; k < count; k++) {
    const x = (k - (count - 1) / 2) * step;
    leantSpear(node, mats, V(x, 0.09, 0.27), V(x, 2.18, 0.14));
    if (k) for (const z of [0.105, 0.275]) fine(board(node, 0.024, 0.07, 0.05, x - step / 2, 1.39, z, mats.timber));
  }
}

/** Swords hung along a wall between two rails, `count` of them, `wide` about x. */
export function swordRack(node: Node, mats: CastleMats, wide: number, count: number): void {
  for (const [y, high] of [[1.52, 0.11], [2.34, 0.13]]) {
    board(node, wide, high, 0.05, 0, y, 0.025, mats.timber);
    frieze(node, mats, y > 2 ? 'vine' : 'braid', wide - 0.06, high * 0.72, 0, y + high / 2, 0.05);
  }
  for (const side of [-1, 1]) {
    board(node, 0.1, 1.2, 0.07, side * (wide / 2 - 0.03), 1.4, 0.035, mats.timber);
    turned(node, 'finial', 0.05, 0.14, side * (wide / 2 - 0.03), 2.6, 0.035, mats.gold, 9);
  }
  for (let k = 0; k < count; k++) {
    const x = (k - (count - 1) / 2) * ((wide - 0.5) / (count - 1));
    sword(node, mats, x, 2.21, 0.115);
    for (const by of [-0.035, 0.035]) pole(node, V(x + by, 2.375, 0.045), V(x + by, 2.385, 0.15), 0.008, mats.iron, 6);
  }
}

/** A crossbow hung on a wall, its middle at (x, y): a tiller, a steel bow bound to it, its string, nut and stirrup. */
export function crossbow(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const one = framed(node, x, y, z);
  const tiller = newOutline();
  tiller.moveTo(-0.022, 0.32);
  tiller.lineTo(0.022, 0.32);
  tiller.lineTo(0.026, 0.02);
  tiller.quadraticCurveTo(0.03, -0.2, 0.05, -0.42);
  tiller.quadraticCurveTo(0, -0.47, -0.034, -0.42);
  tiller.quadraticCurveTo(-0.022, -0.2, -0.026, 0.02);
  add(one, sawnOut(tiller, 0.05, 5), mats.planks);
  bent(one, [V(-0.36, 0.12, 0.02), V(-0.24, 0.24, 0.024), V(0, 0.29, 0.03), V(0.24, 0.24, 0.024), V(0.36, 0.12, 0.02)], 0.013, mats.steel, 14, 6);
  for (const side of [-1, 1]) {
    fine(pole(one, V(side * 0.36, 0.125, 0.022), V(0, 0.05, 0.03), 0.0032, mats.canvas, 4));
    fine(pole(one, V(side * 0.05, 0.26, 0.03), V(-side * 0.03, 0.31, 0.03), 0.007, mats.sack, 5));
  }
  fine(add(one, shapes.cylinder(0.016, 0.016, 0.04, 9).rotateX(Math.PI / 2), mats.gold, 0, 0.045, 0.02));
  bent(one, [V(-0.034, 0.3, 0.02), V(-0.045, 0.37, 0.02), V(0, 0.41, 0.02), V(0.045, 0.37, 0.02), V(0.034, 0.3, 0.02)], 0.007, mats.iron, 9, 5);
  bent(one, [V(0, -0.04, -0.02), V(0.05, -0.12, -0.03), V(0.03, -0.26, -0.03)], 0.006, mats.iron, 6, 5);
}

/** An open helm on y, its nasal to +z: a riveted band, a comb, a mail curtain at its neck. */
export function openHelm(node: Node, mats: CastleMats, x: number, y: number, z: number, turn = 0): void {
  const one = framed(node, x, y, z, turn);
  one.scale.z = 1.12;
  vessel(one, [[0.112, 0.02], [0.118, 0.06], [0.116, 0.12], [0.1, 0.18], [0.066, 0.225], [0.02, 0.246], [0, 0.248]], 0, 0, 0, mats.steel, 18);
  fine(vessel(one, [[0.111, 0.018], [0.123, 0.02], [0.124, 0.05], [0.117, 0.054]], 0, 0, 0, mats.gold, 18));
  fine(vessel(one, [[0.128, -0.07], [0.12, -0.03], [0.112, 0.025]], 0, 0.02, 0, mats.iron, 14));
  const comb = fine(add(one, shapes.torus(0.118, 0.01, 5, 14, Math.PI).rotateY(Math.PI / 2), mats.steel, 0, 0.13, 0));
  comb.scale.set(1, 1, 0.98);
  board(one, 0.026, 0.11, 0.012, 0, -0.03, 0.121, mats.steel, { ease: 0.004 });
  for (let k = 0; k < 8; k++) {
    const angle = (TAU * (k + 0.5)) / 8;
    stud(framed(one, 0, 0, 0, angle), 0, 0.035, 0.124, 0.006, mats.steel);
  }
}

/** The helms' shelf on a wall: sawn brackets, a carved edge, five helms along it. */
export function helmShelf(node: Node, mats: CastleMats): void {
  board(node, 2.4, 0.045, 0.34, 0, 1.715, 0.17, mats.planks);
  board(node, 2.396, 0.09, 0.02, 0, 1.652, 0.333, mats.timber);
  frieze(node, mats, 'braid', 2.34, 0.062, 0, 1.697, 0.343);
  board(node, 2.4, 0.14, 0.03, 0, 1.57, 0.015, mats.timber);
  for (const side of [-1, 1]) {
    const bracket = newOutline();
    bracket.moveTo(0, 0);
    bracket.quadraticCurveTo(0.05, 0.16, 0.28, 0.24);
    bracket.lineTo(0.28, 0.27);
    bracket.lineTo(0, 0.27);
    add(node, sawnOut(bracket, 0.045, 5), mats.timber, side * 0.9, 1.445, 0.005).rotation.y = -Math.PI / 2;
  }
  for (let k = 0; k < 5; k++) openHelm(node, mats, -0.92 + k * 0.46, 1.83, 0.17, ((k * 5) % 4 - 1.5) * 0.12);
}

/** Bram's bench, its top at `high`: his hammers, a vice, a breastplate he's planishing, rivets in a dish. */
export function armourBench(node: Node, mats: CastleMats, high: number): void {
  workbench(node, mats, 2.4, 0.8, high, 3);
  for (let k = 0; k < 3; k++) {
    const x = 0.45 + k * 0.24;
    pole(node, V(x, high + 0.014, -0.26), V(x, high + 0.014, 0.3), 0.012, mats.planks, 7);
    board(node, 0.05 + k * 0.012, 0.034, 0.034, x, high - 0.001, -0.27, mats.steel, { ease: 0.006 });
    const peen = fine(add(node, shapes.cone(0.017, 0.05, 7).rotateZ(Math.PI / 2), mats.steel, x + 0.05 + k * 0.006, high + 0.016, -0.27));
    peen.rotation.y = k ? 0 : Math.PI;
  }
  vessel(node, [[0, 0], [0.05, 0], [0.075, 0.03], [0.07, 0.03], [0.045, 0.01], [0, 0.008]], -0.8, high, 0.16, mats.copper, 14);
  for (let k = 0; k < 9; k++) stud(node, -0.8 + Math.cos(k * 2.4) * 0.008 * k * 0.5, high + 0.014, 0.16 + Math.sin(k * 2.4) * 0.008 * k * 0.5, 0.007, mats.iron);
  // (the breastplate face down on its pad)
  fine(board(node, 0.4, 0.035, 0.34, -0.36, high, 0.02, mats.leather, { ease: 0.012 }));
  const plate = vessel(node, [[0.15, 0], [0.168, 0.05], [0.19, 0.16], [0.17, 0.27], [0.1, 0.34]], -0.36, high + 0.06, 0.18, mats.steel, 18);
  plate.rotation.x = -Math.PI / 2;
  plate.scale.z = 0.42;
  vice(framed(node, -1.12, high, 0.34), mats);
}

/** A vice at a bench's edge, its jaws' faces up to the bench's top at y = 0. */
export function vice(node: Node, mats: CastleMats): void {
  board(node, 0.09, 0.12, 0.05, 0, -0.02, 0, mats.iron, { ease: 0.008 });
  board(node, 0.09, 0.15, 0.045, 0, -0.05, 0.075, mats.iron, { ease: 0.008 });
  pole(node, V(0, 0.02, -0.02), V(0, 0.02, 0.17), 0.014, mats.steel, 8);
  pole(node, V(-0.07, 0.02, 0.165), V(0.07, 0.02, 0.165), 0.007, mats.steel, 6);
}

/** The brazier's iron: a roped bowl on three legs with a ring between them, over it the coals' own fire (world/fire.ts). */
export function brazier(node: Node, mats: CastleMats): void {
  vessel(node, [[0.03, 0.6], [0.14, 0.61], [0.26, 0.67], [0.36, 0.8], [0.4, 0.845], [0.392, 0.86], [0.365, 0.835], [0.24, 0.73], [0, 0.71]], 0, 0, 0, mats.iron, 24);
  fine(add(node, shapes.torus(0.396, 0.016, 6, 30).rotateX(Math.PI / 2), mats.iron, 0, 0.85, 0));
  fine(add(node, shapes.torus(0.268, 0.01, 5, 24).rotateX(Math.PI / 2), mats.gold, 0, 0.672, 0));
  turned(node, 'finial', 0.05, 0.13, 0, 0.6, 0, mats.gold, 10).rotation.x = Math.PI;
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3;
    const out = (r: number, y: number): Vec3 => V(Math.cos(angle) * r, y, Math.sin(angle) * r);
    bent(node, [out(0.36, 0.84), out(0.31, 0.6), out(0.24, 0.34), out(0.3, 0.12), out(0.37, 0.02), out(0.41, 0.03)], 0.017, mats.iron, 12, 7);
    drum(node, 0.028, 0.034, 0.016, Math.cos(angle) * 0.38, 0, Math.sin(angle) * 0.38, mats.iron, 9);
    bent(node, [out(0.4, 0.84), out(0.46, 0.83), out(0.465, 0.77), out(0.41, 0.75)], 0.008, mats.iron, 7, 5);
  }
  fine(add(node, shapes.torus(0.25, 0.009, 5, 24).rotateX(Math.PI / 2), mats.iron, 0, 0.32, 0));
}

/** The wheel the points are ground on: its stone in a trough on a trestle, a crank to turn it. */
export function grindstone(node: Node, mats: CastleMats): void {
  const wheel = [[0.03, -0.06], [0.4, -0.06], [0.42, -0.045], [0.42, 0.045], [0.4, 0.06], [0.03, 0.06]] as const;
  vessel(node, wheel, 0, 0.74, 0, mats.trim, 32).rotation.z = Math.PI / 2;
  pole(node, V(-0.36, 0.74, 0), V(0.44, 0.74, 0), 0.022, mats.iron, 9);
  drum(node, 0.06, 0.06, 0.02, 0.07, 0.73, 0, mats.iron, 10).rotation.z = Math.PI / 2;
  board(node, 0.03, 0.26, 0.05, 0.44, 0.5, 0, mats.iron, { ease: 0.008 });
  turned(node, 'short', 0.022, 0.14, 0.455, 0.53, 0, mats.planks, 8).rotation.z = -Math.PI / 2;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) raked(node, 'post', 0.042, V(side * 0.27, 0, end * 0.42), V(side * 0.21, 0.72, end * 0.05), mats.timber);
    board(node, 0.08, 0.1, 0.17, side * 0.21, 0.7, 0, mats.timber, { ease: 0.012 });
    board(node, 0.04, 0.07, 0.62, side * 0.245, 0.24, 0, mats.timber);
  }
  board(node, 0.34, 0.03, 0.86, 0, 0.29, 0, mats.planks);
  for (const side of [-1, 1]) {
    board(node, 0.026, 0.15, 0.86, side * 0.165, 0.3, 0, mats.planks);
    board(node, 0.34, 0.15, 0.026, 0, 0.3, side * 0.42, mats.planks);
  }
  board(node, 0.3, 0.005, 0.8, 0, 0.4, 0, mats.water, { ease: 0 });
}

/** A straw butt on its trestle, its rings painted, three arrows home in it. */
export function butt(node: Node, mats: CastleMats): void {
  const face = framed(node, 0, 0.78, 0);
  face.rotation.x = -0.18;
  const coil: [number, number][] = [[0, -0.1]];
  for (let k = 0; k <= 9; k++) coil.push([0.06 + k * 0.055, -0.1 - (k % 2) * 0.008]);
  coil.push([0.57, -0.05], [0.575, 0.05]);
  for (let k = 9; k >= 0; k--) coil.push([0.06 + k * 0.055, 0.1 + (k % 2) * 0.008]);
  coil.push([0, 0.1]);
  add(face, shapes.lathe(coil.map(([r, y]) => new Vec2(r, y)), 28).rotateX(Math.PI / 2), mats.straw);
  for (const [r, z, material] of [[0.47, 0.112, mats.canvas], [0.38, 0.115, mats.blanket], [0.27, 0.118, mats.madder], [0.13, 0.121, mats.gold]] as const) {
    fine(add(face, shapes.circle(r, 28), material, 0, 0, z));
  }
  for (const [x, y, lean] of [[0.05, 0.03, 0.1], [-0.12, 0.09, -0.08], [0.2, -0.16, 0.05]]) arrow(face, mats, V(x, y, 0.1), V(x + lean, y + 0.06, 0.62), mats.canvas);
  for (const side of [-1, 1]) {
    raked(node, 'post', 0.036, V(side * 0.42, 0, 0.24), V(side * 0.18, 1.36, -0.2), mats.timber);
    fine(board(node, 0.05, 0.05, 0.05, side * 0.3, 0.3, 0.16, mats.timber));
  }
  raked(node, 'post', 0.034, V(0, 0, -0.52), V(0, 1.3, -0.2), mats.timber);
  board(node, 0.72, 0.06, 0.05, 0, 0.2, 0.17, mats.timber);
}

/** An arrow from its point to its nock, three feathers to it. */
export function arrow(node: Node, mats: CastleMats, point: Vec3, nock: Vec3, feather: Paint): void {
  const along = nock.clone().sub(point);
  const long = along.length();
  const one = framed(node, point.x, point.y, point.z);
  one.quaternion.setFromUnitVectors(V(0, 1, 0), along.normalize());
  fine(add(one, shapes.cylinder(0.0055, 0.0055, long, 5), mats.planks, 0, long / 2, 0));
  for (let k = 0; k < 3; k++) {
    fine(add(framed(one, 0, long - 0.135, 0, (TAU * k) / 3), shapes.plane(0.026, 0.115).translate(0.017, 0.058, 0), feather));
  }
}

/** A cask of arrows, their feathers up. */
export function arrowCask(node: Node, mats: CastleMats, x: number, z: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const angle = k * 2.4, r = Math.sqrt(k / count) * 0.16;
    const [px, pz] = [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
    arrow(node, mats, V(px, 0.55, pz), V(px + Math.cos(angle) * 0.06, 1.16 + (k % 3) * 0.03, pz + Math.sin(angle) * 0.06), k % 3 ? mats.canvas : mats.blue);
  }
}

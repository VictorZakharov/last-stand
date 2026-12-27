// The cellars' four store rooms (data/castleCellars.ts): what the walls would be held with, what's eaten and drunk, and the
// grain. (Each is a function of its room's faces and its vault's columns; what hangs on a wall is hung on the shell's.)
import { CELLAR_ROOMS, CELLARS_HIGH } from '../../data/castleCellars';
import { Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { arrowCask, spearRack } from './armouryPieces';
import { bowRack } from './armouryWalls';
import { rack } from './casework';
import { cheese, crock, ham } from './food';
import { stool, table } from './furniture';
import { board, boss, fine, framed, stud, turned, type Paint } from './joinery';
import type { FloorShell } from './keep';
import { add, drum, pole, type Yard } from './kit';
import { churn, hangingRail, tuns } from './kitchenPieces';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { deedBoxes } from './records';
import { choppingBlock } from './roomPieces';
import { barrel, bucket, crate, openSack, sack } from './stores';
import { basket, bent, candle, chamberstick, jug, mug, sconce, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;

/** The great crossbow for a tower's top: its trestle, its stock laid up on it, the windlass that draws it (it shoots to +z). */
function springald(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    board(node, 0.13, 0.14, 2.3, side * 0.42, 0, 0, mats.timber);
    for (const [z, high] of [[-0.85, 0.72], [0.75, 0.9]]) {
      board(node, 0.11, high, 0.11, side * 0.42, 0.14, z, mats.timber);
      const brace = framed(node, side * 0.42, 0.14, z + (z < 0 ? 0.32 : -0.32));
      brace.rotation.x = z < 0 ? -0.55 : 0.55;
      board(brace, 0.07, 0.52, 0.07, 0, 0, 0, mats.timber);
    }
  }
  for (const [y, z] of [[0.02, -1.0], [0.02, 1.0], [0.74, -0.85], [0.92, 0.75]]) board(node, 0.98, 0.1, 0.1, 0, y, z, mats.timber);
  const stock = stockOf(node);
  board(stock, 0.2, 0.15, 2.7, 0, -0.08, 0, mats.planks);
  for (const side of [-1, 1]) board(stock, 0.045, 0.06, 2.3, side * 0.078, 0.07, 0.1, mats.timber);
  for (const z of [-0.9, -0.2, 0.5, 1.18]) board(stock, 0.215, 0.165, 0.05, 0, -0.0875, z, mats.iron, { ease: 0.004 });
  const drumAt = framed(node, 0, 0.98, -1.16);
  add(drumAt, shapes.cylinder(0.075, 0.075, 0.62, 12).rotateZ(Math.PI / 2), mats.timber);
  for (let k = 0; k < 7; k++) fine(add(drumAt, shapes.torus(0.083, 0.011, 5, 14).rotateY(Math.PI / 2), mats.sack, -0.05 + k * 0.018, 0, 0));
  for (const side of [-1, 1]) for (const turn of [0, Math.PI / 2]) {
    const spoke = framed(drumAt, side * 0.36, 0, 0);
    spoke.rotation.x = turn + 0.4;
    pole(spoke, V(0, -0.3, 0), V(0, 0.3, 0), 0.017, mats.planks, 7);
  }
}
/** Its stock's own frame, tipped up toward the walls it would shoot from. */
function stockOf(node: Node): Node {
  const stock = framed(node, 0, 1.02, 0);
  stock.rotation.x = -0.09;
  return stock;
}
/** Its bow, drawn, and a bolt as long as a man on it: stood apart from the trestle, as a body goes in under neither arm of it. */
function springaldBow(node: Node, mats: CastleMats): void {
  const stock = stockOf(node);
  const limb = (side: number): Vec3[] => [V(0, 0.04, 1.12), V(side * 0.4, 0.04, 1.14), V(side * 0.8, 0.05, 0.98), V(side * 1.08, 0.06, 0.68)];
  for (const side of [-1, 1]) {
    bent(stock, limb(side), 0.045, mats.timber, 14, 8);
    fine(bent(stock, limb(side).map(({ x, y, z }) => V(x, y, z + 0.035)), 0.018, mats.steel, 14, 6));
    fine(pole(stock, V(side * 1.07, 0.06, 0.69), V(0, 0.09, -0.35), 0.009, mats.sack, 6));
  }
  pole(stock, V(0, 0.115, -0.32), V(0, 0.115, 1.32), 0.024, mats.planks, 9);
  vessel(framedAlong(stock, 0, 0.115, 1.3), [[0.026, 0], [0.034, 0.03], [0.034, 0.06], [0.05, 0.09], [0, 0.26]], 0, 0, 0, mats.steel, 8);
  for (const side of [-1, 1]) board(stock, 0.075, 0.006, 0.3, side * 0.05, 0.112, -0.1, mats.madder, { ease: 0.001 });
}
/** A frame whose up is the parent's +z. */
function framedAlong(node: Node, x: number, y: number, z: number): Node {
  const one = framed(node, x, y, z);
  one.rotation.x = Math.PI / 2;
  return one;
}

/** Stone shot for the engines, laid up in a square on its curb. */
function shot(node: Node, mats: CastleMats): void {
  const r = 0.15;
  for (const [x, z, w, d] of [[0, 0.68, 1.42, 0.09], [0, -0.68, 1.42, 0.09], [0.67, 0, 0.09, 1.27], [-0.67, 0, 0.09, 1.27]]) board(node, w, 0.12, d, x, 0, z, mats.timber);
  for (let up = 0; up < 4; up++) for (let i = 0; i < 4 - up; i++) for (let j = 0; j < 4 - up; j++) {
    const at = (k: number): number => (k - (3 - up) / 2) * r * 2.02;
    add(node, shapes.sphere(r, 10, 7), mats.rubble, at(i), r + up * r * 1.43, at(j)).rotation.set(i * 2 + up, j * 3, i + j);
  }
}

/** Coils of rope, one laid on another. */
function ropes(node: Node, mats: CastleMats): void {
  for (const [x, count, r] of [[-0.42, 6, 0.3], [0.38, 4, 0.33]]) for (let k = 0; k < count; k++) {
    add(node, shapes.torus(r + Math.sin(k * 2.3) * 0.014, 0.034, 6, 22).rotateX(Math.PI / 2), mats.sack, x + Math.cos(k * 1.9) * 0.012, 0.034 + k * 0.062, 0);
  }
  fine(bent(node, [V(0.7, 0.24, 0.06), V(0.76, 0.12, 0.16), V(0.7, 0.03, 0.3), V(0.5, 0.025, 0.46), V(0.2, 0.025, 0.42)], 0.03, mats.sack, 16, 6));
}

/** Tall shields that stand by themselves, leant against a wall: her arms' colours, a rib up the middle of each. */
function pavises(node: Node, mats: CastleMats, count: number): void {
  for (let k = 0; k < count; k++) {
    const one = framed(node, (k - (count - 1) / 2) * 0.74, 0, 0.34 + (k % 2) * 0.03, (k % 2 ? 1 : -1) * 0.03);
    one.rotation.x = -0.17;
    board(one, 0.66, 1.34, 0.032, 0, 0, 0, k % 2 ? mats.paintRed : mats.paintBlue);
    board(one, 0.12, 1.34, 0.05, 0, 0, 0.024, mats.trim, { ease: 0.012 });
    for (const y of [0.02, 1.27]) board(one, 0.68, 0.05, 0.044, 0, y, 0, mats.iron, { ease: 0.004 });
    for (const side of [-1, 1]) boss(one, mats, 'star', 0.1, side * 0.2, 0.92, 0.017);
  }
}

/** What the castle would hold out with. */
export function siegeStores(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.siege;
  for (const part of [springald, springaldBow]) stood(yard, 'the springald', (west + east) / 2 - 0.2, -9.6, EAST, (node) => part(node, mats));
  // --- the north wall: boxes of bolts, spears, tall shields ---
  stood(yard, 'the bolts', -14.35, north, SOUTH, (node) => rack(node, mats, 2.6, 0.5, [0.3, 0.8, 1.3], (y, shelf) => deedBoxes(node, mats, { from: -1.2, to: 1.2, y }, 61 + shelf)));
  stood(yard, 'spear rack', -11.3, north, SOUTH, (node) => spearRack(node, mats, 2.2, 8));
  stood(yard, 'the pavises', -8.35, north, SOUTH, (node) => pavises(node, mats, 4));
  // --- the west wall: arrows by the cask, bows over them ---
  for (const [k, z] of [-10.4, -9.6, -8.8, -8.0].entries()) stood(yard, 'the arrows', west + 0.42, z, 0, (node) => {
    if (k === 2) barrel(node, mats, 0, 0, 0.82);
    else arrowCask(node, mats, 0, 0, 12);
  }, { one: true });
  hungOn(shell.sides.west, 'the bows', west, -9.2, EAST, 0, mats, (node) => bowRack(node, mats, 6, 0.75));
  stood(yard, 'crates of heads', west + 0.45, -6.2, 0, (node) => { crate(node, mats, 0, 0, 0, 0.72, 0.05); crate(node, mats, 0.03, 0.745, -0.04, 0.5, -0.25); crate(node, mats, 0.05, 0, 0.82, 0.62, -0.1); });
  // --- the south wall: pitch, rope, the shot ---
  stood(yard, 'the ropes', -13.6, south - 0.45, NORTH, (node) => ropes(node, mats));
  for (const [k, x] of [-12.1, -11.35, -10.6].entries()) stood(yard, 'the pitch', x, south - 0.42, 0, (node) => { barrel(node, mats, 0, 0, 1); if (k === 1) bucket(node, mats, 0, 0.86, 0); }, { one: true });
  stood(yard, 'the shot', -7.65, south - 0.85, 0, (node) => shot(node, mats));
  hungOn(shell.inner.between, 'a sconce', -9.4, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.9));
}

/** A slab of stone on two piers, cold to the touch: crocks, a pan of milk to rise, butter under a cloth, a ham half carved. */
function slab(node: Node, mats: CastleMats, wide: number): void {
  const top = 0.86;
  for (const side of [-1, 0, 1]) board(node, 0.24, top - 0.09, 0.52, side * (wide / 2 - 0.3), 0, 0.33, mats.rubble, { ease: 0.012 });
  board(node, wide, 0.09, 0.66, 0, top - 0.09, 0.34, mats.trim, { ease: 0.012 });
  for (const [k, x] of [-1.55, -1.26, -0.98].entries()) crock(node, mats, x, top, 0.24, 0.12, 0.27 + (k % 2) * 0.06, k % 2 ? mats.glazed : mats.clay, k === 1 ? 'lid' : 'cloth');
  for (const [x, r] of [[-0.45, 0.19], [0.05, 0.19]]) {
    vessel(node, [[0, 0], [r * 0.72, 0], [r, 0.085], [r * 0.97, 0.09], [r * 0.7, 0.02]], x, top, 0.36, mats.pewter, 20);
    add(node, shapes.circle(r * 0.88, 20).rotateX(-Math.PI / 2), mats.canvas, x, top + 0.066, 0.36);
  }
  board(node, 0.5, 0.03, 0.34, 0.68, top, 0.34, mats.planks);
  for (let k = 0; k < 4; k++) board(node, 0.13, 0.075, 0.085, 0.53 + (k % 2) * 0.15, top + 0.03 + Math.floor(k / 2) * 0.077, 0.34, mats.straw, { ease: 0.012 });
  for (const [k, x] of [1.2, 1.52].entries()) crock(node, mats, x, top, 0.3 + k * 0.05, 0.13, 0.22, k ? mats.clay : mats.glazed, k ? 'open' : 'lid');
}

/** The cold larder. */
export function coldLarder(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.larder;
  // --- cheeses down the north wall, the oldest highest ---
  for (const [nth, x] of [-14.1, -12.05, -10.0].entries()) stood(yard, 'the cheeses', x, north, SOUTH, (node) => rack(node, mats, 1.9, 0.48, [0.3, 0.72, 1.14, 1.56], (y, shelf) => {
    for (let k = 0; k < 4; k++) {
      if ((k + shelf * 3 + nth * 2) % 9 === 4) continue;
      const r = 0.165 + ((k * 5 + shelf + nth) % 3) * 0.014;
      cheese(node, mats, r, 0.12, -0.69 + k * 0.46, y, 0.25);
      if ((k + shelf + nth) % 3 === 0) cheese(node, mats, r * 0.86, 0.1, -0.68 + k * 0.46, y + 0.12, 0.25);
    }
  }));
  stood(yard, 'the brine', -8.35, north + 0.45, 0, (node) => { barrel(node, mats, 0, 0, 1); barrel(node, mats, -0.02, 0.74, 0.86); });
  // --- the slab along the west wall ---
  stood(yard, 'the cold slab', west, -0.75, EAST, (node) => slab(node, mats, 3.6));
  // --- what's hung, and where it's cut ---
  for (const x of [-13.4, -9.3]) hangingRail(framed(shell.ceiling, x, 0, (north + south) / 2), mats, CELLARS_HIGH);
  stood(yard, 'the cutting table', -11.3, 0.35, 0, (node) => {
    table(node, mats, 1.9, 0.8, 0.84);
    board(node, 0.72, 0.04, 0.42, -0.35, 0.84, 0, mats.planks);
    const joint = framed(node, -0.38, 1.0, 0.16);
    joint.rotation.set(Math.PI / 2, 0, 0.4);
    ham(joint, mats, 0, 0, 0, 0.001);
    const knife = framed(node, 0.12, 0.845, 0.12, 0.5);
    board(knife, 0.28, 0.004, 0.034, 0, 0, 0, mats.steel, { ease: 0.001 });
    board(knife, 0.12, 0.018, 0.024, 0.19, -0.004, 0, mats.timber, { ease: 0.005 });
    basket(node, mats, 0.62, 0.84, 0, mats.red, 0.9);
  });
  // --- the south wall: what the garden and the orchard gave, the churn ---
  stood(yard, 'the garden stuff', -13.9, south, NORTH, (node) => rack(node, mats, 2.2, 0.5, [0.3, 0.78, 1.26], (y, shelf) => {
    const held: readonly Paint[] = [mats.leaf, mats.red, mats.bread, mats.crumb, mats.red, mats.leaf, mats.crumb, mats.bread, mats.red];
    for (let k = 0; k < 3; k++) basket(node, mats, -0.7 + k * 0.7, y, 0.25, held[shelf * 3 + k], 1.02);
  }));
  stood(yard, 'the churn', -12.1, south - 0.4, 0, (node) => churn(node, mats), { one: true });
  stood(yard, 'the block', -10.9, south - 0.5, 0, (node) => choppingBlock(node, mats), { one: true });
  stood(yard, 'the roots', -9.3, south - 0.42, 0, (node) => {
    crate(node, mats, 0, 0, 0, 0.7, 0.04);
    openSack(node, mats, 0.82, 0, 0.03, 0.95, mats.bread);
    openSack(node, mats, 1.5, 0, 0, 0.9, mats.cabbage);
  });
  hungOn(shell.inner.between, 'a sconce', east, 1.4, WEST, 0, mats, (node) => sconce(node, mats, 0, 1.9));
}

/** Bottles laid in their bins, corks out: a frame of boards crossed to hold them. */
function wineBins(node: Node, mats: CastleMats, wide: number, high: number): void {
  const [step, deep] = [0.165, 0.44];
  for (const side of [-1, 1]) board(node, 0.06, high + 0.14, deep, side * (wide / 2 - 0.03), 0, deep / 2, mats.timber);
  for (const y of [0.06, high + 0.04]) board(node, wide + 0.02, 0.06, deep + 0.02, 0, y, deep / 2 + 0.01, mats.timber);
  board(node, wide - 0.1, high - 0.08, 0.02, 0, 0.12, 0.02, mats.dark, { ease: 0 });
  const [across, up] = [Math.floor((wide - 0.14) / step), Math.floor((high - 0.1) / step)];
  for (let k = 1; k < across; k++) board(node, 0.014, up * step, deep - 0.08, (k - across / 2) * step, 0.12, deep / 2 - 0.01, mats.planks, { ease: 0 });
  for (let k = 1; k < up; k++) board(node, across * step, 0.014, deep - 0.08, 0, 0.113 + k * step, deep / 2 - 0.01, mats.planks, { ease: 0 });
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) {
    if ((i * 7 + j * 5) % 11 === 3) continue;
    const one = framed(node, (i + 0.5 - across / 2) * step, 0.127 + j * step + 0.042, 0.05);
    one.rotation.x = Math.PI / 2;
    const long = 0.3 + ((i * 3 + j) % 3) * 0.014;
    vessel(one, [[0.042, 0], [0.042, long - 0.1], [0.017, long - 0.04], [0.017, long + 0.03], [0, long + 0.03]], 0, 0, 0, (i + j * 2) % 5 ? mats.glazed : mats.withy, 8);
    fine(vessel(one, [[0.019, long + 0.005], [0.021, long + 0.03], [0.016, long + 0.045], [0, long + 0.047]], 0, 0, 0, (i * 2 + j) % 4 ? mats.madder : mats.lime, 7));
  }
}

/** Casks lying on a stillage, a second row in the hollows of the first. */
function stillage(node: Node, mats: CastleMats, count: number): void {
  const apart = 0.7;
  for (const z of [0.18, 0.66]) {
    board(node, count * apart, 0.12, 0.12, 0, 0, z, mats.timber);
    for (let k = 0; k <= count; k++) board(node, 0.1, 0.07, 0.12, (k - count / 2) * apart * 0.985, 0.12, z, mats.timber);
  }
  for (let row = 0; row < 2; row++) for (let k = 0; k < count - row; k++) {
    const one = framed(node, (k - (count - 1 - row) / 2) * apart, 0.45 + row * 0.545, 0);
    one.rotation.x = Math.PI / 2;
    barrel(one, mats, 0, 0, 1);
    // (its tap)
    if (!row) pole(one, V(0, 0.8, 0.14), V(0, 0.97, 0.14), 0.016, mats.timber, 7);
  }
}

/** The ale and the wine. */
export function aleCellar(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.ale;
  for (const x of [-14.55, -11.75, -8.95]) stood(yard, 'the tuns', x, north + 0.72, 0, tuns);
  for (const z of [5.45, 7.75]) stood(yard, 'the wine', west, z, EAST, (node) => wineBins(node, mats, 2.1, 1.75));
  stood(yard, 'the stillage', -10.25, south, NORTH, (node) => stillage(node, mats, 5));
  stood(yard, 'the empties', east - 0.42, 9.4, 0, (node) => { barrel(node, mats, 0, 0, 0.94); barrel(node, mats, -0.02, 0.72, 0.94); barrel(node, mats, 0, 1.42, 0.8); });
  // --- a cask stood on end to try it from ---
  stood(yard, "the taster's cask", -11.3, 6.6, 0, (node) => {
    barrel(node, mats, 0, 0, 1.02);
    drum(node, 0.38, 0.38, 0.035, 0, 0.88, 0, mats.planks, 24);
    jug(node, -0.14, 0.915, 0.08, mats.clay, 0.6, 1.05);
    mug(node, 0.12, 0.915, -0.12, mats.pewter, 1.2);
    mug(node, 0.2, 0.915, 0.12, mats.clay, 2.6);
    candle(node, mats, -0.06, 0.915, -0.2, 0.1);
  }, { one: true });
  for (const [x, z] of [[-12.2, 6.85], [-10.5, 7.05]]) passed(yard, "the taster's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.sides.south, 'a sconce', -7.4, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.95));
}

/** A bin of boards, open at its top, heaped with grain. */
function grainBin(node: Node, mats: CastleMats, wide: number, holds: Paint, full: number): void {
  const [deep, high] = [1.25, 1.0];
  for (let row = 0; row < 4; row++) {
    const y = 0.05 + row * 0.235;
    for (const z of [0.03, deep]) board(node, wide, 0.225, 0.04, 0, y, z, mats.planks);
    for (const side of [-1, 1]) board(node, 0.04, 0.225, deep - 0.06, side * (wide / 2 - 0.02), y, deep / 2 + 0.015, mats.planks);
  }
  for (const side of [-1, 1]) for (const z of [0.0, deep + 0.03]) {
    board(node, 0.1, high + 0.04, 0.05, side * (wide / 2 - 0.08), 0, z + (z ? 0.012 : 0.028), mats.timber);
    for (const y of [0.2, 0.66]) if (z) stud(node, side * (wide / 2 - 0.08), y, z + 0.037, 0.012, mats.iron);
  }
  const heap = shapes.plane(wide - 0.08, deep - 0.08, 12, 8).rotateX(-Math.PI / 2) as Geometry;
  const { position } = heap.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, z] = [position.getX(k) / wide, position.getZ(k) / deep];
    position.setY(k, 0.24 * Math.cos(x * 2.6) * Math.cos(z * 2.4) + 0.02 * Math.sin(x * 19 + z * 7) + 0.012 * Math.sin(z * 31 - x * 9));
  }
  heap.computeVertexNormals();
  add(node, heap, holds, 0, high * full - 0.16, deep / 2 + 0.015);
  // (the scoop left standing in it, and the stick it's struck level with)
  const scoop = framed(node, wide * 0.22, high * full - 0.04, deep * 0.55, 0.7);
  scoop.rotation.x = -0.6;
  vessel(scoop, [[0, 0], [0.07, 0.01], [0.1, 0.07], [0.105, 0.17], [0.092, 0.17], [0.085, 0.07], [0, 0.03]], 0, 0, 0, mats.planks, 12);
  board(scoop, 0.03, 0.3, 0.02, 0, 0.12, 0.1, mats.planks, { ease: 0.006 });
  board(framed(node, -wide * 0.2, high + 0.022, deep / 2 + 0.015, 0.12), 0.06, 0.03, deep + 0.22, 0, 0, 0, mats.timber, { ease: 0.008 });
}

/** The hand mill: two stones on a table of oak, a hopper of grain let into the upper, its crank, its flour in a tray. */
function handMill(node: Node, mats: CastleMats): void {
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) board(node, 0.12, 0.62, 0.12, x, 0, z, mats.timber);
  board(node, 1.12, 0.1, 1.12, 0, 0.6, 0, mats.timber);
  drum(node, 0.46, 0.47, 0.14, 0, 0.7, 0, mats.rubble, 26);
  drum(node, 0.43, 0.45, 0.13, 0, 0.85, 0, mats.trim, 26);
  for (const y of [0.88, 0.95]) fine(add(node, shapes.torus(0.445, 0.008, 5, 28).rotateX(Math.PI / 2), mats.iron, 0, y, 0));
  vessel(node, [[0.07, 0], [0.2, 0.2], [0.215, 0.2], [0.09, 0]], 0, 0.98, 0, mats.planks, 8);
  add(node, shapes.circle(0.185, 10).rotateX(-Math.PI / 2), mats.crumb, 0, 1.15, 0);
  turned(node, 'short', 0.022, 0.26, 0.33, 0.98, 0.14, mats.timber, 9);
  board(node, 0.3, 0.05, 0.2, 0, 0.55, 0.62, mats.planks);
  openSack(node, mats, 0.02, 0, 0.86, 0.85, mats.canvas);
}

/** A wooden shovel leant on what it's by. */
function shovel(node: Node, mats: CastleMats): void {
  const one = framed(node, 0, 0, 0.3);
  one.rotation.x = -0.2;
  board(one, 0.27, 0.36, 0.024, 0, 0, 0, mats.planks, { ease: 0.008 });
  pole(one, V(0, 0.3, 0.012), V(0, 1.32, 0.012), 0.019, mats.planks, 8);
  board(one, 0.13, 0.032, 0.03, 0, 1.31, 0.012, mats.timber);
}

/** The grain. */
export function grainStore(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.grain;
  for (const [k, z] of [5.1, 7.35, 9.6].entries()) stood(yard, 'a bin', east, z, WEST, (node) => grainBin(node, mats, 2.1, [mats.crumb, mats.grain, mats.barley][k], 0.95 - k * 0.12));
  for (const [k, x] of [13.1, 10.85].entries()) stood(yard, 'a bin', x, south, NORTH, (node) => grainBin(node, mats, 2.1, k ? mats.crumb : mats.grain, 0.78 + k * 0.15));
  stood(yard, 'the shovel', 12.0, south - 1.3, NORTH, (node) => shovel(node, mats));
  // --- the sacks from the miller, laid up on boards against the wall ---
  stood(yard, 'the sacks', 10.7, north, SOUTH, (node) => {
    for (const z of [0.2, 0.62]) board(node, 4.2, 0.07, 0.14, 0, 0, z, mats.timber);
    for (let k = 0; k < 7; k++) sack(node, mats, -1.85 + k * 0.62, 0.07, 0.42 + (k % 2) * 0.04, 1.02);
    for (let k = 0; k < 4; k++) {
      const over = framed(node, -1.5 + k * 0.63, 0.66, 0.36, k * 1.7);
      over.rotation.z = Math.PI / 2 - 0.12;
      over.position.y += 0.12;
      over.position.x += 0.3;
      sack(over, mats, 0, 0, 0, 0.92);
    }
  });
  stood(yard, 'the hand mill', 10.9, 6.6, WEST, (node) => handMill(node, mats));
  stood(yard, 'the tally desk', west + 0.35, 10.2, EAST, (node) => {
    table(node, mats, 1.2, 0.6, 0.82);
    chamberstick(node, mats, -0.42, 0.82, -0.1, 0.13);
    for (const [x, r] of [[-0.02, 0.1], [0.22, 0.13], [0.45, 0.07]]) vessel(node, [[0, 0], [r, 0], [r, r * 1.3], [r - 0.012, r * 1.3], [r - 0.012, 0.02], [0, 0.02]], x, 0.82, 0, mats.planks, 14);
  });
  hungOn(shell.inner.between, 'a sconce', west, 9.0, EAST, 0, mats, (node) => sconce(node, mats, 0, 1.95));
}


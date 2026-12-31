// Static workbench and stores beside the cauldron, built before the mews to preserve collision order.
import { PLACES } from '../../data/castle';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { walkedPast } from '../solids';
import { breadOven } from './breadOven';
import { cabbage, cheese, ham, herbs, loaf, onions } from './food';
import { board, fine, framed } from './joinery';
import { add, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { leanTo } from './roofing';
import { barrel, openSack, sack } from './stores';
import { basket, bent, jug, mug } from './wares';
import { workbench } from './workbench';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** What the cook's at: bread, roots and leaves half cut on the board, a ham, a cheese, the baskets under the table. */
function prepared(node: Node, mats: CastleMats, top: number): void {
  for (let k = 0; k < 4; k++) loaf(node, mats, -0.9 + (k % 2) * 0.29, top, -0.24 + Math.floor(k / 2) * 0.27, 0.3 + k * 0.4, 1);
  loaf(node, mats, -0.76, top + 0.1, -0.12, 1.2, 0.95);
  board(node, 0.52, 0.03, 0.34, 0.02, top, 0.12, mats.timber, { ease: 0.01 });
  for (let k = 0; k < 7; k++) {
    const slice = fine(add(node, shapes.cylinder(0.024, 0.021, 0.014, 10), mats.clay, -0.12 + k * 0.034, top + 0.05, 0.14 + (k % 2) * 0.012));
    slice.rotation.z = 1.1 + (k % 3) * 0.12;
  }
  const carrots = framed(node, 0.17, top + 0.052, 0.12, 0.5);
  for (let k = 0; k < 3; k++) {
    fine(add(carrots, shapes.cone(0.022, 0.17, 9).rotateX(Math.PI / 2), mats.clay, k * 0.043 - 0.04, 0, 0));
    for (let leaf = 0; leaf < 3; leaf++) fine(pole(carrots, V(k * 0.043 - 0.04, 0, -0.085), V(k * 0.043 - 0.04 + (leaf - 1) * 0.02, 0.012 + leaf * 0.006,
      -0.18), 0.004, mats.leaf, 4));
  }
  board(node, 0.032, 0.004, 0.2, -0.17, top + 0.031, 0.1, mats.steel, { ease: 0 }).rotation.y = 0.2;
  fine(board(node, 0.026, 0.02, 0.11, -0.2, top + 0.028, 0.25, mats.timber)).rotation.y = 0.2;
  cabbage(node, mats, 0.45, top, -0.2, 0.1);
  cabbage(node, mats, 0.66, top, -0.26, 0.085);
  onions(node, mats, 0.44, top, 0.16, 6);
  ham(node, mats, 0.84, top + 0.02, 0.065, 0.2);
  cheese(node, mats, 0.13, 0.09, -0.32, top, -0.26, 0.9);
  jug(node, 0.1, top, -0.27, mats.clay, 0.5);
  basket(node, mats, -0.6, 0.205, 0, mats.red, 1);
  basket(node, mats, 0.05, 0.205, 0.02, mats.bread, 0.95);
  for (const [x, z] of [[0.55, -0.1], [0.74, 0.12], [0.5, 0.15]]) cabbage(node, mats, x, 0.205, z, 0.095);
}

export function* kitchenStores(yard: Yard): Generator<void> {
  const { mats } = yard;
  const table = nook(yard, PLACES.cauldron).at('kitchen table', 1.89, 0.4, Math.PI / 2);
  workbench(table, mats, 2.3, 0.95, 0.87, 0);
  yield;
  prepared(table, mats, 0.87);
  yield;
  stand(yard, table);
  yield;
  const shed = nook(yard, PLACES.stores);
  // The slate roof shown on the ward map. Keep the open bay beside the
  // sacks for the cook and both uprights inside the cart's turning circle.
  const roof = shed.at('kitchen store roof', 0, 0);
  leanTo(roof, mats, 5.8, 2.2, 'slates', 2);
  walkedPast(roof);
  for (const side of [-1, 1]) shed.keepOff(side * 2.75, 2.05, 0.12, 2.55);
  yield;
  const stores = shed.at('stores', 1.6, 1.2, Math.PI / 2);
  barrel(stores, mats, 0.2, -0.5);
  barrel(stores, mats, 0.35, 0.3, 0.92);
  barrel(stores, mats, -0.4, -0.05, 0.85);
  yield;
  sack(stores, mats, 0.38, 0, 1.12, 1.1);
  openSack(stores, mats, -0.4, 0, 0.8, 0.9, mats.bread);
  openSack(stores, mats, -0.13, 0, 1.48, 0.85, mats.leaf);
  jug(stores, 0.13, 0.834, -0.56, mats.clay, 2.2, 1.15);
  mug(stores, 0.31, 0.834, -0.42, mats.clay, 0.8);
  // (herbs and onions hung to dry on a line over them)
  yield;
  for (const side of [-1, 1]) pole(stores, V(0.55, 0, side * 1.25 + 0.3), V(0.55, 2.1, side * 1.25 + 0.3), 0.034, mats.timber, 7);
  fine(bent(stores, [V(0.55, 2.02, -0.95), V(0.55, 1.93, 0.3), V(0.55, 2.02, 1.55)], 0.007, mats.sack, 10, 4));
  for (let k = 0; k < 6; k++) {
    herbs(framed(stores, 0.55, 0, -0.65 + k * 0.38, Math.PI / 2), mats, 0, 1.94 - 0.02 * Math.sin((k / 5) * Math.PI), 0);
    yield;
  }
  stand(yard, stores);
  yield;
  breadOven(yard);
}

// The kitchen's corner of the ward: the pot over its fire, the cook's table, the stores by the wall, and the herb beds in
// their woven edging.
import { PLACES } from '../../data/castle';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { buildFire } from '../fire';
import { boulderGeo } from '../props';
import { keepApart } from '../rooms';
import { walkedPast } from '../solids';
import { breadOven } from './breadOven';
import { cabbage, cheese, ham, herbs, loaf, onions } from './food';
import type { Planting } from './greenery';
import { log } from './hearths';
import { board, fine, framed } from './joinery';
import { add, at, nook, pole, stand, type Yard } from './kit';
import { workbench } from './kitchenPieces';
import type { CastleMats } from './mats';
import { barrel, openSack, sack } from './stores';
import { basket, bent, chain, jug, mug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const COOK_LIGHT = { color: 0xff8a40, intensity: 2.2, reach: 5 };

/** The pot on its tripod, its broth at 0.77: a banded belly on a bail, the chain up to the legs' ring, stones round the fire. */
function pot(node: Node, mats: CastleMats): void {
  const rng = mulberry(17);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.6;
    const out = (r: number, y: number): Vec3 => V(Math.cos(angle) * r, y, Math.sin(angle) * r);
    pole(node, out(0.62, 0.01), out(0.035, 1.8), 0.022, mats.iron, 7);
    bent(node, [out(0.62, 0.03), out(0.66, 0.012), out(0.72, 0.012)], 0.02, mats.iron, 5, 6);
    fine(bent(node, [out(0.05, 1.77), out(0.03, 1.86), out(0.09, 1.9), out(0.11, 1.84)], 0.011, mats.iron, 8, 5));
  }
  fine(add(node, shapes.torus(0.06, 0.013, 5, 14).rotateX(Math.PI / 2), mats.iron, 0, 1.75, 0));
  vessel(node, [[0, 0.36], [0.14, 0.365], [0.26, 0.41], [0.36, 0.53], [0.372, 0.64], [0.345, 0.77], [0.335, 0.8], [0.378, 0.85], [0.384, 0.866],
    [0.366, 0.868], [0.32, 0.8], [0.32, 0.7]], 0, 0, 0, mats.iron, 24);
  for (const y of [0.6, 0.72]) fine(add(node, shapes.torus(0.366 - (y - 0.6) * 0.12, 0.008, 5, 28).rotateX(Math.PI / 2), mats.iron, 0, y, 0));
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.2;
    pole(node, V(Math.cos(angle) * 0.2, 0.4, Math.sin(angle) * 0.2), V(Math.cos(angle) * 0.25, 0.24, Math.sin(angle) * 0.25), 0.026, mats.iron, 7);
  }
  add(node, shapes.circle(0.326, 22).rotateX(-Math.PI / 2), mats.leather, 0, 0.77, 0);
  const roots = framed(node, 0, 0.77, 0);
  roots.name = 'camp vegetables';
  for (let k = 0; k < 17; k++) {
    const angle = k * 2.4, r = 0.06 + (k % 5) * 0.05;
    fine(add(roots, shapes.sphere(0.026 + (k % 3) * 0.006, 9, 7), [mats.leaf, mats.bread, mats.straw][k % 3], r * Math.sin(angle), 0,
      r * Math.cos(angle))).scale.y = 0.8;
  }
  keepApart(roots, true);
  // Pivot the bail on both ears so it actually meets the chain.
  for (const side of [-1, 1]) fine(add(node, shapes.torus(0.028, 0.01, 5, 10), mats.iron, side * 0.383, 0.81, 0));
  add(node, shapes.torus(0.375, 0.013, 6, 24, Math.PI), mats.iron, 0, 0.8, 0);
  chain(node, mats, V(0, 1.76, 0), V(0, 1.17, 0), 0.085);
  // --- the fire's stones, and the logs drawn in to it ---
  for (let k = 0; k < 12; k++) {
    const angle = (TAU * k) / 12 + rng() * 0.12;
    const stone = add(node, boulderGeo(610 + k, 0.105 + rng() * 0.03, 1), mats.rubble, Math.cos(angle) * 0.47, 0.04, Math.sin(angle) * 0.47);
    stone.rotation.y = rng() * TAU;
  }
  for (let k = 0; k < 5; k++) {
    const angle = (TAU * k) / 5 + 0.3;
    log(node, mats, V(Math.cos(angle) * 0.44, 0.15, Math.sin(angle) * 0.44), V(Math.cos(angle) * 0.05, 0.08, Math.sin(angle) * 0.05), 0.04);
  }
}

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

/** A bed's edging `wide` by `deep`: stakes, and withies woven in and out of them. */
function wattle(node: Node, mats: CastleMats, wide: number, deep: number, high: number): void {
  const step = 0.3;
  for (const [turn, long, off] of [[0, wide, deep], [Math.PI, wide, deep], [Math.PI / 2, deep, wide], [-Math.PI / 2, deep, wide]]) {
    const side = framed(node, 0, 0, 0, turn);
    const stakes = Math.max(2, Math.round(long / step));
    for (let k = 0; k < stakes; k++) {
      const stake = add(side, shapes.cylinder(0.015, 0.02, high + 0.09 + ((k * 5) % 3) * 0.02, 6), mats.timber, (k / stakes - 0.5) * long, (high + 0.09) / 2, off / 2);
      stake.castShadow = k % 2 === 0;
    }
    const rows = 5;
    for (let row = 0; row < rows; row++) {
      const points = Array.from({ length: stakes + 1 }, (_, k) => V((k / stakes - 0.5) * long, 0.03 + (long === deep ? 0.008 : 0) + (row / rows) * high,
        off / 2 + ((k + row) % 2 ? 0.026 : -0.026)));
      fine(bent(side, points, 0.021, mats.planks, stakes * 2, 5));
    }
  }
}

/** The herb beds planted: lavender and sage, cabbages and leeks, thyme and marigolds under a wigwam of beans. */
export function* herbBeds(yard: Yard, planting: Planting): Generator<void> {
  const { mats } = yard;
  const { x: gx, z: gz } = PLACES.herbs;
  const rng = mulberry(41);
  for (let bed = 0; bed < 3; bed++) {
    const z = gz - 1.5 + bed * 1.55;
    const node = at(yard, 'herb bed', gx, z);
    const floor = node.position.y;
    wattle(node, mats, 4.2, 1.04, 0.27);
    // (the earth, drawn up in ridges for the rows)
    const earth = add(node, shapes.plane(4.14, 0.98, 20, 12).rotateX(-Math.PI / 2), mats.earth, 0, 0.2, 0);
    const { position } = earth.geometry.attributes;
    for (let k = 0; k < position.count; k++) position.setY(k, 0.03 * Math.cos((position.getZ(k) / 0.3) * TAU) + 0.012 * Math.sin(position.getX(k) * 9 + position.getZ(k) * 13));
    earth.geometry.computeVertexNormals();
    for (const row of [-1, 0, 1]) {
      const kind = (bed * 3 + row + 1) % 9;
      for (let k = 0; k < 13; k++) {
        const x = -1.9 + (k / 12) * 3.8 + (rng() - 0.5) * 0.08, pz = row * 0.3 + (rng() - 0.5) * 0.05;
        if (kind === 3 || kind === 5) {
          if (k % 2 === 0) cabbage(node, mats, x, 0.19, pz, 0.1 + rng() * 0.03);
        } else if (kind === 4) {
          for (let leaf = 0; leaf < 4; leaf++) fine(pole(node, V(x, 0.2, pz), V(x + (rng() - 0.5) * 0.13, 0.46 + rng() * 0.1, pz + (rng() - 0.5) * 0.13),
            0.009, mats.leaf, 4));
        } else {
          const [colour, size] = [[0x7f9268, 0.3], [0x8fa07c, 0.26], [0x5f8a3c, 0.32], , , , [0x54803a, 0.24], [0x6f9a4a, 0.34],
            [0x4f7a34, 0.28]][kind] ?? [0x5f8a3c, 0.3];
          planting.tuft(gx + x, floor + 0.3, z + pz, size, colour);
          planting.tuft(gx + x + 0.05, floor + 0.26, z + pz + 0.04, size * 0.8, colour);
          const bloom = { 0: 0x8a6fc4, 2: 0xcfd8b0, 7: 0xf09a2c, 8: 0xc9527a }[kind];
          if (bloom) for (let n = 0; n < 3; n++) planting.flower(gx + x + (rng() - 0.5) * 0.17, floor + 0.42 + rng() * 0.09, z + pz + (rng() - 0.5) * 0.15,
            kind ? 0.075 : 0.05, bloom, rng() * 0.5, rng() * TAU);
        }
      }
      yield;
      // (what's sown here: a tag on a stick)
      const tag = framed(node, 2.0, 0.2, row * 0.3, Math.PI / 2 - 0.3);
      fine(board(tag, 0.022, 0.2, 0.01, 0, 0, 0, mats.planks, { ease: 0 }));
      fine(board(tag, 0.12, 0.07, 0.012, 0, 0.16, 0.008, mats.page, { ease: 0.003 }));
    }
    if (bed === 2) {
      for (const x of [-1.1, 0.6]) {
        const top = V(x, 1.5, 0);
        for (let k = 0; k < 6; k++) {
          const angle = (TAU * k) / 6;
          const foot = V(x + Math.cos(angle) * 0.36, 0.15, Math.sin(angle) * 0.36);
          pole(node, foot, top.clone().add(V(-Math.cos(angle) * 0.05, 0.12, -Math.sin(angle) * 0.05)), 0.011, mats.planks, 5);
          for (let n = 1; n < 8; n++) {
            const on = foot.clone().lerp(top, n / 8.4);
            planting.tuft(gx + on.x, floor + on.y, z + on.z, 0.2 + 0.05 * rng(), n % 2 ? 0x5f8f38 : 0x6fa544);
            if (n > 2 && k % 2) planting.flower(gx + on.x * 1.0 + Math.cos(angle) * 0.07, floor + on.y, z + on.z + Math.sin(angle) * 0.07, 0.06, 0xd0382c, 1.2, angle);
          }
        }
        fine(add(node, shapes.torus(0.03, 0.012, 5, 10).rotateX(Math.PI / 2), mats.sack, x, 1.5, 0));
      }
    }
    yard.obstacles.push(...[-1.6, -0.55, 0.55, 1.6].map((off) => ({ x: gx + off, z, r: 0.55, h: 0.35 })));
    walkedPast(node);
  }
}

/** The kitchen's yard: the cauldron on its tripod, the bread table and the stores. The herb beds are `herbBeds`. */
export function* kitchen(yard: Yard): Generator<void> {
  const { mats, group, updaters } = yard;
  const here = nook(yard, PLACES.cauldron);
  const hung = here.at('cauldron', 0, 0);
  pot(hung, mats);
  stand(yard, hung, { h: 0.95, one: true });
  buildFire(group, {
    at: here.spot(0, 0.05, 0), radius: 0.3, height: 0.26, dish: 0.02, clearance: 0.4,
    light: here.light(COOK_LIGHT, 0, 1.9, -0.5), intensity: COOK_LIGHT.intensity, smoke: 1.1, smokeColour: 0xb8b2aa, embers: 0.8,
  }, updaters);
  yield;
  const table = here.at('kitchen table', 2.4, 0.4, Math.PI / 2);
  workbench(table, mats, 2.3, 0.95, 0.87, 0);
  prepared(table, mats, 0.87);
  stand(yard, table);
  yield;
  const stores = nook(yard, PLACES.stores).at('stores', 1.6, 1.2, Math.PI / 2);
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
  for (let k = 0; k < 6; k++) herbs(framed(stores, 0.55, 0, -0.65 + k * 0.38, Math.PI / 2), mats, 0, 1.94 - 0.02 * Math.sin((k / 5) * Math.PI), 0);
  stand(yard, stores);
  breadOven(yard);
}


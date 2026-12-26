// The keep's rooms up the stairs (data/castleKeep.ts `UPPER`), over the four below: the solar over the kitchen, with its
// loom, its harp and its window seats; the riders' long room over the armoury, nine beds made up every morning for the
// nine who rode north with the Marshal; the council chamber over hers, its ten chairs round a model of Highwarden; the
// star room over the rolls, with the glass, the orrery and the charts. And the galleries between them.
//
// Its frame: the keep's, its floor at y = 0 (`yard.group` stands on the upper floor); what's on a wall is hung on the
// wall itself (place.ts `hungOn`), so it's cut away with it.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HALL, INSIDE, KEEP_PLACES, UPPER } from '../../data/castleKeep';
import { mulberry, TAU } from '../../util';
import { shelfOfBooks, shelve, shelvingOf } from '../books';
import { keepApart } from '../rooms';
import {
  basket, bookPile, BOWL, candelabrum, candle, chair, chest, cot, CUP, FLASK, globe, JUG, press, rolls, roundTable, rug,
  sconce, settle, shield, stool, table, tapestry, vessel,
} from './furniture';
import { add, banner, block, drum, pole, type Yard } from './kit';
import type { Shell } from './keep';
import { harness } from './keepRooms';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;
const { top } = UPPER;

/** A cushioned box under a window (its frame: the wall's face at z = 0). */
function windowSeat(node: Node, mats: CastleMats, cushion = mats.blue): void {
  block(node, 1.7, 0.42, 0.55, 0, 0, 0.29, mats.boards);
  block(node, 1.76, 0.05, 0.6, 0, 0.42, 0.31, mats.planks);
  block(node, 1.6, 0.08, 0.5, 0, 0.47, 0.31, cushion);
  for (const s of [-1, 1]) add(node, shapes.sphere(0.17, 12, 10), s < 0 ? mats.red : mats.canvas, s * 0.6, 0.67, 0.16).scale.set(1, 1, 0.55);
}

/** The loom: its frame, the warp down it, the cloth so far and its beams. */
function loom(node: Node, mats: CastleMats): void {
  for (const x of [-0.85, 0.85]) {
    for (const z of [-0.45, 0.45]) block(node, 0.1, 1.75, 0.1, x, 0, z, mats.timber);
    for (const y of [0.35, 1.65]) block(node, 0.08, 0.09, 0.8, x, y, 0, mats.timber);
  }
  for (const [y, z] of [[1.7, -0.45], [0.86, 0.5], [0.45, -0.45]]) add(node, shapes.cylinder(0.06, 0.06, 1.86, 12).rotateZ(Math.PI / 2), mats.planks, 0, y, z);
  for (let k = 0; k < 30; k++) {
    const x = -0.7 + k * 0.0483;
    pole(node, V(x, 0.9, 0.44), V(x, 1.74, -0.4), 0.003, mats.canvas, 3).castShadow = false;
  }
  const cloth = add(node, shapes.box(1.42, 0.012, 0.5), mats.carpet, 0, 1.075, 0.27);
  cloth.rotation.x = 0.785;
  for (const x of [-0.62, -0.54, -0.31, 0, 0.31, 0.54, 0.62]) {
    const stripe = add(node, shapes.box(0.034, 0.006, 0.492), Math.abs(x) < 0.4 ? mats.red : mats.straw, x, 1.083, 0.278);
    stripe.rotation.x = cloth.rotation.x;
  }
  for (const side of [-1, 1]) {
    drum(node, 0.064, 0.052, 0.058, side * 0.85, 1.751, -0.45, mats.gold, 10);
    add(node, shapes.sphere(0.065, 9, 6), mats.planks, side * 0.85, 1.851, -0.45);
  }
  block(node, 1.6, 0.08, 0.06, 0, 1.36, -0.08, mats.timber);
  for (const x of [-0.35, 0, 0.35]) pole(node, V(x, 0.12, 0.35), V(x, 0.2, -0.4), 0.025, mats.planks, 6);
}

/** The harp, its strings from the soundbox to the neck. */
function harp(node: Node, mats: CastleMats): void {
  block(node, 0.34, 0.1, 0.62, 0, 0, 0, mats.timber);
  pole(node, V(0, 0.1, -0.24), V(0, 1.25, 0.32), 0.075, mats.planks, 10);
  pole(node, V(0, 0.1, -0.24), V(0, 1.62, -0.44), 0.035, mats.gold, 10);
  const neck = [V(0, 1.62, -0.44), V(0, 1.5, -0.2), V(0, 1.44, 0.05), V(0, 1.25, 0.32)];
  for (let k = 0; k < 3; k++) pole(node, neck[k], neck[k + 1], 0.045, mats.planks, 10);
  add(node, shapes.sphere(0.07, 12, 8), mats.gold, 0, 1.64, -0.44);
  for (let k = 1; k < 12; k++) {
    const share = k / 12;
    const foot = V(0, 0.1, -0.24).lerp(V(0, 1.25, 0.32), share);
    const [from, to] = share < 0.4 ? [neck[0], neck[1]] : share < 0.75 ? [neck[1], neck[2]] : [neck[2], neck[3]];
    const head = from.clone().lerp(to, share < 0.4 ? share / 0.4 : share < 0.75 ? (share - 0.4) / 0.35 : (share - 0.75) / 0.25);
    pole(node, foot, head, 0.0035, mats.canvas, 3).castShadow = false;
  }
}

function solar(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  passed(yard, "the solar's carpet", -11.2, 6.0, 0, (node) => rug(node, mats, 0, 0, 0, 4.6, 3.2, mats.blue, mats.straw));
  const [lx, lz] = KEEP_PLACES.loom;
  stood(yard, 'loom', lx, lz, 0.35, loom);
  passed(yard, "the weaver's stool", lx + 0.45, lz + 1.1, 0, (node) => stool(node, mats, 0, 0, 0.55));
  stood(yard, 'yarn', lx + 1.7, lz + 1.3, 0, (node) => { basket(node, mats, 0, 0, 0, mats.red); basket(node, mats, 0.5, 0, 0.2, mats.blue, 0.9); }, { one: true });
  const [hx, hz] = KEEP_PLACES.harp;
  stood(yard, 'harp', hx, hz, -0.6, harp);
  passed(yard, "the harper's stool", hx - 0.55, hz + 0.75, 0, (node) => stool(node, mats, 0, 0, 0.5));
  for (const z of [3.4, 8.6]) stood(yard, 'window seat', -INSIDE.x, z, EAST, (node) => windowSeat(node, mats));
  // --- a table for four, its game left half played ---
  stood(yard, "the solar's table", -11.2, 5.9, 0, (node) => {
    roundTable(node, mats, 0.72);
    block(node, 0.5, 0.03, 0.5, 0, 0.78, 0, mats.timber);
    for (let k = 0; k < 16; k++) if ((k + Math.floor(k / 4)) % 2) block(node, 0.1, 0.004, 0.1, -0.165 + (k % 4) * 0.11, 0.81, -0.165 + Math.floor(k / 4) * 0.11, mats.canvas);
    for (const [x, z, dark] of [[-0.16, -0.05, 0], [0.06, 0.16, 0], [-0.05, 0.06, 1], [0.17, -0.16, 1], [0.05, -0.05, 0], [-0.17, 0.17, 1]]) {
      vessel(node, [[0.024, 0], [0.012, 0.03], [0.016, 0.06], [0, 0.075]], x, 0.814, z, dark ? mats.dark : mats.page, 10);
    }
    vessel(node, CUP, 0.45, 0.78, 0.2, mats.gold, 12);
    vessel(node, CUP, -0.42, 0.78, -0.25, mats.gold, 12);
  }, { one: true });
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4 + 0.4;
    passed(yard, 'solar chair', -11.2 + Math.sin(angle) * 1.12, 5.9 + Math.cos(angle) * 1.12, angle + Math.PI, (node) => chair(node, mats, 0, 0, 0, mats.red));
  }
  hungOn(shell.above.between, "the solar's tapestry", -11.6, BETWEEN, SOUTH, top, mats, (node) => tapestry(node, mats, 0, 3.2, 3.8, 2.4, mats.water, 'hills'));
  stood(yard, 'linen press', -14.9, BETWEEN, SOUTH, (node) => press(node, mats, 1.5, 2.2));
  stood(yard, 'settle', -11.1, INSIDE.z, NORTH, (node) => settle(node, mats, 2.2, mats.red));
  stood(yard, "the solar's sideboard", -8.0, BETWEEN, SOUTH, (node) => {
    node.position.z += 0.32;
    table(node, mats, 1.5, 0.55, 0.82);
    for (let i = 0; i < 3; i++) {
      const x = 0.27 + i * 0.095;
      drum(node, 0.032, 0.032, 0.092, x, 0.82, -0.164, i === 1 ? mats.blue : mats.red, 10);
      for (const y of [0.824, 0.908]) drum(node, 0.041, 0.041, 0.009, x, y, -0.164, mats.planks, 10);
    }
    vessel(node, BOWL, -0.4, 0.82, 0, mats.clay, 18);
    for (let k = 0; k < 4; k++) add(node, shapes.sphere(0.05, 10, 8), k % 2 ? mats.red : mats.leaf, -0.45 + (k % 2) * 0.09, 0.89, (k > 1 ? 0.05 : -0.05));
    vessel(node, JUG, 0.15, 0.82, 0, mats.steel);
    candle(node, mats, 0.5, 0.82, 0.05, 0.2);
  });
  stood(yard, 'candelabrum', -8.4, 7.4, 0.4, candelabrum, { one: true });
}

/** the riders' beds: along the north wall, and along the wall between, their heads to it (x) */
const COTS = { north: [-15.3, -13.45, -11.6, -9.75, -7.75], south: [-15.3, -13.45, -11.6, -9.75] };

function longRoom(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  let k = 0;
  const bed = (x: number, z: number, turn: number): void => {
    const number = k++;
    stood(yard, "a rider's bed", x, z, turn, (node) => cot(node, mats, number % 2 ? mats.red : mats.blue, number !== 4));
    // (each one's stool at the head, with what was left on it)
    const by = turn ? -0.86 : 0.86;
    if (x + by > -7) return;
    stood(yard, "a rider's stool", x + by, z + (turn ? 0.65 : -0.65), 0, (node) => {
      stool(node, mats, 0, 0);
      if (number % 3 === 0) bookPile(node, mats, 0, 0.46, 0, 1, number + 2);
      else if (number % 3 === 1) vessel(node, CUP, 0.03, 0.46, 0, mats.steel, 12);
      else candle(node, mats, 0, 0.46, 0, 0.09);
    }, { one: true });
  };
  for (const x of COTS.north) bed(x, -INSIDE.z + 1.06, SOUTH);
  for (const x of COTS.south) bed(x, -BETWEEN - 1.06, NORTH);
  passed(yard, 'the long rug', -11.6, -6.1, 0, (node) => rug(node, mats, 0, 0, 0, 6.6, 1.9, mats.red, mats.straw));
  // --- their table: nine cups turned down, nine candles, and one lit ---
  stood(yard, "the riders' table", -11.9, -6.1, 0, (node) => {
    table(node, mats, 3.4, 0.8);
    for (let one = 0; one < 9; one++) {
      const x = -1.4 + one * 0.35;
      drum(node, 0.024, 0.04, 0.1, x, 0.78, -0.2, mats.steel, 12);
      drum(node, 0.045, 0.05, 0.02, x, 0.78, 0.18, mats.iron, 10);
      if (one === 4) candle(node, mats, x, 0.8, 0.18, 0.14);
      else drum(node, 0.018, 0.02, 0.14, x, 0.8, 0.18, mats.wax, 8);
    }
    vessel(node, JUG, 0.18, 0.78, 0, mats.clay);
  });
  for (const x of [-13.2, -11.9, -10.6]) for (const z of [-5.35, -6.85]) passed(yard, "the riders' stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.sides.west, "the riders' tapestry", -INSIDE.x, -6.0, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.1, 2.6, 2.2, mats.blue, 'riders'));
  for (const x of COTS.south) hungOn(shell.above.between, "a rider's shield", x, -BETWEEN, NORTH, top, mats, (node) => shield(node, mats, 0, 1.9, 0.04, 0.3));
  hungOn(shell.above.west, 'cloaks', -INNER, -8.2, WEST, top, mats, (node) => {
    block(node, 2.6, 0.1, 0.04, 0, 1.85, 0.03, mats.timber);
    for (let one = 0; one < 5; one++) {
      const x = -1.05 + one * 0.52;
      pole(node, V(x, 1.9, 0.04), V(x, 1.95, 0.17), 0.016, mats.iron, 6);
      const cloak = add(node, shapes.cylinder(0.05, 0.2, 1.15, 9), one % 2 ? mats.leather : mats.blue, x, 1.33, 0.14);
      cloak.scale.z = 0.5;
    }
  });
  stood(yard, 'kit chest', -7.1, -1.4, WEST, (node) => chest(node, mats, 0, 0, 1.3));
}

/** Highwarden in limewood, as the council's table has it: its walls, its towers, the keep and the hill. */
function model(node: Node, mats: CastleMats, y: number): void {
  drum(node, 0.72, 0.82, 0.05, 0, y, 0, mats.leaf, 30);
  const floor = y + 0.05;
  for (const [x, z, w, d] of [[0, -0.42, 0.84, 0.05], [0, 0.42, 0.84, 0.05], [-0.42, 0, 0.05, 0.79], [0.42, 0, 0.05, 0.79]]) {
    block(node, w, 0.12, d, x, floor, z, mats.lime);
  }
  for (let k = -4; k <= 4; k++) {
    for (const side of [-1, 1]) {
      block(node, 0.051, 0.034, 0.047, k * 0.086, floor + 0.12, side * 0.42, mats.lime);
      block(node, 0.047, 0.034, 0.051, side * 0.42, floor + 0.12, k * 0.086, mats.lime);
    }
  }
  block(node, 0.085, 0.091, 0.012, 0, floor + 0.001, 0.447, mats.timber);
  for (let k = -2; k <= 2; k++) block(node, 0.024, 0.073, 0.009, k * 0.059, floor + 0.175, -0.138, mats.blue);
  drum(node, 0.009, 0.009, 0.21, 0, floor + 0.48, -0.29, mats.gold, 6);
  block(node, 0.13, 0.078, 0.011, 0.071, floor + 0.604, -0.29, mats.red);
  for (const x of [-0.43, 0.43]) {
    for (const z of [-0.43, 0.43]) {
      drum(node, 0.075, 0.08, 0.2, x, floor, z, mats.lime, 14);
      add(node, shapes.cone(0.095, 0.13, 14), mats.blue, x, floor + 0.265, z);
    }
  }
  for (const x of [-0.12, 0.12]) drum(node, 0.055, 0.06, 0.18, x, floor, 0.44, mats.lime, 12);
  block(node, 0.38, 0.3, 0.26, 0, floor, -0.27, mats.lime);
  block(node, 0.16, 0.18, 0.13, 0, floor + 0.3, -0.29, mats.lime);
  for (const x of [-0.19, 0.19]) drum(node, 0.045, 0.045, 0.36, x, floor, -0.15, mats.lime, 12);
  for (const [x, z, w, d] of [[-0.3, -0.12, 0.12, 0.16], [0.3, -0.02, 0.11, 0.32], [-0.26, 0.2, 0.05, 0.05]]) block(node, w, 0.05, d, x, floor, z, mats.planks);
}

function council(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  const [x, z] = KEEP_PLACES.council;
  passed(yard, "the council's carpet", x, z, 0, (node) => {
    add(node, shapes.cylinder(2.75, 2.75, 0.01, 44), mats.straw, 0, 0.005, 0).castShadow = false;
    add(node, shapes.cylinder(2.6, 2.6, 0.016, 44), mats.wine, 0, 0.008, 0).castShadow = false;
  });
  stood(yard, "the council's table", x, z, 0, (node) => {
    roundTable(node, mats, 1.5);
    model(node, mats, 0.78);
    for (let k = 0; k < 5; k++) {
      const angle = (TAU * k) / 5 + 0.5;
      const [px, pz] = [Math.sin(angle) * 1.18, Math.cos(angle) * 1.18];
      if (k % 2) candle(node, mats, px, 0.78, pz, 0.15);
      else {
        const sheet = add(node, shapes.box(0.3, 0.006, 0.22), mats.ledger, px, 0.783, pz);
        sheet.rotation.y = angle;
        drum(node, 0.024, 0.024, 0.009, px, 0.787, pz, mats.red, 8);
      }
    }
  });
  // (ten: hers, higher than the rest, and the nine captains')
  for (let k = 0; k < 10; k++) {
    const angle = Math.PI + (TAU * k) / 10;
    stood(yard, "a captain's chair", x + Math.sin(angle) * 2.05, z + Math.cos(angle) * 2.05, angle + Math.PI,
      (node) => { chair(node, mats, 0, 0, 0, k ? mats.blue : mats.red); if (!k) node.scale.set(1.15, 1.2, 1.1); }, { one: true });
  }
  hungOn(shell.above.between, 'the map of the road', 11.6, -BETWEEN, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.2, 3.6, 2.3, mats.canvas, 'hills'));
  for (const s of [-1, 1]) {
    hungOn(shell.above.between, 'council sconce', 11.6 + s * 2.4, -BETWEEN, NORTH, top, mats, (node) => sconce(node, mats, 0, 2.0));
    // (the standards in the corners)
    stood(yard, 'a standard', s < 0 ? 7.3 : 15.3, -11.3, 0, (node) => {
      drum(node, 0.16, 0.2, 0.1, 0, 0, 0, mats.stone, 12);
      pole(node, V(0, 0.1, 0), V(0, 3.1, 0), 0.025, mats.timber);
      add(node, shapes.cone(0.05, 0.16, 8), mats.gold, 0, 3.17, 0);
      vessel(node, [[0.14, 0.75], [0.12, 1.6], [0.09, 2.4], [0.03, 3.0]], 0, 0, 0, s < 0 ? mats.blue : mats.red, 9);
    }, { one: true });
  }
  stood(yard, 'the despatch press', INSIDE.x, -6.0, WEST, (node) => press(node, mats, 1.8, 2.3));
  stood(yard, "the clerk's table", 15.55, -1.8, WEST, (node) => {
    table(node, mats, 1.6, 0.7);
    rolls(node, mats, -0.45, 0.78, -0.1, 6);
    bookPile(node, mats, 0.45, 0.78, 0, 3, 12);
    vessel(node, FLASK, 0.1, 0.78, 0.1, mats.dark, 10);
    candle(node, mats, 0.16, 0.78, -0.16, 0.2);
  });
  passed(yard, "the clerk's stool", 14.9, -1.8, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'the war chest', 7.1, -1.6, EAST, (node) => chest(node, mats, 0, 0, 1.3));
  stood(yard, 'settle', 11.1, -INSIDE.z, SOUTH, (node) => settle(node, mats, 1.9));
}

/** The great glass on its three legs, looking up to +z. */
function telescope(node: Node, mats: CastleMats): void {
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.5;
    pole(node, V(Math.cos(angle) * 0.5, 0, Math.sin(angle) * 0.5), V(Math.cos(angle) * 0.05, 1.18, Math.sin(angle) * 0.05), 0.028, mats.timber, 8);
  }
  drum(node, 0.09, 0.11, 0.12, 0, 1.14, 0, mats.gold, 16);
  // Altitude scale, pivot and focusing wheel on the observing side.
  add(node, shapes.torus(0.244, 0.015, 6, 26, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI),
    mats.gold, 0, 1.37, 0);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.25;
    const tick = add(node, shapes.box(0.038, i % 2 ? 0.035 : 0.055, 0.011), mats.iron,
      0, 1.37 - Math.cos(a) * 0.241, Math.sin(a) * 0.241);
    tick.rotation.x = -a;
  }
  add(node, shapes.cylinder(0.043, 0.043, 0.32, 10).rotateZ(Math.PI / 2), mats.gold, 0, 1.36, 0);
  add(node, shapes.torus(0.094, 0.012, 6, 16).rotateY(Math.PI / 2), mats.gold, -0.163, 1.36, 0);
  for (const angle of [0, Math.PI / 2]) {
    add(node, shapes.box(0.017, 0.19, 0.015).rotateX(angle), mats.gold, -0.163, 1.36, 0);
  }
  const tube = new Node();
  tube.position.set(0, 1.36, 0);
  tube.rotation.x = Math.PI / 2 - 0.55;
  node.add(tube);
  add(tube, shapes.cylinder(0.1, 0.075, 1.3, 20), mats.leather, 0, 0.2, 0);
  add(tube, shapes.cylinder(0.055, 0.05, 0.5, 16), mats.gold, 0, -0.6, 0);
  for (const y of [-0.42, 0.2, 0.82]) add(tube, shapes.torus(0.075 + (y + 0.45) * 0.021, 0.016, 6, 22).rotateX(Math.PI / 2), mats.gold, 0, y, 0);
  add(tube, shapes.cylinder(0.092, 0.092, 0.01, 20), mats.water, 0, 0.85, 0);
}

/** The orrery: a gilt sun, six worlds on their arms, and the rings they run in. */
function orrery(yard: Yard, node: Node, mats: CastleMats): void {
  roundTable(node, mats, 0.85, 0.74);
  drum(node, 0.12, 0.2, 0.08, 0, 0.74, 0, mats.gold, 20);
  drum(node, 0.02, 0.02, 0.5, 0, 0.82, 0, mats.gold, 10);
  add(node, shapes.sphere(0.12, 20, 14), mats.gold, 0, 1.4, 0);
  const worlds: { arm: Node; pace: number }[] = [];
  const kinds = [mats.steel, mats.clay, mats.water, mats.red, mats.straw, mats.leaf];
  kinds.forEach((material, k) => {
    const r = 0.22 + k * 0.1;
    const arm = new Node();
    arm.position.y = 0.9 + k * 0.06;
    arm.rotation.y = k * 1.7;
    node.add(arm);
    pole(arm, V(0, 0, 0), V(r, 0, 0), 0.007, mats.gold, 6);
    pole(arm, V(r, 0, 0), V(r, 0.5 - k * 0.06, 0), 0.006, mats.gold, 6);
    add(arm, shapes.sphere(0.03 + (k % 4) * 0.012, 14, 10), material, r, 0.5 - k * 0.06, 0);
    worlds.push({ arm, pace: 0.5 / (k + 1.2) });
  });
  for (const [r, tilt] of [[0.78, 0.18], [0.84, -0.22]]) add(node, shapes.torus(r, 0.01, 6, 56).rotateX(Math.PI / 2 + tilt), mats.gold, 0, 1.4, 0);
  yard.updaters.push((_dt, t) => worlds.forEach(({ arm, pace }, k) => { arm.rotation.y = k * 1.7 + t * pace; }));
  for (const { arm } of worlds) keepApart(arm, true);
}

function starRoom(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const [ox, oz] = KEEP_PLACES.orrery;
  passed(yard, "the star room's carpet", ox, oz, 0, (node) => {
    add(node, shapes.cylinder(1.95, 1.95, 0.01, 40), mats.straw, 0, 0.005, 0).castShadow = false;
    add(node, shapes.cylinder(1.8, 1.8, 0.016, 40), mats.carpet, 0, 0.008, 0).castShadow = false;
    for (let k = 0; k < 8; k++) {
      const angle = (TAU * k) / 8;
      add(node, shapes.cylinder(0.14, 0.14, 0.02, 3), mats.straw, Math.sin(angle) * 1.45, 0.01, Math.cos(angle) * 1.45).castShadow = false;
    }
  });
  stood(yard, 'orrery', ox, oz, 0, (node) => orrery(yard, node, mats), { one: true });
  const [tx, tz] = KEEP_PLACES.telescope;
  stood(yard, 'telescope', tx, tz, 0.35, telescope, { one: true });
  passed(yard, "the watcher's stool", tx - 0.75, tz - 0.9, 0, (node) => stool(node, mats, 0, 0, 0.5));
  // --- its books, along the wall between ---
  const rng = mulberry(91);
  const shelving = shelvingOf();
  for (const x of [9.2, 13.6]) {
    stood(yard, 'star books', x, BETWEEN, SOUTH, (node) => {
      const wide = 3.0;
      for (let k = 0; k < 5; k++) block(node, wide, 0.05, 0.34, 0, 0.12 + k * 0.46, 0.17, mats.planks);
      for (const s of [-1, 1]) block(node, 0.07, 2.1, 0.36, s * wide / 2, 0, 0.18, mats.timber);
      block(node, wide + 0.12, 0.1, 0.42, 0, 2.1, 0.21, mats.timber);
      node.updateMatrix();
      for (let k = 0; k < 4; k++) shelfOfBooks(group, { oak: mats.planks }, shelving, node, -wide / 2 + 0.08, wide / 2 - 0.08, 0.17 + k * 0.46, 0.41, rng);
    }, { h: 2.1 });
  }
  shelve(group, shelving, mats.page);
  hungOn(shell.above.east, 'the chart of the sky', INNER, 8.3, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.2, 2.3, 2.3, mats.blue, 'star'));
  stood(yard, "the watcher's desk", 11.1, 11.55, NORTH, (node) => {
    table(node, mats, 2.2, 0.75);
    add(node, shapes.box(0.8, 0.006, 0.5), mats.stars, -0.2, 0.783, 0.02);
    for (const s of [-1, 1]) {
      pole(node, V(0.68, 0.792, 0.154), V(0.96, 0.792, 0.15 + 0.103 * s), 0.01, mats.gold);
    }
    drum(node, 0.024, 0.024, 0.028, 0.68, 0.781, 0.154, mats.iron, 10);
    add(node, shapes.torus(0.13, 0.008, 5, 24).rotateX(Math.PI / 2), mats.gold, -0.2, 0.795, 0.02);
    rolls(node, mats, 0.6, 0.78, -0.2, 8);
    bookPile(node, mats, -0.85, 0.78, 0, 4, 21);
    candle(node, mats, 0.35, 0.78, 0.2, 0.18);
    // (an hourglass)
    for (const y of [0.78, 0.97]) drum(node, 0.05, 0.05, 0.012, 0.95, y, 0.15, mats.timber, 12);
    vessel(node, [[0.036, 0.012], [0.03, 0.06], [0.006, 0.1], [0.03, 0.14], [0.036, 0.19]], 0.95, 0.78, 0.15, mats.straw, 12);
  });
  passed(yard, "the watcher's chair", 11.0, 10.75, 0, (node) => chair(node, mats, 0, 0, 0));
  stood(yard, 'star globe', 7.4, 10.9, 0, globe, { one: true });
  for (const z of [3.4, 8.6]) stood(yard, 'window seat', INSIDE.x, z, WEST, (node) => windowSeat(node, mats, mats.red));
  stood(yard, 'candelabrum', 7.4, 6.2, 1.2, candelabrum, { one: true });
}

function galleries(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? shell.above.west : shell.above.east;
    const out = side < 0 ? EAST : WEST;
    const x = side * HALL.half;
    for (const z of [-3.1, -1.4, 1.35]) hungOn(wall, 'gallery sconce', x, z, out, top, mats, (node) => sconce(node, mats, 0, 1.95));
    stood(yard, 'gallery settle', x, -2.25, out, (node) => settle(node, mats, 1.2, mats.red));
    stood(yard, 'gallery harness', side * 5.5, 1.95, out, harness, { one: true });
    hungOn(wall, "the garrison's shield", x, -2.25, out, top, mats, (node) => shield(node, mats, 0, 2.2, 0.04, 0.34, side < 0 ? mats.red : mats.blue));
  }
  hungOn(shell.above.east, 'gallery tapestry', HALL.half, 0.5, WEST, top, mats, (node) => tapestry(node, mats, 0, 3.1, 1.3, 2.3, mats.red, 'star'));
  banner(shell.sides.south, 4.8, 8.0, 0.1, 1.2, 2.6, mats, yard.updaters);
  banner(shell.sides.south, -4.8, 8.0, 0.1, 1.2, 2.6, mats, yard.updaters);
}

/** The upper rooms furnished, a room a step. */
export function* furnishAbove(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  solar(yard, shell);
  yield;
  longRoom(yard, shell);
  yield;
  council(yard, shell);
  yield;
  starRoom(yard, shell);
  yield;
  galleries(yard, shell);
}

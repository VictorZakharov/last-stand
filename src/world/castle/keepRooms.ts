// What stands in the keep (data/castleKeep.ts `KEEP_PLACES`): the great hall's seat, tables, hearth and banners, Bram's
// armoury, the kitchen, Perrin's muniment room and the Marshal's chamber, kept ready for her. Its ten lights, two of them
// casting, are all here (arena.ts' `checkLights`).
import { Node, Vec2, Vec3, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HALL, INSIDE, KEEP_PLACES, SERVING_CUP, STAIR, UPPER } from '../../data/castleKeep';
import { mulberry, TAU } from '../../util';
import { shelfOfBooks, shelve, shelvingOf } from '../books';
import { buildFire } from '../fire';
import { keepApart } from '../rooms';
import { standing, walkedPast } from '../solids';
import { candelabrum, candle, shield } from './furniture';
import { canopy, LANDING } from './greatStair';
import { add, at, banner, barrel, block, bucket, cage, crate, drum, light, pole, sack, type Yard } from './kit';
import type { Shell } from './keep';
import type { CastleMats } from './mats';

const HEARTH_LIGHT = { color: 0xff9148, intensity: 22, reach: 12 };
const OVEN_LIGHT = { color: 0xff9a54, intensity: 14, reach: 9 };
const COALS_LIGHT = { color: 0xff8238, intensity: 12, reach: 7 };
const CANDLES = { color: 0xffc682, intensity: 30, reach: 14 };
const LAMP = { color: 0xffc27c, intensity: 22, reach: 12 };
/** how high a room's lantern hangs, and its light under it, far enough from it and the joists not to burn them white (m) */
const LANTERN = { cage: 3.6, light: 2.7 };
/** how much higher the rooms' lamps burn with him upstairs (m) */
export const LAMPS_UP = UPPER.top - 0.1;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A fireplace in a wall's face (its frame: the face at z = 0, the room to +z): its hearth, its jambs and its lintel. */
export function fireplace(yard: Yard, name: string, x: number, z: number, turn: number, wide: number, lit: PointLight, bright: number): Node {
  const { mats, group, updaters } = yard;
  const node = at(yard, name, x, z, turn);
  block(node, wide + 0.9, 0.12, 1.25, 0, 0, 0.55, mats.trim);
  block(node, wide, 1.3, 0.1, 0, 0.1, 0.03, mats.dark);
  for (const side of [-1, 1]) block(node, 0.36, 1.25, 0.75, side * (wide / 2 + 0.1), 0.1, 0.38, mats.stone);
  block(node, wide + 0.8, 0.3, 0.9, 0, 1.35, 0.42, mats.trim);
  for (const side of [-1, 1]) {
    pole(node, V(side * wide * 0.3, 0.2, 0.2), V(side * wide * 0.3, 0.2, 0.75), 0.03, mats.iron);
  }
  const logs = [[-0.32, 0.24, 0.34, 0.3, 0.26, 0.5], [-0.3, 0.26, 0.6, 0.34, 0.24, 0.42], [-0.22, 0.38, 0.46, 0.26, 0.38, 0.52]];
  node.updateMatrix();
  for (const [ax, ay, az, bx, by, bz] of logs) pole(node, V(ax * wide, ay, az), V(bx * wide, by, bz), 0.065, mats.timber);
  standing(node, group, yard.obstacles);
  buildFire(group, {
    at: V(0, 0.2, 0.46).applyMatrix4(node.matrix), radius: 0.36, height: 0.85, dish: 0.04, clearance: 1.15, light: lit,
    intensity: bright, smoke: 0.3, smokeColour: 0x4a443e, embers: 2.5, glow: 0.8,
  }, updaters);
  return node;
}

/** A chimney breast over a fireplace, on the wall's own node, so it's cut away with it. */
export function breast(wall: Node, along: number, wide: number, high: number, mats: CastleMats): void {
  const hood = add(wall, shapes.cylinder(0.5, 0.74, 1.4, 4, 1), mats.plaster, along, 2.35, 0.02);
  hood.rotation.y = Math.PI / 4;
  hood.scale.set(1.35, 1, 1.35);
  block(wall, wide * 0.62, high - 3.0, 0.5, along, 3.0, 0.2, mats.plaster);
}

/** A light of the keep's that burns still. */
const lamp = (yard: Yard, spec: typeof LAMP, x: number, y: number, z: number, casts = false): PointLight =>
  light(yard, spec, x, y, z, casts);

/** The Marshal's seat on the great stair's landing, under its canopy: high-backed, carved, her blue on it, her gloves on its arm as she left them. */
function seat(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const [x, z] = KEEP_PLACES.seat;
  const floor = LANDING;
  const node = at(yard, "the Marshal's seat", x, z);
  node.position.y = floor;
  block(node, 1.0, 0.42, 0.78, 0, 0, 0, mats.timber);
  block(node, 0.84, 0.1, 0.7, 0, 0.42, 0.03, mats.blue);
  block(node, 1.0, 2.0, 0.12, 0, 0.42, -0.36, mats.timber);
  block(node, 0.72, 1.15, 0.06, 0, 0.72, -0.28, mats.blue);
  add(node, shapes.cylinder(0.5, 0.5, 0.12, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), mats.timber, 0, 2.42, -0.36);
  add(node, shapes.torus(0.2, 0.022, 8, 28), mats.gold, 0, 2.42, -0.28);
  block(node, 0.03, 0.62, 0.02, 0, 2.1, -0.28, mats.gold);
  for (const side of [-1, 1]) {
    block(node, 0.12, 0.72, 0.1, side * 0.48, 0, 0.36, mats.timber);
    block(node, 0.14, 0.08, 0.86, side * 0.48, 0.72, 0, mats.timber);
    add(node, shapes.sphere(0.075, 14, 10), mats.gold, side * 0.48, 2.5, -0.36);
    add(node, shapes.sphere(0.06, 12, 8), mats.gold, side * 0.48, 0.78, 0.42);
  }
  // (her gloves)
  for (const [gx, gz, turn] of [[0.47, 0.1, 0.3], [0.49, -0.04, -0.2]]) {
    const glove = add(node, shapes.sphere(0.05, 10, 8).scale(0.9, 0.3, 1.9), mats.leather, gx, 0.815, gz);
    glove.rotation.y = turn;
  }
  standing(node, group, yard.obstacles, { h: 2, one: true, floor });
  // --- a tall candlestand either side of it ---
  for (const side of [-1, 1]) {
    const stand = at(yard, 'candlestand', side * 1.45, z - 0.05);
    stand.position.y = floor;
    candelabrum(stand, mats);
    standing(stand, group, yard.obstacles, { one: true, floor });
  }
  lamp(yard, { ...CANDLES, intensity: 15, reach: 8 }, 0, 4.4, z + 1.9);
  canopy(shell.sides.north, mats, floor);
  banner(shell.sides.north, 0, 8.2, 0.1, 1.9, 2.3, mats, yard.updaters);
}

/** One of the hall's long tables, its frame along z: its benches, its trenchers, bread, jugs and candles. */
function longTable(yard: Yard, name: string, [x, z]: readonly [number, number], seed: number): void {
  const { mats, group } = yard;
  const long = 6.4;
  const rng = mulberry(seed);
  const node = at(yard, name, x, z);
  block(node, 1.05, 0.09, long, 0, 0.76, 0, mats.planks);
  for (const end of [-1, 0, 1]) {
    block(node, 0.7, 0.68, 0.12, 0, 0.08, end * (long / 2 - 0.7), mats.timber);
    block(node, 0.95, 0.08, 0.2, 0, 0, end * (long / 2 - 0.7), mats.timber);
  }
  block(node, 0.1, 0.12, long - 1.4, 0, 0.32, 0, mats.timber);
  const top = 0.85;
  // The page pours at this end. Leave space for the handle between the cups.
  for (const side of [-1, 1]) {
    const x = side * SERVING_CUP.x;
    drum(node, SERVING_CUP.radius, 0.047, 0.112, x, top, SERVING_CUP.z, mats.iron, 14);
    add(node, shapes.torus(0.063, 0.006, 5, 16).rotateX(Math.PI / 2), mats.gold, x, top + 0.113, SERVING_CUP.z);
    drum(node, 0.052, 0.052, 0.003, x, SERVING_CUP.level - 0.003, SERVING_CUP.z, mats.water, 14);
  }
  block(node, 0.286, 0.006, long + 0.01, 0, top, 0, mats.blue);
  for (const sign of [-1, 1]) {
    block(node, 0.017, 0.006, long - 0.02, sign * 0.114, top + 0.005, 0, mats.straw);
    block(node, 0.286, 0.27, 0.012, 0, top - 0.265, sign * (long / 2 + 0.006), mats.blue);
    block(node, 0.29, 0.024, 0.018, 0, top - 0.255, sign * (long / 2 + 0.017), mats.straw);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const along = (k - 2.5) * 0.98;
      drum(node, 0.13, 0.11, 0.022, side * 0.34, top, along, mats.planks, 18);
      add(node, shapes.torus(0.118, 0.008, 4, 16).rotateX(Math.PI / 2), mats.timber, side * 0.34, top + 0.022, along);
      // Fruit, cheese and slices of brown bread.
      if ((k + seed + side) % 3 === 0) {
        add(node, shapes.sphere(0.058, 10, 6), side < 0 ? mats.leaf : mats.red, side * 0.34, top + 0.079, along);
        drum(node, 0.005, 0.006, 0.031, side * 0.34, top + 0.127, along, mats.timber, 5);
      } else if (k % 2) {
        add(node, shapes.cylinder(0.092, 0.093, 0.048, 8, 1, false, 0, 1.28), mats.straw, side * 0.34 - 0.04, top + 0.047, along - 0.041);
      } else {
        add(node, shapes.sphere(0.075, 10, 6).scale(0.72, 0.52, 1.17), mats.bread, side * 0.34, top + 0.059, along);
      }
      block(node, 0.13, 0.008, 0.017, side * 0.298, top, along - 0.167, mats.steel);
      block(node, 0.076, 0.017, 0.024, side * 0.401, top, along - 0.167, mats.leather);
      drum(node, 0.036, 0.03, 0.09, side * 0.2, top, along + 0.2, mats.steel, 10);
    }
  }
  for (let k = 0; k < 4; k++) {
    const along = (k - 1.5) * 1.5 + 0.3;
    if (k % 2) {
      const loaf = add(node, shapes.sphere(0.13, 14, 10), mats.bread, (rng() - 0.5) * 0.1, top + 0.05, along);
      loaf.scale.set(0.8, 0.6, 1.3);
      loaf.rotation.y = rng() * 2;
    } else {
      add(node, shapes.lathe([[0, 0], [0.065, 0], [0.09, 0.08], [0.05, 0.19], [0.06, 0.24]].map(([r, y]) => new Vec2(r, y)), 14),
        mats.clay, 0, top, along);
    }
    drum(node, 0.06, 0.07, 0.025, 0, top, along - 0.65, mats.iron, 12);
    candle(node, mats, 0, top + 0.025, along - 0.65, 0.12 + rng() * 0.08);
  }
  standing(node, group, yard.obstacles);
  for (const side of [-1, 1]) {
    const bench = at(yard, 'hall bench', x + side * 0.92, z);
    block(bench, 0.32, 0.06, long - 0.3, 0, 0.42, 0, mats.planks);
    for (const end of [-1, 0, 1]) block(bench, 0.26, 0.42, 0.08, 0, 0, end * (long / 2 - 0.6), mats.timber);
    standing(bench, group, yard.obstacles);
  }
}

/** A ring of candles hung from the hall's beams at z. */
function chandelier(yard: Yard, shell: Shell, z: number, casts: boolean): void {
  const { mats } = yard;
  const node = new Node();
  node.position.set(0, 5.7, z);
  shell.ceiling.add(node);
  for (const r of [0.95, 0.5]) {
    const y = r < 0.9 ? 0.42 : 0;
    add(node, shapes.torus(r, 0.035, 6, 40).rotateX(Math.PI / 2), mats.iron, 0, y, 0);
    const count = r < 0.9 ? 6 : 12;
    for (let k = 0; k < count; k++) {
      const angle = (TAU * k) / count;
      drum(node, 0.045, 0.03, 0.025, Math.cos(angle) * r, y + 0.03, Math.sin(angle) * r, mats.iron, 10);
      candle(node, mats, Math.cos(angle) * r, y + 0.05, Math.sin(angle) * r, 0.13);
    }
  }
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3;
    pole(node, V(Math.cos(angle) * 0.95, 0, Math.sin(angle) * 0.95), V(0, 1.7, 0), 0.012, mats.iron, 5);
  }
  pole(node, V(0, 1.7, 0), V(0, HALL.high - 5.7, 0), 0.02, mats.iron, 6);
  lamp(yard, CANDLES, 0, 5.3, z, casts);
}

/** The great hall. */
function hall(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  // (the blue runner from the door up to the seat, edged in gold)
  const from = STAIR.head + STAIR.steps * STAIR.run + 0.05;
  const long = INSIDE.z - 1.2 - from;
  for (const [wide, y, material] of [[1.8, 0.012, mats.straw], [1.6, 0.018, mats.carpet]] as const) {
    const runner = shapes.box(wide, y, long + wide - 1.8);
    const uv = runner.attributes.uv;
    if (material === mats.carpet) {
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * Math.round(long / wide));
    }
    add(group, runner, material, 0, y / 2, from + long / 2).castShadow = false;
  }
  seat(yard, shell);
  longTable(yard, 'west table', KEEP_PLACES.tableWest, 5);
  longTable(yard, 'east table', KEEP_PLACES.tableEast, 9);
  const [hx, hz] = KEEP_PLACES.hearth;
  fireplace(yard, 'great hearth', -HALL.half, hz, Math.PI / 2, 1.9, lamp(yard, HEARTH_LIGHT, hx + 1.7, 1.3, hz, true), HEARTH_LIGHT.intensity);
  breast(shell.inner.west, 0, 1.9, HALL.high, mats);
  chandelier(yard, shell, 8.2, true);
  chandelier(yard, shell, -2.6, false);
  // (hung from the galleries' edges over the tables, and high on the walls between the doors up there)
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -3.4, -0.6, 1.6]) {
      const edge = new Node();
      edge.position.set(side * (UPPER.edge - 0.1), 0, z);
      edge.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      shell.storey.add(edge);
      banner(edge, 0, UPPER.top - 0.3, 0.04, 0.8, 1.35, mats, yard.updaters);
    }
    for (const z of [-10, 8]) {
      banner(side < 0 ? shell.above.west : shell.above.east, side * z, 7.9, 0.12, 1.25, 2.7, mats, yard.updaters);
    }
  }
}

/** Shelves on a wall (its frame: the face at z = 0), `count` of them from `low` up, `step` apart. */
function shelves(node: Node, mats: CastleMats, wide: number, deep: number, low: number, step: number, count: number): void {
  for (let k = 0; k < count; k++) block(node, wide, 0.05, deep - 0.02, 0, low + k * step, (deep - 0.02) / 2, mats.planks);
  for (const side of [-1, 1]) block(node, 0.07, low + (count - 1) * step + 0.07, deep, side * (wide / 2), 0, deep / 2, mats.timber);
}

/** The kitchen: the oven's hearth and its spit, the table the bread's made on, the crocks, the stores, and what hangs. */
function kitchen(yard: Yard, shell: Shell): Node {
  const { mats, group } = yard;
  const [ox, oz] = KEEP_PLACES.oven;
  const lit = lamp(yard, OVEN_LIGHT, ox + 2.1, 1.5, oz + 1.1);
  const hearth = fireplace(yard, 'kitchen hearth', -INSIDE.x, oz, Math.PI / 2, 2.1, lit, OVEN_LIGHT.intensity);
  add(hearth, shapes.lathe([[0, 0.45], [0.2, 0.47], [0.32, 0.62], [0.3, 0.82], [0.33, 0.88]].map(([r, y]) => new Vec2(r, y)), 20), mats.iron, 0, 0.18, 0.95);
  add(hearth, shapes.circle(0.29, 20).rotateX(-Math.PI / 2), mats.bread, 0, 0.98, 0.95);
  // The bail hooks onto a cantilever set into the lintel. Keep the ladle's path clear.
  add(hearth, shapes.torus(0.326, 0.017, 6, 20).rotateX(Math.PI / 2), mats.iron, 0, 1.058, 0.95);
  for (const side of [-1, 1]) {
    const x = side * 0.319;
    add(hearth, shapes.torus(0.046, 0.01, 5, 12).rotateY(Math.PI / 2), mats.iron, x, 1.012, 0.95);
    pole(hearth, V(x, 1.052, 0.95), V(0, 1.355, 0.84), 0.012, mats.iron);
  }
  pole(hearth, V(0, 1.34, 0.84), V(0, 1.54, 0.84), 0.014, mats.iron);
  pole(hearth, V(0, 1.54, 0.71), V(0, 1.54, 0.96), 0.026, mats.iron);
  breast(shell.sides.west, -oz, 2.1, HALL.sideHigh, mats);
  const [tx, tz] = KEEP_PLACES.kitchenTable;
  const table = at(yard, 'kitchen table', tx, tz);
  block(table, 2.6, 0.12, 1.05, 0, 0.8, 0, mats.planks);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(table, 0.12, 0.8, 0.12, sx * 1.15, 0, sz * 0.4, mats.timber);
  // Flour and a small flour scoop left next to the kneading board.
  drum(table, 0.145, 0.122, 0.195, -0.93, 0.92, -0.22, mats.planks, 14);
  add(table, shapes.sphere(0.136, 12, 7).scale(1, 0.25, 1), mats.canvas, -0.93, 1.115, -0.22);
  pole(table, V(-0.96, 1.12, -0.23), V(-0.823, 1.27, -0.2), 0.013, mats.timber);
  const dough = add(table, shapes.sphere(0.17, 16, 10), mats.canvas, 0, 0.95, -0.27);
  dough.name = 'dough';
  keepApart(dough);
  dough.scale.set(1.15, 0.5, 0.95);
  for (let k = 0; k < 5; k++) {
    const loaf = add(table, shapes.sphere(0.12, 14, 10), mats.bread, -1.0 + k * 0.27, 0.97, 0.28);
    loaf.scale.set(0.85, 0.65, 1.2);
    for (const z of [-0.056, 0, 0.056]) {
      const slash = add(table, shapes.sphere(1, 8, 4).scale(0.06, 0.007, 0.009), mats.straw,
        -1 + k * 0.27, 1.047 - Math.abs(z) * 0.12, 0.28 + z);
      slash.rotation.y = 0.3;
    }
  }
  add(table, shapes.lathe([[0, 0], [0.1, 0], [0.2, 0.12], [0.21, 0.13]].map(([r, y]) => new Vec2(r, y)), 18), mats.clay, 0.8, 0.92, -0.1);
  for (let k = 0; k < 5; k++) add(table, shapes.sphere(0.055, 10, 8), k % 2 ? mats.red : mats.leaf, 0.72 + (k % 3) * 0.08, 1.0 + (k > 2 ? 0.05 : 0), -0.1 + (k % 2) * 0.07);
  pole(table, V(0.42, 0.95, -0.35), V(0.42, 0.95, 0.15), 0.03, mats.planks);
  standing(table, group, yard.obstacles);
  // --- the dresser against the armoury's wall ---
  const dresser = at(yard, 'dresser', -11.2, INSIDE.thick / 2);
  shelves(dresser, mats, 3.2, 0.4, 0.5, 0.48, 4);
  const rng = mulberry(41);
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let k = 0; k < 9; k++) {
      const r = 0.06 + rng() * 0.05, high = 0.1 + rng() * 0.2, y = 0.55 + shelf * 0.48;
      const crock = [[0, 0], [r * 0.75, 0], [r, high * 0.45], [r * 0.7, high * 0.9], [r * 0.8, high]].map(([cr, cy]) => new Vec2(cr, cy));
      add(dresser, shapes.lathe(crock, 14), [mats.clay, mats.steel, mats.planks][Math.floor(rng() * 3)], -1.4 + k * 0.35, y, 0.2);
    }
  }
  block(dresser, 3.38, 0.09, 0.46, 0, 2.405, 0.21, mats.planks);
  for (const side of [-1, 1]) {
    block(dresser, 0.105, 0.39, 0.42, side * 1.55, 2.02, 0.2, mats.timber);
    for (let k = 0; k < 4; k++) {
      const x = side * (0.23 + 0.36 * k);
      pole(dresser, V(x, 2.45, 0.17), V(x, 2.79, 0.11), 0.019, mats.timber, 6);
      add(dresser, shapes.cylinder(0.139, 0.12, 0.04, 16).rotateX(1.77), k % 2 ? mats.clay : mats.canvas, x, 2.63, 0.234);
      add(dresser, shapes.torus(0.111, 0.008, 5, 16).rotateX(0.2), k % 2 ? mats.straw : mats.blue, x, 2.63, 0.259);
    }
  }
  standing(dresser, group, yard.obstacles);
  const stores = at(yard, 'stores', -14.6, 10.7);
  for (const [bx, bz] of [[-0.6, 0.5], [0.15, 0.6], [0.9, 0.55]]) barrel(stores, mats, bx, bz);
  sack(stores, mats, 0.1, 0, -0.2, 1.05);
  sack(stores, mats, 0.8, 0, -0.3, 0.95);
  crate(stores, mats, -0.75, 0, -0.45, 0.7, 0.15);
  standing(stores, group, yard.obstacles);
  const pail = at(yard, 'pail', -8.0, 10.6);
  bucket(pail, mats, 0, 0, 0);
  bucket(pail, mats, 0.42, 0, 0.15);
  standing(pail, group, yard.obstacles, { one: true });
  lamp(yard, LAMP, -10.2, LANTERN.light, 6.8);
  return dough;
}

/** What hangs from the kitchen's joists, cut away with them: hams, onions and herbs on a rail, over the table's end. */
function hung(ceiling: Node, mats: CastleMats): void {
  const node = new Node();
  node.position.set(-11.2, 0, 8.4);
  ceiling.add(node);
  pole(node, V(-1.7, 3.1, 0), V(1.7, 3.1, 0), 0.03, mats.timber);
  for (const side of [-1, 1]) pole(node, V(side * 1.5, 3.1, 0), V(side * 1.5, HALL.sideHigh, 0), 0.014, mats.iron);
  for (let k = 0; k < 8; k++) {
    const x = -1.45 + k * 0.41;
    pole(node, V(x, 3.1, 0), V(x, 2.86, 0), 0.007, mats.sack, 5);
    if (k % 3 === 0) add(node, shapes.sphere(0.13, 14, 10), mats.ham, x, 2.66, 0).scale.set(0.8, 1.5, 0.7);
    else if (k % 3 === 1) for (let n = 0; n < 5; n++) add(node, shapes.sphere(0.05, 8, 6), mats.bread, x + (n % 2) * 0.05, 2.82 - n * 0.075, 0.02 * (n % 2));
    else {
      for (let sprig = 0; sprig < 7; sprig++) {
        const a = TAU * sprig / 7;
        const dx = Math.sin(a) * 0.1, dz = Math.cos(a) * 0.1;
        pole(node, V(x, 2.87, 0), V(x + dx, 2.54, dz), 0.006, mats.leaf, 4);
        const leaf = add(node, shapes.sphere(1, 6, 4), mats.leaf, x + dx, 2.56 + 0.04 * Math.cos(3 * a), dz);
        leaf.scale.set(0.035, 0.11, 0.016);
        leaf.rotation.set(-dz * 4, a, dx * 4);
      }
      drum(node, 0.029, 0.037, 0.035, x, 2.805, 0, mats.sack, 8);
    }
  }
}

/** The armoury: the spears in their rack, the shields on their pegs and nine pegs bare, two harnesses on their stands,
 *  Bram's bench, chests of points and the brazier that keeps the damp off. */
function armoury(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const north = -INSIDE.z;
  const rack = at(yard, 'spear rack', -8.6, north);
  for (const y of [0.35, 1.35]) block(rack, 3.0, 0.08, 0.3, 0, y, 0.2, mats.timber);
  for (const side of [-1, 1]) block(rack, 0.1, 1.5, 0.34, side * 1.5, 0, 0.2, mats.timber);
  for (let k = 0; k < 11; k++) {
    const x = -1.3 + k * 0.26;
    pole(rack, V(x, 0.05, 0.3), V(x, 2.25, 0.14), 0.017, mats.timber, 7);
    for (const y of [0.88, 1.12, 2.185]) {
      const binding = drum(rack, 0.024, 0.024, 0.05, x, y, 0.3 - y * 0.074, k % 2 ? mats.gold : mats.iron, 8);
      binding.rotation.x = -0.073;
    }
    add(rack, shapes.cone(0.035, 0.28, 4).scale(1, 1, 0.4), mats.steel, x, 2.38, 0.13);
  }
  standing(rack, group, yard.obstacles);
  // (the garrison's shields on the wall, and the riders' nine pegs under them)
  const wall = new Node();
  wall.position.set(-13.1, 0, 0);
  shell.sides.north.add(wall);
  for (let k = 0; k < 5; k++) shield(wall, mats, -2.6 + k * 0.84, 3.3, 0.08);
  block(wall, 4.6, 0.12, 0.05, -0.15, 2.35, 0.03, mats.timber);
  for (let k = 0; k < 9; k++) pole(wall, V(-2.2 + k * 0.51, 2.41, 0.04), V(-2.2 + k * 0.51, 2.46, 0.2), 0.018, mats.iron, 7);
  for (const [x, z, turn] of [[-15.1, -7.4, 1.4], [-15.1, -5.6, 1.7]]) {
    const stand = at(yard, 'harness', x, z, turn);
    harness(stand, mats);
    standing(stand, group, yard.obstacles, { one: true });
  }
  const [bx, bz] = KEEP_PLACES.armourBench;
  const bench = at(yard, 'armour bench', bx, bz);
  block(bench, 2.4, 0.1, 0.8, 0, 0.82, 0, mats.planks);
  for (const sx of [-1, 1]) block(bench, 0.12, 0.82, 0.65, sx * 1.0, 0, 0, mats.timber);
  for (let k = 0; k < 3; k++) {
    const x = 0.45 + k * 0.24;
    block(bench, 0.045, 0.012, 0.6, x, 0.925, 0.06, mats.steel);
    block(bench, 0.17, 0.025, 0.03, x, 0.92, -0.25, mats.iron);
    block(bench, 0.03, 0.028, 0.13, x, 0.92, -0.33, mats.leather);
  }
  for (const x of [-1.04, -0.91]) {
    add(bench, shapes.torus(0.057, 0.014, 5, 14).rotateX(Math.PI / 2), mats.iron, x, 0.935, -0.22);
  }
  block(bench, 0.25, 0.047, 0.078, -0.89, 0.92, 0.272, mats.stone);
  drum(bench, 0.05, 0.06, 0.1, -0.8, 0.92, 0.1, mats.clay, 12);
  add(bench, shapes.sphere(0.11, 14, 8), mats.canvas, -0.5, 0.94, 0.1).scale.y = 0.35;
  standing(bench, group, yard.obstacles);
  const [cx, cz] = KEEP_PLACES.brazier;
  const brazier = at(yard, 'brazier', cx, cz);
  add(brazier, shapes.lathe([[0.04, 0.62], [0.24, 0.66], [0.38, 0.84], [0.35, 0.83], [0.2, 0.74], [0, 0.73]].map(([r, y]) => new Vec2(r, y)), 22), mats.iron);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3;
    pole(brazier, V(Math.cos(angle) * 0.34, 0, Math.sin(angle) * 0.34), V(Math.cos(angle) * 0.3, 0.8, Math.sin(angle) * 0.3), 0.02, mats.iron);
  }
  standing(brazier, group, yard.obstacles, { one: true });
  buildFire(group, {
    at: V(cx, 0.78, cz), radius: 0.26, height: 0.5, dish: 0.05, light: lamp(yard, COALS_LIGHT, cx + 0.2, 1.7, cz + 0.4),
    intensity: COALS_LIGHT.intensity, smoke: 0.25, smokeColour: 0x3a3634, embers: 1.5, glow: 0.8, bowl: [[-0.12, 0.05], [0, 0.26], [0.06, 0.36]],
  }, yard.updaters);
  lamp(yard, LAMP, -10.4, LANTERN.light, -6.8);
  const chests = at(yard, 'chests of points', -10.8, -0.85);
  for (const [x, turn] of [[-1.2, 0.05], [0, -0.04], [1.25, 0.08]]) {
    const chest = new Node();
    chest.position.x = x;
    chest.rotation.y = turn;
    chests.add(chest);
    block(chest, 0.95, 0.42, 0.5, 0, 0, 0, mats.boards);
    add(chest, shapes.cylinder(0.25, 0.25, 0.95, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mats.boards, 0, 0.42, 0);
    for (const s of [-0.34, 0.34]) block(chest, 0.05, 0.43, 0.53, s, 0, 0, mats.iron);
  }
  standing(chests, group, yard.obstacles);
}

/** A harness on its stand: a post, a breastplate, its pauldrons and a helm, a blue surcoat's skirt under it. */
export function harness(node: Node, mats: CastleMats): void {
  drum(node, 0.05, 0.06, 1.5, 0, 0, 0, mats.timber, 8);
  drum(node, 0.24, 0.27, 0.06, 0, 0, 0, mats.timber, 14);
  const plate = [[0.14, 0.92], [0.16, 0.98], [0.19, 1.15], [0.205, 1.3], [0.17, 1.42], [0.08, 1.47]].map(([r, y]) => new Vec2(r, y));
  add(node, shapes.lathe(plate, 24), mats.steel).scale.z = 0.8;
  add(node, shapes.lathe([[0.27, 0.55], [0.2, 0.8], [0.155, 0.95]].map(([r, y]) => new Vec2(r, y)), 24), mats.blue).scale.z = 0.8;
  for (const side of [-1, 1]) add(node, shapes.sphere(0.1, 16, 10), mats.steel, side * 0.22, 1.36, 0).scale.set(1, 0.85, 1.1);
  // Articulated edges on the shoulders and fauld, leather belt and buckle.
  for (const y of [0.925, 0.984, 1.042, 1.418]) {
    const band = add(node, shapes.torus(y > 1.4 ? 0.174 : 0.164, 0.011, 5, 24).rotateX(Math.PI / 2),
      y > 1.4 ? mats.gold : mats.iron, 0, y, 0);
    band.scale.z = 0.82;
  }
  drum(node, 0.17, 0.171, 0.062, 0, 0.874, 0, mats.leather, 18).scale.z = 0.85;
  add(node, shapes.torus(0.034, 0.007, 5, 10), mats.gold, 0, 0.905, 0.149);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const part = add(node, shapes.cylinder(0.087, 0.104, 0.048, 12), k === 2 ? mats.iron : mats.steel,
        side * (0.235 + k * 0.014), 1.33 - k * 0.046, 0);
      part.rotation.z = side * 0.27;
    }
  }
  drum(node, 0.087, 0.107, 0.114, 0, 1.453, 0, mats.iron, 14);
  const helm = [[0.1, 0], [0.108, 0.06], [0.112, 0.13], [0.085, 0.2], [0.04, 0.24], [0, 0.25]].map(([r, y]) => new Vec2(r, y));
  add(node, shapes.lathe(helm, 22), mats.steel, 0, 1.55, 0).scale.z = 1.1;
  block(node, 0.15, 0.014, 0.02, 0, 1.655, 0.112, mats.dark);
}

/** The muniment room: the rolls' shelves, a ladder to them, Perrin's desk, and a table with the pass road's map. */
function muniments(yard: Yard): void {
  const { mats, group } = yard;
  const rng = mulberry(77);
  const shelving = shelvingOf();
  const cases = [[15.65, 3.4, -Math.PI / 2, 3.6], [15.65, 8.0, -Math.PI / 2, 4.6], [11.4, 0.35, 0, 7.4]] as const;
  for (const [x, z, turn, wide] of cases) {
    const node = at(yard, 'rolls', x, z, turn);
    if (turn) node.position.x = INSIDE.x;
    else node.position.z = INSIDE.thick / 2;
    shelves(node, mats, wide, 0.36, 0.12, 0.46, 6);
    block(node, wide + 0.1, 0.1, 0.42, 0, 2.47, 0.2, mats.timber);
    node.updateMatrix();
    for (let k = 0; k < 5; k++) shelfOfBooks(group, { oak: mats.planks }, shelving, node, -wide / 2 + 0.08, wide / 2 - 0.08, 0.17 + k * 0.46, 0.41, rng);
    standing(node, group, yard.obstacles, { h: 2.4 });
  }
  shelve(group, shelving, mats.page);
  const ladder = at(yard, 'ladder', 9.2, 1.35, 0);
  for (const s of [-1, 1]) pole(ladder, V(s * 0.24, 0, 0.35), V(s * 0.2, 2.6, -0.55), 0.028, mats.timber);
  for (let k = 1; k < 8; k++) pole(ladder, V(-0.23, k * 0.32, 0.35 - k * 0.11), V(0.23, k * 0.32, 0.35 - k * 0.11), 0.018, mats.timber);
  standing(ladder, group, yard.obstacles, { one: true });
  const [dx, dz] = KEEP_PLACES.desk;
  const desk = at(yard, 'desk', dx, dz);
  block(desk, 2.0, 0.09, 0.95, 0, 0.8, 0, mats.planks);
  for (const s of [-1, 1]) block(desk, 0.5, 0.8, 0.8, s * 0.7, 0, 0, mats.boards);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      block(desk, 0.446, 0.214, 0.024, side * 0.7, 0.046 + k * 0.25, 0.409, mats.timber);
      add(desk, shapes.sphere(0.024, 8, 6), mats.gold, side * 0.7, 0.153 + k * 0.25, 0.436);
    }
  }
  block(desk, 0.6, 0.02, 0.42, 0, 0.89, 0.2, mats.leather);
  for (const s of [-1, 1]) add(desk, shapes.box(0.27, 0.03, 0.38), mats.ledger, s * 0.138, 0.922, 0.2).rotation.z = s * -0.08;
  for (const side of [-1, 1]) {
    const x = side * 0.138;
    block(desk, 0.013, 0.006, 0.079, x, 0.917, 0.413, mats.red);
  }
  for (let k = 0; k < 5; k++) add(desk, shapes.cylinder(0.022, 0.022, 0.34, 8).rotateZ(Math.PI / 2), mats.page, -0.7, 0.915 + (k > 2 ? 0.04 : 0), -0.25 + (k % 3) * 0.05);
  drum(desk, 0.03, 0.042, 0.06, 0.45, 0.89, 0.12, mats.iron, 10);
  candle(desk, mats, 0.72, 0.89, -0.05, 0.2);
  candle(desk, mats, 0.8, 0.89, 0.08, 0.13);
  standing(desk, group, yard.obstacles);
  const table = at(yard, 'map table', 9.4, 10.7);
  drum(table, 0.7, 0.7, 0.07, 0, 0.75, 0, mats.planks, 28);
  drum(table, 0.09, 0.3, 0.75, 0, 0, 0, mats.timber, 10);
  add(table, shapes.box(0.95, 0.006, 0.7), mats.chart, 0, 0.825, 0).rotation.y = 0.3;
  for (const [x, z] of [[-0.35, -0.3], [0.45, -0.1], [0.3, 0.35], [-0.42, 0.22]]) add(table, shapes.sphere(0.035, 8, 6), mats.stone, x, 0.84, z);
  // Surveyor's dividers, brass joint and two steel points.
  for (const side of [-1, 1]) pole(table, V(0.59, 0.839, -0.24), V(0.59 + side * 0.078, 0.839, 0.078), 0.011, mats.steel);
  drum(table, 0.022, 0.022, 0.023, 0.59, 0.83, -0.24, mats.gold, 10);
  standing(table, group, yard.obstacles, { one: true });
  lamp(yard, LAMP, dx, LANTERN.light, dz + 0.2);
}

/** The Marshal's chamber: her bed turned down under its blue canopy, her chest, her other boots by the hearth, the table
 *  with letters nobody has opened, and the linen Nell folds. */
function chamber(yard: Yard): Node {
  const { mats, group } = yard;
  const [bx, bz] = KEEP_PLACES.bed;
  const bed = at(yard, "the Marshal's bed", bx, bz, -Math.PI / 2);
  block(bed, 1.9, 0.34, 2.3, 0, 0.12, 0, mats.timber);
  block(bed, 1.75, 0.22, 2.15, 0, 0.44, 0.02, mats.canvas);
  block(bed, 1.82, 0.1, 1.45, 0, 0.606, 0.4, mats.blue);
  add(bed, shapes.box(1.85, 0.024, 0.54), mats.wine, 0, 0.715, 0.796);
  for (const z of [0.54, 1.048]) block(bed, 1.858, 0.009, 0.025, 0, 0.724, z, mats.straw);
  for (const x of [-0.91, 0.91]) {
    block(bed, 0.03, 0.22, 0.52, x, 0.483, 0.796, mats.red);
    for (let k = 0; k < 8; k++) drum(bed, 0.008, 0.018, 0.057, x, 0.43, 0.567 + 0.065 * k, mats.straw, 6);
  }
  block(bed, 1.86, 0.12, 0.28, 0, 0.6, -0.4, mats.canvas);
  for (const s of [-1, 1]) add(bed, shapes.sphere(0.26, 16, 10), mats.canvas, s * 0.42, 0.74, -0.82).scale.set(1.4, 0.42, 0.8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(bed, 0.12, 2.5, 0.12, sx * 0.95, 0, sz * 1.15, mats.timber);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 0.95, z = sz * 1.15;
    for (const level of [0.52, 1.27, 2.21]) drum(bed, 0.091, 0.09, 0.045, x, level, z, mats.gold, 10);
    add(bed, shapes.sphere(0.083, 10, 7), mats.planks, x, 2.595, z);
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.194;
    add(bed, shapes.box(0.102, 0.102, 0.012).rotateZ(Math.PI / 4), mats.straw, x, 2.413, 1.211);
    add(bed, shapes.box(0.06, 0.06, 0.015).rotateZ(Math.PI / 4), mats.blue, x, 2.413, 1.218);
  }
  block(bed, 1.83, 0.013, 0.29, 0, 0.706, 0.786, mats.red);
  for (const z of [0.674, 0.893]) block(bed, 1.83, 0.008, 0.018, 0, 0.718, z, mats.straw);
  block(bed, 1.9, 1.2, 0.08, 0, 0.4, -1.15, mats.timber);
  for (const s of [-1, 1]) {
    block(bed, 0.1, 0.1, 2.4, s * 0.95, 2.45, 0, mats.timber);
    // (its curtains drawn back to the posts)
    for (const sz of [-1, 1]) drum(bed, 0.07, 0.13, 2.0, s * 0.95, 0.45, sz * 1.0, mats.blue, 9);
  }
  for (const sz of [-1, 1]) block(bed, 2.04, 0.24, 0.05, 0, 2.3, sz * 1.18, mats.blue);
  standing(bed, group, yard.obstacles);
  const chest = at(yard, 'her chest', bx - 2.1, bz, -Math.PI / 2);
  block(chest, 1.1, 0.48, 0.52, 0, 0, 0, mats.boards);
  block(chest, 1.16, 0.08, 0.58, 0, 0.48, 0, mats.timber);
  for (const s of [-0.4, 0.4]) block(chest, 0.06, 0.5, 0.56, s, 0, 0, mats.iron);
  standing(chest, group, yard.obstacles);
  const boots = at(yard, 'her boots', 10.55, -11.35, 0.3);
  for (const s of [-1, 1]) {
    drum(boots, 0.075, 0.055, 0.36, s * 0.11, 0.04, 0, mats.leather, 12);
    add(boots, shapes.sphere(0.07, 12, 8), mats.leather, s * 0.11, 0.05, 0.08).scale.set(0.75, 0.7, 1.7);
  }
  standing(boots, group, yard.obstacles, { one: true });
  const table = at(yard, 'her table', 7.1, -9.4, Math.PI / 2);
  block(table, 1.3, 0.07, 0.65, 0, 0.75, 0, mats.planks);
  for (const sx of [-1, 1]) block(table, 0.08, 0.75, 0.5, sx * 0.55, 0, 0, mats.timber);
  for (let k = 0; k < 7; k++) {
    const letter = add(table, shapes.box(0.2, 0.007, 0.13), mats.ledger, -0.3 + (k % 2) * 0.03, 0.824 + k * 0.008, 0.02);
    letter.rotation.y = k * 0.5;
    if (k === 6) add(table, shapes.cylinder(0.018, 0.018, 0.006, 12), mats.red, -0.3, 0.88, 0.02);
  }
  add(table, shapes.lathe([[0, 0], [0.07, 0], [0.095, 0.1], [0.05, 0.21], [0.065, 0.27]].map(([r, y]) => new Vec2(r, y)), 16), mats.clay, 0.2, 0.82, 0);
  candle(table, mats, 0.5, 0.82, 0.05, 0.18);
  standing(table, group, yard.obstacles);
  const [lx, lz] = KEEP_PLACES.linen;
  const linen = at(yard, 'linen table', lx, lz);
  block(linen, 1.7, 0.08, 0.8, 0, 0.78, 0, mats.planks);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(linen, 0.09, 0.78, 0.09, sx * 0.76, 0, sz * 0.3, mats.timber);
  block(linen, 0.31, 0.014, 0.46, -0.155, 0.861, -0.14, mats.canvas);
  const corner = new Node();
  corner.name = 'linen fold';
  corner.position.set(0, 0.88, -0.14);
  linen.add(corner);
  block(corner, 0.285, 0.012, 0.46, 0.143, -0.014, 0, mats.canvas);
  block(corner, 0.016, 0.016, 0.458, 0.248, -0.016, 0, mats.blue);
  keepApart(corner);
  for (let k = 0; k < 5; k++) block(linen, 0.42, 0.045, 0.34, 0.58, 0.86 + k * 0.047, 0.08, k === 3 ? mats.blue : mats.canvas);
  standing(linen, group, yard.obstacles);
  const rug = add(group, shapes.box(3.2, 0.014, 2.4), mats.carpet, 11.2, 0.007, -7.6);
  rug.castShadow = false;
  add(group, shapes.box(3.4, 0.01, 2.6), mats.straw, 11.2, 0.005, -7.6).castShadow = false;
  lamp(yard, LAMP, 11, LANTERN.light, -6.6);
  return corner;
}

/** where a lantern hangs in each of the rooms off the hall, and over it in the one above (x, z) */
const LANTERNS = [[-10.2, 6.8], [-10.4, -6.8], [KEEP_PLACES.desk[0], KEEP_PLACES.desk[1] + 0.2], [11, -6.6]] as const;

/** The lamps hung from the rooms' joists, over their lights, cut away with them: below, and above in the same places. */
function lanterns(shell: Shell, mats: CastleMats): void {
  for (const [x, z] of LANTERNS) {
    for (const [from, floor, ceiling] of [[shell.storey, 0, HALL.sideHigh], [shell.ceiling, UPPER.top, HALL.high]] as const) {
      cage(from, mats, x, floor + LANTERN.cage - (floor ? 0.35 : 0), z);
      pole(from, V(x, floor + LANTERN.cage + (floor ? -0.05 : 0.3), z), V(x, ceiling, z), 0.012, mats.iron, 5);
    }
  }
}

/** The keep furnished: every one of its ten lights, two of them casting. Gives the rooms' four lamps, which burn on the
 *  floor he's on (`LAMPS_UP` higher upstairs): a place has ten lights and no more, and no one sees both floors' rooms. */
export function* furnish(yard: Yard, shell: Shell): Generator<void, { lamps: PointLight[]; dough: Node; linen: Node }, undefined> {
  hall(yard, shell);
  yield;
  const dough = kitchen(yard, shell);
  hung(shell.storey, yard.mats);
  yield;
  armoury(yard, shell);
  yield;
  muniments(yard);
  yield;
  const linen = chamber(yard);
  lanterns(shell, yard.mats);
  walkedPast(shell.ceiling);
  const lamps = yard.group.children.filter((node): node is PointLight =>
    (node as PointLight).isPointLight && LANTERNS.some(([x, z]) => Math.hypot(node.position.x - x, node.position.z - z) < 0.01));
  return { lamps, dough, linen };
}

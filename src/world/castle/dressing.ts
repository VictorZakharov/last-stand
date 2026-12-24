// What fills the keep's rooms below stairs besides what each is for (keepRooms.ts): the hall's sideboards, arms and logs,
// the kitchen's tuns, pans and baskets, the armoury's swords, wheel and arrows, the muniment room's lectern, globe and
// maps, the Marshal's hearth, press and washstand. The ways the folk walk and the doors are kept clear.
import { Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HALL, INSIDE } from '../../data/castleKeep';
import { TAU } from '../../util';
import {
  basket, bookPile, BOWL, candelabrum, candle, chair, chest, CUP, FLASK, globe, JUG, lectern, logs, press, rolls, rug,
  sconce, shield, stool, sword, table, tapestry, vessel,
} from './furniture';
import { add, barrel, block, crate, drum, pole, sack, type Yard } from './kit';
import type { Shell } from './keep';
import { breast, fireplace, harness } from './keepRooms';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** the faces of the walls the rooms off the hall share, away from the hall and from the middle (m) */
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;

/** A sideboard against a wall (its frame: the wall's face at z = 0), pewter stood along it and on the shelf over it. */
function sideboard(node: Node, mats: CastleMats, wide: number): void {
  block(node, wide, 0.86, 0.46, 0, 0, 0.24, mats.boards);
  block(node, wide + 0.1, 0.06, 0.54, 0, 0.86, 0.26, mats.planks);
  for (const s of [-1, 1]) {
    block(node, wide / 2 - 0.14, 0.6, 0.03, s * wide / 4, 0.12, 0.475, mats.planks);
    add(node, shapes.sphere(0.022, 8, 6), mats.iron, s * 0.12, 0.45, 0.505);
  }
  for (let k = 0; k < 4; k++) {
    const dish = add(node, shapes.cylinder(0.15, 0.1, 0.02, 20).rotateX(Math.PI / 2 - 0.16), mats.steel, (k - 1.5) * 0.36, 1.08, 0.08);
    dish.castShadow = false;
  }
  vessel(node, JUG, -wide / 2 + 0.2, 0.92, 0.3, mats.steel);
  vessel(node, JUG, -wide / 2 + 0.42, 0.92, 0.36, mats.clay);
  for (let k = 0; k < 4; k++) vessel(node, CUP, wide / 2 - 0.15 - k * 0.13, 0.92, 0.32 + (k % 2) * 0.09, mats.gold, 12);
}

/** Two swords crossed behind a shield. */
function trophy(node: Node, mats: CastleMats): void {
  for (const s of [-1, 1]) sword(node, mats, 0, 2.38, 0.05 + s * 0.016, s * 0.8);
  shield(node, mats, 0, 2.3, 0.13, 0.3);
}

function hall(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? shell.inner.west : shell.inner.east;
    const out = side < 0 ? EAST : WEST;
    const x = side * HALL.half;
    stood(yard, 'sideboard', x, -3.5, out, (node) => sideboard(node, mats, 1.8));
    hungOn(wall, 'trophy of arms', x, -3.5, out, 0, mats, trophy);
    for (const z of side < 0 ? [-4.75, 1.95] : [-4.75, -2.2, 1.95]) hungOn(wall, 'sconce', x, z, out, 0, mats, (node) => sconce(node, mats, 0, 1.95));
    stood(yard, 'harness', side * 5.45, -7.55, out, harness, { one: true });
  }
  stood(yard, 'logs', -HALL.half, 1.92, EAST, (node) => logs(node, mats, 0.75, 4));
  stood(yard, 'east sideboard', HALL.half, -0.1, WEST, (node) => sideboard(node, mats, 2.4));
  hungOn(shell.inner.east, 'hall tapestry', HALL.half, -0.1, WEST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 2.2, 1.9, mats.red, 'riders'));
  stood(yard, 'ale', 5.35, 1.7, 0, (node) => { barrel(node, mats, 0, 0, 0.95); barrel(node, mats, 0.02, -0.62, 0.8); });
  // (before the dais, and by the seat)
  for (const side of [-1, 1]) {
    stood(yard, 'candelabrum', side * 3.6, -7.15, 0, candelabrum, { one: true });
    stood(yard, "the dais's chest", side * 3.35, -11.4, 0, (node) => {
      node.position.y = 0.34;
      chest(node, mats, 0, 0, 1.0);
    });
  }
}

function kitchen(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  // --- two great tuns on their cradle ---
  stood(yard, 'tuns', -15.2, 2.35, EAST, (node) => {
    for (const x of [-0.62, 0.62]) {
      vessel(node, [[0, 0], [0.42, 0], [0.5, 0.35], [0.52, 0.6], [0.5, 0.85], [0.42, 1.2], [0, 1.2]], 0, 0, 0, mats.planks, 20);
      const tun = node.children[node.children.length - 1];
      tun.rotation.x = Math.PI / 2;
      tun.position.set(x, 0.78, -0.62);
      for (const z of [-0.35, 0.3]) add(node, shapes.torus(0.505, 0.022, 6, 28), mats.iron, x, 0.78, z);
      drum(node, 0.03, 0.03, 0.03, x, 0.45, 0.62, mats.timber, 8);
      pole(node, V(x, 0.46, 0.56), V(x, 0.46, 0.74), 0.022, mats.timber, 8);
    }
    for (const z of [-0.36, 0.36]) block(node, 2.4, 0.32, 0.14, 0, 0, z, mats.timber);
  });
  stood(yard, 'kitchen logs', -INSIDE.x, 8.3, EAST, (node) => logs(node, mats, 1.5, 5));
  // --- the board along the south wall: cheeses, a cleaver in its block, baskets of what the garden gave ---
  stood(yard, 'dressing board', -10.6, 11.6, NORTH, (node) => {
    table(node, mats, 2.7, 0.7, 0.86);
    for (const [x, r, high] of [[-1.05, 0.17, 0.12], [-0.72, 0.13, 0.1]]) drum(node, r, r, high, x, 0.86, 0, mats.straw, 22);
    drum(node, 0.13, 0.13, 0.09, -1.05, 0.98, 0, mats.bread, 20);
    block(node, 0.55, 0.05, 0.36, -0.1, 0.86, 0.05, mats.timber);
    block(node, 0.2, 0.09, 0.012, -0.05, 0.92, 0.05, mats.steel);
    pole(node, V(0.05, 1.0, 0.05), V(0.18, 1.0, 0.05), 0.014, mats.leather, 6);
    basket(node, mats, 0.55, 0.86, 0, mats.leaf, 0.9);
    basket(node, mats, 1.02, 0.86, 0.02, mats.red, 0.8);
  });
  passed(yard, 'kitchen stool', -9.2, 9.9, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'churn', -7.2, 1.2, 0, (node) => {
    vessel(node, [[0.2, 0], [0.21, 0.1], [0.15, 0.72], [0.17, 0.75], [0.03, 0.78]], 0, 0, 0, mats.planks, 16);
    for (const [y, r] of [[0.12, 0.215], [0.62, 0.168]]) add(node, shapes.torus(r, 0.012, 5, 20).rotateX(Math.PI / 2), mats.iron, 0, y, 0);
    pole(node, V(0, 0.7, 0), V(0, 1.25, 0), 0.016, mats.timber, 7);
  }, { one: true });
  // --- the bread's rack, and the pans on their rail over it ---
  stood(yard, 'bread rack', -INNER, 8.2, WEST, (node) => {
    for (const s of [-1, 1]) block(node, 0.07, 1.35, 0.42, s * 1.05, 0, 0.23, mats.timber);
    for (let shelf = 0; shelf < 3; shelf++) {
      block(node, 2.1, 0.04, 0.4, 0, 0.3 + shelf * 0.42, 0.23, mats.planks);
      for (let k = 0; k < 6; k++) {
        const loaf = add(node, shapes.sphere(0.12, 12, 8), mats.bread, -0.82 + k * 0.33, 0.4 + shelf * 0.42, 0.24);
        loaf.scale.set(1.15, 0.62, 0.9 + (k % 3) * 0.12);
      }
    }
  });
  hungOn(shell.inner.west, 'pans', -INNER, 8.2, WEST, 0, mats, (node) => {
    block(node, 2.6, 0.07, 0.05, 0, 2.5, 0.03, mats.timber);
    for (let k = 0; k < 7; k++) {
      const x = -1.1 + k * 0.37, r = 0.1 + (k % 3) * 0.03;
      pole(node, V(x, 2.5, 0.07), V(x, 2.2, 0.07), 0.009, mats.iron, 6);
      add(node, shapes.cylinder(r, r * 0.86, 0.06, 18).rotateX(Math.PI / 2), k % 2 ? mats.gold : mats.iron, x, 2.2 - r, 0.08);
    }
  });
  hungOn(shell.sides.south, 'garlic', -8.1, INSIDE.z, NORTH, 0, mats, (node) => {
    for (const x of [-0.3, 0, 0.3]) {
      pole(node, V(x, 2.6, 0.05), V(x, 1.75, 0.07), 0.01, mats.sack, 5);
      for (let k = 0; k < 8; k++) add(node, shapes.sphere(0.045, 8, 6), x ? mats.canvas : mats.red, x + (k % 2 ? 0.035 : -0.035), 2.45 - k * 0.09, 0.09);
    }
  });
  stood(yard, 'flour', -7.35, 5.9, 0, (node) => { sack(node, mats, 0, 0, 0, 1.0); sack(node, mats, 0.05, 0, 0.55, 0.85); });
}

function armoury(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  hungOn(shell.inner.between, 'swords', -11.6, -BETWEEN, NORTH, 0, mats, (node) => {
    for (const y of [1.55, 2.35]) block(node, 6.0, 0.08, 0.06, 0, y, 0.035, mats.timber);
    for (let k = 0; k < 14; k++) sword(node, mats, -2.75 + k * 0.42, 2.24, 0.11);
  });
  hungOn(shell.inner.west, 'crossbows', -INNER, -9.4, WEST, 0, mats, (node) => {
    block(node, 3.2, 0.1, 0.06, 0, 1.7, 0.035, mats.timber);
    for (let k = 0; k < 4; k++) {
      const x = -1.2 + k * 0.8;
      block(node, 0.06, 0.8, 0.06, x, 1.35, 0.11, mats.planks);
      add(node, shapes.torus(0.36, 0.018, 6, 18, Math.PI * 0.7).rotateZ(Math.PI * 0.15), mats.iron, x, 1.7, 0.13);
      pole(node, V(x - 0.32, 1.865, 0.13), V(x + 0.32, 1.865, 0.13), 0.005, mats.canvas, 4);
    }
  });
  // --- the wheel the points are ground on ---
  stood(yard, 'grindstone', -14.3, -2.9, 0.5, (node) => {
    add(node, shapes.cylinder(0.42, 0.42, 0.12, 28).rotateZ(Math.PI / 2), mats.stone, 0, 0.72, 0);
    pole(node, V(-0.34, 0.72, 0), V(0.42, 0.72, 0), 0.025, mats.iron);
    pole(node, V(0.42, 0.72, 0), V(0.42, 0.52, 0), 0.02, mats.iron);
    for (const s of [-1, 1]) for (const z of [-1, 1]) pole(node, V(s * 0.24, 0, z * 0.42), V(s * 0.2, 0.74, 0), 0.035, mats.timber);
    block(node, 0.4, 0.14, 0.9, 0, 0.16, 0, mats.boards);
  });
  passed(yard, "grinder's stool", -13.6, -2.2, 0, (node) => stool(node, mats, 0, 0, 0.4));
  // --- arrows by the barrel, and the bench they're fletched at ---
  stood(yard, 'arrows', -7.5, -1.2, 0, (node) => {
    for (const [x, z] of [[0, 0], [-0.75, 0.1]]) {
      barrel(node, mats, x, z, 0.8);
      for (let k = 0; k < 9; k++) {
        const angle = k * 2.4, r = Math.sqrt(k / 9) * 0.16;
        const [px, pz] = [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
        pole(node, V(px, 0.6, pz), V(px + Math.cos(angle) * 0.05, 1.16, pz + Math.sin(angle) * 0.05), 0.008, mats.planks, 5);
        block(node, 0.035, 0.12, 0.006, px + Math.cos(angle) * 0.045, 1.02, pz + Math.sin(angle) * 0.045, k % 3 ? mats.canvas : mats.red);
      }
    }
  });
  stood(yard, "fletcher's bench", -7.15, -3.35, WEST, (node) => {
    table(node, mats, 1.7, 0.7);
    for (let k = 0; k < 7; k++) pole(node, V(-0.6, 0.79, -0.2 + k * 0.05), V(0.15, 0.79, -0.18 + k * 0.045), 0.008, mats.planks, 5);
    basket(node, mats, 0.55, 0.78, 0.02, mats.canvas, 0.7);
  });
  // --- the helms on their shelf, over a chest and two shields leant by it ---
  hungOn(shell.sides.west, 'helms', -INSIDE.x, -3.0, EAST, 0, mats, (node) => {
    block(node, 2.4, 0.06, 0.34, 0, 1.7, 0.17, mats.planks);
    for (const s of [-1, 1]) pole(node, V(s * 0.9, 1.45, 0.03), V(s * 0.9, 1.7, 0.27), 0.022, mats.iron, 6);
    for (let k = 0; k < 5; k++) {
      vessel(node, [[0.115, 0], [0.12, 0.08], [0.115, 0.15], [0.07, 0.23], [0, 0.26]], -0.92 + k * 0.46, 1.76, 0.17, mats.steel, 18);
      block(node, 0.03, 0.14, 0.02, -0.92 + k * 0.46, 1.76, 0.287, mats.steel);
    }
  });
  stood(yard, 'harness', -15.1, -9.1, 1.5, harness, { one: true });
  stood(yard, 'butt', -12.4, -11.45, 0, (node) => {
    const face = new Node();
    face.position.set(0, 0.75, 0);
    face.rotation.x = -0.18;
    node.add(face);
    add(face, shapes.cylinder(0.55, 0.55, 0.2, 28).rotateX(Math.PI / 2), mats.straw);
    for (const [r, z, material] of [[0.45, 0.104, mats.canvas], [0.3, 0.108, mats.red], [0.13, 0.112, mats.gold]] as const) {
      add(face, shapes.circle(r, 28), material, 0, 0, z).castShadow = false;
    }
    for (const s of [-1, 1]) pole(node, V(s * 0.42, 0, 0.22), V(s * 0.2, 1.3, -0.2), 0.03, mats.timber);
  });
  stood(yard, 'crates of points', -10.95, -11.35, 0, (node) => {
    crate(node, mats, 0, 0, 0, 0.62, 0.1);
    crate(node, mats, 0.02, 0.63, 0.02, 0.46, -0.2);
  });
}

function muniments(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  passed(yard, "the desk's rug", 11.4, 6.8, 0, (node) => rug(node, mats, 0, 0, 0, 3.8, 3.0, mats.red, mats.straw));
  stood(yard, 'lectern', 7.3, 7.0, WEST, lectern, { one: true });
  stood(yard, 'globe', 13.7, 10.6, 0, globe, { one: true });
  stood(yard, 'rolls to be filed', 13.9, 4.2, 0, (node) => {
    for (const [x, z] of [[0, 0], [0.45, 0.25]]) {
      vessel(node, [[0.16, 0], [0.2, 0.5], [0.18, 0.5], [0.14, 0.02]], x, 0, z, mats.straw, 14);
      for (let k = 0; k < 7; k++) {
        const angle = k * 2.4, r = Math.sqrt(k / 7) * 0.11;
        pole(node, V(x + Math.cos(angle) * r, 0.1, z + Math.sin(angle) * r), V(x + Math.cos(angle) * r * 1.5, 0.72 + (k % 3) * 0.06, z + Math.sin(angle) * r * 1.5), 0.022,
          mats.page, 8);
      }
    }
  });
  stood(yard, "copyist's table", 12.4, 11.55, NORTH, (node) => {
    table(node, mats, 1.6, 0.66);
    bookPile(node, mats, -0.55, 0.78, 0, 4, 31);
    rolls(node, mats, 0.1, 0.78, -0.12, 7);
    candle(node, mats, 0.6, 0.78, 0, 0.2);
    vessel(node, FLASK, 0.42, 0.78, 0.12, mats.dark, 10);
  });
  passed(yard, "copyist's stool", 12.4, 10.95, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'books in heaps', 7.2, 9.0, 0, (node) => {
    bookPile(node, mats, 0, 0, 0, 9, 3);
    bookPile(node, mats, 0.05, 0, 0.4, 6, 8);
    bookPile(node, mats, 0.33, 0, 0.18, 4, 14);
  });
  stood(yard, 'muniment chest', 7.05, 5.2, EAST, (node) => chest(node, mats, 0, 0, 0.95));
  stood(yard, 'candelabrum', 9.3, 4.7, 0.3, candelabrum, { one: true });
  hungOn(shell.inner.east, 'map of the valley', INNER, 8.1, EAST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 2.4, 1.8, mats.canvas, 'hills'));
}

function chamber(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  // --- her hearth, lit every evening: its flames alone (the room's light is its lamp's) ---
  fireplace(yard, "the Marshal's hearth", 9.0, -INSIDE.z, SOUTH, 1.5, new PointLight(0xff9148, 0, 1, 2), 0);
  breast(shell.sides.north, 9.0, 1.5, HALL.sideHigh, mats);
  passed(yard, 'hearth rug', 9.2, -9.7, 0, (node) => rug(node, mats, 0, 0, 0, 2.2, 1.5, mats.red, mats.straw));
  passed(yard, 'her chair', 10.6, -9.9, 0, (node) => chair(node, mats, 0, 0, -0.9 + NORTH, mats.red));
  stood(yard, 'her press', INSIDE.x, -2.4, WEST, (node) => press(node, mats, 1.7, 2.3));
  stood(yard, 'washstand', INSIDE.x - 0.34, -5.2, WEST, (node) => {
    table(node, mats, 1.0, 0.55, 0.8);
    vessel(node, BOWL.map(([r, y]) => [r * 1.3, y * 1.5] as const), -0.15, 0.8, 0, mats.canvas, 22);
    vessel(node, JUG, 0.3, 0.8, 0, mats.canvas);
    block(node, 0.3, 0.3, 0.02, 0.0, 0.42, 0.29, mats.canvas);
  });
  stood(yard, 'bedside table', 14.9, -10.9, 0, (node) => {
    table(node, mats, 0.55, 0.5, 0.62);
    bookPile(node, mats, -0.08, 0.62, 0, 2, 5);
    candle(node, mats, 0.17, 0.62, 0.08, 0.14);
  });
  hungOn(shell.inner.between, "the riders' tapestry", 12.4, -BETWEEN, NORTH, 0, mats, (node) => tapestry(node, mats, 0, 3.7, 3.0, 2.2, mats.blue, 'riders'));
  stood(yard, 'her cloak', 7.4, -3.2, 0.8, (node) => {
    pole(node, V(0, 0, 0), V(0, 1.7, 0), 0.03, mats.timber);
    for (let k = 0; k < 3; k++) pole(node, V(Math.cos((TAU * k) / 3) * 0.3, 0.03, Math.sin((TAU * k) / 3) * 0.3), V(0, 0.4, 0), 0.025, mats.timber);
    pole(node, V(-0.22, 1.56, 0), V(0.22, 1.56, 0), 0.025, mats.timber);
    vessel(node, [[0.33, 0.35], [0.27, 0.8], [0.24, 1.3], [0.1, 1.58]], 0, 0, 0, mats.blue, 11);
  }, { one: true });
  stood(yard, 'her saddle chest', 13.4, -0.75, NORTH, (node) => chest(node, mats, 0, 0, 1.2));
  stood(yard, 'candelabrum', 7.3, -11.3, 0.5, candelabrum, { one: true });
}

/** The keep's rooms below stairs filled, a room a step. */
export function* dress(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  hall(yard, shell);
  yield;
  kitchen(yard, shell);
  yield;
  armoury(yard, shell);
  yield;
  muniments(yard, shell);
  yield;
  chamber(yard, shell);
}

// What fills the Ember & Oak's hall round its hearth and its bar: a rack of split logs, a dresser of bread and jugs
// under the plates, the regulars' cloaks on their pegs, a dartboard, a door under the stair, hams and onions hung by
// the herbs, pictures, curtains at the lower windows and a rug before the fire. Built before the upper floor
// (world/tavernLoft.ts), so all that stands here is the lower floor's.
import { type LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { TAVERN_LOFT } from '../data/houses/tavern';
import { mulberry } from '../util';
import { bread } from './tavernBread';
import { box, heldCandle, onWall, piece, rug, type Build, type Mats, WINDOW } from './rooms';
import { standing } from './solids';
import { TOP_THINGS } from './tavernTables';
import { type Cloths, curtains } from './tavernCloth';
import type { Pictures } from './tavernPictures';
import { jar, pegs, turned } from './tavernThings';

const [hx, hz] = HOUSES.tavern.half;
/** where the two windows either side of the door are (m off the front wall's middle, as `shell` in rooms.ts puts them) */
const FRONT_WINDOWS = hx * 0.55;

function add(g: Node, geometry: ReturnType<typeof shapes.box>, m: LitMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geometry, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Split logs stacked in an iron rack against the wall, their cut ends out, a basket of kindling on top. */
function logRack(g: Node, M: Mats, cloths: Cloths): void {
  const wide = 0.92, high = 0.86, deep = 0.36, rng = mulberry(4417), cut = cloths.of('#b98a58'), heart = cloths.of('#8f6238');
  for (const s of [-1, 1]) {
    for (const z of [0.04, deep - 0.04]) box(g, 0.026, high + 0.08, 0.026, s * wide / 2, 0, z, M.iron);
    box(g, 0.022, 0.022, deep, s * wide / 2, high + 0.03, deep / 2, M.iron);
  }
  for (const z of [0.06, deep - 0.06]) box(g, wide, 0.024, 0.024, 0, 0.05, z, M.iron);
  const r = 0.062;
  for (let row = 0; row < 7; row++) {
    const n = row % 2 ? 6 : 7;
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * r * 2.06, y = 0.075 + r + row * r * 1.76, fat = r * (0.88 + rng() * 0.13), long = deep - 0.03 - rng() * 0.05;
      const log = add(g, shapes.cylinder(fat, fat, long, 9).rotateX(Math.PI / 2), M.timber, x, y, long / 2 + 0.01);
      log.rotation.z = rng() * 3;
      const end = add(g, shapes.circle(fat * 0.9, 9), cut, x, y, long + 0.0115);
      add(g, shapes.circle(fat * 0.34, 8), heart, x, y, long + 0.0125);
      end.rotation.z = rng() * 3;
    }
  }
  const basket = new Node();
  basket.position.set(0.12, 0.96, deep / 2);
  g.add(basket);
  turned(basket, [[0, 0], [0.13, 0], [0.165, 0.13], [0.172, 0.14], [0.16, 0.14], [0.13, 0.03], [0, 0.03]], 0, 0, 0, cloths.of('#9a7440'), 18);
  for (let k = 0; k < 9; k++) {
    const stick = add(basket, shapes.cylinder(0.008, 0.01, 0.3, 5), M.oak, (rng() - 0.5) * 0.14, 0.14, (rng() - 0.5) * 0.14);
    stick.rotation.set((rng() - 0.5) * 0.8, 0, (rng() - 0.5) * 0.8);
  }
}

/** The dresser under the plates: two doors and two drawers, bread on a board, a jug, a bowl of apples, a candle. */
function dresser(g: Node, M: Mats, cloths: Cloths): void {
  const w = 1.24, d = 0.38, h = 0.86;
  box(g, w, h - 0.13, d, 0, 0.09, d / 2, M.panel);
  box(g, w + 0.03, 0.09, d + 0.02, 0, 0, d / 2, M.timber);
  box(g, w + 0.07, 0.045, d + 0.045, 0, h - 0.045, d / 2 + 0.01, M.oak);
  for (const s of [-1, 1]) {
    box(g, w / 2 - 0.07, 0.13, 0.022, s * w / 4, h - 0.2, d + 0.008, M.oak);
    add(g, shapes.sphere(0.016, 8, 6), M.brass, s * w / 4, h - 0.135, d + 0.028);
    box(g, w / 2 - 0.07, 0.5, 0.018, s * w / 4, 0.12, d + 0.006, M.oak);
    box(g, w / 2 - 0.2, 0.37, 0.014, s * w / 4, 0.185, d + 0.018, M.panel);
    add(g, shapes.sphere(0.014, 8, 6), M.brass, s * 0.055, 0.42, d + 0.026);
    for (const y of [0.18, 0.53]) box(g, 0.05, 0.03, 0.008, s * (w / 2 - 0.05), y, d + 0.018, M.iron);
  }
  const board = new Node();
  board.position.set(-0.34, h, d / 2 + 0.02);
  g.add(board);
  box(board, 0.4, 0.022, 0.24, 0, 0, 0, M.oak);
  const loaves = new Node();
  loaves.position.y = 0.012;
  board.add(loaves);
  bread(loaves);
  jar(g, M, cloths, 0.02, h, 0.13, ['#d8a040', '#b8482e', '#e8dcc0'], 91);
  turned(g, [[0, 0.006], [0.05, 0], [0.1, 0.045], [0.125, 0.085], [0.118, 0.087], [0.09, 0.045], [0, 0.02]], 0.26, h, 0.2, M.pewter, 22);
  for (const [dx, dz, up, tone] of [[-0.045, 0.02, 0.06, '#a83220'], [0.04, 0.035, 0.06, '#b8542a'], [0.01, -0.045, 0.06, '#a83220'], [0, 0.005, 0.1, '#c08a2c']] as const) {
    const apple = add(g, shapes.sphere(0.037, 12, 9), cloths.of(tone), 0.26 + dx, h + up, 0.2 + dz);
    apple.scale.y = 0.9;
  }
  heldCandle(g, M, 0.5, h, 0.18, 0.16, undefined, 1.1);
}

/** A dartboard, its middle at (x, y), three darts in it. */
function dartboard(g: Node, M: Mats, cloths: Cloths, x: number, y: number): void {
  add(g, shapes.cylinder(0.25, 0.25, 0.045, 32).rotateX(Math.PI / 2), M.timber, x, y, 0.045);
  const [pale, dark, red, green] = ['#d8c8a0', '#2a221c', '#9a2c20', '#2e5a34'].map((tone) => cloths.of(tone));
  for (let k = 0; k < 20; k++) {
    const from = (k / 20) * Math.PI * 2, wedge = Math.PI / 10;
    for (const [inner, outer, m] of [[0.03, 0.118, k % 2 ? pale : dark], [0.118, 0.132, k % 2 ? green : red], [0.132, 0.2, k % 2 ? pale : dark],
      [0.2, 0.214, k % 2 ? green : red]] as const) add(g, shapes.ring(inner, outer, 2, 1, from, wedge), m, x, y, 0.0685).castShadow = false;
  }
  add(g, shapes.circle(0.03, 14), green, x, y, 0.0687);
  add(g, shapes.circle(0.013, 10), red, x, y, 0.0692);
  add(g, shapes.torus(0.232, 0.007, 5, 32), M.iron, x, y, 0.069);
  for (const [dx, dy, lean, tone] of [[0.02, 0.035, 0.1, '#a83a28'], [-0.09, 0.06, -0.08, '#c8a040'], [0.06, -0.11, 0.05, '#34567a']] as const) {
    const dart = new Node();
    dart.position.set(x + dx, y + dy, 0.066);
    dart.rotation.set(lean, lean, 0);
    g.add(dart);
    add(dart, shapes.cylinder(0.003, 0.006, 0.1, 6).rotateX(Math.PI / 2), M.brass, 0, 0, 0.05);
    for (const turn of [0, Math.PI / 2]) add(dart, shapes.box(0.034, 0.002, 0.05), cloths.of(tone), 0, 0, 0.12).rotation.z = turn;
  }
}

/** A boarded cupboard door in the stair's side: battens, strap hinges, a ring. `g` faces out from the boarding. */
function stairDoor(g: Node, M: Mats): void {
  const w = 0.54, h = 1.5;
  for (let k = 0; k < 4; k++) box(g, w / 4 - 0.006, h, 0.022, (k - 1.5) * (w / 4), 0.06, 0.012, M.oak);
  for (const y of [0.3, 1.28]) {
    box(g, w * 0.84, 0.04, 0.01, -w * 0.07, y, 0.028, M.iron);
    for (const x of [-0.2, -0.06, 0.08]) add(g, shapes.sphere(0.009, 6, 5), M.iron, x, y + 0.02, 0.034);
  }
  add(g, shapes.torus(0.034, 0.006, 6, 16), M.iron, w / 2 - 0.07, 0.8, 0.034);
  box(g, 0.05, 0.09, 0.01, w / 2 - 0.07, 0.79, 0.027, M.iron);
}

/** A ham, a string of onions and a loop of sausages hung from the herbs' rail at y, along z from `z`. */
function larder(g: Node, M: Mats, cloths: Cloths, x: number, y: number, z: number): void {
  const cord = (at: number, long: number): void => { box(g, 0.006, long, 0.006, x, y - long, at, cloths.of('#b8a070')); };
  cord(z, 0.1);
  turned(g, [[0, 0], [0.05, 0.012], [0.085, 0.06], [0.092, 0.12], [0.07, 0.19], [0.036, 0.24], [0.022, 0.29], [0.026, 0.32], [0, 0.325]], x, y - 0.41, z,
    cloths.of('#8a4028'), 18);
  turned(g, [[0.088, 0.085], [0.0945, 0.12], [0.074, 0.19]], x, y - 0.41, z, cloths.of('#5a2818'), 18);
  const rng = mulberry(620);
  cord(z + 0.36, 0.46);
  for (let k = 0; k < 13; k++) {
    const turn = k * 2.1, onion = new Node();
    onion.position.set(x + Math.cos(turn) * 0.036, y - 0.1 - k * 0.03, z + 0.36 + Math.sin(turn) * 0.036);
    onion.rotation.set((rng() - 0.5) * 0.8, turn, (rng() - 0.5) * 0.8);
    g.add(onion);
    turned(onion, [[0, -0.03], [0.02, -0.027], [0.034, -0.004], [0.026, 0.02], [0.007, 0.034], [0.004, 0.056], [0, 0.057]], 0, 0, 0,
      cloths.of(k % 4 === 1 ? '#8a3a4a' : '#b87a3a'), 11);
  }
  for (const s of [-1, 1]) {
    let at = new Vec3(x, y, z + 0.66);
    for (let k = 0; k < 4; k++) {
      // (links down each side of a loop, the two sides drawing together at its foot)
      const next = new Vec3(x + 0.008 * (k % 2), y - (k + 1) * 0.092, z + 0.66 + s * 0.05 * Math.sin(((k + 1) / 4) * Math.PI) + s * 0.012);
      const link = add(g, shapes.capsule(0.017, 0.062, 3, 8), cloths.of('#7a3420'), (at.x + next.x) / 2, (at.y + next.y) / 2, (at.z + next.z) / 2);
      link.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), next.clone().sub(at).normalize());
      at = next;
    }
  }
}

/** The hall filled, round what it's used by: `rail` the herbs' rail (its x and height), `table` the long table's
 *  middle and its top's height. */
export function fillHall(b: Build, cloths: Cloths, pictures: Pictures, rail: { x: number; y: number }, table: { x: number; z: number; top: number }): void {
  const { g, M, obstacles } = b;
  const against = (name: string, x: number, build: (at: Node) => void): void => {
    const at = piece(g, name);
    at.position.set(x, 0, -hz + 0.07);
    build(at);
    standing(at, g, obstacles);
  };
  against('log rack', 2.32, (at) => logRack(at, M, cloths));
  against('dresser', -2.02, (at) => dresser(at, M, cloths));
  // --- on its walls ---
  const [back, front, west] = (['back', 'front', 'west'] as const).map((side) => onWall(g, 'tavern', side));
  pictures.hang(back, 'tavern', 2.0, 1.68, 0.62, 0.52, true);
  pictures.hang(west, 'keeper', 3.3, 1.7, 0.48, 0.58, true);
  dartboard(west, M, cloths, 0.7, 1.7);
  const coats = new Node();
  coats.position.z = 0.03;
  front.add(coats);
  pegs(coats, M, cloths, 1.53, 1.72, [{ cloak: '#4a5a34' }, { hat: '#3a2a20' }, { cloak: '#6e2a24', long: 0.86 }, 'satchel']);
  for (const window of HOUSES.tavern.windows ?? []) {
    if (window.low >= TAVERN_LOFT.top) continue;
    curtains(onWall(g, 'tavern', window.side), M, cloths.of('#8a3024', true), window.x, window.low, window.high, 0.2);
  }
  for (const x of [-FRONT_WINDOWS, FRONT_WINDOWS]) curtains(front, M, cloths.of('#8a3024', true), x, WINDOW.low, WINDOW.high, 0.2);
  // --- the stair's cupboard, the larder by the herbs, the rug before the fire ---
  const under = new Node();
  under.position.set(TAVERN_LOFT.stair.x1 + 0.005, 0, 0.96);
  under.rotation.y = Math.PI / 2;
  g.add(under);
  stairDoor(under, M);
  larder(g, M, cloths, rail.x, rail.y, -0.75);
  rug(g, M, 0.6, -2.05, 1.9, 0.9, ['#5a1c18', '#c8a058', '#26344a'], 79);
  // --- a supper half eaten at the long table: two plates, a jug between them ---
  for (const [dx, dz] of [[0.27, -0.46], [0.27, 0.1]]) {
    const [x, z] = [table.x + dx, table.z + dz];
    turned(g, [[0, 0.004], [0.06, 0], [0.095, 0.012], [0.11, 0.018], [0.107, 0.021], [0.07, 0.009], [0, 0.009]], x, table.top, z, M.pewter, 22);
    const crust = add(g, shapes.sphere(0.034, 10, 7), cloths.of('#b07a3c'), x + 0.02, table.top + 0.024, z);
    crust.scale.y = 0.55;
    const cheese = add(g, shapes.cylinder(0.036, 0.036, 0.024, 10, 1, false, 0, 1.1), cloths.of('#d8a840'), x - 0.045, table.top + 0.021, z - 0.02);
    cheese.rotation.y = dx * 5;
    box(g, 0.011, 0.004, 0.15, x + 0.14 * Math.sign(-dx), table.top, z, M.pewter);
    TOP_THINGS.push({ x, z, room: 0.17 });
  }
}

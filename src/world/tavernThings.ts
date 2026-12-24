// What travellers leave about the Ember & Oak and what its keeper sets out for them: a bedside stand, pegs with a cloak
// and a hat, boots, a pack, a lute, a glass on the wall, a shelf of books, jugs of flowers, a desk, linen, keys. Each
// built in a frame of its own, its back at z 0 and facing +z, `g`'s y 0 its foot.
import { type LitMaterial, Mesh, Node, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { box, drum, heldCandle, type Mats } from './rooms';
import { bookPile, bookRow } from './tavernBooks';
import { type Cloths, wavy } from './tavernCloth';
import { glazed, jugOfFlowers, posy } from './tavernFlora';
import { fruitBowl } from './tavernFood';
import { paintsOf, stand } from './tavernSculpt';
import { cloak, hat, satchel } from './tavernWear';

/** A shape turned about the upright through its outline's points ([out, up], m), standing at (x, y, z). */
export function turned(g: Node, points: readonly (readonly [number, number])[], x: number, y: number, z: number, m: LitMaterial,
  sides = 24): Mesh {
  return put(g, shapes.lathe(points.map(([out, up]) => new Vec2(out, up)), sides), m, x, y, z);
}

function put(g: Node, geometry: ReturnType<typeof wavy>, m: LitMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geometry, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A ball squared off toward a box, `wide` by `high` by `long`. */
export function soft(g: Node, m: LitMaterial, wide: number, high: number, long: number, x: number, y: number, z: number, square = 0.38,
  tile = 0): Mesh {
  const geometry = shapes.sphere(0.5, 22, 12), { position: at, uv } = geometry.attributes;
  const squared = (v: number): number => Math.sign(v) * 0.5 * Math.pow(Math.abs(v) * 2, square);
  for (let k = 0; k < at.count; k++) {
    at.setXYZ(k, squared(at.getX(k)) * wide, squared(at.getY(k)) * high, squared(at.getZ(k)) * long);
    // (a weave runs over the top and on down its sides)
    if (tile) uv.setXY(k, (at.getX(k) + Math.sign(at.getX(k)) * (high / 2 - at.getY(k))) * tile, at.getZ(k) * tile);
  }
  geometry.computeVertexNormals();
  return put(g, geometry, m, x, y, z);
}

/** A bedside stand: a drawer, an open shelf, on it a candle, a book and a cup. */
export function bedside(g: Node, M: Mats, book: string): void {
  const w = 0.32, d = 0.3, h = 0.6;
  for (const sx of [-1, 1]) for (const z of [0.03, d - 0.03]) box(g, 0.035, h - 0.025, 0.035, sx * (w / 2 - 0.025), 0, z, M.oak);
  box(g, w + 0.03, 0.025, d + 0.02, 0, h - 0.025, d / 2, M.oak);
  box(g, w - 0.05, 0.13, d - 0.04, 0, h - 0.155, d / 2, M.panel);
  box(g, w - 0.1, 0.09, 0.012, 0, h - 0.137, d - 0.014, M.oak);
  put(g, shapes.sphere(0.013, 8, 6), M.brass, 0, h - 0.092, d - 0.002);
  box(g, w - 0.05, 0.02, d - 0.04, 0, 0.16, d / 2, M.panel);
  heldCandle(g, M, -0.07, h, 0.11, 0.11, undefined, 0.6);
  bookPile(g, M, 0.05, h, 0.2, [book], 19);
  bookPile(g, M, 0, 0.18, d / 2, ['#5a3420', '#2f3f5e'], 23);
}

export type Hung = { cloak: string; long?: number } | { hat: string } | 'satchel' | null;
/** A rail of pegs, its middle at (x, y), one thing on each. */
export function pegs(g: Node, M: Mats, cloths: Cloths, x: number, y: number, things: readonly Hung[], apart = 0.3): void {
  const long = things.length * apart;
  box(g, long, 0.09, 0.022, x, y - 0.045, 0.012, M.oak);
  things.forEach((thing, k) => {
    const at = x + (k - (things.length - 1) / 2) * apart;
    put(g, shapes.cylinder(0.01, 0.013, 0.1, 8).rotateX(Math.PI / 2 - 0.25), M.oak, at, y + 0.01, 0.065);
    put(g, shapes.sphere(0.017, 8, 6), M.oak, at, y + 0.023, 0.114);
    if (!thing) return;
    if (thing === 'satchel') satchel(g, M, at, y + 0.03);
    else if ('hat' in thing) hat(g, M, at, y, thing.hat);
    else cloak(g, M, cloths, thing.cloak, at, y + 0.03, thing.long ?? 1.0);
  });
}

/** A lute leaning back against the wall. */
export function lute(g: Node, M: Mats): void {
  const l = new Node();
  l.position.set(0, 0.02, 0.2);
  l.rotation.x = -0.2;
  g.add(l);
  const body = put(l, shapes.sphere(0.5, 22, 14, 0, Math.PI, 0, Math.PI), M.panel, 0, 0.22, 0);
  body.scale.set(0.32, 0.42, 0.26);
  body.rotation.y = Math.PI;
  const face = put(l, shapes.circle(0.5, 28), M.oak, 0, 0.22, 0.002);
  face.scale.set(0.32, 0.42, 1);
  put(l, shapes.torus(0.036, 0.006, 6, 20), M.timber, 0, 0.27, 0.005);
  put(l, shapes.circle(0.034, 18), M.dark, 0, 0.27, 0.004);
  box(l, 0.04, 0.42, 0.022, 0, 0.41, -0.006, M.timber);
  const head = box(l, 0.052, 0.12, 0.02, 0, 0.815, -0.034, M.panel);
  head.rotation.x = -0.6;
  box(l, 0.1, 0.012, 0.012, 0, 0.1, 0.008, M.timber);
  for (let k = 0; k < 5; k++) box(l, 0.0018, 0.72, 0.0018, (k - 2) * 0.007, 0.106, 0.012, M.brass);
}

/** A looking-glass in a turned frame, its middle at (x, y). */
export function glass(g: Node, M: Mats, x: number, y: number, r: number): void {
  const rim = put(g, shapes.torus(r, 0.022, 8, 32), M.oak, x, y, 0.022);
  rim.scale.y = 1.25;
  const face = put(g, shapes.circle(r, 32), M.pewter, x, y, 0.014);
  face.scale.y = 1.25;
  face.castShadow = false;
  put(g, shapes.sphere(0.022, 8, 6), M.brass, x, y + r * 1.25 + 0.02, 0.024);
}

/** A small glazed jar and its posy at (x, y, z). */
export function jar(g: Node, M: Mats, x: number, y: number, z: number, blooms: readonly string[], seed: number): void {
  const outline = [[0, 0], [0.038, 0], [0.042, 0.005], [0.057, 0.036], [0.059, 0.066], [0.046, 0.1], [0.037, 0.115], [0.044, 0.131], [0.047, 0.134], [0.042, 0.134], [0.032, 0.114], [0, 0.11]] as const;
  stand(g, glazed(outline, '#cfc4a6', '#5a7a5e', [[0.3, 0.33], [0.4, 0.62], [0.68, 0.71]], 28), paintsOf(M).glaze, x, y, z);
  posy(g, M, x, y + 0.125, z, blooms, 9, seed, 0.085);
}

/** A hung shelf on two brackets, its top at y: books, a small jar of flowers and a cup on it. */
export function shelf(g: Node, M: Mats, x: number, y: number, wide: number, seed: number): void {
  box(g, wide, 0.028, 0.2, x, y - 0.028, 0.1, M.oak);
  for (const s of [-1, 1]) {
    box(g, 0.03, 0.16, 0.026, x + s * (wide / 2 - 0.1), y - 0.188, 0.014, M.oak);
    const brace = box(g, 0.026, 0.19, 0.022, x + s * (wide / 2 - 0.1), y - 0.19, 0.075, M.oak);
    brace.rotation.x = 0.72;
  }
  bookRow(g, M, x - wide / 2 + 0.04, x + wide * 0.12, y, 0.1, seed);
  jar(g, M, x + wide / 2 - 0.1, y, 0.1, ['#b48ac0', '#e8dcc0', '#c86a7a'], seed);
}

/** A chest of three drawers with a runner on it, a jar, a brush and a box. */
export function drawers(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.88, d = 0.42, h = 0.82;
  box(g, w, h - 0.1, d, 0, 0.07, d / 2, M.panel);
  box(g, w + 0.06, 0.035, d + 0.03, 0, h - 0.035, d / 2 + 0.005, M.oak);
  box(g, w + 0.03, 0.05, d + 0.015, 0, 0.055, d / 2, M.timber);
  for (const s of [-1, 1]) drum(g, 0.03, 0.022, 0.06, s * (w / 2 - 0.06), 0, d - 0.05, M.timber, 10);
  for (let k = 0; k < 3; k++) {
    const y = 0.13 + k * 0.215;
    box(g, w - 0.08, 0.19, 0.022, 0, y, d + 0.006, M.oak);
    for (const s of [-1, 1]) {
      put(g, shapes.torus(0.024, 0.005, 5, 14, Math.PI).rotateZ(Math.PI), M.brass, s * 0.24, y + 0.105, d + 0.024);
      put(g, shapes.sphere(0.009, 7, 5), M.brass, s * 0.24, y + 0.108, d + 0.02);
    }
  }
  box(g, w * 0.62, 0.004, d + 0.036, 0, h, d / 2 + 0.005, cloths.of('#d9ccb0'));
  jar(g, M, -0.26, h + 0.004, 0.17, ['#c8482e', '#e8a040', '#e8dcc0'], 57);
  box(g, 0.2, 0.09, 0.13, 0.2, h + 0.004, 0.17, M.timber);
  box(g, 0.21, 0.018, 0.14, 0.2, h + 0.094, 0.17, M.oak);
  box(g, 0.024, 0.03, 0.008, 0.2, h + 0.076, 0.239, M.brass);
}

/** A small writing desk: a drawer, a letter begun, an inkwell and its quill, a candle. */
export function desk(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.86, d = 0.44, h = 0.75;
  for (const sx of [-1, 1]) for (const z of [0.04, d - 0.04]) box(g, 0.05, h - 0.03, 0.05, sx * (w / 2 - 0.04), 0, z, M.oak);
  box(g, w + 0.03, 0.03, d + 0.02, 0, h - 0.03, d / 2, M.oak);
  box(g, w - 0.08, 0.12, d - 0.06, 0, h - 0.15, d / 2, M.panel);
  put(g, shapes.sphere(0.014, 8, 6), M.brass, 0, h - 0.09, d - 0.022);
  box(g, w - 0.1, 0.022, 0.022, 0, 0.14, 0.05, M.oak);
  for (const [x, z, turn] of [[-0.02, 0.27, 0.08], [0.04, 0.25, -0.2]]) {
    const page = box(g, 0.17, 0.002, 0.23, x, h + (turn > 0 ? 0.002 : 0), z, M.paper);
    page.rotation.y = turn;
  }
  for (let k = 0; k < 6; k++) box(g, 0.1 - (k % 3) * 0.014, 0.0008, 0.0035, -0.03, h + 0.0042, 0.19 + k * 0.021, M.dark);
  turned(g, [[0, 0], [0.026, 0], [0.028, 0.022], [0.012, 0.036], [0.014, 0.042], [0.008, 0.04], [0, 0.03]], 0.2, h, 0.17, M.iron, 14);
  const quill = put(g, wavy(0.022, 0.2, 0.002).translate(0, 0.2, 0), cloths.of('#e8e0d0'), 0.2, h + 0.03, 0.17);
  quill.rotation.set(0.15, 0.6, -0.35);
  heldCandle(g, M, -0.3, h, 0.14, 0.15, undefined, 2.2);
  bookPile(g, M, 0.32, h, 0.27, ['#5a3420', '#2e4a3a', '#6a2a1e'], 41);
}

/** A low chest of linen: folded sheets and blankets stacked on it. */
export function linenChest(g: Node, M: Mats, cloths: Cloths, wools: readonly string[]): void {
  const w = 0.82, d = 0.3, h = 0.52;
  box(g, w, h - 0.03, d, 0, 0.02, d / 2, M.panel);
  box(g, w + 0.04, 0.03, d + 0.02, 0, h - 0.03, d / 2, M.oak);
  for (const x of [-w / 2 + 0.04, 0, w / 2 - 0.04]) box(g, 0.05, h - 0.03, 0.02, x, 0.02, d, M.oak);
  for (const s of [-1, 1]) put(g, shapes.sphere(0.014, 8, 6), M.brass, s * 0.05, h * 0.6, d + 0.014);
  ['#e0d6bc', '#d2c6a8', '#e4dcc6'].forEach((linen, k) => soft(g, cloths.of(linen), 0.34, 0.06, 0.24, -0.2, h + 0.028 + k * 0.05, d / 2, 0.28));
  wools.forEach((wool, k) => soft(g, cloths.of(wool, true), 0.35 - k * 0.012, 0.085, 0.25, 0.19, h + 0.04 + k * 0.074, d / 2, 0.28, 5));
}

/** A board of the rooms' keys, each on its hook under its number's studs, one of them out. */
export function keyBoard(g: Node, M: Mats, x: number, y: number): void {
  box(g, 0.62, 0.3, 0.022, x, y - 0.15, 0.012, M.panel);
  for (const s of [-1, 1]) box(g, 0.66, 0.026, 0.034, x, y + s * 0.15 - 0.013, 0.018, M.oak);
  for (let k = 0; k < 5; k++) {
    const at = x + (k - 2) * 0.115;
    for (let n = 0; n <= k; n++) put(g, shapes.sphere(0.006, 6, 5), M.brass, at + (n - k / 2) * 0.016, y + 0.105, 0.025);
    put(g, shapes.cylinder(0.004, 0.004, 0.035, 6).rotateX(Math.PI / 2), M.iron, at, y + 0.07, 0.04);
    if (k === 3) continue;
    put(g, shapes.torus(0.018, 0.0045, 5, 14), M.brass, at, y + 0.048, 0.045);
    box(g, 0.008, 0.11, 0.008, at, y - 0.08, 0.045, M.brass);
    for (const drop of [-0.078, -0.056]) box(g, 0.026, 0.01, 0.006, at + 0.014, y + drop, 0.045, M.brass);
  }
}

/** A narrow table against the wall, a jug of flowers, a candle and a bowl on it. */
export function sideTable(g: Node, M: Mats, cloths: Cloths): void {
  const w = 0.7, d = 0.27, h = 0.76;
  for (const s of [-1, 1]) {
    turned(g, [[0, 0], [0.028, 0], [0.03, 0.05], [0.018, 0.09], [0.03, 0.3], [0.018, 0.42], [0.026, 0.6], [0.026, h - 0.03]], s * (w / 2 - 0.07), 0, d - 0.05, M.oak, 12);
    box(g, 0.04, h - 0.03, 0.03, s * (w / 2 - 0.07), 0, 0.02, M.oak);
  }
  box(g, w, 0.03, d, 0, h - 0.03, d / 2, M.oak);
  box(g, w - 0.08, 0.09, d - 0.05, 0, h - 0.12, d / 2, M.panel);
  box(g, 0.3, 0.003, d + 0.012, 0, h, d / 2, cloths.of('#8a2f22', true));
  jugOfFlowers(g, M, 0, h + 0.003, d / 2, 0.92, ['#e6dfd0', '#a83a4e', '#e0a03c', '#7f6cb4', '#d8cfe4'], 14, 61);
  heldCandle(g, M, -0.25, h, d / 2, 0.15, undefined, 1.2);
  fruitBowl(g, M, 0.235, h, d / 2, 0.098);
}


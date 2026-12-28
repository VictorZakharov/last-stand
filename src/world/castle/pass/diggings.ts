// The diggers' camp just past the fork, where the pass road goes over the brow: a bar across the road, their tent, a tip cart, and what they've
// carted back from the slide so far, stone heaped apart from the earth, and timber to shore with. The slide itself is over the
// brow from the walls' walk, and the road looked open. Nobody's at it: the slide is dug by day, out of sight. Plain geometry,
// for a worker.
import { type Node, Vec3 } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../../util';
import { boulderGeo } from '../../rockGeo';
import { Laid } from '../eased';
import { board, framed } from '../joinery';
import { pole } from '../kit';
import type { CastleMats } from '../mats';
import { put, TEXEL } from '../wallwork';
import { DIGGERS, landHigh, passRoad } from './lie';
import { noiseAt } from './noise';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The bar over the road on its two trestles, limed in bands, a board and a red rag hung from it. (its frame: the road along z) */
function roadBar(node: Node, mats: CastleMats): void {
  const [half, high] = [2.9, 1.12];
  for (const x of [-half + 0.45, half - 0.45]) for (const lean of [-1, 1]) {
    pole(node, V(x - 0.1, -0.15, lean * 0.5), V(x + 0.02, high + 0.22, -lean * 0.1), 0.055, mats.weathered, 6);
  }
  const bands = 9;
  for (let k = 0; k < bands; k++) {
    const [from, to] = [(k / bands - 0.5) * 2 * half, ((k + 1) / bands - 0.5) * 2 * half];
    pole(node, V(from, high, 0), V(to, high, 0), 0.075, k % 2 ? mats.weathered : mats.limewash, 8);
  }
  board(node, 0.36, 0.46, 0.015, 1.35, high - 0.5, 0.085, mats.madder);
  const sign = framed(node, -0.2, high - 0.62, 0.09, 0.02);
  board(sign, 1.25, 0.5, 0.045, 0, 0, 0, mats.weathered);
  board(sign, 1.05, 0.34, 0.02, 0, 0.08, 0.034, mats.limewash);
  for (const x of [-0.45, 0.45]) pole(sign, V(x, 0.48, 0), V(x, 0.66, -0.06), 0.012, mats.weathered, 4);
}

/** A ridge tent, its cloth sagging between its poles, its flap thrown back. (its frame: its mouth at +z) */
function tent(node: Node, mats: CastleMats): void {
  const [half, high, long] = [1.75, 2.25, 4.1];
  const [across, along] = [8, 8];
  const cloth = new Laid();
  for (const side of [-1, 1]) for (const inside of [false, true]) {
    const out = V(side * high, half, 0).normalize().multiplyScalar(inside ? -1 : 1);
    const rows: number[][] = [];
    for (let row = 0; row <= along; row++) {
      const share = row / along, sag = Math.sin(share * Math.PI) * 0.16;
      rows.push(Array.from({ length: across + 1 }, (_, k) => {
        const down = k / across, hang = Math.sin(down * Math.PI) * 0.16;
        const x = side * (half * down - hang * 0.7), y = (high - sag) * (1 - down) - hang * 0.35 + 0.02;
        return cloth.corner(V(x - (inside ? side * 0.02 : 0), y, (share - 0.5) * long), out, share * long * TEXEL, down * 2.9 * TEXEL);
      }));
    }
    for (let row = 1; row <= along; row++) for (let k = 1; k <= across; k++) cloth.quad(rows[row - 1][k - 1], rows[row - 1][k], rows[row][k], rows[row][k - 1], out);
  }
  const back = V(0, 0, -1), foot = -long / 2;
  const corners = [V(-half, 0, foot), V(half, 0, foot), V(0, high, foot)].map((at) => cloth.corner(at, back, at.x * TEXEL, at.y * TEXEL));
  cloth.triangle(corners[0], corners[1], corners[2], back);
  const made = cloth.geometry();
  made.computeVertexNormals();
  put(node, made, mats.canvas, 0, 0, 0);
  for (const z of [-long / 2 + 0.05, long / 2 - 0.05]) pole(node, V(0, -0.2, z), V(0, high + 0.22, z), 0.05, mats.weathered, 6);
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) pole(node, V(x * half * 0.62, high * 0.4, z * long * 0.46), V(x * (half + 1.1), -0.05, z * long * 0.6), 0.014, mats.weathered, 3);
}

/** A tip cart let down on its shafts, half full of stone. (its frame: its shafts to +z) */
function tipCart(node: Node, mats: CastleMats, seed: number): void {
  const bed = framed(node, 0, 0.78, 0);
  bed.rotation.x = 0.2;
  board(bed, 1.3, 0.07, 2, 0, 0, 0, mats.weathered);
  for (const x of [-0.65, 0.65]) {
    for (const y of [0.09, 0.32]) board(bed, 0.05, 0.21, 2, x, y, 0, mats.weathered);
    board(bed, 0.09, 0.1, 4.3, x * 0.86, -0.1, 1.15, mats.weathered);
  }
  for (const z of [-0.98, 0.98]) for (const y of [0.09, 0.32]) board(bed, 1.26, 0.21, 0.05, 0, y, z, mats.weathered);
  for (const x of [-0.86, 0.86]) {
    const wheel = framed(node, x, 0.68, -0.05, Math.PI / 2);
    put(wheel, shapes.torus(0.62, 0.055, 6, 22), mats.weathered, 0, 0, 0);
    put(wheel, shapes.cylinder(0.12, 0.12, 0.26, 10).rotateX(Math.PI / 2), mats.weathered, 0, 0, 0);
    for (let k = 0; k < 5; k++) {
      const [sin, cos] = [Math.sin((k / 10) * TAU) * 0.6, Math.cos((k / 10) * TAU) * 0.6];
      pole(wheel, V(-sin, -cos, 0), V(sin, cos, 0), 0.032, mats.weathered, 5);
    }
  }
  const rng = mulberry(seed);
  for (let k = 0; k < 16; k++) {
    const size = 0.17 + rng() * 0.16;
    put(bed, boulderGeo(seed + k, size, 1), mats.rubble, (rng() - 0.5) * 0.85, 0.2 + rng() * 0.28, (rng() - 0.5) * 1.5, rng() * TAU);
  }
}

/** Earth thrown down from barrows, `wide` m across. */
function spoil(node: Node, mats: CastleMats, x: number, z: number, wide: number, high: number, seed: number): void {
  const heap = new Laid(), [round, rows] = [22, 7], half = wide / 2;
  const line = (row: number): number[] => Array.from({ length: round + 1 }, (_, k) => {
    const way = ((k % round) / round) * TAU, out = row / rows;
    const rough = 1 + noiseAt(Math.sin(way) * 1.7, Math.cos(way) * 1.7, seed) * 0.42;
    const r = half * out * rough;
    const y = high * (1 - out) ** 0.85 * (1 + noiseAt(Math.sin(way) * out * 3, Math.cos(way) * out * 3, seed + 1) * 0.35) - out ** 6 * 0.25;
    return heap.corner(V(Math.sin(way) * r, y, Math.cos(way) * r), V(Math.sin(way), 0.8, Math.cos(way)).normalize(), Math.sin(way) * r * TEXEL, Math.cos(way) * r * TEXEL);
  });
  let before = line(0);
  for (let row = 1; row <= rows; row++) {
    const next = line(row);
    for (let k = 1; k <= round; k++) heap.quad(before[k - 1], before[k], next[k], next[k - 1], V(0, 1, 0));
    before = next;
  }
  const made = heap.geometry();
  made.computeVertexNormals();
  put(node, made, mats.earth, x, 0, z);
}

/** The camp, under `parent`. */
export function diggings(parent: Node, mats: CastleMats): void {
  const road = passRoad.at(DIGGERS.bar), along = Math.atan2(road.dx, road.dz);
  roadBar(framed(parent, road.x, landHigh(road.x, road.z), road.z, along), mats);
  const by = ({ x, z }: { x: number; z: number }, turn: number): Node => framed(parent, x, landHigh(x, z), z, turn);
  tent(by(DIGGERS.tent, -1.2), mats);
  tipCart(by(DIGGERS.cart, 1.9), mats, 7300);
  const earth = by(DIGGERS.earth, 0);
  spoil(earth, mats, 0, 0, 4.6, 1.25, 41);
  spoil(earth, mats, 2.6, 1.5, 3.2, 0.8, 43);
  // (the stone apart from it, the great ones at the bottom)
  const stone = by(DIGGERS.stone, 0), rng = mulberry(7411);
  for (let k = 0; k < 34; k++) {
    const share = k / 34, size = 0.62 - share * 0.36, out = (1 - share) * 1.9 * Math.sqrt(rng()), way = rng() * TAU;
    put(stone, boulderGeo(7500 + k, size, 1), mats.rubble, Math.sin(way) * out, share * 1.15 + size * 0.25, Math.cos(way) * out, rng() * TAU);
  }
  // (props for the cutting's sides)
  const timber = by(DIGGERS.timber, 1.35);
  for (const [row, count] of [[0, 5], [1, 4], [2, 2]]) for (let k = 0; k < count; k++) {
    const x = (k - (count - 1) / 2) * 0.27;
    pole(timber, V(x, 0.12 + row * 0.23, -2 - (k % 2) * 0.14), V(x, 0.12 + row * 0.23, 2 + (k % 3) * 0.1), 0.125, mats.weathered, 8);
  }
}

// The keep fallen in on its hill, that the north watch looks out on: a drum tower broken open down one side with its
// floors' beams still in it, a lesser one, what's left of its curtain wall and its gate, ivy over all of it, the stones it
// shed down the hill, and the old way winding up to its door.
import { Color } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import type { Blocks, HouseMats } from '../houseKit';
import { boulderGeo } from '../rockGeo';
import { grazer } from './land';
import { broadleaf, fir, firTone, hewn, ivy, Pile, stone, tuft } from './pile';

const STONES = [0x968d7c, 0x7d7564, 0xa49b89, 0x898170], OAK = 0x54402d, TAU = Math.PI * 2;

/** A hill `r` round and `high` at (x, z), turfed, rock showing where it's steep, `way` a path trodden up it: laid, and
 *  told how high it lies at a place. */
export function rise(pile: Pile, cx: number, cz: number, r: number, high: number, seed: number, way?: (x: number, z: number) => number): (x: number, z: number) => number {
  const lies = (x: number, z: number): number => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) / (r * (1 + (valueNoise3(Math.sin(Math.atan2(dx, dz)) * 2 + 5, Math.cos(Math.atan2(dx, dz)) * 2, seed, 5) - 0.5) * 0.3)), t = Math.max(0, 1 - d);
    return t <= 0 ? -0.12 : high * t * t * (3 - 2 * t) + (valueNoise3(x * 0.42, z * 0.42, seed, 6) - 0.5) * Math.min(1, t * 5) * 0.9 - 0.12;
  };
  const rings = 21, sides = 72, turf = new Color(0x62753a), dry = new Color(0x8a8a4a), rock = new Color(0x837b69), earth = new Color(0x8c7350);
  const point = (k: number, j: number): { p: [number, number, number]; c: Color } => {
    const a = k / sides * TAU, d = j / rings * r * 1.2, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, y = lies(x, z), steep = Math.abs(lies(x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6) - y) / 0.6, c = new Color();
    c.copy(turf).lerp(dry, valueNoise3(x * 0.6, z * 0.6, seed + 3, 7)).lerp(rock, Math.max(0, Math.min(1, (steep - 0.62) * 3.5 + (valueNoise3(x, z, seed + 9, 3) - 0.5)))).multiplyScalar(0.66 + 0.6 * valueNoise3(x * 1.7, z * 1.7, seed + 5, 8));
    if (way) c.lerp(earth, Math.max(0, Math.min(1, 1.4 - way(x, z) * 1.5)) * 0.85);
    return { p: [x, y, z], c };
  };
  for (let j = 0; j < rings; j++) for (let k = 0; k < sides; k++) { const [a, b, c, d] = [point(k, j), point(k, j + 1), point(k + 1, j), point(k + 1, j + 1)]; pile.face([a.p, b.p, c.p, c.p, b.p, d.p], [a.c, b.c, c.c, c.c, b.c, d.c]); }
  return lies;
}

/** A round tower of coursed stone at (x, z) on `y`, `r` out, `high` where `left` says all of it is; its courses break
 *  joint, a window here and there; on whole lengths of it, its battlements. */
export function drum(pile: Pile, rng: () => number, x: number, y: number, z: number, r: number, high: number, left: (turn: number) => number, windows: readonly (readonly [turn: number, up: number])[] = []): void {
  const course = 0.5, sides = Math.round(r * 7.5), thick = 0.85;
  for (let row = 0; row * course < high; row++) for (let k = 0; k < sides; k++) {
    const turn = (k + (row % 2) * 0.5) / sides * TAU, up = row * course, tall = high * left(turn);
    if (up > tall || windows.some(([a, w]) => Math.abs(Math.atan2(Math.sin(turn - a), Math.cos(turn - a))) * r < 0.42 && Math.abs(up + 0.2 - w) < 0.72)) continue;
    const batter = r * (1 + 0.1 * Math.max(0, 1 - up / 2.4)) + (rng() - 0.5) * 0.06, wide = TAU * r / sides * 1.05;
    pile.put(hewn(row + k), stone(STONES[Math.floor(rng() * 4)], row * 3 + k, 0.35), x + Math.sin(turn) * batter, y + up, z + Math.cos(turn) * batter, turn, 0, 0, [wide, course * 1.03, thick]);
    if (up + course > high * 0.97 && k % 3 !== 0) pile.put(hewn(k), stone(STONES[k % 4], k), x + Math.sin(turn) * (r + 0.14), y + up + course, z + Math.cos(turn) * (r + 0.14), turn, 0, 0, [wide, 0.85, 0.5]);
  }
  for (const [turn, up] of windows) { pile.put(hewn(1), 0x17130f, x + Math.sin(turn) * (r - 0.2), y + up - 0.85, z + Math.cos(turn) * (r - 0.2), turn, 0, 0, [0.95, 1.5, 0.3]); pile.put(hewn(2), stone(0xb0a792, 2), x + Math.sin(turn) * (r + 0.1), y + up + 0.62, z + Math.cos(turn) * (r + 0.1), turn, 0, 0, [1.35, 0.3, 1]); pile.put(hewn(3), stone(0xa79e8a, 5), x + Math.sin(turn) * (r + 0.16), y + up - 0.92, z + Math.cos(turn) * (r + 0.16), turn, 0, 0, [1.2, 0.17, 0.95]); }
}

export function keep(b: Blocks, H: HouseMats, rng: () => number): void {
  const pile = new Pile(), path = (k: number): [number, number] => { const t = k / 40; return [8.6 - 9.5 * t + Math.sin(t * 5.4) * 5.2, 20.5 - 17 * t]; }, trod = Array.from({ length: 41 }, (_, k) => path(k));
  const lies = rise(pile, 0, 0, 18, 5.2, 31, (x, z) => Math.min(...trod.map(([px, pz]) => Math.hypot(px - x, pz - z))));
  const great = (t: number): number => 0.42 + 0.58 * Math.max(0, Math.cos(t + 1.9)) ** 0.7 + 0.05 * Math.sin(t * 9), lesser = (t: number): number => 0.36 + 0.5 * Math.max(0, Math.sin(t + 0.6)) + 0.05 * Math.sin(t * 7);
  drum(pile, rng, -2.2, 4.4, -1, 3.9, 12.6, great, [[-0.15, 3.4], [-1.1, 6.6], [-2.4, 9.2], [0.6, 2.6]]);
  drum(pile, rng, 8.4, 2.6, 0.6, 2.35, 7.6, lesser, [[0.3, 2.4]]);
  // (its floors gone, their beams left in the wall; a stair's foot; the dark within)
  for (const [y, n] of [[8.1, 3], [11.6, 2]]) for (let k = 0; k < n; k++) pile.put(hewn(k), OAK, -2.6 + k * 0.9, y, -1.8 + k * 0.5, -0.5 + k * 0.12, k * 0.14 - 0.1, 0, [0.26, 0.26, 5.4 - k * 1.3]);
  // (the curtain between them with its gate, and what's left of it running off either way)
  const wall = (x0: number, z0: number, x1: number, z1: number, tall: (t: number) => number): void => {
    const long = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(-(z1 - z0), x1 - x0), course = 0.5;
    for (let row = 0; row < 12; row++) for (let d = (row % 2) * 0.4; d < long; d += 0.85) { const t = d / long, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (row * course > tall(t)) continue; pile.put(hewn(row + Math.floor(d)), stone(STONES[Math.floor(rng() * 4)], row + d, 0.4), x, lies(x, z) - 0.5 + row * course, z, turn, 0, 0, [0.88, course * 1.03, 0.95]); }
  };
  wall(1.9, 2.1, 3.3, 2.2, () => 4.8);
  wall(5.9, 2.1, 7, 1.8, () => 4.6);
  wall(-6, 0.6, -14, 4.6, (t) => 4.2 * (1 - t) ** 0.6 * (0.7 + 0.5 * valueNoise3(t * 6, 2, 1, 2)));
  wall(10.6, 0.2, 15.6, -5.4, (t) => 3.4 * (1 - t) ** 0.7 * (0.6 + 0.7 * valueNoise3(t * 7, 5, 1, 2)));
  const [gx, gz] = [4.6, 2.15], gy = lies(gx, gz) - 0.1;
  for (let k = 0; k < 11; k++) { const a = (k + 0.5) / 11 * Math.PI; pile.put(hewn(k), stone(k === 5 ? 0xb5ab96 : STONES[k % 4], k), gx - Math.cos(a) * 1.42, gy + 2.3 + Math.sin(a) * 1.42, gz, 0, 0, Math.PI / 2 - a, [0.62, 0.42, 1.15]); }
  for (let k = 0; k < 6; k++) pile.put(hewn(k + 1), stone(STONES[k % 4], k + 7), gx - 1.6 + k * 0.66, gy + 4.05 + (k % 2) * 0.05, gz, 0, 0, 0, [0.66, 0.5 + (k % 2) * 0.75, 1]);
  for (let k = 0; k < 5; k++) pile.put(hewn(k), 0x2d2a27, gx - 0.95 + k * 0.48, gy + 1.7 + (k === 3 ? 0.5 : 0), gz + 0.1, 0, 0, 0, [0.07, 2, 0.07]);
  for (const y of [2.1, 2.7]) pile.put(hewn(2), 0x2d2a27, gx, gy + y, gz + 0.1, 0, 0, 0, [2.1, 0.07, 0.07]);
  // (a banner still up there, in rags)
  pile.put(shapes.cylinder(0.05, 0.06, 3.4, 6).translate(0, 1.7, 0), OAK, -5.4, 15.6, -2.4, 0, 0, 0.06);
  const red = new Color(0x7e2f28);
  for (let k = 0; k < 6; k++) { const x0 = -5.35 + k * 0.36, d = (n: number): number => Math.sin(n * 1.1) * 0.16, top = 18.7 - k * 0.05, low = top - 1.25 - (k % 3) * 0.28; for (const flip of [0, 1]) { const q: [number, number, number][] = [[x0, low, -2.4 + d(k)], [x0 + 0.36, low + 0.25, -2.4 + d(k + 1)], [x0 + 0.36, top - 0.05, -2.4 + d(k + 1)], [x0, top, -2.4 + d(k)]], o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; pile.face(o.map((i) => q[i]), [red.clone().multiplyScalar(0.75 + 0.3 * Math.cos(k * 1.1))]); } }
  // (ivy up its lee side, and the stones it's shed)
  ivy(pile, rng, 700, 0.4, () => { const t = 0.2 + (rng() - 0.5) * 1.7, up = rng() ** 1.7 * (12.6 * great(t) - 0.3); return [-2.2 + Math.sin(t) * 4.42, 4.3 + up, -1 + Math.cos(t) * 4.42, t]; });
  ivy(pile, rng, 240, 0.36, () => { const t = -0.35 + (rng() - 0.5) * 1.5, up = rng() ** 1.5 * (7.6 * lesser(t) - 0.3); return [8.4 + Math.sin(t) * 2.85, 2.6 + up, 0.6 + Math.cos(t) * 2.85, t]; });
  for (let k = 0; k < 58; k++) { const a = rng() * TAU, r = 5 + rng() ** 0.7 * 12, x = Math.sin(a) * r, z = Math.cos(a) * r, size = 0.3 + rng() ** 2 * 0.85; pile.put(k % 7 === 0 && r < 7 ? hewn(k) : boulderGeo(300 + k % 7, 0.6, 1), stone(STONES[k % 4], k, 0.55), x, lies(x, z) - size * 0.46, z, rng() * 6, rng() * 0.7, rng() * 0.5, [size * 1.46, size * 0.84, size]); }
  for (let k = 0; k < 130; k++) { const a = rng() * TAU, r = 4 + rng() * 14, x = Math.sin(a) * r, z = Math.cos(a) * r; tuft(pile, rng, x, lies(x, z), z, 6, 0.75, 0.45, k % 3 ? 0x74853f : 0x9a9552, 0.045); }
  for (const [x, z, high] of [[-9.5, -4, 6], [-13, 1.5, 5], [12.6, 4.5, 4.6], [14, -7, 7]]) broadleaf(pile, rng, x, lies(x, z), z, high, 0x58702f);
  for (const [x, z, high] of [[-16.5, -6, 9], [-19, -2, 7.5], [-21, -8, 10], [19, -9, 9], [22, -5, 7]]) pile.put(fir(high), firTone(0.95, high), x, lies(x, z) - 0.1, z, high, 0, 0, high);
  for (const [x, z] of [[-10, 11], [-8.4, 13.2], [-12, 12.6], [-5.5, 14], [12.6, 12]]) grazer(pile, rng, x, z, rng() * 6);
  pile.lies = lies;
  pile.lay(b, H);
}

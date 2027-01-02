// The keep fallen in on its hill, that the north watch looks out on: a drum tower broken open down one side with its
// floors' beams still in it, a lesser one, what's left of its curtain wall and its gate, ivy over all of it, the stones it
// shed down the hill, and the old way winding up to its door.
import { Color, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { valueNoise3 } from '../../core/patterns';
import type { Blocks, HouseMats } from '../houseKit';
import { boulderGeo } from '../rockGeo';
import { grazer } from './land';
import { broadleaf, crown, fir, firTone, hewn, ivy, leafTone, Pile, stone, tuft } from './pile';

const STONES = [0x968d7c, 0x7d7564, 0xa49b89, 0x898170], OAK = 0x54402d, TAU = Math.PI * 2;

/** A hill `r` round and `high` at (x, z), turfed, rock showing where it's steep, `way` a path trodden up it: laid, and
 *  told how high it lies at a place. */
export function rise(pile: Pile, cx: number, cz: number, r: number, high: number, seed: number, way?: (x: number, z: number) => number): (x: number, z: number) => number {
  // Broad shoulders and two shallow folds lead down to the meadow. Fade
  // relief out at the foot and the foundations, where the walls must sit.
  const lies = (x: number, z: number): number => {
    const dx = (x - cx) / r, dz = (z - cz) / r;
    const distance = Math.hypot(dx, dz);
    const folds = (valueNoise3(dx * 2.2 + 5, dz * 2.2, seed, 5) - 0.5) * 0.36;
    const side = 0.08 * dx - 0.04 * dz + folds;
    const t = Math.max(0, 1 - distance / (1 + side));
    const ground = t * t * (3 - 2 * t);
    const ledge = valueNoise3(x * 0.21 + z * 0.09, z * 0.36, seed, 6) - 0.5;
    return high * ground + ledge * ground * (1 - ground) * 2.1 - 0.12;
  };
  const rings = 21, sides = 72;
  const turf = new Color(0x637a39), dry = new Color(0x9a914f), rock = new Color(0x837b69);
  const earth = new Color(0x947654), low = new Color(0x4d642e);
  const shade = (x: number) => Math.max(0, Math.min(1, x));
  // Share samples across triangles. Flat shading on the old polar grid
  // lit each wedge separately and produced spokes from every viewpoint.
  const ring = (j: number) => Array.from({ length: sides }, (_, k) => {
    const a = k / sides * TAU, d = j / rings * r * 1.28;
    const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, y = lies(x, z);
    const nx = lies(x - 0.42, z) - lies(x + 0.42, z), nz = lies(x, z - 0.42) - lies(x, z + 0.42);
    const normal = new Vec3(nx, 0.84, nz).normalize();
    const grass = valueNoise3(x * 0.37, z * 0.37, seed + 3, 7);
    const fleck = valueNoise3(x * 1.7, z * 1.7, seed + 5, 8);
    const c = turf.clone().lerp(dry, shade(grass * 1.42 - 0.48)).lerp(low, shade(0.49 - y / high));
    c.lerp(rock, shade((0.9 - normal.y) * 6 + fleck - 0.53)).multiplyScalar(0.78 + 0.39 * fleck);
    if (way) c.lerp(earth, shade(1.52 - way(x, z) * 1.22) * 0.94);
    return { x, y, z, normal, c };
  });
  let inner = ring(0);
  for (let j = 1; j <= rings; j++) {
    const outer = ring(j);
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      if (j > 1) pile.turf(inner[k], outer[k], inner[next]);
      pile.turf(inner[next], outer[k], outer[next]);
    }
    inner = outer;
  }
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
  const pile = new Pile(), gx = 4.6, gz = 2.15;
  // From the meadow around the shoulder to the arch, leaving the
  // approach open between outcrops all the way to the portcullis.
  const trod = Array.from({ length: 49 }, (_, k) => {
    const t = k / 48;
    return [gx + 4 * t - 5.7 * Math.sin(t * Math.PI) ** 2 + 1.8 * Math.sin(t * TAU),
      gz + t * (20.5 - gz)];
  });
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
  const gy = lies(gx, gz) - 0.1;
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
  // Low outcrops break the slope in groups, with scrub on the lee
  // side and shorter grass between. Keep the old approach readable.
  const verge = mulberry(2431);
  const nearRoad = (x: number, z: number) => trod.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 2.25);
  for (const [cx, cz, spread] of [[-12, 6, 3.4], [-3, 12, 2.7], [7, 7, 2.1], [12.1, 8, 2.5], [-6, -10, 3.2]]) {
    for (let k = 0; k < 8; k++) {
      const x = cx + (verge() - 0.5) * spread * 1.8, z = cz + (verge() - 0.5) * spread;
      if (nearRoad(x, z)) continue;
      const size = 0.28 + verge() ** 2 * 0.92;
      pile.put(boulderGeo(300 + k % 7, 0.6, 1), stone(STONES[k % 4], k, 0.71),
        x, lies(x, z) - size * 0.19, z, -0.38 + verge() * 0.4, 0.27, 0.1, [size * 1.42, size * 0.61, size]);
      if (k % 3 === 1) {
        const bx = x + 0.44, bz = z + 0.58;
        pile.put(crown(k), leafTone(k === 1 ? 0x54692c : 0x425925, 1), bx, lies(bx, bz) + 0.24,
          bz, k, 0, 0, [1.48, 1.04, 1.1]);
      }
    }
  }
  // Broken ledges running across the front face. Leaves catch in the
  // cracks below them rather than spreading evenly over the road.
  for (const [cx, cz, height] of [[-6, 7.7, 1.42], [-3.2, 5.8, 1.04], [3.4, 9.8, 0.94], [-8.8, 11, 0.7]]) {
    for (let k = 0; k < 5; k++) {
      const x = cx + k * 0.76 - 1.5, z = cz + k * 0.26 + verge() * 0.52;
      if (nearRoad(x, z)) continue;
      const size = (1 - Math.abs(k - 2) * 0.27) * height * (0.9 + verge() * 0.48);
      pile.put(boulderGeo(300 + k, 0.6, 1), stone(STONES[k % 4], k, 0.61),
        x, lies(x, z) - size * 0.09, z, -0.35, 0.18, 0.07, [size * 1.65, size * 0.89, size]);
      const under = z + size * 0.64;
      if (!nearRoad(x, under)) {
        pile.put(crown(k), leafTone(k % 2 ? 0x637535 : 0x405125, 1), x, lies(x, under) + 0.08,
          under, k, 0, 0, [size, size * 0.78, size * 0.88]);
      }
    }
  }
  // Seed the facing slope more thickly than the back, in the same
  // static mesh. Break up the lip against the bottom of the wall.
  for (let k = 0; k < 540; k++) {
    const x = verge() * 21 - 10.5, z = verge() * 10.5 + 3.3;
    if (nearRoad(x, z)) continue;
    tuft(pile, verge, x, lies(x, z) - 0.09, z, 4, 0.34 + 0.34 * verge(), 0.23,
      k % 3 ? 0x526832 : 0x7c833d, 0.075);
  }
  for (let k = 0; k < 206; k++) {
    const a = verge() * TAU, r = 5 + verge() * 13.5, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (nearRoad(x, z)) continue;
    tuft(pile, verge, x, Math.max(-0.07, lies(x, z) - 0.075), z, 5, 0.31 + verge() * 0.35,
      0.26, k % 3 ? 0x71813b : 0x999252, 0.056);
  }
  for (const [x, z, high] of [[-9.5, -4, 6], [-13, 1.5, 5], [12.6, 4.5, 4.6], [14, -7, 7]]) broadleaf(pile, rng, x, lies(x, z), z, high, 0x58702f);
  for (const [x, z, high] of [[-16.5, -6, 9], [-19, -2, 7.5], [-21, -8, 10], [19, -9, 9], [22, -5, 7]]) pile.put(fir(high), firTone(0.95, high), x, lies(x, z) - 0.1, z, high, 0, 0, high);
  for (const [x, z] of [[-10, 11], [-8.4, 13.2], [-12, 12.6], [-5.5, 14], [12.6, 12]]) grazer(pile, rng, x, z, rng() * 6);
  pile.lies = lies;
  pile.lay(b, H);
}

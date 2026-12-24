// The Ember & Oak's food, close to: apples and pears with a dimple and a blush, a ham in its net on an iron hook, onions
// plaited by their tops, a chain of sausages pinched and joined link to link, cheese with a rind. From Kenneth's list of
// 24 Dec 2026: "props that need intense work done on" (they were plain balls and turned shapes).
import { type Geometry, Node, Vec3 } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import { blade, glazed } from './tavernFlora';
import { between, blend, cord, mottle, paintsOf, type Point, shade, skin, stand, thrown, type Tone, tone } from './tavernSculpt';

/** a fruit's outlines, foot to top, a share of its breadth */
const FRUITS = {
  apple: [[0, -0.36], [0.1, -0.41], [0.22, -0.42], [0.38, -0.3], [0.48, -0.08], [0.5, 0.1], [0.43, 0.28], [0.28, 0.38], [0.13, 0.36], [0.04, 0.27], [0, 0.24]],
  pear: [[0, -0.44], [0.1, -0.47], [0.24, -0.46], [0.42, -0.32], [0.49, -0.1], [0.43, 0.14], [0.3, 0.36], [0.23, 0.54], [0.16, 0.66], [0.06, 0.71], [0, 0.69]],
} as const;

/** An apple or a pear `wide` m across, its middle at (x, y, z), leaning by `lean`, blushed on its sunny side. */
export function fruit(g: Node, M: Mats, kind: keyof typeof FRUITS, wide: number, x: number, y: number, z: number, skinned: string, blush: string, lean: number): void {
  const { glaze, matt, satin } = paintsOf(M), one = new Node(), [base, red] = [tone(skinned), tone(blush)];
  one.position.set(x, y, z);
  one.rotation.set(lean, lean * 7, lean * 0.6);
  g.add(one);
  const outline = FRUITS[kind].map(([o, up]): [number, number] => [o * wide, up * wide]), top = outline[outline.length - 1][1];
  stand(one, thrown(outline, 22, (up, a) => {
    const share = up / wide + 0.5, streak = 0.5 + 0.5 * Math.sin(a * 17 + 3 * Math.sin(up * 90)), sun = 0.5 + 0.5 * Math.cos(a - 1);
    const lit = blend(base, red, between(0.15, 0.85, sun * 0.75 + streak * 0.3 - Math.abs(share - 0.55) * 0.35));
    const dot = mottle(a * 21, up * 1100, lean * 9) > 0.8 ? 1.35 : 1;
    return shade(blend(lit, tone('#6b5a2c'), share > 0.82 && kind === 'apple' ? 0.4 : 0), dot * (0.85 + 0.15 * share));
  }, (a, k) => 1 + (kind === 'apple' ? 0.028 * Math.cos(a * 5) * (k < 4 || k > 7 ? 1 : 0.4) : 0.015 * Math.sin(a * 3 + 1))), kind === 'apple' ? glaze : satin);
  stand(one, cord([[0, top - 0.004, 0], [0.002, top + wide * 0.14, 0], [wide * 0.09, top + wide * 0.28, 0.002]], (u) => (u > 0.99 ? 0.0002 : 0.0014 + 0.0012 * u * u), tone('#4a3420'), 5), matt, 0, 0, 0, false);
  if (lean > 0) {
    const leaf = stand(one, blade(wide * 0.6, wide * 0.26, 0.5, tone('#58752e')), satin, 0.002, top + wide * 0.12, 0, false);
    leaf.rotation.set(0, lean * 11, 0.3, 'YZX');
  }
}

/** A turned bowl of fruit at (x, y, z), `r` m out, heaped. */
export function fruitBowl(g: Node, M: Mats, x: number, y: number, z: number, r: number): void {
  const { satin } = paintsOf(M), wood = tone('#7a4c2a');
  const outline = ([[0, 0], [0.42, 0], [0.45, 0.06], [0.4, 0.1], [0.62, 0.2], [0.86, 0.4], [0.98, 0.62], [1, 0.66], [0.95, 0.67], [0.82, 0.45], [0.58, 0.26], [0, 0.18]] as const)
    .map(([o, up]): [number, number] => [o * r, up * r]);
  // (its grain in rings, turned a shade paler inside, its two scored lines)
  stand(g, thrown(outline, 32, (up, a, k) => shade(wood, (0.8 + 0.14 * Math.sin(up * 700 + 2 * Math.sin(a * 2)) + 0.08 * mottle(a * 3, up * 90, 4)) * (k > 7 ? 1.15 : k === 3 ? 0.6 : 1))), satin, x, y, z);
  const at = (a: number, out: number): [number, number] => [x + Math.cos(a) * out * r, z + Math.sin(a) * out * r];
  const size = r * 0.68, low = y + r * 0.62;
  const [[ax, az], [bx, bz], [cx, cz]] = [at(0.4, 0.45), at(2.5, 0.46), at(4.6, 0.46)];
  fruit(g, M, 'apple', size, ax, low, az, '#b9a23a', '#a02a1c', 0.25);
  fruit(g, M, 'pear', size * 0.92, bx, low + r * 0.05, bz, '#a89a3c', '#b0642c', 0.5);
  fruit(g, M, 'apple', size * 0.96, cx, low, cz, '#8fa038', '#a8421f', -0.3);
  fruit(g, M, 'apple', size * 0.9, x + r * 0.04, low + size * 0.72, z, '#c0a040', '#b03020', 0.12);
  // (a bunch of grapes over its rim)
  const rng = mulberry(41), [gx, gz] = at(1.45, 0.72), grape = ([[0, -0.0075], [0.0055, -0.005], [0.0075, 0], [0.0052, 0.0053], [0, 0.0076]] as const);
  for (let k = 0; k < 24; k++) {
    const down = k / 24, a = k * 2.4, out = 0.022 * (1 - down * 0.75);
    const bloom = shade(tone(k % 5 ? '#4a2a52' : '#6a3a5a'), 0.9 + rng() * 0.4);
    stand(g, thrown(grape, 9, (up) => blend(bloom, [0.5, 0.48, 0.58], 0.22 * between(0, 0.007, up))), paintsOf(M).glaze,
      gx + Math.cos(a) * out + Math.cos(1.45) * down * 0.045, low + r * 0.24 - down * r * 0.62, gz + Math.sin(a) * out + Math.sin(1.45) * down * 0.045, false);
  }
}

/** A wedge of cheese cut from its wheel at (x, y, z): its rind, its paler cut faces, their holes. */
export function cheese(g: Node, M: Mats, x: number, y: number, z: number, r: number, turn: number): void {
  const rind = tone('#b06a24'), paste = tone('#e0b04c'), open = 0.95, high = r * 0.62;
  const wedge = (a: number, out: number, up: number): Point => [Math.cos(a) * out, up, Math.sin(a) * out];
  const holed = (u: number, v: number, seed: number): Tone => shade(paste, mottle(u * 9 + seed, v * 7, seed * 3) > 0.55 ? 0.62 : 0.95 + 0.08 * mottle(u * 30, v * 30, seed));
  const parts: Geometry[] = [
    skin(3, 12, (u, v) => wedge(v * open, r, (0.06 + 0.88 * u) * high), () => rind),
    skin(5, 12, (u, v) => wedge(v * open, r * (1 - u), high * (u < 0.1 ? 0.95 : 1)), (u, v) => (u < 0.15 ? rind : holed(u, v, 1))),
    skin(6, 6, (u, v) => wedge(0, r * v, u * high * (v > 0.9 ? 0.95 : 1)), (u, v) => (v > 0.92 ? rind : holed(u, v, 2))),
    skin(6, 6, (u, v) => wedge(open, r * (1 - v), u * high * (v < 0.1 ? 0.95 : 1)), (u, v) => (v < 0.08 ? rind : holed(u, v, 3))),
  ];
  const one = new Node();
  one.position.set(x, y, z);
  one.rotation.y = turn;
  g.add(one);
  for (const part of parts) stand(one, part, paintsOf(M).satin);
}

/** The iron hook a thing hangs by, over the rail at y, its point `long` below it. */
function hook(g: Node, M: Mats, x: number, y: number, z: number, long: number): void {
  const p = (dy: number, dz: number): Point => [x, y + dy, z + dz];
  stand(g, cord([p(-0.012, 0.016), p(0.012, 0.014), p(0.018, 0), p(0.004, -0.013), p(-long * 0.55, -0.004), p(-long, -0.002), p(-long - 0.014, 0.01), p(-long + 0.004, 0.022)], 0.0032, tone('#3c3a3a'), 6, 4),
    paintsOf(M).satin);
}

/** A ham, a plait of onions and a chain of sausages hung from the herbs' rail at y, along z from `z`. */
export function larder(g: Node, M: Mats, x: number, y: number, z: number): void {
  const { matt, satin, glaze } = paintsOf(M), rng = mulberry(620), twine = tone('#b39a68');
  // --- the ham: flatter one way, its shank out at the top, its skin scored and smoked, its cut face pale with fat ---
  hook(g, M, x, y, z, 0.07);
  const ham = new Node();
  ham.position.set(x, y - 0.43, z);
  ham.rotation.y = 0.5;
  g.add(ham);
  const outline: [number, number][] = [];
  for (let k = 0; k <= 30; k++) {
    const u = k / 30, body = 0.102 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.02) ** 0.72), 0.75), shank = 0.021 + 0.007 * between(0.93, 1, u);
    outline.push([u === 0 || u === 1 ? 0 : Math.max(body * (1 - between(0.62, 0.86, u)) + shank * between(0.55, 0.85, u), 0.012), u * 0.35]);
  }
  const flat = (geometry: Geometry): Geometry => geometry.scale(1, 1, 0.74);
  stand(ham, flat(thrown(outline, 34, (up, a) => {
    const u = up / 0.35, score = Math.min(Math.abs(Math.sin(a * 5 + u * 24)), Math.abs(Math.sin(a * 5 - u * 24)));
    const smoked = blend(tone('#7c3a1e'), tone('#b06a34'), 0.5 + 0.5 * mottle(a * 2, u * 9, 1)), fat = tone('#d8b488');
    const cut = (0.5 + 0.5 * Math.cos(a - 0.4)) * between(0.42, 0.2, u);
    return shade(blend(blend(smoked, fat, between(0.55, 0.8, cut)), tone('#e6d6b8'), between(0.93, 0.97, u)), 0.68 + 0.32 * between(0.03, 0.2, score));
  }, (a, k) => 1 + 0.05 * Math.sin(a * 2 + k * 0.2) - 0.02 * Math.cos(a * 5 + k * 0.8))), satin);
  // (its twine: two turns round it, a cross up its sides, a loop at the shank)
  const round = (up: number): number => outline[Math.round((up / 0.35) * 30)][0] + 0.002;
  for (const up of [0.07, 0.14, 0.205]) {
    const ring: Point[] = Array.from({ length: 13 }, (_, k): Point => [Math.cos((k / 12) * Math.PI * 2) * round(up), up + 0.004 * Math.sin(k), Math.sin((k / 12) * Math.PI * 2) * round(up) * 0.75]);
    stand(ham, cord(ring, 0.0022, twine, 5, 2), matt, 0, 0, 0, false);
  }
  for (const a of [0.2, 1.8, 3.4, 5.0]) {
    const side = [0.02, 0.07, 0.14, 0.205, 0.27, 0.315].map((up): Point => [Math.cos(a) * round(up), up, Math.sin(a) * round(up) * 0.75]);
    stand(ham, cord(side, 0.0022, twine, 5), matt, 0, 0, 0, false);
  }
  stand(ham, cord([[0.02, 0.318, 0], [0.012, 0.35, 0], [0, 0.362, 0], [-0.012, 0.35, 0], [-0.02, 0.318, 0]], 0.0028, twine, 5), matt);
  // --- the onions: a plait of straw down the middle, each onion by its dry neck out of it, its skin papery ---
  const down = z + 0.34, plait = (s: number): Point[] => Array.from({ length: 27 }, (_, k): Point => {
    const t = k * 0.9 + s * 2.1;
    return [x + Math.sin(t) * 0.0095, y - 0.045 - k * 0.0165, down + Math.sin(2 * t) * 0.0055];
  });
  for (const s of [0, 1, 2]) stand(g, cord(plait(s), 0.0058, shade(tone('#b99b5c'), 0.85 + s * 0.12), 5, 2), matt);
  stand(g, cord([[x, y - 0.05, down - 0.008], [x - 0.006, y - 0.02, down - 0.01], [x, y + 0.017, down], [x + 0.006, y - 0.02, down + 0.01], [x, y - 0.05, down + 0.008]], 0.0028, twine, 5, 4), matt);
  const bulb = [[0, -0.031], [0.006, -0.03], [0.021, -0.025], [0.033, -0.008], [0.034, 0.005], [0.026, 0.02], [0.013, 0.03], [0.0065, 0.039], [0.004, 0.05]] as const;
  for (let k = 0; k < 17; k++) {
    const a = k * 2.2 + 0.4, s = 0.86 + rng() * 0.26, red = k % 5 === 2, base = tone(red ? '#7e3048' : '#b8742c'), one = new Node();
    one.position.set(x + Math.cos(a) * 0.04, y - 0.115 - k * 0.0225, down + Math.sin(a) * 0.04);
    one.rotation.set(-Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75);
    one.scale.setScalar(s);
    g.add(one);
    stand(one, thrown(bulb, 16, (up, t) => {
      const rib = 0.82 + 0.18 * Math.abs(Math.sin(t * 7 + up * 12)), dry = between(0.02, 0.045, up), root = between(-0.026, -0.031, up);
      return shade(blend(blend(base, tone('#d8b878'), dry * 0.8), tone('#cdb890'), root * 0.7), rib * (0.92 + 0.12 * mottle(t * 3, up * 200, k)));
    }, (t) => 1 + 0.022 * Math.cos(t * 6)), glaze);
    for (let j = 0; j < 4; j++) stand(one, cord([[0, -0.03, 0], [Math.cos(j * 1.7) * 0.006, -0.036, Math.sin(j * 1.7) * 0.006]], 0.0007, tone('#c8b48a'), 3, 1), matt, 0, 0, 0, false);
  }
  // --- the sausages: one long casing over the rail's hook, pinched to a twist between its links ---
  const chain = z + 0.66, links = 9, loop = (u: number): Point => {
    const a = (u - 0.5) * 2, drop = 1 - Math.pow(Math.abs(a), 2.4);
    return [x + 0.012 * Math.sin(u * 9), y - 0.05 - 0.36 * drop, chain + a * 0.075 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, drop + 0.25)))];
  };
  hook(g, M, x, y, chain - 0.073, 0.045);
  hook(g, M, x, y, chain + 0.073, 0.045);
  const path = Array.from({ length: links * 4 + 1 }, (_, k) => loop(k / (links * 4)));
  const casing = tone('#7a2f1c');
  stand(g, cord(path, (u) => {
    const t = (u * links) % 1, end = Math.min(t, 1 - t) * 2;
    return 0.0036 + 0.0142 * Math.pow(Math.max(0, 1 - (1 - Math.min(1, end * 2.2)) ** 2), 0.5);
  }, (u) => {
    const t = (u * links) % 1, end = Math.min(t, 1 - t) * 2;
    return shade(blend(tone('#a87850'), casing, between(0, 0.3, end)), 0.86 + 0.2 * mottle(u * 260, u * 90, 3) + 0.12 * Math.sin(u * 700) * 0.4);
  }, 12, 5), glaze);
  for (let k = 1; k < links; k++) {
    const [px, py, pz] = loop(k / links), a = new Vec3(...loop(k / links + 0.005)).sub(new Vec3(px, py, pz)).normalize();
    const tie = stand(g, thrown([[0.0036, -0.0024], [0.0058, 0], [0.0036, 0.0024]], 8, () => twine), matt, px, py, pz, false);
    tie.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), a);
  }
}

/** A stoneware dish or crock's glaze, for what stands beside the food. */
export const crock = (outline: readonly (readonly [number, number])[], body: string, slip: string): Geometry => glazed(outline, body, slip, [[0.55, 0.6], [0.68, 0.71]]);

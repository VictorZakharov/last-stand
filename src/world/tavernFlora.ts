// The Ember & Oak's flowers and leaves: daisies, poppies and roses each a corolla of its own petals over a stem that
// bends from the mouth of its jug, sprigs and blades between them; the bay in its pot. From Kenneth's list of 24 Dec 2026
// (the flowers were balls on sticks, the plant a ball of ovals).
import type { Geometry, Node } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import { between, blend, cord, mottle, paintsOf, type Point, shade, skin, stand, thrown, type Tone, tone } from './tavernSculpt';

/** A flower's build: its petals, how deep the gaps between them run, how far it cups, its rings of them. */
const FLOWERS = {
  daisy: { petals: 13, gaps: 0.55, cup: 0.12, rings: [1], eye: '#d99a24', heart: 0.3 },
  poppy: { petals: 4, gaps: 0.16, cup: 0.55, rings: [1, 0.8], eye: '#1e1a18', heart: 0.2 },
  rose: { petals: 5, gaps: 0.13, cup: 0.62, rings: [1, 0.76, 0.52, 0.32], eye: '#7a5a20', heart: 0.1 },
} as const;
type Flower = keyof typeof FLOWERS;

/** One ring of petals `r` m across its middle to a tip, cupped, darker at its heart, veined, pale at its rim. */
function corolla(kind: Flower, r: number, ring: number, colour: Tone, turn: number): Geometry {
  const { petals, gaps, cup } = FLOWERS[kind], rise = cup * (1 + (1 - ring) * 1.4);
  const lobe = (v: number): number => Math.abs(Math.sin(v * Math.PI * petals));
  return skin(petals > 8 ? 2 : 3, petals * (petals > 8 ? 2 : 4), (u, v) => {
    const a = v * Math.PI * 2 + turn, edge = lobe(v), out = r * ring * u * (1 - gaps * u * (1 - Math.pow(edge, 0.55)));
    const ruffle = Math.sin(v * Math.PI * petals * 5 + turn) * 0.03 * u * u;
    return [Math.cos(a) * out, r * (rise * u * u + ruffle - (petals > 8 ? 0.16 * u ** 4 : 0) + (1 - edge) * 0.05 * u), Math.sin(a) * out];
  }, (u, v) => {
    const vein = 0.94 + 0.06 * Math.cos(v * Math.PI * petals * 10), heart = shade(colour, 0.42);
    return shade(blend(heart, blend(colour, [1, 0.95, 0.85], 0.16 * between(0.7, 1, u)), between(0.1, 0.55, u)), vein * (0.72 + 0.28 * lobe(v)));
  }, { closed: true, both: true });
}

/** A blade `long` by `wide` m along +x from its stalk, folded along its rib and arching over by `droop`. */
export function blade(long: number, wide: number, droop: number, colour: Tone, nu = 5): Geometry {
  return skin(nu, 4, (u, v) => {
    const s = v * 2 - 1, half = wide * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(u * 0.985 + 0.006, 0.8)), 0.85);
    return [long * u * (1 - droop * 0.25 * u), long * (0.1 * u - droop * u * u * 0.6) + Math.abs(s) * half * 0.35, s * half];
  }, (u, v) => {
    const rib = Math.abs(v * 2 - 1);
    return shade(blend([0.36, 0.46, 0.16], colour, between(0, 0.3, rib)), 0.78 + 0.22 * u + 0.12 * Math.cos(u * 40 + rib * 3) * rib);
  }, { both: true });
}

/** Flowers, sprigs and blades standing out of a jug's mouth at (x, y, z), `spread` m out. */
export function posy(g: Node, M: Mats, x: number, y: number, z: number, blooms: readonly string[], n: number, seed: number, spread = 0.11): void {
  const { matt, satin } = paintsOf(M), rng = mulberry(seed), green = tone('#46622c');
  const kinds: Flower[] = ['daisy', 'rose', 'poppy'];
  /** a stem from the mouth to a tip, and the way it points there */
  const stem = (turn: number, out: number, high: number, r: number, colour: Tone): { tip: Point; lean: number } => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], at = (o: number, up: number): Point => [x + c * o, y + up, z + s * o];
    const tip = at(out, high);
    stand(g, cord([at(out * 0.05, -0.05), at(out * 0.18, high * 0.4), at(out * 0.55, high * 0.8), tip], (u) => r * (1 - 0.35 * u), colour, 5), matt, 0, 0, 0, false);
    return { tip, lean: 0.25 + (out / spread) * 0.75 };
  };
  for (let k = 0; k < n; k++) {
    // (the middle ones tallest, the outer ones leaning over the rim)
    const turn = k * 2.4 + rng() * 0.5, ring = Math.sqrt((k + 0.6) / n), out = spread * ring, high = spread * (1.75 - 1.0 * ring * ring) + rng() * 0.02;
    const kind = kinds[k % 3], look = FLOWERS[kind], r = (kind === 'rose' ? 0.026 : 0.031) * (0.88 + rng() * 0.3);
    const { tip, lean } = stem(turn, out, high, 0.0026, green), head = tone(blooms[k % blooms.length]);
    const flower = (geometry: Geometry, m = matt): void => {
      const mesh = stand(g, geometry, m, ...tip);
      mesh.rotation.set(Math.sin(turn) * lean, 0, -Math.cos(turn) * lean);
    };
    look.rings.forEach((ring, j) => flower(corolla(kind, r, ring, shade(head, 1 - j * 0.09), turn + j * 0.7)));
    flower(thrown([[0, -r * 0.35], [r * 0.2, -r * 0.2], [r * 0.24, 0.001]], 7, () => shade(green, 0.85)));
    const eye = tone(look.eye), e = r * look.heart;
    flower(thrown([[e, 0], [e * 0.95, e * 0.45], [e * 0.55, e * 0.8], [0, e * 0.9]], 7, (up, a) => shade(eye, 0.8 + 0.3 * Math.abs(Math.sin(a * 4 + up * 900)))));
  }
  // (blades round the rim and up among them, sprigs of small white buds)
  for (let k = 0; k < Math.round(n * 1.3); k++) {
    const turn = k * 2.1 + rng(), up = rng();
    const mesh = stand(g, blade(spread * (0.75 + rng() * 0.45), spread * 0.24, 0.5 + rng() * 0.5, shade(tone(k % 2 ? '#55722f' : '#3f5c2a'), 0.9 + rng() * 0.25)), satin, x, y + up * 0.05, z, false);
    mesh.rotation.set(0, -turn, 0.35 + up * 0.8, 'YZX');
  }
  for (let k = 0; k < Math.ceil(n / 3); k++) {
    const turn = k * 2.9 + 0.8, { tip } = stem(turn, spread * 0.75, spread * 1.75, 0.0014, shade(green, 1.15));
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4, r = 0.0045;
      stand(g, thrown([[0, -0.004], [0.0042, 0], [0.0036, 0.004], [0, 0.006]], 6, () => [0.8, 0.76, 0.62]), matt,
        tip[0] + Math.cos(a) * r - Math.cos(turn) * j * 0.004, tip[1] - j * 0.006, tip[2] + Math.sin(a) * r - Math.sin(turn) * j * 0.004, false);
    }
  }
}

/** A thrown and glazed vessel's `outline`, its glaze pooled darker at its foot and thin on its rim, `band`s of slip
 *  painted round it, speckled. */
export function glazed(outline: readonly (readonly [number, number])[], body: string, slip: string, bands: readonly (readonly [number, number])[], sides = 24): Geometry {
  // (its outline drawn finer: each step in six, eased through its neighbours, so its shoulder is round)
  const fine: [number, number][] = [], n = outline.length;
  for (let k = 0; k + 1 < n; k++) {
    const [p, a, b, q] = [outline[Math.max(0, k - 1)], outline[k], outline[k + 1], outline[Math.min(n - 1, k + 2)]];
    const sharp = Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.008;
    for (let j = 0; j < (sharp ? 1 : 4); j++) {
      const t = j / (sharp ? 1 : 4);
      const part = (i: 0 | 1): number => sharp ? a[i] : a[i] + (b[i] - a[i]) * t + t * (1 - t) * ((1 - t) * (b[i] - p[i]) / 2 - t * (q[i] - a[i]) / 2 - (1 - 2 * t) * (b[i] - a[i]));
      fine.push([Math.max(0, part(0)), part(1)]);
    }
  }
  fine.push([outline[n - 1][0], outline[n - 1][1]]);
  const top = Math.max(...outline.map(([, up]) => up)), [glaze, paint] = [tone(body), tone(slip)];
  return thrown(fine, sides, (up, turn, k) => {
    const share = up / top;
    const inBand = bands.some(([from, to]) => share > from && share < to && (to - from < 0.06 || Math.abs((share - (from + to) / 2) / (to - from)) < 0.3));
    const speck = mottle(up * 900, turn * 30, k * 5) > 0.72 ? 0.94 : 1;
    return shade(inBand ? paint : glaze, speck * (0.72 + 0.28 * between(0, 0.35, share)) * (1 + 0.06 * mottle(up * 60, turn * 2, 1)));
  });
}

/** A stoneware jug with a handle, `s` times 20 cm tall, at (x, y, z), its handle turned by `turn`. */
export function jug(g: Node, M: Mats, x: number, y: number, z: number, s: number, turn = 0.6): void {
  const { glaze } = paintsOf(M), out = (k: number): number => k * s;
  const outline = ([[0, 0], [0.043, 0], [0.047, 0.006], [0.072, 0.05], [0.078, 0.085], [0.062, 0.135], [0.041, 0.165], [0.047, 0.196], [0.053, 0.2],
    [0.046, 0.199], [0.038, 0.188], [0.034, 0.175], [0.032, 0.16], [0, 0.156]] as const).map(([o, up]): [number, number] => [out(o), out(up)]);
  stand(g, glazed(outline, '#d9d2bd', '#3a5878', [[0.24, 0.27], [0.32, 0.54], [0.59, 0.62], [0.9, 0.93]]), glaze, x, y, z);
  const [c, d] = [Math.cos(turn), Math.sin(turn)], at = (o: number, up: number): Point => [x + c * out(o), y + out(up), z + d * out(o)];
  stand(g, cord([at(0.044, 0.182), at(0.085, 0.19), at(0.112, 0.15), at(0.1, 0.1), at(0.07, 0.07)], (u) => out(0.0085 - 0.002 * u), tone('#cfc7b0'), 8, 4), glaze);
}

/** The jug (`jug`) with `n` flowers in it. */
export function jugOfFlowers(g: Node, M: Mats, x: number, y: number, z: number, s: number, blooms: readonly string[], n: number, seed: number): void {
  jug(g, M, x, y, z, s);
  posy(g, M, x, y + 0.19 * s, z, blooms, n, seed, 0.115 * s);
}

/** A bay in a glazed pot: three stems, their leaves in whorls up them, fullest at its top; `wide` m out at most. */
export function bay(g: Node, M: Mats, wide = 0.24): void {
  const { matt, satin, glaze } = paintsOf(M), rng = mulberry(88);
  stand(g, glazed([[0, 0], [0.095, 0], [0.1, 0.008], [0.13, 0.15], [0.14, 0.225], [0.156, 0.232], [0.158, 0.262], [0.142, 0.266], [0.134, 0.235], [0, 0.23]],
    '#6f4a34', '#c0a070', [[0.62, 0.65], [0.7, 0.72]]), glaze);
  // (earth, heaped and crumbled)
  stand(g, thrown([[0.136, 0.226], [0.1, 0.24], [0.05, 0.25], [0, 0.252]], 18, (up, a) => shade(tone('#2e2016'), 0.75 + 0.4 * Math.abs(mottle(a * 5, up * 800, 2)))), matt);
  const leaves = ['#35562a', '#41652f', '#517537', '#2d4c28'];
  for (let k = 0; k < 7; k++) {
    const turn = k * 0.8976 + 0.4, out = wide * (0.3 + 0.24 * (k % 2)), high = 0.92 + (k % 3) * 0.13, [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (u: number): Point => [c * (0.02 + out * u ** 1.4), 0.24 + (high - 0.24) * u, s * (0.02 + out * u ** 1.4)];
    stand(g, cord([0, 0.3, 0.6, 1].map(at), (u) => 0.0095 - 0.006 * u, (u) => blend(tone('#5a4630'), tone('#5c6e34'), u), 7), matt);
    const n = 26;
    for (let j = 0; j < n; j++) {
      const u = 0.2 + 0.8 * Math.pow((j + 0.5) / n, 0.85), p = at(u), a = j * 2.4 + k, end = j > n - 5;
      // (no leaf past the plant's breadth: shorter where it would be)
      const room = wide - Math.hypot(p[0] + Math.cos(a) * 0.05, p[2] + Math.sin(a) * 0.05), long = Math.min(0.15, Math.max(0.07, room + 0.035)) * (0.82 + rng() * 0.25);
      const leaf = stand(g, blade(long, long * 0.52, 0.3 + rng() * 0.45, shade(tone(leaves[(j + k) % 4]), 0.85 + rng() * 0.35), 4), satin, ...p);
      leaf.rotation.set((rng() - 0.5) * 0.7, -a, end ? 1.0 : 0.25 + rng() * 0.55, 'YZX');
    }
  }
}

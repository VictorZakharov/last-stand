// Flowers grown in the village's tubs, window boxes and baskets: daisies, geraniums and sprays of lavender on bent stems
// over their leaves, each petal and leaf a folded blade shaded from its root to its tip (from Kenneth, of heads that
// were eight-sided stones: "All props need some work"). A planter's are one geometry, in the houses' one grain.
import { Attribute, Color, Geometry, Vec3 } from '../engine/api/index.ts';

type Rng = () => number;
const LEAF = [0x3f6b2c, 0x4d7d34, 0x5d8f3e], STEM = 0x4a7a33, SOIL = [0x2b1c12, 0x3a281b, 0x483425];
const DAISY = [0xf6f1e4, 0xf3d9e2, 0xf4d24c], CENTRE = 0xe0a020;
const GERANIUM = [0xc8283a, 0xd84a7c, 0xe8743a], LAVENDER = [0x7a5cb8, 0x8d6fcb];
const UP = new Vec3(0, 1, 0);

/** Triangles gathered into one geometry, each corner its own shade. */
class Sprigs {
  private readonly at: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly uv: number[] = [];
  private readonly tone = new Color();

  triangle(corners: readonly [Vec3, Vec3, Vec3], tones: readonly [number, number, number], shades: readonly [number, number, number], both: boolean): void {
    const flat = new Vec3().crossVectors(corners[1].clone().sub(corners[0]), corners[2].clone().sub(corners[0])).normalize();
    for (const order of both ? [[0, 1, 2], [0, 2, 1]] : [[0, 1, 2]]) {
      // (lit as if a little turned up: a petal's underside glows with the light through it)
      const n = flat.clone().multiplyScalar(order[1] === 1 ? 1 : -1).addScaledVector(UP, 0.55).normalize();
      for (const k of order) {
        const p = corners[k];
        this.at.push(p.x, p.y, p.z);
        this.normals.push(n.x, n.y, n.z);
        this.tone.set(tones[k]).multiplyScalar(shades[k]);
        this.colours.push(this.tone.r, this.tone.g, this.tone.b);
        this.uv.push(p.x * 3 + p.z, p.y * 3 + p.z);
      }
    }
  }

  /** A blade from `root` along `way`, bowed over toward `down` its length, `wide` at its middle and folded along it. */
  blade(root: Vec3, way: Vec3, long: number, wide: number, bow: number, tone: number, tip = tone, folds = 0.25): void {
    const side = new Vec3().crossVectors(way, UP);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const top = new Vec3().crossVectors(side, way).normalize(), on = (t: number): Vec3 => root.clone().addScaledVector(way, long * t).addScaledVector(UP, -bow * long * t * t);
    const middle = on(0.55), end = on(1), left = middle.clone().addScaledVector(side, wide / 2).addScaledVector(top, wide * folds);
    const right = middle.clone().addScaledVector(side, -wide / 2).addScaledVector(top, wide * folds);
    this.triangle([root, left, middle], [tone, tone, tone], [0.55, 1, 0.82], true);
    this.triangle([root, middle, right], [tone, tone, tone], [0.55, 0.82, 0.95], true);
    this.triangle([middle, left, end], [tone, tone, tip], [0.82, 1, 1.08], true);
    this.triangle([middle, end, right], [tone, tip, tone], [0.82, 1.08, 0.95], true);
  }

  /** A petal or a floret a few pixels across: a blade's outline laid flat, for half its triangles. */
  floret(root: Vec3, way: Vec3, long: number, wide: number, tone: number): void {
    const side = new Vec3().crossVectors(way, UP);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.setLength(wide / 2);
    const middle = root.clone().addScaledVector(way, long * 0.55), left = middle.clone().add(side), right = middle.sub(side);
    this.triangle([root, left, right], [tone, tone, tone], [0.55, 1, 0.9], true);
    this.triangle([right, left, root.clone().addScaledVector(way, long)], [tone, tone, tone], [0.9, 1, 1.08], true);
  }

  /** A broad round petal from `root`, opening from `way` toward `out` by `open` (0 shut along it to 1 laid flat), its lip
   *  curled back by `curl`. */
  petal(root: Vec3, way: Vec3, out: Vec3, long: number, wide: number, open: number, curl: number, tone: number, tip: number): void {
    const side = new Vec3().crossVectors(way, out).normalize();
    const on = (t: number, across: number): Vec3 => {
      const lean = open * (0.55 + t * 0.6) + (t > 0.7 ? (t - 0.7) * curl : 0);
      return root.clone().addScaledVector(way, long * t * Math.cos(lean * 1.571)).addScaledVector(out, long * (t * Math.sin(lean * 1.571) + 0.22 * Math.sin(Math.PI * t) - Math.abs(across) * 0.16))
        .addScaledVector(side, wide * across);
    };
    const middle = on(0.6, 0), end = on(1, 0), halves = [-1, 1].map((k) => [on(0.55, 0.5 * k), on(0.9, 0.34 * k)] as const);
    halves.forEach(([broad, lip], k) => {
      const turned = (a: Vec3, b: Vec3, c: Vec3): [Vec3, Vec3, Vec3] => (k ? [a, b, c] : [a, c, b]);
      this.triangle(turned(root, broad, middle), [tone, tone, tone], k ? [0.4, 0.86, 0.72] : [0.4, 0.72, 0.86], true);
      this.triangle(turned(middle, broad, lip), k ? [tone, tone, tip] : [tone, tip, tone], k ? [0.72, 0.86, 1.05] : [0.72, 1.05, 0.86], true);
      this.triangle(turned(middle, lip, end), [tone, tip, tip], k ? [0.72, 1.05, 1.1] : [0.72, 1.1, 1.05], true);
    });
  }

  /** A stem from `a` to `b`, three-sided. */
  stem(a: Vec3, b: Vec3, r: number, tone: number): void {
    const ring = (p: Vec3, k: number): Vec3 => p.clone().add(new Vec3(Math.sin(k * 2.094) * r, 0, Math.cos(k * 2.094) * r));
    for (let k = 0; k < 3; k++) {
      this.triangle([ring(a, k), ring(a, k + 1), ring(b, k)], [tone, tone, tone], [0.5, 0.5, 1], false);
      this.triangle([ring(b, k), ring(a, k + 1), ring(b, k + 1)], [tone, tone, tone], [1, 0.5, 1], false);
    }
  }

  /** A low dome of `sides`, `r` round, its pole along `way`. */
  dome(at: Vec3, way: Vec3, r: number, high: number, sides: number, tone: number): void {
    const side = new Vec3().crossVectors(way, Math.abs(way.y) > 0.9 ? new Vec3(1, 0, 0) : UP).normalize(), other = new Vec3().crossVectors(side, way);
    const rim = (k: number, share: number, up: number): Vec3 => at.clone().addScaledVector(side, Math.cos(k / sides * 6.2832) * r * share)
      .addScaledVector(other, -Math.sin(k / sides * 6.2832) * r * share).addScaledVector(way, high * up);
    for (let k = 0; k < sides; k++) {
      this.triangle([rim(k, 1, 0), rim(k + 1, 1, 0), rim(k, 0.6, 0.8)], [tone, tone, tone], [0.6, 0.6, 1], false);
      this.triangle([rim(k, 0.6, 0.8), rim(k + 1, 1, 0), rim(k + 1, 0.6, 0.8)], [tone, tone, tone], [1, 0.6, 1], false);
      this.triangle([rim(k, 0.6, 0.8), rim(k + 1, 0.6, 0.8), at.clone().addScaledVector(way, high)], [tone, tone, tone], [1, 1, 1.15], false);
    }
  }

  build(): Geometry {
    const g = new Geometry();
    g.setAttribute('position', new Attribute(Float32Array.from(this.at), 3));
    g.setAttribute('normal', new Attribute(Float32Array.from(this.normals), 3));
    g.setAttribute('uv', new Attribute(Float32Array.from(this.uv), 2));
    g.setAttribute('color', new Attribute(Float32Array.from(this.colours), 3));
    return g;
  }
}

const pick = <T>(from: readonly T[], rng: Rng): T => from[Math.floor(rng() * from.length)];
/** a way up out of a plant, leant `lean` toward `turn` */
const leant = (turn: number, lean: number): Vec3 => new Vec3(Math.sin(turn) * Math.sin(lean), Math.cos(lean), Math.cos(turn) * Math.sin(lean));

/** Leaves in a rosette round `at`, `long` each. */
function leaves(s: Sprigs, at: Vec3, count: number, long: number, rng: Rng): void {
  const from = rng() * 6;
  for (let k = 0; k < count; k++) {
    const way = leant(from + k * 2.4, 0.55 + rng() * 0.65);
    s.blade(at, way, long * (0.75 + rng() * 0.5), long * 0.42, 0.35 + rng() * 0.3, pick(LEAF, rng));
  }
}

/** A daisy: petals round a yellow dome, turned up and a little out. */
function daisy(s: Sprigs, at: Vec3, way: Vec3, r: number, rng: Rng): void {
  const tone = pick(DAISY, rng), petals = 9, side = new Vec3().crossVectors(way, new Vec3(0.3, 0.1, 1)).normalize(), other = new Vec3().crossVectors(side, way);
  for (let k = 0; k < petals; k++) {
    const a = k / petals * 6.2832 + rng() * 0.16;
    const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a)).addScaledVector(way, 0.16 + rng() * 0.16).normalize();
    s.floret(at.clone().addScaledVector(out, r * 0.16), out, r * (0.85 + rng() * 0.2), r * 0.46, tone);
  }
  s.dome(at, way, r * 0.32, r * 0.17, 6, CENTRE);
}

/** A rose's colour within and at its petals' lips. */
const ROSE = [[0xc2455c, 0xe58a98], [0xe6cfc0, 0xf8efe6]] as const;

/** Climbing roses, each at its place, `r` round, looking its `way`: petals in three rings, shut at the heart and laid
 *  open outside, over a leaf or two of green (balls of six sides, they read as lumps beside the arch he walks under). */
export function roses(places: readonly { at: Vec3; way: Vec3; r: number; tone: number }[], rng: Rng): Geometry {
  const s = new Sprigs();
  for (const { at, way, r, tone } of places) {
    const [within, lip] = ROSE[tone % ROSE.length];
    const side = new Vec3().crossVectors(way, Math.abs(way.y) > 0.9 ? new Vec3(1, 0, 0) : UP).normalize(), other = new Vec3().crossVectors(side, way);
    const round = (a: number): Vec3 => side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
    for (const [many, long, wide, open, curl, from] of [[5, 1, 1.05, 0.72, 0.5, 0], [4, 0.86, 0.9, 0.4, 0.5, 0.6], [3, 0.72, 0.75, 0.1, 0.2, 0.2]]) {
      for (let k = 0; k < many; k++) {
        const out = round(from + (k + rng() * 0.2) / many * 6.2832);
        s.petal(at.clone().addScaledVector(out, r * 0.06), way, out, r * long * (0.92 + rng() * 0.16), r * wide, open, curl, within, lip);
      }
    }
    for (let k = 0; k < 4; k++) s.blade(at, round(k * 1.571 + 0.4).addScaledVector(way, 0.05).normalize(), r * 0.95, r * 0.26, 0.1, LEAF[k % 3]);
  }
  return s.build();
}

/** A geranium: a round head of small flowers, five petals each. */
function geranium(s: Sprigs, at: Vec3, r: number, rng: Rng): void {
  const tone = pick(GERANIUM, rng), many = 9;
  for (let k = 0; k < many; k++) {
    const up = 1 - k / many * 1.25, a = k * 2.4 + rng(), flat = Math.sqrt(Math.max(0, 1 - up * up)), way = new Vec3(Math.sin(a) * flat, up, Math.cos(a) * flat);
    const middle = at.clone().addScaledVector(way, r * 0.72), side = new Vec3().crossVectors(way, new Vec3(0.2, 0.3, 1)).normalize(), other = new Vec3().crossVectors(side, way);
    for (let p = 0; p < 5; p++) {
      const b = p / 5 * 6.2832 + k, out = side.clone().multiplyScalar(Math.cos(b)).addScaledVector(other, Math.sin(b)).addScaledVector(way, 0.45).normalize();
      s.floret(middle, out, r * 0.52, r * 0.42, tone);
    }
  }
}

/** A spray of lavender: its flowers in whorls up its stem. */
function lavender(s: Sprigs, from: Vec3, way: Vec3, long: number, rng: Rng): void {
  const tone = pick(LAVENDER, rng), end = from.clone().addScaledVector(way, long);
  s.stem(from, end, 0.0028, STEM);
  for (let w = 0; w < 6; w++) {
    const at = from.clone().addScaledVector(way, long * (0.52 + w * 0.09));
    for (let k = 0; k < 4; k++) s.floret(at, leant(k * 1.571 + w * 0.8, 0.75), 0.021 - w * 0.0018, 0.013, tone);
  }
}

/** How a bed's planted: `count` plants, within `half` m either side and `deep` m front to back, or in a round. */
export interface Planting { count: number; half: number; deep: number; round?: boolean; size?: number }

/** The plants of a bed, their roots at y 0 in its frame, as one geometry coloured in its vertices. */
export function flowers({ count, half, deep, round, size = 1 }: Planting, rng: Rng): Geometry {
  const s = new Sprigs();
  for (let k = 0; k < count; k++) {
    // (a round is filled as a sunflower's head is, evenly)
    const a = k * 2.39996, r = Math.sqrt((k + 0.5) / count) * half;
    const at = round ? new Vec3(Math.sin(a) * r, 0, Math.cos(a) * r) : new Vec3(((k + 0.5) / count * 2 - 1) * half + (rng() - 0.5) * 0.03, 0, (rng() - 0.4) * deep);
    const turn = round ? a : rng() * 2.4 - 1.2, spread = round ? r / half * 0.62 : 0.3, kind = k % 3;
    leaves(s, at, 6, 0.095 * size, rng);
    const heads = kind === 2 ? 4 : 2;
    for (let f = 0; f < heads; f++) {
      const way = leant(turn + (rng() - 0.5) * 1.6, spread + (rng() - 0.3) * 0.32), long = (0.115 + rng() * 0.055) * size;
      if (kind === 2) { lavender(s, at, way, long * 1.45, rng); continue; }
      const bent = at.clone().addScaledVector(way, long * 0.55), head = bent.clone().addScaledVector(way.clone().addScaledVector(UP, 0.35).normalize(), long * 0.5);
      s.stem(at, bent, 0.0036 * size, STEM);
      s.stem(bent, head, 0.0032 * size, STEM);
      if (kind === 0) daisy(s, head, way.clone().addScaledVector(leant(turn, 1.2), 0.45).normalize(), 0.037 * size, rng);
      else geranium(s, head, 0.037 * size, rng);
    }
  }
  return s.build();
}

/** A clipped bush `r` round, its middle at the origin: leaves standing out of a dark heart, paler where they're new. */
export function bush(r: number, rng: Rng): Geometry {
  const s = new Sprigs(), count = 420;
  s.dome(new Vec3(0, -r * 0.15, 0), UP, r * 0.86, r * 0.98, 12, 0x1f3318);
  s.dome(new Vec3(0, -r * 0.15, 0), new Vec3(0, -1, 0), r * 0.86, r * 0.6, 12, 0x18280f);
  for (let k = 0; k < count; k++) {
    const y = 1 - (k + 0.5) / count * 1.7, a = k * 2.39996, flat = Math.sqrt(1 - y * y), out = new Vec3(Math.sin(a) * flat, y, Math.cos(a) * flat);
    const from = out.clone().multiplyScalar(r * (0.8 + rng() * 0.14)), way = out.clone().add(new Vec3(rng() - 0.5, rng() * 0.9 - 0.1, rng() - 0.5)).normalize();
    s.blade(from, way, r * (0.2 + rng() * 0.08), r * 0.13, 0.15, pick([0x3f6630, 0x4a7436, 0x577f3c, 0x35592a], rng), 0x6a9446);
  }
  return s.build();
}

/** Loose straws as one geometry: `count` of them, each from where `lay` puts it and along the way it gives, some
 *  `long` (m), in `tones`. */
export function straws(count: number, long: number, tones: readonly number[], lay: (rng: Rng) => { root: Vec3; way: Vec3 }, rng: Rng): Geometry {
  const s = new Sprigs();
  for (let k = 0; k < count; k++) {
    const { root, way } = lay(rng), tone = pick(tones, rng);
    s.blade(root, way.normalize(), long * (0.6 + rng() * 0.8), 0.011 + rng() * 0.007, 0.1 + rng() * 0.35, tone, tone, 0.1);
  }
  return s.build();
}

/** Crumbly earth filling a round `r` across at y 0, its clods standing a little out of it. */
export function soil(r: number, rng: Rng): Geometry {
  const s = new Sprigs(), rings = 5, sides = 18, high = new Map<number, number>();
  const at = (ring: number, k: number): Vec3 => {
    const key = ring ? ring * 100 + k % sides : 0;
    if (!high.has(key)) high.set(key, (rng() - 0.5) * r * 0.09 + (1 - ring / rings) * r * 0.08);
    const a = (k % sides + (ring % 2) / 2) / sides * 6.2832;
    return new Vec3(Math.sin(a) * r * ring / rings, high.get(key)!, Math.cos(a) * r * ring / rings);
  };
  for (let ring = 0; ring < rings; ring++) for (let k = 0; k < sides; k++) {
    const shade = (): [number, number, number] => [0.75 + rng() * 0.4, 0.75 + rng() * 0.4, 0.75 + rng() * 0.4], tone = pick(SOIL, rng);
    if (ring) s.triangle([at(ring, k), at(ring + 1, k), at(ring, k + 1)], [tone, tone, tone], shade(), false);
    s.triangle([at(ring + 1, k), at(ring + 1, k + 1), at(ring, k + 1)], [tone, tone, tone], shade(), false);
  }
  for (let k = 0; k < 14; k++) {
    const a = rng() * 6.2832, out = Math.sqrt(rng()) * r * 0.85;
    s.dome(new Vec3(Math.sin(a) * out, -0.004, Math.cos(a) * out), UP, 0.012 + rng() * 0.012, 0.011 + rng() * 0.009, 5, pick(SOIL, rng));
  }
  return s.build();
}

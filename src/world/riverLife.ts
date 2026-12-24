// What grows and swims in the village's river (world/places/river.ts; from Kenneth: "add fish", "add some камыши, river
// looks too basic"): beds of bulrushes and sedge at its edges, lily pads where it runs slow, and brown trout holding
// their places against the current, three of which leap. All in the village's own coordinates, a mesh or two each, moved
// by the engine's clock alone (`engine/looks/riverLife.ts`).
import { Color, DoubleSide, Geometry, LitMaterial, Mesh, Node, floats } from '../engine/api/index.ts';
import { rustLook } from '../engine/custom';
import { fishLook, rushesLook } from '../engine/looks/riverLife';
import type { Leap } from '../engine/looks/river';
import { seeThrough } from '../core/seeThrough';
import { mulberry } from '../util';
import { RIVER, landHeight } from './villageLand';

/** A place by the river: a point of its line, and how far across it (m, over 0 on the side (-z, x) of its way). */
export type Across = (k: number, off: number) => { x: number; z: number };
/** Where the river runs, its way there and how far out its water reaches either side. */
export interface River {
  points: number; at: Across; way(k: number): { x: number; y: number }; edge(k: number, side: number): number; clear(x: number, z: number, pad: number): boolean;
}

/** A mesh's points as they're laid: place, normal, picture and colour. */
class Points {
  readonly at: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly colour: number[] = []; readonly index: number[] = [];
  put(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r: number, g: number, b: number): number {
    this.at.push(x, y, z); this.normal.push(nx, ny, nz); this.uv.push(u, v); this.colour.push(r, g, b);
    return this.at.length / 3 - 1;
  }
  mesh(material: LitMaterial, name: string, slack: number): Mesh {
    const g = new Geometry();
    g.setAttribute('position', floats(this.at, 3));
    g.setAttribute('normal', floats(this.normal, 3));
    g.setAttribute('uv', floats(this.uv, 2));
    g.setAttribute('color', floats(this.colour, 3));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += slack;
    const mesh = new Mesh(g, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.userData.noMerge = mesh.userData.noBake = true;
    return mesh;
  }
}

// --- the bulrushes --------------------------------------------------------------------------------------------------

const LEAF = [0x4f6b2a, 0x5f7d34, 0x6f8a3c, 0x456226], DRY = [0xa08f52, 0x8f7c44], HEAD = 0x4a2a17, STEM = 0x7d8a48, SEDGE = [0x55752c, 0x6a8a38, 0x7f8f45];
const tone = new Color(), tip = new Color();

/** A leaf `high` m, `wide` m at its broadest, from (x, y, z) leaning `lean` m over by its tip the way `a`. */
function blade(p: Points, x: number, y: number, z: number, high: number, wide: number, lean: number, a: number, colour: number, gives: number, parts = 4): void {
  const dx = Math.sin(a), dz = Math.cos(a);
  tone.set(colour);
  tip.copy(tone).lerp(new Color(0xb5a660), 0.35);
  let before = [-1, -1];
  for (let k = 0; k <= parts; k++) {
    const t = k / parts, out = lean * t * t, up = high * (t - 0.16 * (lean / high) * t * t), half = wide / 2 * Math.min(1, 1.5 * (1 - t) + 0.02) * (0.7 + 0.3 * Math.min(1, t * 4));
    const shade = 0.42 + 0.68 * t, r = (tone.r + (tip.r - tone.r) * t) * shade, g = (tone.g + (tip.g - tone.g) * t) * shade, b = (tone.b + (tip.b - tone.b) * t) * shade;
    const put = (s: number): number => p.put(x + dx * out + dz * half * s, y + up, z + dz * out - dx * half * s, dx * 0.5 + dz * s * 0.4, 0.75, dz * 0.5 - dx * s * 0.4, Math.max(0, up), gives, r, g, b);
    const row = [put(-1), put(1)];
    if (k) p.index.push(before[0], before[1], row[0], before[1], row[1], row[0]);
    before = row;
  }
}

/** A stalk with its brown head and the spike over it. */
function stalk(p: Points, x: number, y: number, z: number, high: number, lean: number, a: number, rng: () => number): void {
  const dx = Math.sin(a), dz = Math.cos(a), head = 0.17 + rng() * 0.08, spike = 0.1 + rng() * 0.05, thick = 0.0145 + rng() * 0.003;
  const rings: [number, number, number][] = [
    [0, 0.0055, STEM], [high * 0.5, 0.005, STEM], [high - 0.004, 0.0045, STEM], [high, thick * 0.7, HEAD], [high + 0.016, thick, HEAD],
    [high + head - 0.018, thick, HEAD], [high + head, thick * 0.6, HEAD], [high + head + 0.004, 0.004, 0x9a8450], [high + head + spike, 0.0015, 0xa08f5a],
  ];
  const sides = 6;
  let before: number[] = [];
  for (const [up, r, colour] of rings) {
    const t = up / high, out = lean * t * t;
    tone.set(colour).multiplyScalar(colour === STEM ? 0.5 + 0.5 * t : 1);
    const ring: number[] = [];
    for (let s = 0; s < sides; s++) {
      const c = s / sides * 6.2832, nx = Math.cos(c), nz = Math.sin(c);
      ring.push(p.put(x + dx * out + nx * r, y + up, z + dz * out + nz * r, nx, 0.25, nz, up, 0.34, tone.r, tone.g, tone.b));
    }
    if (before.length) for (let s = 0; s < sides; s++) {
      const n = (s + 1) % sides;
      p.index.push(before[s], ring[s], before[n], before[n], ring[s], ring[n]);
    }
    before = ring;
  }
}

/** the beds: every how many points of the river one may stand, how many clumps, how long a bed is (points) */
const BEDS = { every: 9, clumps: [9, 17], long: 6 };

/** Bulrushes in beds along both edges, sedge between them. */
function rushes(scene: Node, river: River): void {
  const rng = mulberry(9127), last = river.points - 1, cells = new Map<number, Points>();
  const m = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.75, side: DoubleSide });
  rustLook(seeThrough(m, 'prop'), rushesLook);
  const cellOf = (z: number): Points => {
    const key = Math.floor(z / 14);
    if (!cells.has(key)) cells.set(key, new Points());
    return cells.get(key)!;
  };
  const clump = (x: number, z: number, big: number): void => {
    const p = cellOf(z), y = Math.max(landHeight(x, z) - 0.03, RIVER.bed), many = 7 + Math.floor(rng() * 5);
    for (let k = 0; k < many; k++) {
      const a = rng() * 6.2832, r = Math.sqrt(rng()) * 0.13, dry = rng() < 0.16;
      blade(p, x + Math.sin(a) * r, y, z + Math.cos(a) * r, (1.05 + rng() * 0.75) * big, 0.024 + rng() * 0.012, 0.12 + rng() * 0.42, a + (rng() - 0.5) * 1.4,
        dry ? DRY[k % 2] : LEAF[Math.floor(rng() * LEAF.length)], 1);
    }
    for (let k = 0, n = 1 + Math.floor(rng() * 4); k < n; k++) {
      const a = rng() * 6.2832, r = rng() * 0.1;
      stalk(p, x + Math.sin(a) * r, y, z + Math.cos(a) * r, (1.15 + rng() * 0.6) * big, 0.04 + rng() * 0.16, a, rng);
    }
  };
  const sedge = (x: number, z: number): void => {
    const p = cellOf(z), y = landHeight(x, z) - 0.02, many = 11 + Math.floor(rng() * 7);
    for (let k = 0; k < many; k++) {
      const a = rng() * 6.2832, r = rng() * 0.07;
      blade(p, x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.26 + rng() * 0.3, 0.011 + rng() * 0.005, 0.12 + rng() * 0.26, a, SEDGE[Math.floor(rng() * 3)], 0.8, 3);
    }
  };
  for (const side of [-1, 1]) for (let k = 6; k < last - 6; k += BEDS.every) {
    const bed = rng() < 0.62, middle = k + Math.floor(rng() * 4);
    if (bed) for (let n = 0, all = BEDS.clumps[0] + Math.floor(rng() * (BEDS.clumps[1] - BEDS.clumps[0])); n < all; n++) {
      const i = Math.min(last - 4, Math.max(4, middle + Math.round((rng() + rng() - 1) * BEDS.long)));
      const { x, z } = river.at(i, side * (river.edge(i, side) + 0.22 - rng() * 0.62) + (rng() - 0.5) * 0.1), px = x + (rng() - 0.5) * 0.3, pz = z + (rng() - 0.5) * 0.3;
      if (river.clear(px, pz, 0.5)) clump(px, pz, 0.8 + rng() * 0.35);
    }
    for (let n = 0; n < 9; n++) {
      const i = Math.min(last - 4, k + Math.floor(rng() * BEDS.every)), { x, z } = river.at(i, side * (river.edge(i, side) + 0.05 + rng() * 0.75));
      if (river.clear(x, z, 0.2)) sedge(x + (rng() - 0.5) * 0.3, z + (rng() - 0.5) * 0.3);
    }
  }
  for (const p of cells.values()) scene.add(p.mesh(m, 'bulrushes', 0.8));
}

// --- the lily pads --------------------------------------------------------------------------------------------------

/** Lily pads in three slow places by an edge, a few in flower. */
function lilies(scene: Node, river: River, dressed: LitMaterial): void {
  const rng = mulberry(551), p = new Points(), beds = [[0.2, 1], [0.44, -1], [0.83, 1]];
  for (const [share, side] of beds) for (let n = 0; n < 13; n++) {
    const k = Math.round(share * river.points + (rng() - 0.5) * 7), { x, z } = river.at(k, side * (river.edge(k, side) - 0.2 - rng() * 0.62));
    if (!river.clear(x, z, 0.6)) continue;
    const r = 0.09 + rng() * 0.1, turn = rng() * 6.2832, y = RIVER.water + 0.012 + rng() * 0.004, sides = 13;
    tone.set([0x4d7a35, 0x5d8a3c, 0x6b8c42, 0x7a7f3c][Math.floor(rng() * 4)]);
    const middle = p.put(x, y - 0.004, z, 0, 1, 0, 0, 0, tone.r * 1.25, tone.g * 1.25, tone.b * 1.1);
    for (let s = 0; s <= sides; s++) {
      const a = turn + 0.22 + s / sides * (6.2832 - 0.44), out = r * (0.96 + 0.06 * Math.sin(a * 5));
      p.put(x + Math.cos(a) * out, y + 0.003 + 0.004 * Math.sin(a * 3), z + Math.sin(a) * out, Math.cos(a) * 0.15, 1, Math.sin(a) * 0.15, 0, 0, tone.r * 0.8, tone.g * 0.8, tone.b * 0.8);
      if (s) p.index.push(middle, middle + s + 1, middle + s);
    }
    if (n % 5) continue;
    for (let ring = 0; ring < 2; ring++) for (let q = 0; q < 8; q++) {
      const a = turn + (q + ring / 2) / 8 * 6.2832, long = 0.062 - ring * 0.018, up = 0.03 + ring * 0.022, w = 0.32;
      const at = [[0, 0.004, 0], [long * 0.6, up * 0.5, -w], [long, up, 0], [long * 0.6, up * 0.5, w]].map(([out, h, da]) =>
        p.put(x + Math.cos(a + da) * out, y + 0.006 + h, z + Math.sin(a + da) * out, -Math.cos(a) * 0.4, 0.9, -Math.sin(a) * 0.4, 0, 0, 0.86, h > up * 0.9 ? 0.62 : 0.78, 0.76));
      p.index.push(at[0], at[2], at[1], at[0], at[3], at[2]);
    }
  }
  const mesh = p.mesh(dressed, 'lily pads', 0);
  mesh.castShadow = false;
  scene.add(mesh);
}

// --- the fish -------------------------------------------------------------------------------------------------------

/** a trout's outline, nose to tail: along it, its height and its width, shares of its length */
const BODY: readonly [number, number, number][] = [
  [0.5, 0.012, 0.012], [0.46, 0.07, 0.06], [0.38, 0.125, 0.098], [0.26, 0.17, 0.12], [0.1, 0.19, 0.122], [-0.08, 0.165, 0.1], [-0.24, 0.115, 0.066], [-0.35, 0.068, 0.034], [-0.4, 0.06, 0.02],
];

/** A trout `long` m, its middle at (x, y, z), facing `way`: `mark` its number and its turn, `every` how often it leaps. */
function trout(p: Points, x: number, y: number, z: number, long: number, way: { x: number; y: number }, mark: number, every: number): void {
  const sides = 8, cx = way.x * 0.5 + 0.5, cz = way.y * 0.5 + 0.5, gives = every / 100;
  const put = (along: number, up: number, out: number, ny: number, no: number): number =>
    p.put(x + (way.x * along - way.y * out) * long, y + up * long, z + (way.y * along + way.x * out) * long, -way.y * no, ny, way.x * no, mark, along * long, cx, cz, gives);
  let before: number[] = [];
  for (const [along, high, wide] of BODY) {
    const ring: number[] = [];
    for (let s = 0; s < sides; s++) {
      const a = s / sides * 6.2832, u = Math.sin(a), o = Math.cos(a);
      ring.push(put(along, u * high / 2, o * wide / 2, u, o));
    }
    if (before.length) for (let s = 0; s < sides; s++) {
      const n = (s + 1) % sides;
      p.index.push(before[s], ring[s], before[n], before[n], ring[s], ring[n]);
    }
    before = ring;
  }
  // (its fins, thin sheets: the tail's two lobes, the back's, one under it, a pair out behind its gills)
  const fin = (...points: [number, number, number][]): void => {
    const at = points.map(([along, up, out]) => put(along, up, out, 0.35, 0.8));
    for (let k = 2; k < at.length; k++) p.index.push(at[0], at[k - 1], at[k]);
  };
  fin([-0.38, 0, 0], [-0.4, 0.035, 0], [-0.56, 0.125, 0], [-0.5, 0, 0], [-0.56, -0.125, 0], [-0.4, -0.035, 0]);
  fin([0.12, 0.085, 0], [0.06, 0.17, 0], [-0.06, 0.12, 0], [-0.08, 0.075, 0]);
  fin([-0.18, -0.06, 0], [-0.26, -0.125, 0], [-0.3, -0.045, 0]);
  for (const s of [-1, 1]) fin([0.26, -0.05, s * 0.05], [0.14, -0.08, s * 0.15], [0.12, -0.06, s * 0.05]);
}

/** how many trout, how long (m), and how often the first three leap (s) */
const TROUT = { n: 34, small: 0.34, big: 0.58, leap: [17, 23, 29] };

/** The trout, in twos and threes along the river, and where the leapers rise. */
function fish(scene: Node, river: River): Leap[] {
  const rng = mulberry(3307), p = new Points(), leaps: Leap[] = [];
  let shoal = { k: 0, off: 0 };
  for (let n = 0; n < TROUT.n; n++) {
    const leaper = TROUT.leap[n] ?? 0;
    if (leaper) shoal = { k: Math.round(river.points * [0.36, 0.52, 0.66][n]), off: 0 };
    else if (n % 3 === 0) shoal = { k: 10 + Math.floor(rng() * (river.points - 20)), off: (rng() - 0.5) * 1.1 };
    const k = Math.min(river.points - 8, shoal.k + (leaper ? 0 : Math.floor(rng() * 4))), off = shoal.off + (leaper ? 0 : (rng() - 0.5) * 0.7);
    const { x, z } = river.at(k, off), way = river.way(k), turn = rng(), long = leaper ? TROUT.big : TROUT.small + rng() * (TROUT.big - TROUT.small);
    // (facing up the river, against its current)
    trout(p, x, RIVER.water - 0.1 - rng() * 0.08, z, long, { x: -way.x, y: -way.y }, n + (leaper ? turn : 0), leaper);
    if (leaper) leaps.push({ x: x - way.x * 0.1, z: z - way.y * 0.1, every: leaper, turn });
  }
  const m = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.35, side: DoubleSide });
  scene.add(p.mesh(rustLook(seeThrough(m, 'prop'), fishLook), 'trout', 1.5));
  return leaps;
}

/** Everything that lives in the river; returns where its fish leap. */
export function riverLife(scene: Node, river: River, dressed: LitMaterial): Leap[] {
  rushes(scene, river);
  lilies(scene, river, dressed);
  return fish(scene, river);
}

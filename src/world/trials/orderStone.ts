// The Wardens' order's stone: what every place of the Trials is built of, above the ground and under it, so the ruins
// behind the hall, the sunken stair, the chamber's altar and the Deep's shrines read as one people's work. A moulding
// is a profile swept round a plan (a square pier's or a round tier's), its arrises chipped and its hollows dark
// (`moulded`); their mark is the split diamond of bronze round a turquoise heart, as the columns' collars and the
// giant Wardens' brooches have it (`emblem`); and all of it is weathered in its vertices the same way (`aged`: each
// stone's own tone, blotches, water's streaks, moss on what faces up, dirt at its foot). The colours are shares of the
// material's own, about 1, so the village's limestone and the chamber's dressed stone each keep their light (`tone`).
import { floats, Geometry } from '../../engine/api/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../rockGeo';
import { creased } from './boulders';

/** One line of a moulding, foot to top: how far out of the plan it stands (m), its height (m) and its shade (1 the
 *  stone's own, less in a hollow). */
export type Moulding = readonly (readonly [out: number, y: number, shade?: number])[];

/** How a piece is weathered: its seed, its tone (a share of the material's), how mossy it is (0 to 1) and how far up
 *  its foot is dirtied (m, over y 0). */
export interface Weather { seed: number; tone?: number; moss?: number; foot?: number }

/** moss, as a share of the stone's colour: a dull yellow green that keeps the stone's grain */
const MOSS = [0.4, 0.56, 0.2] as const;
/** the emblem's bronze and its turquoise heart, as the columns' collars have them (columns.ts) */
const BRONZE = [1.42, 0.79, 0.27] as const, HEART = [0.26, 1.35, 1.46] as const;
/** a moulding's division along a side (m), its corners' chamfer (m), the crease between its lines (rad), and how deep
 *  its arrises are worn all along and chipped in places (m) */
const CUT = { every: 0.16, corner: 0.012, crease: 0.42, worn: 0.004, chip: 0.045 } as const;

/** A point of a plan: where it is and how it moves as the line stands out by a metre (a mitre at a corner). */
interface PlanPoint { x: number; z: number; outX: number; outZ: number; corner: number }

/** A rectangle `w` by `d` as a plan, its corners mitred and a finger's width off, its sides divided. */
function squarePlan(w: number, d: number): PlanPoint[] {
  const points: PlanPoint[] = [], hx = w / 2, hz = d / 2, c = Math.min(CUT.corner, w * 0.08, d * 0.08);
  const side = (from: [number, number], to: [number, number], out: (t: number) => [number, number]): void => {
    const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / CUT.every));
    for (let i = 0; i <= n; i++) {
      const t = i / n, [outX, outZ] = out(t);
      points.push({ x: from[0] + (to[0] - from[0]) * t, z: from[1] + (to[1] - from[1]) * t, outX, outZ,
        corner: i === 0 || i === n ? 1 : 0 });
    }
  };
  const along = (t: number): number => t * 2 - 1;
  side([-hx + c, hz], [hx - c, hz], (t) => [along(t), 1]);
  side([hx, hz - c], [hx, -hz + c], (t) => [1, -along(t)]);
  side([hx - c, -hz], [-hx + c, -hz], (t) => [-along(t), -1]);
  side([-hx, -hz + c], [-hx, hz - c], (t) => [-1, along(t)]);
  return points;
}

/** A round `r` m about as a plan, `sides` round. */
function roundPlan(r: number, sides: number): PlanPoint[] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU, outX = Math.sin(a), outZ = Math.cos(a);
    return { x: outX * r, z: outZ * r, outX, outZ, corner: 0 };
  });
}

/** `plan` with `lines` swept round it, chipped along its arrises by `wear` (0 none, 1 old), its foot and top closed
 *  (`open`: its top left open, a round out to `open` m from the middle). */
function swept(plan: PlanPoint[], lines: Moulding, weather: Weather, wear: number, open = 0): Geometry {
  const pos: number[] = [], colour: number[] = [], index: number[] = [], n = plan.length, s = weather.seed * 0.77;
  // (an arris: a line standing out past the ones beside it, by how sharply)
  const arris = lines.map(([out, y], k) => {
    const [po, py] = lines[Math.max(0, k - 1)], [no, ny] = lines[Math.min(lines.length - 1, k + 1)];
    if (k === 0) return 0.2;
    const ax = out - po, ay = y - py, bx = no - out, by = ny - y;
    const turn = (ax * by - ay * bx) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1));
    return Math.max(0, Math.min(1, turn));
  });
  const top = lines.length - 1;
  arris[top] = 1;
  for (const [k, [out, y, shade = 1]] of lines.entries()) {
    for (const p of plan) {
      const x = p.x + p.outX * out, z = p.z + p.outZ * out;
      const knock = Math.max(0, valueNoise3(x * 3.1 + s, y * 3.1, z * 3.1 - s, weather.seed) - 0.52) * 2.1;
      const nick = Math.max(0, valueNoise3(x * 9 - s, y * 9, z * 9, weather.seed + 1) - 0.6) * 0.5;
      const edge = Math.min(1.6, arris[k] * (1 + 0.6 * p.corner));
      const into = wear * edge * (CUT.worn + CUT.chip * (knock + nick)) + 0.003 * wear * valueNoise3(x * 5, y * 5, z * 5 + s, 7);
      const down = k === top ? into * 0.7 : k && arris[k] > 0.5 ? into * 0.3 : 0;
      pos.push(x - p.outX * into, y - down, z - p.outZ * into);
      // (a chip's fresh break paler than the weathered face)
      const lit = shade * (1 + 0.5 * Math.min(1, knock) * arris[k] * wear);
      colour.push(lit, lit, lit);
    }
  }
  for (let k = 0; k + 1 < lines.length; k++) {
    for (let i = 0; i < n; i++) {
      const a = k * n + i, b = k * n + ((i + 1) % n), c = a + n, d = b + n;
      index.push(a, b, c, c, b, d);
    }
  }
  // (closed: its top a fan off its last line drawn in a hand, so the middle keeps some lie of its own)
  const close = (row: number, up: boolean): void => {
    const start = row * n, y0 = lines[row][1], shade = (lines[row][2] ?? 1) * (up ? 1.04 : 0.5);
    let cx = 0, cz = 0;
    for (const p of plan) {
      cx += p.x / n;
      cz += p.z / n;
    }
    const ring = pos.length / 3;
    if (open && up) {
      for (const p of plan) {
        const long = Math.hypot(p.x, p.z) || 1;
        pos.push((p.x / long) * open, y0, (p.z / long) * open);
        colour.push(shade, shade, shade);
      }
      for (let i = 0; i < n; i++) index.push(start + i, start + ((i + 1) % n), ring + i, ring + i, start + ((i + 1) % n), ring + ((i + 1) % n));
      return;
    }
    pos.push(cx, y0 - (up ? 0.004 : 0), cz);
    colour.push(shade, shade, shade);
    for (let i = 0; i < n; i++) {
      const a = start + i, b = start + ((i + 1) % n);
      if (up) index.push(a, b, ring);
      else index.push(b, a, ring);
    }
  };
  close(0, false);
  close(top, true);
  const g = new Geometry().setIndex(index);
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  return aged(creased(g, CUT.crease), weather);
}

/** A moulding round a square pier `w` by `d` (m), its foot at 0, standing about its middle. */
export const moulded = (w: number, d: number, lines: Moulding, weather: Weather, wear = 1): Geometry =>
  swept(squarePlan(w, d), lines, weather, wear);

/** A moulding round a drum `r` m about, `sides` round; `open` leaves its top open in to that far from the middle. */
export const turnedStone = (r: number, lines: Moulding, weather: Weather, wear = 1, sides = 48, open = 0): Geometry =>
  swept(roundPlan(r, sides), lines, weather, wear, open);

/**
 * `g` (its normals made) weathered as `weather` says: its colours, shares of its material's own about 1, are what it
 * has (a hollow's shade, a chip's) times the stone's tone, blotched and specked, streaked where water ran down it,
 * mossed on what faces up and dirtied at its foot; its UVs boxed in metres (`texel` of the picture a metre).
 */
export function aged(g: Geometry, weather: Weather, texel = 0.5): Geometry {
  const p = g.attributes.position, normal = g.attributes.normal, had = g.attributes.color, s = weather.seed * 0.37;
  const pArr = p.array, nArr = normal.array, count = p.count;
  const hadArr = had ? had.array : null, hadSize = had ? had.itemSize : 0;
  const own = 0.88 + 0.24 * valueNoise3(s, 1.7, 4.1, 71), warm = 0.05 * (valueNoise3(4.3, s, 2.2, 72) - 0.5);
  const tone = (weather.tone ?? 1) * own, mossy = weather.moss ?? 0.6, invFoot = 1 / (weather.foot ?? 0.3);
  const w0 = 1 + warm, w2 = 1 - warm;
  const mossR = tone * MOSS[0], mossG = tone * MOSS[1], mossB = tone * MOSS[2];
  const colour = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const b = i * 3;
    const x = pArr[b], y = pArr[b + 1], z = pArr[b + 2], up = nArr[b + 1];
    const blotch = 0.76 + 0.46 * valueNoise3(x * 1.4 + s, y * 1.4, z * 1.4, 921);
    const speck = 0.9 + 0.2 * valueNoise3(x * 15 + s, y * 15, z * 15, 922);
    const streak = Math.max(0, valueNoise3(x * 5.5 + s, y * 0.5, z * 5.5, 923) - 0.55) * 1.7 * (1 - (up > 0 ? up : 0));
    const lichen = Math.max(0, valueNoise3(x * 2.7 - s, y * 2.7, z * 2.7, 924) - 0.66) * 1.6;
    const low = y <= 0 ? 1 : Math.max(0, 1 - y * invFoot);
    const patch = Math.max(0, valueNoise3(x * 3.1 + s, y * 3.1, z * 3.1, 925) - 0.44) * 3;
    const moss = Math.min(0.92, mossy * patch * (Math.max(0, up - 0.35) * 1.5 + low * 0.55));
    const k = tone * blotch * speck * (1 - 0.42 * streak) * (1 - 0.34 * low * low) * (1 + 0.3 * lichen);
    const invMoss = 1 - moss, mossShade = (0.7 + 0.5 * speck * blotch) * moss;
    const hb = hadArr ? i * hadSize : 0;
    const r0 = (hadArr ? hadArr[hb] : 1) * k * w0;
    const g0 = (hadArr ? hadArr[hb + 1] : 1) * k;
    const b0 = (hadArr ? hadArr[hb + 2] : 1) * k * w2;
    colour[b] = r0 * invMoss + mossR * mossShade;
    colour[b + 1] = g0 * invMoss + mossG * mossShade;
    colour[b + 2] = b0 * invMoss + mossB * mossShade;
  }
  g.setAttribute('color', floats(colour, 3));
  if (!g.attributes.uv) g.setAttribute('uv', floats(new Float32Array(count * 2), 2));
  boxUVs(g);
  const uvArr = g.attributes.uv.array;
  for (let i = 0; i < uvArr.length; i++) uvArr[i] *= texel;
  return g;
}

/** Flat triangles from corner lists (each its place and colour), with the attributes the order's stone has. */
export function soup(pos: number[], colour: number[]): Geometry {
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  boxUVs(g);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
  return g;
}

/**
 * The order's mark `size` m from its middle to its points, on a face at z 0 facing +z: a diamond of bronze standing
 * proud, split down its middle, a turquoise heart in it, in a worn stone border; `tone` as `aged`'s.
 */
export function emblem(size: number, tone = 1): Geometry {
  const pos: number[] = [], colour: number[] = [], tall = 1.3;
  const corners = [[0, tall], [-1, 0], [0, -tall], [1, 0]] as const;
  // (its rings from the border in: reach, height off the face, colour)
  const stone = [tone, tone, tone * 0.98], dark = stone.map((v) => v * 0.34);
  const metal = (k: number): number[] => BRONZE.map((v) => v * tone * k);
  const rings: [number, number, readonly number[]][] = [
    [1.3, 0, stone], [1.24, 0.1, stone], [1.08, 0.1, stone], [1.0, 0.02, dark], [0.95, 0.03, metal(0.6)], [0.84, 0.15, metal(1.15)],
    [0.56, 0.15, metal(1)], [0.42, 0.05, metal(0.4)], [0.36, 0.06, HEART.map((v) => v * tone)], [0, 0.26, HEART.map((v) => v * tone * 1.2)],
  ];
  const put = (ring: number, k: number, shade: number): void => {
    const [reach, out, c] = rings[ring], [u, v] = corners[k % 4];
    pos.push(u * reach * size, v * reach * size, out * size);
    colour.push(c[0] * shade, c[1] * shade, c[2] * shade);
  };
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let k = 0; k < 4; k++) {
      // (each facet its own light, as metal turned to it: the upper left brightest)
      const shade = 0.82 + 0.3 * (k === 0 ? 1 : k === 3 ? 0.6 : 0.15);
      for (const [ring, corner] of [[r, k], [r, k + 1], [r + 1, k], [r + 1, k], [r, k + 1], [r + 1, k + 1]]) put(ring, corner, shade);
    }
  }
  return soup(pos, colour);
}

/** how far a base's foot goes into the ground it stands on (m): a piece laid on a wall instead is raised by as much */
export const BASE_SUNK = 0.04;

/** The mouldings the order cuts, on a pier or a drum: a base's foot (up `h` m), a capital's flare (`h`, out `o`), a
 *  coping's roll and weathering. */
export const baseLines = (h: number, o: number): Moulding => [
  [o, -BASE_SUNK, 0.6], [o, h * 0.42, 0.9], [o * 0.82, h * 0.5, 1.08], [o * 0.6, h * 0.53, 0.5],
  [o * 0.66, h * 0.6, 0.8], [o * 0.72, h * 0.7, 1.05], [o * 0.6, h * 0.8, 1], [o * 0.3, h * 0.86, 0.55],
  [o * 0.14, h * 0.94, 0.9], [0, h, 1],
];
export const capitalLines = (h: number, o: number): Moulding => [
  [-0.03, 0, 0.7], [0.012, h * 0.06, 0.95], [0.02, h * 0.16, 1.05], [0.004, h * 0.22, 0.5], [o * 0.2, h * 0.38, 0.72],
  [o * 0.62, h * 0.56, 0.86], [o * 0.72, h * 0.6, 0.45], [o, h * 0.66, 0.95], [o, h * 0.95, 1.05], [o * 0.94, h, 1.1],
];
export const copingLines = (h: number, o: number): Moulding => [
  [-0.02, 0, 0.5], [o * 0.5, h * 0.08, 0.6], [o, h * 0.26, 0.92], [o, h * 0.52, 1.05], [o * 0.7, h * 0.62, 1], [o * 0.1, h, 1.08],
];

/** A piece's parts as one, each with what the order's stone has (place, normal, colour, uv) and unindexed. */
export function joinStone(parts: Geometry[]): Geometry {
  const plain = parts.map((part) => {
    const g = part.index ? part.toNonIndexed() : part;
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'color', 'uv'].includes(name)) g.deleteAttribute(name);
    }
    return g;
  });
  return mergeGeometries(plain);
}

/** a leaf's greens, as shares of the stone's colour (dark in the shade to pale on the light side) */
const LEAF = [[0.2, 0.34, 0.1], [0.3, 0.5, 0.14], [0.44, 0.62, 0.2], [0.52, 0.42, 0.16]] as const;

/** `g` (unindexed) with its points gathered to the first met in each cell of `cell` m and the triangles that leaves flat
 *  let go, its corners' normals and shades kept: a giant's carving at a man's size, whose folds and fingers were
 *  triangles smaller than a pixel. */
export function thinned(g: Geometry, cell: number): Geometry {
  const p = g.attributes.position, pArr = p.array, count = p.count, invCell = 1 / cell;
  let cap = 16;
  while (cap < count * 2) cap <<= 1;
  const mask = cap - 1;
  const buckets = new Int32Array(cap).fill(-1);
  const qx = new Int32Array(count), qy = new Int32Array(count), qz = new Int32Array(count);
  const first = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    const b = i * 3;
    const kx = Math.round(pArr[b] * invCell) | 0;
    const ky = Math.round(pArr[b + 1] * invCell) | 0;
    const kz = Math.round(pArr[b + 2] * invCell) | 0;
    let slot = (Math.imul(kx, 73856093) ^ Math.imul(ky, 19349663) ^ Math.imul(kz, 83492791)) & mask;
    for (;;) {
      const id = buckets[slot];
      if (id < 0) {
        buckets[slot] = i;
        qx[i] = kx; qy[i] = ky; qz[i] = kz;
        first[i] = i;
        break;
      }
      if (qx[id] === kx && qy[id] === ky && qz[id] === kz) {
        first[i] = id;
        break;
      }
      slot = (slot + 1) & mask;
    }
  }
  const keep = new Int32Array(count);
  let kept = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = first[i], b = first[i + 1], c = first[i + 2];
    if (a !== b && b !== c && c !== a) { keep[kept++] = i; keep[kept++] = i + 1; keep[kept++] = i + 2; }
  }
  const out = new Geometry();
  for (const name of Object.keys(g.attributes)) {
    const { array, itemSize } = g.attributes[name], data = new Float32Array(kept * itemSize);
    const useFirst = name === 'position';
    if (itemSize === 3) {
      for (let to = 0; to < kept; to++) {
        const at = (useFirst ? first[keep[to]] : keep[to]) * 3, d = to * 3;
        data[d] = array[at]; data[d + 1] = array[at + 1]; data[d + 2] = array[at + 2];
      }
    } else if (itemSize === 2) {
      for (let to = 0; to < kept; to++) {
        const at = (useFirst ? first[keep[to]] : keep[to]) * 2, d = to * 2;
        data[d] = array[at]; data[d + 1] = array[at + 1];
      }
    } else {
      for (let to = 0; to < kept; to++) {
        const at = (useFirst ? first[keep[to]] : keep[to]) * itemSize, d = to * itemSize;
        for (let k = 0; k < itemSize; k++) data[d + k] = array[at + k];
      }
    }
    out.setAttribute(name, floats(data, itemSize));
  }
  return out;
}

/**
 * Ivy grown over a wall's face (the plane z 0 facing +z, its foot at 0): `strands` runners from the points `from`
 * gives, each climbing `up` (1) or hanging (-1), wandering, its leaves small folded pairs of triangles turned out of
 * the wall and thinning to its tip; `on(x, y)` says how far the face stands out there, or null off the wall, where a
 * runner stops. Seen from both sides.
 */
export function ivy(seed: number, strands: number, from: (k: number, rng: () => number) => [x: number, y: number],
  long: number, up: 1 | -1, on: (x: number, y: number) => number | null): Geometry {
  const rng = mulberry(seed * 31 + 5), pos: number[] = [], colour: number[] = [];
  const tri = (a: number[], b: number[], c: number[], tint: readonly number[], k: number): void => {
    for (const q of [a, b, c, a, c, b]) {
      pos.push(q[0], q[1], q[2]);
      colour.push(tint[0] * k, tint[1] * k, tint[2] * k);
    }
  };
  for (let s = 0; s < strands; s++) {
    let [x, y] = from(s, rng), way = (rng() - 0.5) * 1.1;
    const reach = long * (0.45 + rng() * 0.55), step = 0.06;
    for (let d = 0; d < reach; d += step) {
      way = way * 0.93 + (rng() - 0.5) * 0.7;
      x += Math.sin(way) * step;
      y += Math.cos(way) * step * up;
      const out = on(x, y);
      if (out === null || y < 0.01) break;
      const thin = 1 - d / reach;
      for (let n = 0; n < 2 + (rng() < thin ? 1 : 0); n++) {
        const lx = x + (rng() - 0.5) * 0.13, ly = y + (rng() - 0.5) * 0.09, size = (0.034 + rng() * 0.04) * (0.55 + 0.6 * thin);
        if (on(lx, ly) === null) continue;
        const turn = Math.PI + (rng() - 0.5) * 2.4, c = Math.cos(turn), sn = Math.sin(turn), lift = 0.012 + rng() * 0.035;
        const at = (u: number, v: number, w: number): number[] => [lx + (u * c - v * sn) * size, ly + (u * sn + v * c) * size, out + w];
        const tint = LEAF[rng() < 0.08 ? 3 : Math.floor(rng() * 3)], k = 0.75 + rng() * 0.5;
        // (its rib low, its two halves folded up from it, its tip drooping)
        const root = at(0, -0.8, 0.004), tip = at(0, 1.15, lift * 0.7);
        tri(root, at(1, 0.05, lift + 0.014), tip, tint, k * 1.12);
        tri(root, tip, at(-1, 0.05, lift + 0.01), tint, k * 0.86);
      }
    }
  }
  return soup(pos, colour);
}

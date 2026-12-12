// The Known Lands in relief on the war table's sand (world/warTable.ts lays the table; world/warTableChart.ts is the
// chart traced from Kenneth's own in the library): its coasts and isles standing out of a sea shading from the
// shallows to the deep, the western and south-eastern ranges ridged and snow-capped, the river wound from the north
// down past Wardenhollow to the south bay, the roads worn into the land; the Thornwood's floor dark under its pines,
// the Crypt's dead grey ground round its castle's hill. On it the models (world/warTableModels.ts): the village, its
// bridge and well, the castle, the trees and graves, the banners naming the three places, two ships and the compass
// rose; and the war still planned on it, the defenders' red pieces holding Wardenhollow, the Crypt's black massed at
// its gate under their crowned leader, the arrows of their march and the sally to meet it.
//
// The chart is turned on the table so the lands lie along it, north to the right (+x) and east toward the near side
// (+z), and drawn a little longer north to south than it is (STRETCH) to fill the table's length. The chart's shapes
// are laid onto a raster two px a cell (the land, its distance from the coast either way, the river's and the roads'
// distances, the Crypt's and the Thornwood's soft edges) that every vertex of the relief reads.
import { CatmullRom3, floats, Geometry, LitMaterial, type Material, Mesh, type Node, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import {
  BANNERS, BRIDGE, CASTLE_HILL, CHART, type ChartAt, COASTS, COMPASS, COTTAGES, CRYPT_LANDS, DEAD_TREES, GRAVES, GROVES,
  MOUNTAINS, RIVER, ROADS, THORNWOOD, WELL,
} from './warTableChart';
import { banner, bridge, compassRose, cottage, cryptCastle, deadTree, grave, Kit, modelMats, pine, ship, well } from './warTableModels';

/** The field the map fills, in the table's frame: its half width (x), half depth (z), its middle's z, the sand's height. */
export interface MapField { half: number; deep: number; z: number; sand: number }

/** how much of the field's depth the chart's lands fill, and how much longer north to south they're drawn */
const FIT = 0.92, STRETCH = 1.2;
/** the sea's surface over the sand, the land's rise above it inland, the tallest mountain's above the land (m) */
const WATER = 0.014, LAND = 0.0095, MOUNT = 0.06;
/** the river: its half width (chart px), its water's height over the sea inland */
const RIVER_HALF = 4, RIVER_LEVEL = 0.0062;
/** the relief's grid: quads along x, along z (over the lands' length only: past them is sea) */
const GRID = [256, 180] as const;
/** the raster's cell (chart px) */
const CELL = 2;

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
};
const mix3 = (a: readonly number[], b: readonly number[], t: number): number[] => a.map((x, k) => x + (b[k] - x) * t);
const pairs = (flat: readonly number[]): ChartAt[] => {
  const out: ChartAt[] = [];
  for (let k = 0; k + 1 < flat.length; k += 2) out.push([flat[k], flat[k + 1]]);
  return out;
};

// ---- the raster ----

const RW = Math.ceil(CHART.w / CELL), RH = Math.ceil(CHART.h / CELL);

/** `poly` (closed, chart px) filled into `into` (cells whose middles are inside, by even-odd). */
function fill(poly: readonly ChartAt[], into: Uint8Array): void {
  for (let j = 0; j < RH; j++) {
    const y = (j + 0.5) * CELL, xs: number[] = [];
    for (let k = 0; k < poly.length; k++) {
      const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % poly.length];
      if ((ay <= y) !== (by <= y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(xs[k] / CELL - 0.5)), i1 = Math.min(RW - 1, Math.floor(xs[k + 1] / CELL - 0.5));
      for (let i = i0; i <= i1; i++) into[j * RW + i] ^= 1;
    }
  }
}

/** The cells along `line` (chart px) marked in `into`. */
function stroke(line: readonly ChartAt[], into: Uint8Array): void {
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, ay] = line[k], [bx, by] = line[k + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / (CELL / 2));
    for (let s = 0; s <= n; s++) {
      const i = Math.floor((ax + ((bx - ax) * s) / n) / CELL), j = Math.floor((ay + ((by - ay) * s) / n) / CELL);
      if (i >= 0 && j >= 0 && i < RW && j < RH) into[j * RW + i] = 1;
    }
  }
}

/** Each cell's distance (chart px) to the nearest marked cell of `seed`, by two chamfer passes. */
function distances(seed: Uint8Array): Float32Array {
  const d = new Float32Array(RW * RH), D2 = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : 1e9;
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) {
    const k = j * RW + i;
    let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + 1);
    if (j > 0) {
      v = Math.min(v, d[k - RW] + 1);
      if (i > 0) v = Math.min(v, d[k - RW - 1] + D2);
      if (i < RW - 1) v = Math.min(v, d[k - RW + 1] + D2);
    }
    d[k] = v;
  }
  for (let j = RH - 1; j >= 0; j--) for (let i = RW - 1; i >= 0; i--) {
    const k = j * RW + i;
    let v = d[k];
    if (i < RW - 1) v = Math.min(v, d[k + 1] + 1);
    if (j < RH - 1) {
      v = Math.min(v, d[k + RW] + 1);
      if (i < RW - 1) v = Math.min(v, d[k + RW + 1] + D2);
      if (i > 0) v = Math.min(v, d[k + RW - 1] + D2);
    }
    d[k] = v;
  }
  for (let i = 0; i < d.length; i++) d[i] *= CELL;
  return d;
}

/** `mask` softened: a box blur `r` cells each way, twice over (by running sums along rows, then columns). */
function softened(mask: Uint8Array, r: number): Float32Array {
  let a = Float32Array.from(mask);
  for (let pass = 0; pass < 4; pass++) {
    const b = new Float32Array(RW * RH), across = pass % 2 === 0, lines = across ? RH : RW, len = across ? RW : RH;
    const cell = (line: number, k: number): number => (across ? line * RW + k : k * RW + line);
    for (let line = 0; line < lines; line++) {
      let sum = 0;
      for (let k = 0; k < Math.min(r, len); k++) sum += a[cell(line, k)];
      for (let k = 0; k < len; k++) {
        if (k + r < len) sum += a[cell(line, k + r)];
        if (k - r - 1 >= 0) sum -= a[cell(line, k - r - 1)];
        b[cell(line, k)] = sum / (Math.min(len - 1, k + r) - Math.max(0, k - r) + 1);
      }
    }
    a = b;
  }
  return a;
}

/** The chart's raster: the coast's signed distance (px: + inland), the river's and the roads' distances, the Crypt's
 *  and the Thornwood's weights (0..1). Made once. */
interface Raster { coast: Float32Array; river: Float32Array; road: Float32Array; crypt: Float32Array; wood: Float32Array }
let raster: Raster | undefined;
function rasterOf(): Raster {
  if (raster) return raster;
  const land = new Uint8Array(RW * RH);
  for (const coast of COASTS) {
    const one = new Uint8Array(RW * RH);
    fill(pairs(coast), one);
    for (let i = 0; i < land.length; i++) land[i] |= one[i];
  }
  const sea = land.map((v) => 1 - v), inland = distances(sea), out = distances(land);
  const coast = new Float32Array(RW * RH);
  for (let i = 0; i < coast.length; i++) coast[i] = land[i] ? inland[i] - CELL / 2 : -(out[i] - CELL / 2);
  const riverLine = new Uint8Array(RW * RH), roadLines = new Uint8Array(RW * RH);
  stroke(pairs(RIVER), riverLine);
  for (const road of ROADS) stroke(pairs(road), roadLines);
  const crypt = new Uint8Array(RW * RH), wood = new Uint8Array(RW * RH);
  fill(pairs(CRYPT_LANDS), crypt);
  fill(pairs(THORNWOOD), wood);
  return (raster = { coast, river: distances(riverLine), road: distances(roadLines), crypt: softened(crypt, 4), wood: softened(wood, 5) });
}

/** `layer` read at chart (cx, cy), between its cells. */
function sample(layer: Float32Array, cx: number, cy: number): number {
  const fx = Math.min(Math.max(cx / CELL - 0.5, 0), RW - 1.001), fy = Math.min(Math.max(cy / CELL - 0.5, 0), RH - 1.001);
  const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, k = j * RW + i;
  const top = layer[k] + (layer[k + 1] - layer[k]) * tx, foot = layer[k + RW] + (layer[k + RW + 1] - layer[k + RW]) * tx;
  return top + (foot - top) * ty;
}

// ---- the relief ----

/** Ridges: value noise folded at its middle, three octaves, 0..1, sharp along its creases. */
function ridged(cx: number, cy: number): number {
  let sum = 0, amp = 0.55;
  for (const [f, salt] of [[16, 3], [7.5, 5], [3.6, 7]] as const) {
    const n = 1 - Math.abs(valueNoise3(cx / f, cy / f, 0.5, salt) * 2 - 1);
    sum += n * n * amp;
    amp *= 0.55;
  }
  return sum / 0.8;
}

/** The mountains' rise at chart (cx, cy) over the land (m), and how much of it is a peak's own (0..1, for the snow). */
function mountainsAt(cx: number, cy: number): { rise: number; peak: number } {
  let rise = 0, peak = 0;
  const [hx, hy] = CASTLE_HILL.at, hd = Math.hypot(cx - hx, cy - hy);
  const near = MOUNTAINS.filter(([mx, my, r]) => Math.abs(cx - mx) < r && Math.abs(cy - my) < r);
  if (!near.length && hd >= CASTLE_HILL.r) return { rise, peak };
  const crease = ridged(cx, cy);
  for (const [mx, my, r, high] of near) {
    const dx = cx - mx, dy = cy - my;
    // (a foot a little longer east to west, as the chart draws its ranges, its edge wavering)
    const d = Math.hypot(dx * 0.85, dy * 1.1) / (r * (0.9 + 0.2 * valueNoise3(cx / 9, cy / 9, 2, 11)));
    if (d >= 1) continue;
    const t = 1 - d, body = Math.pow(t, 1.7), h = MOUNT * high * body * (0.62 + 0.5 * crease * (0.35 + 0.65 * t));
    if (h > rise) { rise = Math.max(rise, h) + 0.25 * Math.min(rise, h); peak = Math.max(peak, t * high); }
    else rise += 0.25 * h;
  }
  if (hd < CASTLE_HILL.r) {
    // (the castle's hill: a broad dome, its top levelled for the walls)
    const t = 1 - hd / CASTLE_HILL.r, top = 1 - smooth(CASTLE_HILL.top * 0.7, CASTLE_HILL.top * 1.4, hd);
    const dome = MOUNT * CASTLE_HILL.high * Math.pow(t, 1.3) * (0.9 + 0.2 * crease * (1 - top));
    const level = MOUNT * CASTLE_HILL.high * Math.pow(1 - CASTLE_HILL.top / CASTLE_HILL.r, 1.3);
    rise = Math.max(rise, dome + (level - dome) * top);
  }
  return { rise, peak };
}

/** The river's water's height over the sea where the coast is `coast` px off (it falls to the sea at its mouth). */
const riverLevel = (coast: number): number => Math.min(RIVER_LEVEL, LAND * smooth(0, 10, coast) - 0.0012);

/** The relief's height over the sand at chart (cx, cy) (m), and what it's made of there. */
function reliefAt(cx: number, cy: number): { h: number; coast: number; peak: number; rise: number } {
  const R = rasterOf(), coast = sample(R.coast, cx, cy);
  if (coast < 0) return { h: WATER - 0.0004 - 0.0085 * smooth(0, 16, -coast), coast, peak: 0, rise: 0 };
  const inland = smooth(0, 8, coast);
  let h = WATER + 0.0004 + LAND * smooth(0, 10, coast);
  h += inland * (0.0032 * valueNoise3(cx / 38, cy / 38, 1, 13) + 0.0014 * valueNoise3(cx / 11, cy / 11, 1, 17)
    + 0.0005 * valueNoise3(cx / 4, cy / 4, 1, 19));
  const { rise, peak } = mountainsAt(cx, cy);
  h += inland * rise;
  // (the river's bed cut in under its water; the roads worn a little into the land)
  const river = sample(R.river, cx, cy);
  if (river < RIVER_HALF * 2.2) {
    const bed = WATER + riverLevel(coast) - 0.0026;
    h += (Math.min(h, bed) - h) * (1 - smooth(RIVER_HALF * 0.9, RIVER_HALF * 2.1, river));
  }
  h -= 0.0007 * (1 - smooth(1.5, 4, sample(R.road, cx, cy)));
  return { h, coast, peak, rise };
}

/** The colours of the land (r, g, b). */
const TINT = {
  floor: [0.5, 0.45, 0.35], beach: [0.86, 0.77, 0.56], grass: [0.45, 0.52, 0.27], meadow: [0.6, 0.6, 0.34],
  wood: [0.2, 0.3, 0.15], crypt: [0.37, 0.32, 0.31], ash: [0.27, 0.24, 0.25], rock: [0.52, 0.47, 0.41],
  crag: [0.34, 0.3, 0.27], snow: [0.93, 0.94, 0.97], road: [0.68, 0.57, 0.4], bank: [0.33, 0.3, 0.2],
} as const;

/** The land's colour at chart (cx, cy), its relief `r`, its normal's up `up`. */
function tintAt(cx: number, cy: number, r: ReturnType<typeof reliefAt>, up: number): number[] {
  if (r.coast < -1) return [...TINT.floor];
  const R = rasterOf(), n = valueNoise3(cx / 13, cy / 13, 3, 23), fine = valueNoise3(cx / 3.5, cy / 3.5, 3, 29);
  let c = mix3(TINT.grass, TINT.meadow, smooth(0.35, 0.85, n) * 0.8);
  c = mix3(c, TINT.wood, 0.85 * sample(R.wood, cx, cy) * (0.8 + 0.2 * fine));
  const crypt = sample(R.crypt, cx, cy);
  c = mix3(c, mix3(TINT.crypt, TINT.ash, smooth(0.3, 0.8, fine)), crypt);
  // (rock as the mountains rise and wherever it's steep, darker in the creases; snow on the tallest peaks' tops)
  const rocky = Math.max(smooth(0.004, 0.018, r.rise), smooth(0.82, 0.6, up));
  c = mix3(c, mix3(TINT.rock, TINT.crag, smooth(0.45, 0.15, ridged(cx, cy))), rocky);
  const snow = smooth(0.5, 0.62, r.peak + 0.12 * (fine - 0.5)) * smooth(0.55, 0.8, up) * smooth(MOUNT * 0.32, MOUNT * 0.45, r.rise);
  c = mix3(c, TINT.snow, snow);
  c = mix3(c, TINT.road, 0.85 * (1 - smooth(1.5, 3.5, sample(R.road, cx, cy))) * (1 - rocky));
  c = mix3(c, TINT.bank, 1 - smooth(RIVER_HALF, RIVER_HALF * 2.4, sample(R.river, cx, cy)));
  // (a beach where the land meets the sea, but for the cliffs under the mountains)
  c = mix3(c, TINT.beach, (1 - smooth(1, 4.5, r.coast)) * (1 - rocky));
  const shade = 0.9 + 0.2 * fine;
  return c.map((v) => v * shade);
}

/** Where things stand on the map: chart to the table's frame and back, and the ground's height there. */
export interface Placing {
  /** chart px to the table's (x, z) */
  at(c: ChartAt): [number, number];
  /** the ground's height (the table's y) at the table's (x, z) */
  ground(x: number, z: number): number;
  /** metres a chart px, across the chart (east to west) */
  k: number;
}

function placingOf(F: MapField): Placing {
  const k = (F.deep * 2 * FIT) / CHART.across, [mx, my] = CHART.middle;
  const toChart = (x: number, z: number): ChartAt => [mx + (z - F.z) / k, my - x / (k * STRETCH)];
  return {
    k,
    at: ([cx, cy]) => [(my - cy) * k * STRETCH, F.z + (cx - mx) * k],
    ground: (x, z) => F.sand + reliefAt(...toChart(x, z)).h,
  };
}

/** The relief as one mesh, coloured by its vertices; the triangles wholly under the sea's floor's shallows left out. */
function reliefGeometry(F: MapField, P: Placing): Geometry {
  const [nx, nz] = GRID, along = (CHART.middle[1] - 95) * P.k * STRETCH + 0.03;
  const positions: number[] = [], kept: boolean[] = [], reliefs: ReturnType<typeof reliefAt>[] = [], charts: ChartAt[] = [];
  const [mx, my] = CHART.middle;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * along * 2, z = F.z + (j / nz - 0.5) * F.deep * 2;
      const c: ChartAt = [mx + (z - F.z) / P.k, my - x / (P.k * STRETCH)], r = reliefAt(c[0], c[1]);
      positions.push(x, r.h, z);
      reliefs.push(r);
      charts.push(c);
      kept.push(r.h > WATER - 0.0025);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + nx + 1;
    if (kept[a] || kept[b] || kept[a + 1] || kept[b + 1]) index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const normal = g.getAttribute('normal'), colours: number[] = [];
  for (let v = 0; v < reliefs.length; v++) colours.push(...tintAt(charts[v][0], charts[v][1], reliefs[v], normal.getY(v)));
  g.setAttribute('color', floats(colours, 3));
  return g;
}

/** The sea over the whole field: a sheet at the water's height rippled a hair, shading from the pale shallows by the
 *  coasts (a line of foam on them) to the deep. */
function seaGeometry(F: MapField, P: Placing): Geometry {
  const nx = 220, nz = 118, positions: number[] = [], colours: number[] = [], index: number[] = [], R = rasterOf();
  const [mx, my] = CHART.middle, SHALLOW = [0.32, 0.6, 0.64], DEEP = [0.09, 0.22, 0.38], FOAM = [0.8, 0.88, 0.88];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * (F.half * 2 - 0.004), z = F.z + (j / nz - 0.5) * (F.deep * 2 - 0.004);
      const cx = mx + (z - F.z) / P.k, cy = my - x / (P.k * STRETCH), off = -sample(R.coast, cx, cy);
      positions.push(x, WATER + 0.0004 * Math.sin(x * 140 + z * 60) * Math.sin(z * 170 - x * 40), z);
      let c = mix3(SHALLOW, DEEP, smooth(0, 34, off) * (0.9 + 0.2 * valueNoise3(cx / 30, cy / 30, 4, 31)));
      c = mix3(c, FOAM, (1 - smooth(0, 3, Math.abs(off - 1))) * 0.7);
      colours.push(...c);
      if (i < nx && j < nz) {
        const a = j * (nx + 1) + i, b = a + nx + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('color', floats(colours, 3));
  g.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The river's water: a ribbon along its line over its cut bed, falling to the sea at its mouth. */
function riverGeometry(F: MapField, P: Placing): Geometry {
  const R = rasterOf(), line = pairs(RIVER).map((c) => { const [x, z] = P.at(c); return new Vec3(x, 0, z); });
  const curve = new CatmullRom3(line), N = 420, half = RIVER_HALF * P.k * 1.08, positions: number[] = [], index: number[] = [];
  const [mx, my] = CHART.middle;
  for (let k = 0; k <= N; k++) {
    const s = k / N, p = curve.getPointAt(s), d = curve.getTangentAt(s), side = new Vec3(-d.z, 0, d.x).normalize();
    const coast = sample(R.coast, mx + (p.z - F.z) / P.k, my - p.x / (P.k * STRETCH));
    const y = coast < 0 ? WATER + 0.0002 : WATER + Math.max(0.0002, riverLevel(coast));
    positions.push(p.x - side.x * half, y, p.z - side.z * half, p.x + side.x * half, y, p.z + side.z * half);
    if (k > 0) {
      const a = (k - 1) * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(positions, 3));
  g.setAttribute('uv', floats(new Array((positions.length / 3) * 2).fill(0), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The map's own materials, made once. */
interface MapMats { relief: Material; sea: Material; river: Material }
let mapMats: MapMats | undefined;
const mapMatsOf = (): MapMats => (mapMats ??= {
  relief: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92 }),
  sea: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.14, metalness: 0.1, envMapIntensity: 1.4 }),
  river: new LitMaterial({ color: 0x3e7896, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.4 }),
});

/** A mesh of `geo` in `mat` at the sand's height in `t`. */
function laid(t: Node, geo: Geometry, mat: Material, y: number, shadow: boolean): void {
  const mesh = new Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.castShadow = shadow;
  t.add(mesh);
}

/** Can a tree stand at chart (cx, cy): on land, off the river and the roads, clear of the village and the castle. */
function treeRoom(cx: number, cy: number): boolean {
  const R = rasterOf();
  return sample(R.coast, cx, cy) > 3 && sample(R.river, cx, cy) > RIVER_HALF + 4 && sample(R.road, cx, cy) > 4 &&
    Math.hypot(cx - CASTLE_HILL.at[0], cy - CASTLE_HILL.at[1]) > CASTLE_HILL.top * 1.6 &&
    COTTAGES.every(([hx, hy]) => Math.hypot(cx - hx, cy - hy) > 12) && mountainsAt(cx, cy).rise < MOUNT * 0.3;
}

/** The pieces of the war planned on the map: the defenders' red pawns at Wardenhollow and its bridge, the Crypt's
 *  black ones massed before its gate, their leader taller under a gilt crown; the arrows of the Crypt's march up the
 *  south road and of the sally from the village to meet it. */
function buildWar(kit: Kit, P: Placing): void {
  const O = modelMats();
  const pawn = (c: ChartAt, mat: Material, size = 1): void => {
    const [x, z] = P.at(c), y = P.ground(x, z) - 0.001;
    const body = shapes.lathe([[0.0001, 0], [0.0085, 0], [0.0085, 0.0028], [0.0056, 0.0052], [0.0034, 0.015], [0.006, 0.017],
      [0.0006, 0.018]].map(([r, h]) => new Vec2(r, h)), 14);
    kit.add(mat, body.scale(size, size, size).translate(x, y, z));
    kit.add(mat, shapes.sphere(0.0048, 12, 8).scale(size, size, size).translate(x, y + 0.0215 * size, z));
    if (size > 1.2) {
      const crown = y + 0.026 * size;
      kit.add(O.gilt, shapes.torus(0.0055, 0.0014, 5, 14).rotateX(Math.PI / 2).translate(x, crown, z));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        kit.add(O.gilt, shapes.cone(0.0014, 0.005, 4).translate(x + Math.cos(a) * 0.0055, crown + 0.0028, z + Math.sin(a) * 0.0055));
      }
    }
  };
  for (const c of [[360, 500], [404, 510], [420, 585], [350, 590], [372, 588], [300, 580]] as ChartAt[]) pawn(c, O.ours);
  for (const c of [[272, 612], [286, 626], [262, 632], [300, 640], [276, 646], [258, 600], [294, 600]] as ChartAt[]) pawn(c, O.theirs);
  pawn([246, 650], O.theirs, 1.6);
  const arrow = (course: readonly ChartAt[], mat: Material): void => {
    const curve = new CatmullRom3(course.map((c) => { const [x, z] = P.at(c); return new Vec3(x, 0, z); }));
    const N = 40, HEAD = 0.22, SHAFT = 0.0048, WIDE = 0.013, positions: number[] = [], index: number[] = [];
    for (let k = 0; k <= N; k++) {
      const s = k / N, p = curve.getPointAt(s), d = curve.getTangentAt(s), side = new Vec3(-d.z, 0, d.x).normalize();
      const head = s > 1 - HEAD ? (1 - s) / HEAD : -1, w = head >= 0 ? WIDE * head : SHAFT * Math.min(1, 0.6 + s * 3);
      const y = P.ground(p.x, p.z) + 0.0015;
      positions.push(p.x - side.x * w, y, p.z - side.z * w, p.x + side.x * w, y, p.z + side.z * w);
      if (k > 0) {
        const a = (k - 1) * 2;
        index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new Geometry();
    g.setAttribute('position', floats(positions, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    kit.add(mat, g);
  };
  arrow([[290, 660], [300, 610], [318, 570], [338, 548]], O.theirs);
  arrow([[232, 640], [216, 560], [250, 500], [300, 486]], O.theirs);
  arrow([[372, 556], [352, 590], [322, 612]], O.ours);
}

/** The Known Lands built onto the war table `t` over `F`, its sea, its relief, its river and all on it. */
export function buildKnownLands(t: Node, M: Mats, F: MapField): void {
  const P = placingOf(F), O = modelMats(), mats = mapMatsOf(), kit = new Kit(t), rng = mulberry(995);
  laid(t, reliefGeometry(F, P), mats.relief, F.sand, true);
  laid(t, seaGeometry(F, P), mats.sea, F.sand, false);
  laid(t, riverGeometry(F, P), mats.river, F.sand, false);
  const on = (c: ChartAt): [number, number, number] => { const [x, z] = P.at(c); return [x, P.ground(x, z), z]; };
  // (Wardenhollow: its cottages, its well, its bridge at the river's height)
  for (const [cx, cy, turn, size] of COTTAGES) cottage(kit, O, rng, ...on([cx, cy]), turn, size);
  well(kit, O, ...on(WELL));
  {
    const [x, , z] = on(BRIDGE.at), coast = sample(rasterOf().coast, ...BRIDGE.at);
    bridge(kit, O, x, F.sand + WATER + riverLevel(coast) - 0.001, z, BRIDGE.turn, 0.042);
  }
  // (the Thornwood's pines, set through its land where there's room, a few hundred; then the groves)
  {
    const [x0, y0, x1, y1] = [390, 95, 765, 425], placed: ChartAt[] = [], wood = rasterOf().wood;
    for (let tries = 0; tries < 9000 && placed.length < 330; tries++) {
      const cx = x0 + rng() * (x1 - x0), cy = y0 + rng() * (y1 - y0);
      if (sample(wood, cx, cy) < 0.55 || !treeRoom(cx, cy)) continue;
      if (placed.some(([px, py]) => Math.hypot(px - cx, py - cy) < 8.5)) continue;
      placed.push([cx, cy]);
      pine(kit, O, rng, ...on([cx, cy]), 0.85 + rng() * 0.45);
    }
  }
  for (const [gx, gy, n] of GROVES) {
    for (let k = 0, tries = 0; k < n && tries < 40; tries++) {
      const a = rng() * Math.PI * 2, r = k === 0 ? 0 : 6 + rng() * 6, cx = gx + Math.cos(a) * r, cy = gy + Math.sin(a) * r;
      if (!treeRoom(cx, cy)) continue;
      k++;
      pine(kit, O, rng, ...on([cx, cy]), 0.9 + rng() * 0.35);
    }
  }
  // (the Crypt: its castle on its hill's levelled top, its dead trees, its graves)
  cryptCastle(kit, O, ...on([CASTLE_HILL.at[0] - 4, CASTLE_HILL.at[1] - 16]), 0);
  for (const c of DEAD_TREES) deadTree(kit, O, rng, ...on(c), 0.9 + rng() * 0.4);
  for (let k = 0; k < 10; k++) {
    const cx = 60 + rng() * 280, cy = 640 + rng() * 300;
    if (sample(rasterOf().crypt, cx, cy) > 0.7 && treeRoom(cx, cy)) deadTree(kit, O, rng, ...on([cx, cy]), 0.6 + rng() * 0.3);
  }
  for (const [gx, gy, cross] of GRAVES) grave(kit, O, rng, ...on([gx, gy]), cross);
  // (the names over the three places)
  for (const b of BANNERS) banner(t, kit, M, O, b.name, ...on(b.at), b.device);
  // (two ships at sea, off the north and the south capes, and the compass rose where the chart has it)
  ship(kit, O, F.half * 0.84, F.sand + WATER, F.z - F.deep * 0.35, 2.6);
  ship(kit, O, -F.half * 0.86, F.sand + WATER, F.z + F.deep * 0.5, -0.4);
  {
    const [x, z] = P.at(COMPASS);
    compassRose(t, kit, M, O, x, F.sand + WATER, z, 0);
  }
  buildWar(kit, P);
  kit.finish();
}

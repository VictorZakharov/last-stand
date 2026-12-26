// Pure CPU ground-noise lattice and static ground-map bakers (worker-safe: zero engine/DOM bridge imports).
// Shared by `engine/looks/noiseTable.ts`, `engine/looks/meadow.ts`, `engine/looks/paving.ts`, and
// `world/villagePrebuild.worker.ts` so the sward and paving tint maps can be baked off the main thread during boot.
import type { Spot } from '../data/village';

/** cells a side of the lattice table, which the noise repeats after */
export const NOISE_SIDE = 256;

const hashOf = (x: number, y: number, a: number, b: number): number => {
  const s = Math.sin(x * a + y * b) * 43758.5453;
  return s - Math.floor(s);
};

/** a number as the nearest 32-bit float, a GPU's own */
const f32 = Math.fround;

const cut = new Float32Array(1);
const cutBits = new Uint32Array(cut.buffer);

/** a number as the 32-bit float next to it toward zero, where it isn't one itself */
function f32TowardZero(value: number): number {
  cut[0] = value;
  if (Math.abs(cut[0]) > Math.abs(value)) cutBits[0] -= 1;
  return cut[0];
}

function hashAsFloats(x: number, y: number): number {
  const dot = f32(f32(x * f32(127.1)) + y * f32(311.7));
  const turns = f32TowardZero(dot * f32(1 / (2 * Math.PI)));
  const part = turns - Math.floor(turns);
  const scaled = f32(f32(Math.sin(part * 2 * Math.PI)) * f32(43758.5453));
  return scaled - Math.floor(scaled);
}

const signedCell = (index: number): number => (index < NOISE_SIDE / 2 ? index : index - NOISE_SIDE);

const OTHER_SIDE = [
  '016602c603b005d006630668096f0a4c0b6a0d620d6b0e690e710f000f9b105e1293136b139513fc15c71637176f17dd186d1881',
  '18b11a371a481a4d1a821a921ab21ad01b391d211f4f1fb8225622972443256b275027582a1c2a6d2b4b2b542c082e022e2d2e32',
  '2f1e2f6f306d30c43106311431543334339d33af33b7346934713482349f34f1360c363b38283b143b3d3c833e523f3940164037',
  '40d041ce422c42e7430343544452453945eb45f94719479c47e94805484e4856487d48d649894a1a4af14c304c964d584d754e56',
  '4f224ff94ffd509a527d531e541c542454b554fb556f55b3561156cc57395779577f57e858375901591e596a59af59d059fd5bce',
  '5c3b5cbb5ccc5d225e205eff6015608360ea613d615a623b630163076322636e639863d463e26585661c663f666666bf689a68e0',
  '695469986ab16aee6af66b1e6b5e6b646c1c6d036d726d946d9c6de26de66fb370207066706a70b17107720572bb72e474fa7522',
  '753f756876207707775377c77a247a4b7ab57be87cbf7cc57ce67d397f037f437f498016814981b381b781fd841a8437843b84ab',
  '85de86bf86dc872f894389f98af78b4d8b5e8b988bb78bde8e1c8e3b8e6a8eaf8efb8fe2909a90a090e09108914d9266931e9364',
  '93fd94fb952e9598959c95e2964f977f981c9820986698909aa49ac19ae49b0c9b149b7b9c6a9cae9d289d689dde9df99dff9f32',
  '9f439f9c9fc3a07da201a220a22ea294a2e0a3c7a485a4c5a532a5eda703a7e2a8e0a918a981a9c7aa34ac01ac05ac4bacdcace4',
  'ae83ae89aff1aff9b04fb107b1deb328b381b3a8b46ab568b571b605b613b6e6b7acb88db8aab8fbb917b964b9d2b9e7b9ecbb11',
  'bbc7bc70bcc5bdacbdfdbe19c030c038c0c9c0eac1b0c2aec3d6c434c47dc5c3c5ecc65ac6c9c6d2c70dcac5caeacc61cc8fcd49',
  'cd51cd63cdcccdd1cfaccff6d03cd0aad17fd191d199d1e2d2ced2fed41dd56ad56bd595d693d6e4d7bbd819d9a8d9b0daaedab7',
  'db95deaae148e1b1e1b6e1bfe1c7e3dbe5c7e5e5e5f6e630e64ee67ee6b3e84fe87ae87fe893e8e1e923e936eac9eb4beb53ed95',
  'ee4fee6dee93ee9cf165f28ff297f2b4f596f5a4f5acf6b4f791f97df9cafa98fb30fc79fcc6fd50fe3aff55ff9affb0',
].join('');

function otherSideCells(): Set<number> {
  const cells = new Set<number>();
  for (let at = 0; at < OTHER_SIDE.length; at += 4) cells.add(parseInt(OTHER_SIDE.slice(at, at + 4), 16));
  return cells;
}

function mossByte(x: number, y: number, otherSide: Set<number>): number {
  const hash = hashAsFloats(signedCell(x), signedCell(y));
  if (otherSide.has(y * NOISE_SIDE + x)) return hash < 0.5 ? 255 : 0;
  return Math.round(hash * 255);
}

let tableBytes: Uint8Array | null = null;
let tableFloatsR: Float32Array | null = null;
let tableFloatsG: Float32Array | null = null;

/** Build or return the raw 256x256 RGBA hash lattice bytes (R: paving/blades, G: meadow mask, B: the moss). */
export function noiseTableBytes(): Uint8Array {
  if (tableBytes) return tableBytes;
  const data = new Uint8Array(NOISE_SIDE * NOISE_SIDE * 4);
  const floatsR = new Float32Array(NOISE_SIDE * NOISE_SIDE);
  const floatsG = new Float32Array(NOISE_SIDE * NOISE_SIDE);
  const otherSide = otherSideCells();
  for (let y = 0; y < NOISE_SIDE; y++) {
    for (let x = 0; x < NOISE_SIDE; x++) {
      const idx = y * NOISE_SIDE + x;
      const at = idx * 4;
      const r = Math.round(hashOf(x, y, 127.1, 311.7) * 255);
      const g = Math.round(hashOf(x, y, 269.5, 183.3) * 255);
      data[at] = r;
      data[at + 1] = g;
      data[at + 2] = mossByte(x, y, otherSide);
      data[at + 3] = 255;
      floatsR[idx] = r / 255;
      floatsG[idx] = g / 255;
    }
  }
  tableBytes = data;
  tableFloatsR = floatsR;
  tableFloatsG = floatsG;
  return data;
}

/** Raw 256x256 float tables (0..1) for tight pixel-baking loops. */
export function noiseTableFloats(): { r: Float32Array; g: Float32Array; side: number } {
  if (!tableFloatsR) noiseTableBytes();
  return { r: tableFloatsR!, g: tableFloatsG!, side: NOISE_SIDE };
}

/** CPU evaluator matching `noiseWgsl`'s `_r`/`_g` gather+smoothstep lattice to the byte. */
export function sampleNoiseTable(x: number, y: number, channel: 0 | 1): number {
  if (!tableFloatsR) noiseTableBytes();
  const src = channel === 0 ? tableFloatsR! : tableFloatsG!;
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const x0 = ix & 255, y0 = (iy & 255) << 8;
  const x1 = (ix + 1) & 255, y1 = ((iy + 1) & 255) << 8;
  const c00 = src[y0 + x0], c01 = src[y1 + x0];
  const a = c00 + (src[y0 + x1] - c00) * fx;
  const b = c01 + (src[y1 + x1] - c01) * fx;
  return a + (b - a) * fy;
}

/** Precomputed 1D lattice indices and smoothstep fractions for an axis of length `side`. */
interface AxisLut { i0: Int32Array; i1: Int32Array; f: Float32Array }

function preAxis(side: number, span: number, scale: number, off: number): AxisLut {
  const i0 = new Int32Array(side);
  const i1 = new Int32Array(side);
  const f = new Float32Array(side);
  const invSide = 1 / side;
  for (let k = 0; k < side; k++) {
    const x = (((k + 0.5) * invSide - 0.5) * span) * scale + off;
    const ix = Math.floor(x);
    let fx = x - ix;
    fx = fx * fx * (3 - 2 * fx);
    i0[k] = ix & 255;
    i1[k] = (ix + 1) & 255;
    f[k] = fx;
  }
  return { i0, i1, f };
}

/**
 * Bake the village sward RGBA splat map (R: warped mask, G: moisture, B: broken rock, A: plain mask) from blurred
 * mask pixels `src` (`side` x `side` RGBA) covering `[-half, +half]`. Uses precomputed 1D axis LUTs so the 2D loop
 * does zero `Math.floor` or smoothstep calls.
 */
export function bakeSwardPixels(src: Uint8ClampedArray | Uint8Array, side: number, half: number): Uint8Array {
  const out = new Uint8Array(side * side * 4);
  const span = half * 2;
  const invSpan = 1 / span;
  const invSide = 1 / side;
  const sideM1 = side - 1;
  const { r: tabR, g: tabG } = noiseTableFloats();
  const wxArr = new Float32Array(side);
  for (let k = 0; k < side; k++) wxArr[k] = ((k + 0.5) * invSide - 0.5) * span;
  const a045 = preAxis(side, span, 0.45, 0);
  const a045b = preAxis(side, span, 0.45, 17.3);
  const a17a = preAxis(side, span, 1.7, 5.1);
  const a17b = preAxis(side, span, 1.7, 41.7);
  const a015 = preAxis(side, span, 0.15, 0);
  const a09 = preAxis(side, span, 0.9, 4.0);
  const a052 = preAxis(side, span, 0.52, 19);
  const a048 = preAxis(side, span, 0.48, -3);

  const s045_0 = a045.i0, s045_1 = a045.i1, s045_f = a045.f;
  const s045b_0 = a045b.i0, s045b_1 = a045b.i1, s045b_f = a045b.f;
  const s17a_0 = a17a.i0, s17a_1 = a17a.i1, s17a_f = a17a.f;
  const s17b_0 = a17b.i0, s17b_1 = a17b.i1, s17b_f = a17b.f;
  const s015_0 = a015.i0, s015_1 = a015.i1, s015_f = a015.f;
  const s09_0 = a09.i0, s09_1 = a09.i1, s09_f = a09.f;
  const s052_0 = a052.i0, s052_1 = a052.i1, s052_f = a052.f;

  for (let row = 0; row < side; row++) {
    const wz = wxArr[row];
    const y045_0 = s045_0[row] << 8, y045_1 = s045_1[row] << 8, fy045 = s045_f[row];
    const y045b_0 = s045b_0[row] << 8, y045b_1 = s045b_1[row] << 8, fy045b = s045b_f[row];
    const y17a_0 = s17a_0[row] << 8, y17a_1 = s17a_1[row] << 8, fy17a = s17a_f[row];
    const y17b_0 = s17b_0[row] << 8, y17b_1 = s17b_1[row] << 8, fy17b = s17b_f[row];
    const y015_0 = s015_0[row] << 8, y015_1 = s015_1[row] << 8, fy015 = s015_f[row];
    const y09_0 = s09_0[row] << 8, y09_1 = s09_1[row] << 8, fy09 = s09_f[row];
    const y048_0 = a048.i0[row] << 8, y048_1 = a048.i1[row] << 8, fy048 = a048.f[row];
    const rowOff = row * side;
    for (let col = 0; col < side; col++) {
      const wx = wxArr[col];
      let c00: number, c01: number, a: number, b: number, fx: number;

      fx = s045_f[col]; c00 = tabG[y045_0 + s045_0[col]]; c01 = tabG[y045_1 + s045_0[col]];
      a = c00 + (tabG[y045_0 + s045_1[col]] - c00) * fx; b = c01 + (tabG[y045_1 + s045_1[col]] - c01) * fx;
      const sx = a + (b - a) * fy045 - 0.5;

      fx = s045b_f[col]; c00 = tabG[y045b_0 + s045b_0[col]]; c01 = tabG[y045b_1 + s045b_0[col]];
      a = c00 + (tabG[y045b_0 + s045b_1[col]] - c00) * fx; b = c01 + (tabG[y045b_1 + s045b_1[col]] - c01) * fx;
      const sy = a + (b - a) * fy045b - 0.5;

      fx = s17a_f[col]; c00 = tabG[y17a_0 + s17a_0[col]]; c01 = tabG[y17a_1 + s17a_0[col]];
      a = c00 + (tabG[y17a_0 + s17a_1[col]] - c00) * fx; b = c01 + (tabG[y17a_1 + s17a_1[col]] - c01) * fx;
      const qx = (a + (b - a) * fy17a - 0.5) * 0.4;

      fx = s17b_f[col]; c00 = tabG[y17b_0 + s17b_0[col]]; c01 = tabG[y17b_1 + s17b_0[col]];
      a = c00 + (tabG[y17b_0 + s17b_1[col]] - c00) * fx; b = c01 + (tabG[y17b_1 + s17b_1[col]] - c01) * fx;
      const qy = (a + (b - a) * fy17b - 0.5) * 0.4;

      let u = (wx + (sx + qx) * 1.4) * invSpan + 0.5;
      let v = (wz + (sy + qy) * 1.4) * invSpan + 0.5;
      if (u < 0) u = 0; else if (u > 1) u = 1;
      if (v < 0) v = 0; else if (v > 1) v = 1;
      const gx = u * side - 0.5, gy = v * side - 0.5;
      let x0 = gx >= 0 ? (gx | 0) : 0; if (x0 > sideM1) x0 = sideM1;
      let y0 = gy >= 0 ? (gy | 0) : 0; if (y0 > sideM1) y0 = sideM1;
      const x1 = x0 < sideM1 ? x0 + 1 : sideM1;
      const y1 = y0 < sideM1 ? y0 + 1 : sideM1;
      let mfx = gx - x0; if (mfx < 0) mfx = 0; else if (mfx > 1) mfx = 1;
      let mfy = gy - y0; if (mfy < 0) mfy = 0; else if (mfy > 1) mfy = 1;
      const r0Off = y0 * side, r1Off = y1 * side;
      const m00 = src[(r0Off + x0) * 4], m10 = src[(r0Off + x1) * 4];
      const m01 = src[(r1Off + x0) * 4], m11 = src[(r1Off + x1) * 4];
      const ma = m00 + (m10 - m00) * mfx;
      const mb = m01 + (m11 - m01) * mfx;

      fx = s015_f[col]; c00 = tabR[y015_0 + s015_0[col]]; c01 = tabR[y015_1 + s015_0[col]];
      a = c00 + (tabR[y015_0 + s015_1[col]] - c00) * fx; b = c01 + (tabR[y015_1 + s015_1[col]] - c01) * fx;
      const p0 = a + (b - a) * fy015;

      fx = s09_f[col]; c00 = tabR[y09_0 + s09_0[col]]; c01 = tabR[y09_1 + s09_0[col]];
      a = c00 + (tabR[y09_0 + s09_1[col]] - c00) * fx; b = c01 + (tabR[y09_1 + s09_1[col]] - c01) * fx;
      const p1 = a + (b - a) * fy09;

      fx = s052_f[col]; c00 = tabG[y048_0 + s052_0[col]]; c01 = tabG[y048_1 + s052_0[col]];
      a = c00 + (tabG[y048_0 + s052_1[col]] - c00) * fx; b = c01 + (tabG[y048_1 + s052_1[col]] - c01) * fx;
      const rock = a + (b - a) * fy048;

      const at = (rowOff + col) * 4;
      out[at] = (ma + (mb - ma) * mfy + 0.5) | 0;
      out[at + 1] = ((p0 * 0.6 + p1 * 0.4) * 255 + 0.5) | 0;
      out[at + 2] = ((rock * 0.72 + p1 * 0.28) * 255 + 0.5) | 0;
      out[at + 3] = src[at];
    }
  }
  return out;
}

/** Static village paving variation map defaults (512x512 RGBA8 covering [-56, +56] m). */
export const PAVING_SPAN = 112;
export const PAVING_SIDE = 512;
export const PAVING_SCALE = 1.25;

/** Stamp a broken band of earth and moss into the unused alpha along exposed curb runs. */
function vergeDecals(data: Uint8Array, edges: readonly Spot[][], side: number, span: number): void {
  const scale = side / span;
  for (const line of edges) for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1], [endX, endZ] = line[i];
    const count = Math.ceil(Math.hypot(endX - x, endZ - z) * scale * 2);
    for (let j = 0; j < count; j++) {
      const wx = x + (endX - x) * j / count, wz = z + (endZ - z) * j / count;
      const cx = (wx + span / 2) * scale, cy = (wz + span / 2) * scale;
      const damp = sampleNoiseTable(wx * 0.95, wz * 0.95, 1);
      const r = scale * (0.23 + 0.58 * damp);
      const r2 = r * r, invR = 1 / r;
      const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(side, Math.ceil(cy + r));
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(side, Math.ceil(cx + r));
      for (let y = y0; y < y1; y++) {
        const dy = y + 0.5 - cy, dy2 = dy * dy, rowOff = y * side;
        for (let px = x0; px < x1; px++) {
          const dx = px + 0.5 - cx, d2 = dx * dx + dy2;
          if (d2 >= r2) continue;
          const t = Math.sqrt(d2) * invR;
          const val = (255 * (1 - t * t * (3 - 2 * t)) + 0.5) | 0;
          const at = (rowOff + px) * 4 + 3;
          if (val > data[at]) data[at] = val;
        }
      }
    }
  }
}

/** Bake the village paving tint + verge decal RGBA map (`side` x `side`). */
export function bakePavingTintPixels(
  edges: readonly Spot[][], side = PAVING_SIDE, span = PAVING_SPAN, scale = PAVING_SCALE,
): Uint8Array {
  const data = new Uint8Array(side * side * 4);
  const { r: tabR } = noiseTableFloats();
  const invScale255 = 255 / scale;
  const a011 = preAxis(side, span, 0.11, 0);
  const a037 = preAxis(side, span, 0.37, 4.0);
  const a13 = preAxis(side, span, 1.3, 9.0);
  const a021 = preAxis(side, span, 0.21, 17.0);
  const s011_0 = a011.i0, s011_1 = a011.i1, s011_f = a011.f;
  const s037_0 = a037.i0, s037_1 = a037.i1, s037_f = a037.f;
  const s13_0 = a13.i0, s13_1 = a13.i1, s13_f = a13.f;
  const s021_0 = a021.i0, s021_1 = a021.i1, s021_f = a021.f;

  for (let row = 0; row < side; row++) {
    const y011_0 = s011_0[row] << 8, y011_1 = s011_1[row] << 8, fy011 = s011_f[row];
    const y037_0 = s037_0[row] << 8, y037_1 = s037_1[row] << 8, fy037 = s037_f[row];
    const y13_0 = s13_0[row] << 8, y13_1 = s13_1[row] << 8, fy13 = s13_f[row];
    const y021_0 = s021_0[row] << 8, y021_1 = s021_1[row] << 8, fy021 = s021_f[row];
    const rowOff = row * side;
    for (let col = 0; col < side; col++) {
      let c00: number, c01: number, a: number, b: number, fx: number;

      fx = s011_f[col]; c00 = tabR[y011_0 + s011_0[col]]; c01 = tabR[y011_1 + s011_0[col]];
      a = c00 + (tabR[y011_0 + s011_1[col]] - c00) * fx; b = c01 + (tabR[y011_1 + s011_1[col]] - c01) * fx;
      const n0 = a + (b - a) * fy011;

      fx = s037_f[col]; c00 = tabR[y037_0 + s037_0[col]]; c01 = tabR[y037_1 + s037_0[col]];
      a = c00 + (tabR[y037_0 + s037_1[col]] - c00) * fx; b = c01 + (tabR[y037_1 + s037_1[col]] - c01) * fx;
      const n1 = a + (b - a) * fy037;

      fx = s13_f[col]; c00 = tabR[y13_0 + s13_0[col]]; c01 = tabR[y13_1 + s13_0[col]];
      a = c00 + (tabR[y13_0 + s13_1[col]] - c00) * fx; b = c01 + (tabR[y13_1 + s13_1[col]] - c01) * fx;
      const n2 = a + (b - a) * fy13;

      fx = s021_f[col]; c00 = tabR[y021_0 + s021_0[col]]; c01 = tabR[y021_1 + s021_0[col]];
      a = c00 + (tabR[y021_0 + s021_1[col]] - c00) * fx; b = c01 + (tabR[y021_1 + s021_1[col]] - c01) * fx;
      const n3 = a + (b - a) * fy021;

      const broad = n0 * 0.55 + n1 * 0.3 + n2 * 0.15;
      let st = (n3 - 0.55) / 0.3;
      if (st < 0) st = 0; else if (st > 1) st = 1;
      const s = st * st * (3 - 2 * st) * 0.6;
      const shade = (0.72 + 0.46 * broad) * invScale255;
      const at = (rowOff + col) * 4;
      const rVal = (shade * (1 - 0.22 * s) + 0.5) | 0;
      const gVal = (shade * (1 - 0.26 * s) + 0.5) | 0;
      const bVal = (shade * (1 - 0.34 * s) + 0.5) | 0;
      data[at] = rVal > 255 ? 255 : rVal;
      data[at + 1] = gVal > 255 ? 255 : gVal;
      data[at + 2] = bVal > 255 ? 255 : bVal;
    }
  }
  vergeDecals(data, edges, side, span);
  return data;
}

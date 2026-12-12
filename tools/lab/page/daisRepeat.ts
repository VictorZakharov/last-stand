// `lab daisrepeat`: how much each biome's dais repeats itself, read off its picture from straight above (tools/lab).
// A tiled map laid across a floor repeats its blotches every tile (the Thornwood's rock a metre, the crypt's granite
// half of one): the eye catches it ("pattern too repetitive", #1353), and a count of the map's pixels never says it.
// The dais is pictured from above, its lighting taken out (the picture less its own blur, 0.35 m), and the picture's
// autocorrelation read along x and along z over the paving (the circle in the middle and the corners the obelisks
// stand on left out): how like itself the floor is, shifted by a distance. Its peak between 0.6 and 3.5 m (and the
// shift it falls at) is the repetition: near 0 where nothing repeats, 0.5 and over where a pattern does.
// `--canary` tiles one metre of the picture across it, which must read as repeating.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { ARENA } from '../../../src/data/balance';
import type { BiomeId } from '../../../src/data/biomes';

export interface DaisRepeatOptions {
  biomes?: BiomeId[];
  canary: boolean;
}

/** the picture's height covers this many metres of floor: the close-up lens's 30 degrees, from `DISTANCE` m up */
const DISTANCE = 24;
const SPAN = 2 * DISTANCE * Math.tan((15 * Math.PI) / 180);
/** the lags read (m), and the blur the lighting is taken out with (m) */
const LAGS = [0.6, 3.5] as const;
const BLUR = 0.35;
/** a repetition above this fails (the old Thornwood's read 0.4 to 0.6, see the PR) */
const LIMIT = 0.3;
/** the floor kept: the paving between the circle (m out from the middle) and the kerbs, off the obelisks' corners */
const CIRCLE = 4.5;
const CORNER = 1.8;
/** the kerbs' band (m in from the dais's edge), left out: its stones run along each side and the paving is what's read */
const KERB = 0.8;

/** A picture's greys, its width and height, read off its PNG. */
async function greys(png: string): Promise<{ g: Float32Array; w: number; h: number }> {
  const bitmap = await createImageBitmap(await (await fetch(png)).blob());
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const c = canvas.getContext('2d')!;
  c.drawImage(bitmap, 0, 0);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
  const g = new Float32Array(canvas.width * canvas.height);
  for (let i = 0; i < g.length; i++) g[i] = (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) / 255;
  return { g, w: canvas.width, h: canvas.height };
}

/** `g` less its box blur of `r` px (a running sum along each way) */
function highPass(g: Float32Array, w: number, h: number, r: number): Float32Array {
  const blur = (src: Float32Array, along: boolean): Float32Array => {
    const out = new Float32Array(src.length), n = along ? w : h, m = along ? h : w;
    for (let j = 0; j < m; j++) {
      let sum = 0, count = 0;
      const at = (i: number) => (along ? j * w + i : i * w + j);
      for (let i = 0; i < Math.min(r, n); i++) { sum += src[at(i)]; count++; }
      for (let i = 0; i < n; i++) {
        if (i + r < n) { sum += src[at(i + r)]; count++; }
        if (i - r - 1 >= 0) { sum -= src[at(i - r - 1)]; count--; }
        out[at(i)] = sum / count;
      }
    }
    return out;
  };
  const soft = blur(blur(g, true), false), out = new Float32Array(g.length);
  for (let i = 0; i < g.length; i++) out[i] = g[i] - soft[i];
  return out;
}

/** What the dais's own meshes (named `<biome> dais ...`) weigh: draws, triangles and the bytes of their vertices. */
function daisWeight(biome: BiomeId): string {
  let meshes = 0, triangles = 0, bytes = 0;
  G.arena.groupOf(biome).traverse((o) => {
    const mesh = o as unknown as { name: string; isMesh?: boolean; geometry?: { attributes: Record<string, { count: number; itemSize: number }>; index: { count: number } | null } };
    if (!mesh.isMesh || !new RegExp(`^${biome} dais`).test(mesh.name) || !mesh.geometry) return;
    const { attributes, index } = mesh.geometry;
    const position = attributes.position;
    meshes++;
    triangles += (index ? index.count : position.count) / 3;
    for (const a of Object.values(attributes)) bytes += a.count * a.itemSize * 4;
  });
  return `${meshes} meshes, ${Math.round(triangles)} triangles, ${(bytes / 1024).toFixed(0)} KB of vertices`;
}

export interface Repeat { peak: number; at: number; axis: 'x' | 'z'; samples: number }

/** The strongest autocorrelation of `g`'s paving (`keep`: which pixels count) along x and z, between the lags. */
export function repetition(g: Float32Array, w: number, h: number, ppm: number, keep: (x: number, y: number) => boolean): Repeat {
  const f = highPass(g, w, h, Math.max(2, Math.round(BLUR * ppm)));
  const best: Repeat = { peak: -1, at: 0, axis: 'x', samples: 0 };
  for (const axis of ['x', 'z'] as const) {
    for (let lag = Math.round(LAGS[0] * ppm); lag <= Math.round(LAGS[1] * ppm); lag += 1) {
      let ab = 0, aa = 0, bb = 0, n = 0;
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
        const x2 = axis === 'x' ? x + lag : x, y2 = axis === 'z' ? y + lag : y;
        if (x2 >= w || y2 >= h || !keep(x, y) || !keep(x2, y2)) continue;
        const a = f[y * w + x], b = f[y2 * w + x2];
        ab += a * b; aa += a * a; bb += b * b; n++;
      }
      if (n < 2000) continue;
      const rho = ab / Math.sqrt(aa * bb || 1);
      if (rho > best.peak) { best.peak = rho; best.at = lag / ppm; best.axis = axis; best.samples = n; }
    }
  }
  return best;
}

export async function daisRepeat(lab: Lab, options: DaisRepeatOptions): Promise<Report> {
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const was = G.arena.biome;
  const half = ARENA.daisHalf;
  try {
    for (const biome of options.biomes ?? (['forest', 'crypt'] as BiomeId[])) {
      if (G.arena.biome !== biome) G.arena.setBiome(biome);
      await lab.setup({ at: [12, 22], facing: 0 });
      const moment = lab.picture(`${biome} dais from above`, ['plan'], [], { at: new Vec3(0, ARENA.daisHeight, 0), distance: DISTANCE });
      moments.push(moment);
      const { g, w, h } = await greys(moment.tiles[0].png);
      const ppm = h / SPAN;
      // (the picture's middle is the dais's: the hero is off it, the camera over its middle)
      const keep = (x: number, y: number) => {
        const mx = (x - w / 2) / ppm, mz = (y - h / 2) / ppm;
        return Math.max(Math.abs(mx), Math.abs(mz)) < half - KERB && Math.hypot(mx, mz) > CIRCLE
          && !(Math.abs(mx) > half - CORNER && Math.abs(mz) > half - CORNER);
      };
      const found = await repetition(g, w, h, ppm, keep);
      lines.push(`${biome} dais's own meshes: ${daisWeight(biome)}`);
      lines.push(`${biome}: repetition ${found.peak.toFixed(2)} at ${found.at.toFixed(2)} m along ${found.axis} (${found.samples} pairs, ${ppm.toFixed(0)} px a metre)`);
      if (found.peak > LIMIT) problems.push(`${biome}: the dais's paving repeats itself (${found.peak.toFixed(2)} at ${found.at.toFixed(2)} m along ${found.axis}, over ${LIMIT})`);
      if (options.canary) {
        // one metre of the picture tiled across it: it must read as repeating
        const side = Math.round(ppm), tiled = new Float32Array(g.length), x0 = Math.round(w / 2 - 2 * ppm), y0 = Math.round(h / 2 - 2 * ppm);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiled[y * w + x] = g[(y0 + (y % side)) * w + x0 + (x % side)];
        const caught = repetition(tiled, w, h, ppm, keep);
        lines.push(`${biome} canary (a metre tiled): ${caught.peak.toFixed(2)} at ${caught.at.toFixed(2)} m`);
        if (!(caught.peak > 0.7)) problems.push(`${biome}: the canary, a metre tiled across the picture, read only ${caught.peak.toFixed(2)}`);
      }
    }
  } finally {
    if (G.arena.biome !== was) G.arena.setBiome(was);
  }
  return { text: lines.join('\n'), problems, moments };
}

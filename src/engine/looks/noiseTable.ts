// The ground's value noise read from a table: the village's paving and meadow made their noise of `fract(sin(...))`
// hashes, four a value, 32 a pixel of the sward and 20 of the paving, a phone's lit pass paying each in full (the
// S25 at Very low, SBW3-8M8S: the paving 1.57 ms and the sward 1.51 of a 22 ms frame). Here both hashes are worked
// out once for a 256 by 256 lattice, red the paving's and the blades' (127.1, 311.7), green the meadow's mask's
// (269.5, 183.3), and a value is one gather of its four corners, eased between them as before.
// Its pattern repeats every 256 cells (42 m at the sward's finest, 6.1 a metre), and its corners are a GPU's own
// rounding of the same formula no longer: the same on every device.
// Blue is the Thornwood's moss's lattice (looks/forest.ts): the first hash again, worked out in 32-bit floats as
// its shader worked it out, for the cells from -128 to 127 each way, so the moss lies where it lay.
import { DataTexture, RepeatWrapping, RGBAFormat } from '../api/index.ts';
import { NOISE_SIDE, noiseTableBytes, noiseTableFloats, sampleNoiseTable } from '../../core/groundBakes.ts';

export { noiseTableFloats, sampleNoiseTable };

/** cells a side of the table, which the noise repeats after */
const SIDE = NOISE_SIDE;

let table: DataTexture | null = null;

/** Seed the 256×256 noise table from worker-computed bytes so `noiseTable()` skips `noiseTableBytes()` on the page. */
export function seedNoiseTable(bytes: Uint8Array): void {
  if (table) return;
  table = new DataTexture(bytes, SIDE, SIDE, RGBAFormat);
  table.wrapS = table.wrapT = RepeatWrapping;
  table.needsUpdate = true;
}

/** The table (64 thousand cells, 256 KB as bytes on the GPU), made the first time it's asked for. */
export function noiseTable(): DataTexture {
  if (table) return table;
  table = new DataTexture(noiseTableBytes(), SIDE, SIDE, RGBAFormat);
  table.wrapS = table.wrapT = RepeatWrapping;
  table.needsUpdate = true;
  return table;
}

/** WebGL2 (GLSL ES 3.00) lacks `textureGather`, so read the same 4 wrapped lattice corners via `textureLoad`. */
function noiseGatherWebgl(name: string, map: string, ch: 0 | 1 | 2): string {
  const swizzle = ch === 0 ? 'r' : ch === 1 ? 'g' : 'b';
  return `{
  let i0 = vec2i(floor(p)) & vec2i(${SIDE - 1});
  let i1 = (i0 + vec2i(1, 1)) & vec2i(${SIDE - 1});
  let c = vec4f(
    textureLoad(${map}, vec2i(i0.x, i1.y), 0).${swizzle},
    textureLoad(${map}, vec2i(i1.x, i1.y), 0).${swizzle},
    textureLoad(${map}, vec2i(i1.x, i0.y), 0).${swizzle},
    textureLoad(${map}, vec2i(i0.x, i0.y), 0).${swizzle},
  );
  return ${name}_mix(c, p);
}`;
}

/** WGSL: `<name>_r(p)`, `<name>_g(p)` and `<name>_b(p)`, the value noise at `p` of the table's red (the paving's
 *  and the blades' hash), green (the mask's) and blue (the moss's), from the table bound as `map`. One gather a
 *  value brings its four corners as they are, blended here in full precision: the sampler's own blend weighs them
 *  in 256ths, steps the paving's choice between its stones' offsets would show. When `webgl` is true, uses four
 *  `textureLoad` reads instead of `textureGather` (GLSL ES 3.00 has no `textureGather`). */
export const noiseWgsl = (name: string, map: string, webgl = false): string => /* wgsl */ `
fn ${name}_mix(c: vec4f, p: vec2f) -> f32 {
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  // (a gather's corners: w at i, z at i + x, x at i + y, y at i + x + y)
  return mix(mix(c.w, c.z, f.x), mix(c.x, c.y, f.x), f.y);
}
fn ${name}_r(p: vec2f) -> f32 ${webgl ? noiseGatherWebgl(name, map, 0) : `{
  return ${name}_mix(textureGather(0, ${map}, samp, (floor(p) + 1.0) / ${SIDE.toFixed(1)}), p);
}`}
fn ${name}_g(p: vec2f) -> f32 ${webgl ? noiseGatherWebgl(name, map, 1) : `{
  return ${name}_mix(textureGather(1, ${map}, samp, (floor(p) + 1.0) / ${SIDE.toFixed(1)}), p);
}`}
fn ${name}_b(p: vec2f) -> f32 ${webgl ? noiseGatherWebgl(name, map, 2) : `{
  return ${name}_mix(textureGather(2, ${map}, samp, (floor(p) + 1.0) / ${SIDE.toFixed(1)}), p);
}`}
`;

const NOISE_GATHER_RE = /\{\s*return\s+([a-zA-Z0-9_]+)_mix\(textureGather\(([012]),\s*([a-zA-Z0-9_]+),\s*samp,\s*\(floor\(p\)\s*\+\s*1\.0\)\s*\/\s*256\.0\),\s*p\);\s*\}/g;

/** Rewrites module-load `noiseWgsl` `textureGather` calls to GLSL ES 3.00-safe `textureLoad` reads on WebGL2. */
export function noiseWgslForWebgl(hooks: string): string {
  if (!hooks.includes('textureGather(')) return hooks;
  return hooks.replace(NOISE_GATHER_RE, (_m, name: string, ch: string, map: string) =>
    noiseGatherWebgl(name, map, Number(ch) as 0 | 1 | 2));
}

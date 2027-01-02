// The village's meadow under the Rust engine: `world/meadowNodes.ts`'s nodes as WGSL for the engine's hooks, written
// line for line: the blades placed from their instance's cell (`BLADES`), and the ground's sward under them (`SWARD`).
// A blade is placed once a frame (`place_hook`: where it roots, whether it's shown, how tall, which way it leans),
// by a pass of the engine's ahead of the draw, and only those kept are drawn, each vertex shaping the blade from
// what was placed (`vertex_hook`). Placed at every vertex, a blade of nine was placed nine times in every pass
// that drew it, one dropped as often as one kept: on a phone over the shoulder at Very low the grass was 8.4 ms
// of a 16.8 ms frame, 1.7 of it its shading (J0RW-1EP5, SSB2-NWEB).
import {
  CanvasTexture, ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, RGBAFormat, Texture, type DataImage,
} from '../api/index.ts';
import type { BladeNumbers, BladeUniforms } from '../../world/meadowNodes';
import { RELIEF, reliefNumbers } from './relief';
import { LANTERN_POOLS, type LanternPools } from './lanternPools';
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';
import { SHORE } from './shore';
import { TUNE } from '../globals';
import { ONE_GRASS } from '../../world/meadowOne';
import { noiseTable, noiseWgsl } from './noiseTable';
import { bakeSwardPixels } from '../../core/groundBakes';
import { SOLID_RANGE } from '../../world/meadowSolids';
import { landHeight } from '../../world/villageLand';

/** the land's height as the mask's blue holds it: its lowest, and how far over that the blue reaches (m) */
const LAND = { low: -0.6, span: 2.2 };

/** each mask with the solids' map in its green, made the first time it's asked for (both are made once, at build) */
const packed = new WeakMap<Texture, DataTexture>();

/**
 * The meadow's softened mask (its red, as the grass reads it) with the lowest solid over each of its texels in its
 * green: the solids' cells (12.5 cm, `SOLID_CELL`) under a texel (the mask's, 18.75 cm over the village's 96 m), their
 * lowest, so it holds a blade under anything a finer read would. As big on the GPU as the mask alone (512 x 512, 1 MB),
 * where a map of its own would add one the stages placing a blade can't read. Its blue holds how high the land lies there
 * (`LAND`), which every blade stands on.
 */
/** Cached RGBA pixels read once from a mask canvas so `bakeSwardMap` and `maskWithSolids` never call `getImageData` twice. */
const maskPixelsCache = new WeakMap<Texture, Uint8ClampedArray | Uint8Array>();

/** Seed precomputed blurred mask pixels (e.g. from a worker) for `mask` so `maskWithSolids` never reads back a canvas. */
export function seedMaskPixels(mask: Texture, pixels: Uint8ClampedArray | Uint8Array): void {
  maskPixelsCache.set(mask, pixels);
}

/** Seed precomputed sward splat map bytes (e.g. from a worker) for `mask` so `bakeSwardMap` is O(1) on the main thread. */
export function seedSwardMap(mask: Texture, bytes: Uint8Array, side: number): void {
  const tex = new DataTexture(bytes, side, side, RGBAFormat);
  tex.colorSpace = NoColorSpace;
  tex.minFilter = tex.magFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  swardBaked.set(mask, tex);
}

function maskPixelsOf(mask: Texture): Uint8ClampedArray | Uint8Array {
  let cached = maskPixelsCache.get(mask);
  if (!cached) {
    const img = mask.image as HTMLCanvasElement | DataImage;
    if ('data' in img && img.data) {
      cached = img.data as Uint8Array;
    } else {
      const canvas = img as HTMLCanvasElement;
      cached = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    }
    maskPixelsCache.set(mask, cached);
  }
  return cached;
}

function maskWithSolids(mask: Texture, solids: DataTexture, half: number): DataTexture {
  let made = packed.get(mask);
  if (made) return made;
  const img = mask.image as { width: number };
  const side = img.width;
  const bytes = new Uint8Array(maskPixelsOf(mask));
  const image = solids.image as DataImage;
  const data = image.data as Uint8Array, width = image.width;
  const ratio = width / side;
  const wMax = width - 1;
  const c0s = new Int32Array(side);
  const c1s = new Int32Array(side);
  for (let col = 0; col < side; col++) {
    c0s[col] = Math.floor(col * ratio);
    const c1 = Math.ceil((col + 1) * ratio) - 1;
    c1s[col] = c1 < wMax ? c1 : wMax;
  }
  for (let row = 0; row < side; row++) {
    const r0 = Math.floor(row * ratio);
    const r1Raw = Math.ceil((row + 1) * ratio) - 1;
    const r1 = r1Raw < wMax ? r1Raw : wMax;
    const rowOut = row * side;
    for (let col = 0; col < side; col++) {
      const c0 = c0s[col], c1 = c1s[col];
      let lowest = 255;
      for (let r = r0; r <= r1; r++) {
        const rOff = r * width;
        for (let c = c0; c <= c1; c++) {
          const v = data[rOff + c];
          if (v < lowest) lowest = v;
        }
      }
      bytes[(rowOut + col) * 4 + 1] = lowest;
      const land = landHeight(((col + 0.5) / side - 0.5) * 2 * half, ((row + 0.5) / side - 0.5) * 2 * half);
      bytes[(rowOut + col) * 4 + 2] = Math.round(Math.min(1, Math.max(0, (land - LAND.low) / LAND.span)) * 255);
    }
  }
  made = new DataTexture(bytes, side, side, RGBAFormat);
  made.colorSpace = NoColorSpace;
  made.minFilter = made.magFilter = LinearFilter;
  made.wrapS = made.wrapT = ClampToEdgeWrapping;
  made.generateMipmaps = false;
  made.needsUpdate = true;
  packed.set(mask, made);
  return made;
}

/** The one grass's numbers as a ring is drawn (`world/meadowOne.ts`): the camera's height over the ground and
 *  how far from it all the grass is kept, and the least share of it kept however far. */
export interface OneNow { high: number; reach: number; least: number; tuft: number; pixel: number; wind: number }

/** where a ring's numbers are in `m.c`, in floats */
const AT = { origin: 0, focus: 2, eye: 4, cell: 6, wider: 7, band: 8, combed: 12, side: 13, byStrand: 14, strandsBy: 15,
  time: 16, half: 17, widthInCells: 18, grows: 19, strandCut: 20, strandsRise: 21, cuts: 22, unshaded: 23, plain: 24,
  one: 25, reach: 26, fall: 27, high: 28, least: 29, pixel: 30, tuft: 31, room: 32, solidRange: 33, untufted: 34,
  held: 35 };

/** a tuft's card as `world/meadow.ts` has it (its `TUFT_*`): the bins across it, two blades rooted in each, how far
 *  a half's blades fan out, a blade's half width at its root as a share of the card's, the card's width against a
 *  whole blade's, how much taller a tuft stands, and how its blades rise through a hand-over */
const TUFT = { bins: 14, fan: 0.3, blade: 0.2, card: 2.2, taller: 1.75, rise: 0.55, grows: 0.15 };
const TUFT_WGSL = `
const TUFT_BINS = ${TUFT.bins.toFixed(1)};
const TUFT_FAN = ${TUFT.fan};
const TUFT_BLADE = ${TUFT.blade};
const TUFT_CARD = ${TUFT.card};
const TUFT_TALLER = ${TUFT.taller};
const TUFT_RISE = ${TUFT.rise};
const TUFT_GROWS = ${TUFT.grows};
`;

const SHARED = /* wgsl */ `
fn blade_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
${noiseWgsl('ground_noise', 't_extra1')}
// (the value noises read from the table, noiseTable.ts: red the blades' hash, green the mask's)
fn blade_noise(p: vec2f) -> f32 { return ground_noise_r(p); }
fn meadow_noise(p: vec2f) -> f32 { return ground_noise_g(p); }
fn mask_at(uv: vec2f) -> f32 { return textureSampleLevel(t_extra0, samp, uv, 0.0).r; }
/// The mask's grass at xz (0 to 1), its edges made ragged.
fn meadow_at(xz: vec2f, span: f32) -> f32 {
  let slow = vec2f(meadow_noise(xz * 0.45), meadow_noise(xz * 0.45 + 17.3)) - 0.5;
  let quick = (vec2f(meadow_noise(xz * 1.7 + 5.1), meadow_noise(xz * 1.7 + 41.7)) - 0.5) * 0.4;
  let read = mask_at((xz + (slow + quick) * 1.4) / (span * 2.0) + 0.5);
  let cut = meadow_noise(xz * 2.3 + 3.7) * 0.6 + meadow_noise(xz * 6.1) * 0.4;
  let edge = 1.0 - abs(read * 2.0 - 1.0);
  return clamp(read + (cut - 0.5) * 0.5 * edge * 2.0, 0.0, 1.0);
}
`;

const BLADES: RustShader = rustShader({
  name: 'meadow-blades',
  hooks: SHARED + TUFT_WGSL + /* wgsl */ `
/// The lowest solid over xz (m, solidsOver in world/meadowSolids.ts: the mask's green, the lowest of the solids'
/// cells under each of its texels), read at its texel's middle as WebGL's nearest read takes it (blended between
/// texels, a post's foot and the open air beside it made a ceiling a blade stood up through).
fn solid_at(xz: vec2f, span: f32) -> f32 {
  let cells = vec2f(textureDimensions(t_extra0));
  let at = (floor((xz / (span * 2.0) + 0.5) * cells) + 0.5) / cells;
  return textureSampleLevel(t_extra0, samp, at, 0.0).g * m.c[8].y;
}
/// How high the land lies at xz (m: the mask's blue, LAND).
fn land_at(xz: vec2f, span: f32) -> f32 {
  return textureSampleLevel(t_extra0, samp, xz / (span * 2.0) + 0.5, 0.0).b * ${LAND.span.toFixed(2)} + ${LAND.low.toFixed(2)};
}
fn blade_pcg(start: vec2u) -> vec2u {
  var v = start * 1664525u + 1013904223u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v = v ^ (v >> vec2u(16u));
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v = v ^ (v >> vec2u(16u));
  return v;
}
fn blade_seed(cell: vec2f) -> vec4f {
  let a = blade_pcg(vec2u(vec2i(cell) + vec2i(65536)));
  let b = blade_pcg(a ^ vec2u(0x9e3779b9u, 0x85ebca6bu));
  return vec4f(vec4u(a, b)) / 4294967295.0;
}

/// A blade placed: a (its root on the ground, its height, its width), b (the way it leans, two of its cell's
/// numbers), c (a third, how far into its ring's band it is, its tuft's number, its patch's).
fn place_hook(instance: u32, list: u32, p: ptr<function, Placed>) -> bool {
  let origin = m.c[0].xy;
  let focus = m.c[0].zw;
  // (one grass for every view, world/meadowOne.ts: a ring's cell is as many of the finest as its cells are wider,
  // and its blade that cell's own, as wide as the first ring's)
  let one = m.c[6].y > 0.5;
  let cells_wide = m.c[1].w;
  let cell = select(m.c[1].z, m.c[1].z / cells_wide, one);
  let wider = select(cells_wide, 1.0, one);
  let band = m.c[2];
  let combed_now = m.c[3].x;
  let side = max(u32(m.c[3].y), 1u);
  let span = m.c[4].y;
  let grows_over = m.c[4].w;

  let listed = instance / (side * side);
  // (its tile from the draw's list, eight tiles a row: RustLook.list)
  let pair = bones[list + listed / 8u][(listed % 8u) / 2u];
  let tile = select(pair.xy, pair.zw, listed % 2u == 1u);
  let within = instance % (side * side);
  let ring_cell = origin + tile + vec2f(f32(within % side), f32(within / side));
  let cell_at = select(ring_cell, ring_cell * cells_wide, one);
  let h = blade_seed(cell_at);
  let first = (cell_at + h.xy) * cell;
  // tufts: the blades pulled towards a centre on a coarse grid
  let warped = first + (vec2f(blade_noise(first * 0.31), blade_noise(first * 0.31 + 17.9)) - 0.5) * 1.6;
  let tuft_cell = floor(warped / 0.7);
  let tuft_at = (tuft_cell + vec2f(blade_hash(tuft_cell), blade_hash(tuft_cell + 31.7))) * 0.7 - (warped - first);
  let tuft = blade_hash(tuft_cell + 7.3);
  let root = mix(first, tuft_at, mix(0.1, 0.45, blade_hash(tuft_cell + 3.1)));
  let away = length(root - focus);
  var in_band = 0.0;
  if (one) {
    // (a ring's edge is no hand-over: the blades either side of it are the same)
    in_band = select(0.0, 1.0, away >= band.x && away < band.z);
  } else {
    in_band = smoothstep(band.x, band.y, away) * (1.0 - smoothstep(band.z, band.w, away));
  }
  // (a blade out of its ring's band is left out here, ahead of the mask's reads)
  if (in_band <= 0.0) { return false; }
  let grass = meadow_at(root, span);
  let mask_uv = root / (span * 2.0) + 0.5;
  let grows = mask_at(mask_uv);
  // (none grows where a solid leaves it no room: BLADE_ROOM in world/meadowSolids.ts)
  if (solid_at(root, span) < m.c[8].x) { return false; }
  let patchy = blade_noise(root * 0.15) * 0.65 + blade_noise(root * 0.55 + 9.1) * 0.35;
  // A few low clusters cross onto worn soil where the warped and plain masks
  // disagree. Hard clearings (stone, seats, walls) still exclude roots.
  let trail = smoothstep(0.14, 0.48, grows) * smoothstep(0.36, 0.76, grass);
  let strays = trail * smoothstep(0.6, 0.86, tuft) * 0.32;
  let chance = max(strays, smoothstep(0.08, 0.68, grass) * smoothstep(0.3, 0.82, grows))
    * mix(0.75, 1.0, smoothstep(0.25, 0.7, patchy));
  // (a tuft's card, where the level draws them: thin blades cut from it as it's shaded, each its own way)
  let tufted = step(1.5, m.c[7].w);
  let by_strand = m.c[3].z * combed_now * max(step(1.5, wider), tufted);
  let share = fract(h.z * 3.17) * (1.0 - grows_over);
  var ring_on = mix(smoothstep(share, share + grows_over, in_band), step(0.001, in_band), by_strand);
  if (one) {
    // (the share of the grass kept this far from the camera, and the blade's rank among it: one in four of a
    // grid's cells is the next grid's too, and theirs are the lowest ranks, so a ring of wider cells holds every
    // blade still kept where it draws. On High's tufts in top-down view (high >= 7 m, leastTufts >= 0.45),
    // keep 100% of tufts at every distance and zoom so no moving circle sweeps across the meadow and zooming out
    // never thins tufts; in low close views keep 100% through the foreground before thinning far toward the horizon)
    if (tufted > 0.5 && m.c[7].y >= 0.45 && m.c[7].x >= 7.0) {
      ring_on = 1.0;
    } else {
      let far = length(vec2f(away, m.c[7].x));
      let reach_here = select(m.c[6].z, max(m.c[6].z, 22.0), tufted > 0.5 && m.c[7].y >= 0.45);
      let kept = max(min(pow(reach_here / max(far, 0.01), m.c[6].w), 4.0), m.c[7].y);
      let at = vec2i(cell_at);
      let bits = bitcast<u32>(at.x) | bitcast<u32>(at.y);
      let level = select(select(select(3u, 2u, (bits & 4u) != 0u), 1u, (bits & 2u) != 0u), 0u, (bits & 1u) != 0u);
      let most = pow(0.25, f32(level));
      let least = select(most * 0.25, 0.0, level == 3u);
      let rank = mix(least, most, fract(h.z * 3.17));
      ring_on = smoothstep(rank, rank * 1.3, kept);
      // Rise into the full overhead meadow continuously on a ladder or a sloping bank.
      if (tufted > 0.5 && m.c[7].y >= 0.45) {
        ring_on = mix(ring_on, 1.0, smoothstep(5.5, 7.0, m.c[7].x));
      }
    }
  }
  let shown = smoothstep(h.z * 0.85, h.z * 0.85 + 0.15, chance) * ring_on;
  // (and one the mask or its ring's hand-over drops: the same)
  if (shown <= 0.0) { return false; }
  let turn = h.w * 6.2832 + h.x * 3.0;
  // (at the meadow's edge a blade leans away from it, into the grass)
  let aside = 0.35 / (span * 2.0);
  let inward = vec2f(mask_at(mask_uv + vec2f(aside, 0.0)) - mask_at(mask_uv - vec2f(aside, 0.0)),
    mask_at(mask_uv + vec2f(0.0, aside)) - mask_at(mask_uv - vec2f(0.0, aside)));
  let edge = clamp(length(inward) * 3.0, 0.0, 1.0);
  // Reuse the mask gradient for a broken fringe of low tufts on the grassy side.
  // Keep the same roots and ring ranks as the camera moves.
  let fringe = max(edge * 0.65, 1.0 - smoothstep(0.23, 0.92, min(grass, grows)));
  let blade = shown * mix(1.0, smoothstep(0.18, 0.56, h.x) * 0.58, fringe);
  if (blade <= 0.0) { return false; }
  let height = blade * mix(1.0, TUFT_TALLER, tufted) * mix(0.2, 0.46, h.w) * mix(0.55, 1.0, grass) * mix(0.75, 1.25, tuft)
    * mix(0.8, 1.15, patchy);
  let width = blade * cell * wider * m.c[4].z * mix(0.8, 1.25, fract(h.z * 7.13)) * mix(1.0, TUFT_CARD, tufted);
  let lean2 = normalize(mix(vec2f(cos(turn), sin(turn)), normalize(inward + 1e-5), edge * 0.85));
  (*p).a = vec4f(root, height, width);
  (*p).b = vec4f(lean2, h.xy);
  (*p).c = vec4f(h.z, in_band, tuft, patchy);
  // (lit plainly, below High: lit once, halfway up it, by the pass that places it, its pixels by that, Bulwark's
  // \`Placed.lit\`; each pixel lit, a phone's grass at Very low was 8.3 ms of a 22.5 ms frame, DK0J-JAR4)
  if (m.c[6].x > 0.5) { (*p).lit = vec4f(root.x, land_at(root, span) + height * 0.5, root.y, -1.0); }
  return true;
}

/// The way a tuft's gusts travel. A constant of the module's, never a \`let\` of one in a function whose parts are
/// read (\`.x\`, \`[0]\`): in a module with a pipeline constant (Bulwark's \`LAYER_PART\`) naga's pass over the
/// constants, which Firefox runs on every stage, emits such a \`let\` twice and refuses the stage
/// (ExpressionAlreadyInScope): the blades went undrawn there (report V1T3-G00X).
const DOWNWIND = vec2f(0.83, 0.55);

/// A blade's vertex, from the blade as placed: bent along its lean, turned a little to the camera, in the wind.
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let placed = (*v).placed;
  let root = placed.a.xy;
  let height = placed.a.z;
  let width = placed.a.w;
  let lean2 = placed.b.xy;
  let h = vec3f(placed.b.zw, placed.c.x);
  let in_band = placed.c.y;
  let tuft = placed.c.z;
  let patchy = placed.c.w;
  let eye = m.c[1].xy;
  let wider = select(m.c[1].w, 1.0, m.c[6].y > 0.5);
  let combed_now = m.c[3].x;
  let time = m.c[4].x;
  let tufted = step(1.5, m.c[7].w);
  let by_strand = m.c[3].z * combed_now * max(step(1.5, wider), tufted);
  let shape = (*v).position;
  let lean = vec3f(lean2.x, 0.0, lean2.y);
  // seen edge on, a blade turns up to a third of the way to the camera
  let to_cam = normalize(eye - root + 1e-4);
  let across0 = vec2f(lean2.y, -lean2.x);
  let facing = vec2f(-to_cam.y, to_cam.x);
  let facing_by = sign(dot(facing, across0) + 1e-4);
  let turned = normalize(mix(across0, facing * facing_by, (1.0 - abs(dot(to_cam, lean2))) * 0.35 * (1.0 - tufted)));
  let across = vec3f(turned.x, 0.0, turned.y);
  let t = shape.x;
  let side_of = shape.y;
  // (a tuft's card stands nearly upright, its blades each arcing their own way within it)
  let tilt = (fract(h.x * 13.1) * 0.35 + 0.12) * mix(1.0, 0.4, tufted);
  let bend_by = (fract(h.y * 7.7) * 0.7 + 0.35) * mix(1.0, 0.45, tufted);
  let mid = tilt + bend_by * t * 0.5;
  let angle = tilt + bend_by * t;
  let strands = combed_now * wider * wider * m.c[3].w;
  let w = width * select(1.0 - pow(t, 2.5), 1.0, strands > 1.5 || tufted > 0.5);
  // (a tuft's card bent along its middle, by a share of its own, opening a little wider at its top)
  let folded = lean * ((1.0 - abs(side_of)) * w * (fract(h.z * 3.9) - 0.5) * 0.9 * tufted * (1.0 + 0.6 * t));
  let bent = across * (side_of * w * 0.5) + lean * (t * height * sin(mid)) + vec3f(0.0, t * height * cos(mid), 0.0)
    + folded;
  // the wind: gusts rolling across the meadow and a flutter a blade, bending by the square of t
  let roll = sin(time * 1.5 - root.x * 0.21 - root.y * 0.14) * 0.5 + 0.5;
  let flutter = sin(time * 5.1 + h.y * 6.2832) * 0.25;
  var wind = vec3f(0.83, 0.0, 0.55) * (t * t * height * (roll * 0.5 + flutter * 0.3 + 0.1));
  if (tufted > 0.5) {
    // (a tuft's: gusts, patches of moving air that travel downwind, the grass near upright between them; its
    // card barely flutters and sways mostly in its own plane: world/meadow.ts VERTEX_BLADE)
    let veer = (blade_noise(root * 0.035 + time * 0.03) - 0.5) * 2.4;
    let wind_way = vec2f(DOWNWIND.x * cos(veer) - DOWNWIND.y * sin(veer), DOWNWIND.x * sin(veer) + DOWNWIND.y * cos(veer));
    let gust = blade_noise(root * 0.11 - DOWNWIND * time * 0.3) * 0.65 + blade_noise(root * 0.37 - DOWNWIND * time * 0.5) * 0.35;
    let blowing = smoothstep(0.42, 0.78, gust);
    let beat = sin(time * 1.7 + h.y * 6.2832) * (0.04 + 0.16 * blowing) * 0.25;
    let sway = turned * dot(wind_way, turned);
    let wind_scale = max(m.c[6].y, 1.0);
    // (when a harness holds the wind wild, wind_scale > 1, gusts whip tufts hard and across their face)
    let wild_push = select(sway, wind_way, wind_scale > 1.5);
    wind = vec3f(wild_push.x, 0.0, wild_push.y) * (t * t * height * (blowing * 0.1 + beat * 0.5 + 0.015) * wind_scale);
  }
  // its upper face along the arc, rounded across: lit as a surface, from both sides
  let up = vec3f(0.0, 1.0, 0.0);
  let face = up * sin(angle) - lean * cos(angle);
  // (a tuft's card is lit as the ground under it, nearly: by its own face a whole tuft stood pale and the next
  // near black)
  (*v).normal = normalize(mix(face, up, mix(0.55, 0.9, tufted)) + across * side_of * 0.45 * (1.0 - tufted));
  // Cool shade to dry olive, whole patches going to straw together.
  let green = mix(vec3f(0.052, 0.116, 0.042), vec3f(0.16, 0.23, 0.063), fract(h.y * 3.7));
  let dry = smoothstep(0.72, 1.0, tuft) * 0.7 + smoothstep(0.75, 0.95, patchy) * 0.25;
  (*v).c0 = vec4f(mix(green, vec3f(0.36, 0.33, 0.1), dry), 0.0);
  if (tufted > 0.5) {
    // (a tuft's greens: lush to fresh, a tuft in ten dry)
    let lush = mix(vec3f(0.042, 0.088, 0.032), vec3f(0.102, 0.145, 0.038), fract(h.y * 3.7));
    let straw = smoothstep(0.76, 1.0, tuft) * 0.36 + smoothstep(0.58, 0.91, patchy) * 0.48;
    (*v).c0 = vec4f(mix(lush, vec3f(0.2, 0.18, 0.075), straw), 0.0);
  }
  (*v).c1 = vec4f(t, side_of, strands, h.x);
  // (a pixel's width across the card where the tuft is rooted: in top-down views use camera height alone so walking
  // never shifts which blades are drawn across the meadow; in low close views use 3D camera distance as before)
  let land = land_at(root, m.c[4].y);
  let cam_dist = length(g.cam_pos.xyz - vec3f(root.x, land, root.y));
  // Distance along the camera's centre ray to the ground. It depends on pitch but not on the
  // position of a particular card on screen, so panning cannot change its strand selection.
  let above_dist = m.c[7].x / max(abs(cross(g.cam_right.xyz, g.cam_up.xyz).y), 0.25);
  let drop_dist = mix(cam_dist, above_dist, smoothstep(6.0, 9.0, m.c[7].x));
  let pixel_wide = drop_dist * abs(m.c[7].z);
  (*v).c2 = vec4f(in_band, by_strand, tufted, 0.75 * pixel_wide / max(width, 1e-4));
  // (no part of it above the lowest solid over where that part is: rooted under a log it lies under it, and leant
  // into a post it's bent down where it meets it; from play, "grass grows through logs". A part reaching in under
  // a solid lower than a blade's room narrows to nothing there, never lying flat on the ground, where it fought the
  // ground for the depth under a log: a straight ramp, as the room may come down to its foot)
  var at = vec3f(root.x, 0.0, root.y) + bent + wind;
  let room = m.c[8].x;
  let solid_over = solid_at(at.xz, m.c[4].y);
  at -= across * (side_of * w * 0.5) * (1.0 - clamp((solid_over - 0.04) / max(room - 0.04, 0.001), 0.0, 1.0));
  at.y = land + min(at.y, max(solid_over - 0.01, 0.0));
  (*v).position = at;
  (*v).color = vec4f(1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  // (across and along the card, a pixel's width: asked before anything is left out)
  let pixel_across = fwidth(in.c1.y);
  let pixel_along = fwidth(in.c1.x);
  // (a profile's: the blades placed and none shaded)
  if (m.c[5].w > 0.5) { return false; }
  // (a card or a sheet is wide: its corners held under the solids leave its middle slanting up through a log between
  // them, short tips standing out of the seat logs' tops seen from above; where its blades are cut already, each
  // point of it is held under the lowest solid over where it is)
  if (m.c[5].z > 0.5) {
    let solid_here = solid_at(in.world.xz, m.c[4].y);
    if (in.world.y - land_at(in.world.xz, m.c[4].y) > solid_here - 0.005 || solid_here < m.c[8].x) { return false; }
  }
  // (held to the blade: with 4 samples a pixel, a pixel a hair-thin blade covers a sample of is shaded at its
  // middle, off the blade, where its coordinates read many widths past its edge and its colour came out under
  // none, black dots along every blade seen edge on; a scene at a quarter of the pixels made each 16 of the screen's)
  let blade = select(in.c1.xy, clamp(in.c1.xy, vec2f(0.0, -1.0), vec2f(1.0, 1.0)), m.c[8].w > 0.5);
  let strands = in.c1.zw;
  let growing = in.c2.xy;
  var along = blade.x;
  var across = abs(blade.y);
  // a tuft's card: thin blades rooted all across it, two a bin, each near upright with a lean and a curve of its
  // own, those of each half fanning a little from its middle; only the bins a blade here could have come from are
  // tried (world/meadow.ts FRAGMENT_COLOUR, line for line)
  var fold = blade.y;
  var strand_shade = 0.5;
  let tufted = in.c2.z > 0.5;
  if (m.c[5].z > 0.5 && tufted) {
    let card_seed = floor(strands.y * 1024.0 + 0.5) / 1024.0;
    let u = blade.y * 0.5 + 0.5;
    // (integrate all blades overlapping the pixel's 2D footprint so adjacent dark-green and straw blades blend
    // smoothly as the camera walks instead of snapping per pixel; a harness canary sets m.c[7].z < 0 to disable)
    let no_aa = m.c[7].z < 0.0;
    let base_thin = TUFT_BLADE / TUFT_BINS;
    let px_u = max(pixel_across * 0.5, 1e-4);
    let px_v = max(pixel_along, 1e-4);
    let px_wide = base_thin / px_u;
    let intra_detail = select(smoothstep(0.7, 1.4, px_wide), 1.0, no_aa);
    let pixel = select(px_u * 0.75, 0.0, no_aa);
    let drop_pixel = select(in.c2.w, 0.0, no_aa);
    let from_zone = (floor(u * 2.0) + 0.5) * 0.5;
    let came_from = from_zone + (u - from_zone) / (1.0 + TUFT_FAN * min(blade.x / 0.75, 1.0));
    let bin0 = floor(came_from * TUFT_BINS);
    let u_lo = u - 0.5 * px_u;
    let u_hi = u + 0.5 * px_u;
    let v_lo = blade.x - 0.5 * px_v;
    var sum_cov = 0.0;
    var union_cov = 0.0;
    var sum_col = vec3f(0.0);
    for (var j = -2; j <= 2; j++) {
      let bin = bin0 + f32(j);
      if (bin < 0.0 || bin >= TUFT_BINS) { continue; }
      for (var i = 0; i < 2; i++) {
        let id = bin * 2.0 + f32(i);
        let r1 = fract(sin(id * 12.9898 + card_seed * 78.233) * 43758.5453);
        let r2 = fract(r1 * 7.31 + id * 0.618);
        let r3 = fract(r2 * 5.13 + id * 0.37);
        let tall = mix(0.4, 1.0, r1) * mix(1.0, smoothstep(r2 * TUFT_RISE, r2 * TUFT_RISE + TUFT_GROWS, growing.x), growing.y);
        let a = clamp(blade.x / max(tall, 0.01), 0.0, 1.0);
        let root_at = mix(0.08, 0.92, (bin + r3) / TUFT_BINS);
        let zone = (floor(root_at * 2.0) + 0.5) * 0.5;
        let middle = root_at + (root_at - zone) * TUFT_FAN * a + ((r2 - 0.5) * 1.7 * a + (r3 - 0.5) * 2.2 * a * a) / TUFT_BINS;
        // (as wide most of its length, then to a point; far off, drop excess blades using height-locked drop_pixel
        // and solve the exact height eff_tall where thin(a) meets drop_h * drop_pixel so blade tips anti-alias
        // vertically via cov_y instead of hard-chopping mid-blade)
        let drop_h = fract(r2 * 13.7 + r3 * 7.1);
        if (base_thin < drop_pixel && drop_h >= base_thin / drop_pixel) { continue; }
        let cut_share = select(1.0, pow(max(1.0 - drop_h * drop_pixel / base_thin, 0.0), 1.0 / 3.0), drop_pixel > 0.0);
        let eff_tall = tall * cut_share;
        let thin = base_thin * (1.0 - pow(a, 3.0));
        let half_wide = max(thin, pixel);
        var cov = 0.0;
        if (no_aa) {
          cov = select(0.0, 1.0, blade.x <= eff_tall && abs(u - middle) <= half_wide);
        } else {
          let ov_x = min(u_hi, middle + half_wide) - max(u_lo, middle - half_wide);
          let cov_x = clamp(ov_x / px_u, 0.0, 1.0);
          let cov_y = clamp((eff_tall - v_lo) / px_v, 0.0, 1.0);
          cov = cov_x * cov_y;
        }
        if (cov <= 0.0) { continue; }
        let off = clamp((u - middle) / max(half_wide, 1e-4), -1.0, 1.0);
        let ac = abs(off);
        let ss = fract(sin(id * 7.31 + card_seed * 41.7) * 9631.17);
        let shade_across = mix(0.9, 1.0 - ac * ac * 0.3, intra_detail);
        var c = in.c0.rgb * mix(0.68, 1.1, smoothstep(0.0, 0.85, a)) * shade_across;
        // (a blade in six straw, among a tuft's green)
        c = mix(c, vec3f(0.19, 0.185, 0.07) * mix(0.68, 1.05, smoothstep(0.0, 0.85, a)), step(0.84, ss) * 0.4);
        c += vec3f(0.02, 0.03, 0.0) * (1.0 - smoothstep(0.04, 0.16, ac)) * smoothstep(0.1, 0.4, a) * intra_detail;
        c = mix(c, vec3f(0.3, 0.27, 0.11), smoothstep(0.85, 1.0, a) * 0.2);
        // (folded along its midrib: one half of the V faces the light more than the other; each blade its own shade)
        let fold_lit = mix(0.98, mix(0.9, 1.06, step(0.0, off)), intra_detail);
        c *= fold_lit * mix(0.8, 1.12, ss);
        sum_cov += cov;
        sum_col += c * cov;
        union_cov = 1.0 - (1.0 - union_cov) * (1.0 - cov);
      }
    }
    if (sum_cov <= 0.0) {
      (*s).base = vec4f(0.0, 0.0, 0.0, 0.0);
    } else {
      let colour = sum_col / sum_cov;
      let alpha = select(union_cov, select(0.0, 1.0, union_cov >= 0.5), no_aa);
      (*s).base = vec4f(colour, alpha);
    }
    (*s).normal = normalize(in.normal);
    // (matte: a card's face is no blade's, and its shine lit a whole tuft pale)
    (*s).roughness = 1.0;
    (*s).specular = 0.0;
    return true;
  }
  // a far ring's sheet cut into strands
  if (m.c[5].z > 0.5 && strands.x > 1.5) {
    let strand_at = (blade.y * 0.5 + 0.5) * strands.x;
    let strand = floor(strand_at);
    let tall_by = fract(sin(strand * 12.9898 + strands.y * 78.233) * 43758.5453);
    let rises_at = fract(sin(strand * 39.346 + strands.y * 11.135) * 24634.6345) * m.c[5].y;
    let rising = mix(1.0, smoothstep(rises_at, rises_at + m.c[4].w, growing.x), growing.y);
    let tall = (1.0 - tall_by * m.c[5].x) * rising;
    along = blade.x / max(tall, 1e-3);
    across = abs(fract(strand_at) * 2.0 - 1.0);
    if (tall < 0.01 || along > 1.0 || across > 1.0 - pow(along, 2.5)) { return false; }
  }
  let shaded = in.c0.rgb * mix(0.3, 1.0, smoothstep(0.0, 0.55, along)) * (1.0 - across * across * 0.3);
  let midrib = vec3f(0.02, 0.03, 0.0) * (1.0 - smoothstep(0.04, 0.16, across)) * smoothstep(0.1, 0.4, along);
  // (c[8].z: the share of its light a near blade keeps where the level draws it whole in place of a tuft)
  let tip = mix(shaded + midrib, vec3f(0.4, 0.36, 0.16), smoothstep(0.85, 1.0, along) * 0.35);
  (*s).base = vec4f(tip * m.c[8].z, 1.0);
  // (the face bent up is the lit one from either side: flipped on the back, every blade's back was dark)
  (*s).normal = normalize(in.normal);
  // (below the level that draws tufts: lit plainly, the engine's Surface.plain)
  (*s).plain = m.c[6].x;
  return true;
}
`,
});

/** Splat map in the existing mask. Red and alpha keep the warped and plain path edges, green the
 *  moisture of the sward, blue broken rock. No new texture or grass placement reads. */
const swardBaked = new WeakMap<Texture, DataTexture>();

function bakeSwardMap(mask: Texture, half: number): DataTexture {
  let made = swardBaked.get(mask);
  if (made) return made;
  const img = mask.image as { width: number };
  const side = img.width;
  const src = maskPixelsOf(mask);
  const out = bakeSwardPixels(src, side, half);
  made = new DataTexture(out, side, side, RGBAFormat);
  made.colorSpace = NoColorSpace;
  made.minFilter = made.magFilter = LinearFilter;
  made.wrapS = made.wrapT = ClampToEdgeWrapping;
  made.generateMipmaps = false;
  made.needsUpdate = true;
  swardBaked.set(mask, made);
  return made;
}

const SWARD: RustShader = rustShader({
  name: 'meadow-sward',
  hooks: SHARED + RELIEF + LANTERN_POOLS + SHORE + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let xz = in.world.xz;
  let half = m.c[0].x;
  relief_at(s, in, m.c[1]);
  let pool = lantern_wash(xz, m.c[0].y);
  (*s).base = vec4f((*s).base.rgb * vec3f(3.1, 2.85, 2.5) * pool, (*s).base.a);
  let uv = xz / (half * 2.0) + 0.5;
  // (under the village's level is the river's: its bed and its banks)
  if (in.world.y < -0.03) { shore(s, xz, in.world.y); }
  // Mask, moisture, exposed rock, plain mask.
  let baked = textureSampleLevel(t_extra0, samp, uv, 0.0);
  let bare = fract(g.shelter_lit.z) > 0.1;
  let read = select(baked.r, baked.a, bare);
  // Skip the splat blend on bare earth and roads.
  if (read <= 0.002) { return true; }
  var grass = read;
  let edge = 1.0 - abs(read * 2.0 - 1.0);
  // Evaluate crisp high-frequency ragged edge noise ONLY along the narrow grass/earth transition (~10% of pixels).
  if (edge > 0.002) {
    if (bare) {
      grass = clamp(read + (meadow_noise(xz * 4.7 + 3.7) - 0.5) * edge * 1.1, 0.0, 1.0);
    } else {
      let cut = meadow_noise(xz * 2.3 + 3.7) * 0.6 + meadow_noise(xz * 6.1) * 0.4;
      grass = clamp(read + (cut - 0.5) * edge, 0.0, 1.0);
    }
  }
  let blend = smoothstep(0.1, 0.7, grass);
  if (blend <= 0.001) { return true; }
  // Use baked patches inside the village bounds; fall back to live noise past +-half (distant fog horizon).
  var patches = baked.g;
  if (abs(xz.x) >= half || abs(xz.y) >= half) {
    patches = blade_noise(xz * 0.15);
    if (!bare) { patches = patches * 0.6 + blade_noise(xz * 0.9 + 4.0) * 0.4; }
  }
  let tinted = max(in.color.rgb, vec3f(1e-4)) * pool;
  let own = (*s).base.rgb / tinted;
  // Keep the soil's grain and relief visible through moss. High spots break the rock patches
  // into flecks and leave the dirt between them, especially on the shoulders of the footpaths.
  var fleck = 0.5;
  if (!bare) { fleck = meadow_noise(xz * 5.3); }
  let detail = clamp(0.62 + own.g * 10.0 + (fleck - 0.5) * 0.25, 0.45, 1.55);
  let lush = smoothstep(0.18, 0.76, patches + (fleck - 0.5) * 0.14);
  let moss = mix(vec3f(0.105, 0.087, 0.045), vec3f(0.059, 0.083, 0.029), lush);
  let soil = own * vec3f(0.86, 0.71, 0.58);
  let rock = smoothstep(0.68, 0.9, baked.b + (detail - 0.9) * 0.32 + edge * 0.12);
  let floor_rgb = mix(soil, moss * detail, 0.36 + 0.54 * lush);
  let sward = mix(floor_rgb, vec3f(0.082, 0.071, 0.054) * detail, rock);
  (*s).base = vec4f(mix(own, sward, blend) * tinted, (*s).base.a);
  return true;
}
`,
});

/** A ring's blades: its uniforms as `world/meadow.ts` sets them when its mesh is about to be drawn. */
export function bladeLook(u: BladeUniforms, combed: boolean, numbers: BladeNumbers, plain: () => boolean,
  one: OneNow | null): RustLook {
  return {
    shader: BLADES,
    temporal: true,
    // (the mask with the solids' map in its green: the two maps read where a blade is placed, the compute and
    // vertex stages, are this and the ground's noise table, #849; the look's volume is the pixel stage's alone, and
    // read there it stopped the renderer, "Entry point's stage (Compute) is not in the binding visibility")
    maps: [maskWithSolids(u.uMeadow.value as CanvasTexture, u.uSolid.value as DataTexture, u.uMeadowHalf.value), noiseTable()],
    position: 'bv',
    before: true,
    numbers(out) {
      out[AT.origin] = u.uOrigin.value.x; out[AT.origin + 1] = u.uOrigin.value.y;
      out[AT.focus] = u.uFocus.value.x; out[AT.focus + 1] = u.uFocus.value.y;
      out[AT.eye] = u.uEye.value.x; out[AT.eye + 1] = u.uEye.value.y;
      out[AT.cell] = u.uCell.value; out[AT.wider] = u.uWider.value;
      u.uBand.value.toArray(out, AT.band);
      out[AT.combed] = u.uCombed.value; out[AT.side] = u.uS.value;
      out[AT.byStrand] = u.uByStrand.value; out[AT.strandsBy] = u.uStrandsBy.value;
      out[AT.time] = u.uTime.value; out[AT.half] = u.uMeadowHalf.value;
      out[AT.widthInCells] = numbers.widthInCells; out[AT.grows] = numbers.grows;
      out[AT.strandCut] = numbers.strandCut; out[AT.strandsRise] = numbers.strandsRise;
      out[AT.cuts] = combed ? 1 : 0;
      out[AT.unshaded] = TUNE.grassShaded > 0 ? 0 : 1;
      out[AT.plain] = plain() && TUNE.grassPlain > 0 ? 1 : 0;
      out[AT.one] = one ? one.wind : 0;
      out[AT.reach] = one?.reach ?? 0; out[AT.fall] = ONE_GRASS.fall; out[AT.high] = one?.high ?? 0;
      out[AT.least] = one?.least ?? 0;
      out[AT.pixel] = one?.pixel ?? 0; out[AT.tuft] = one && combed ? one.tuft : 1;
      out[AT.room] = u.uRoom.value; out[AT.solidRange] = SOLID_RANGE;
      // (the near blades whole where the level draws no tufts: as much of their light as High's tufts show)
      out[AT.untufted] = plain() ? TUNE.grassUntufted : 1;
      out[AT.held] = TUNE.grassHeld > 0 ? 1 : 0;
    },
    // (the tiles drawn, a pair of floats each: any number of them, where the numbers held 80, so the tiles were
    // 9 to 21 m wide and every blade of one that touched the view was sent to be dropped as it was placed)
    list: () => u.tiles,
  };
}

/** The ground under the meadow: pre-baked static sward/patches map in `t_extra0`, noise lattice in `t_extra1`. */
export function swardLook(mask: Texture, half: number, pools: LanternPools): RustLook {
  return movedByNumbers({
    shader: SWARD, maps: [bakeSwardMap(mask, half), noiseTable(), pools.map], numbersUsed: 8,
    numbers(out) {
      out[0] = half;
      out[1] = pools.night;
      reliefNumbers(out, 4, { depth: 0.026, perMetre: 90 / 440, fade: 24 });
    },
  });
}

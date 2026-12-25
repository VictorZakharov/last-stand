// GPU pose-banked swarm look (Warmap pose_bank architecture adapted for Bulwark's RustLook):
// Skins all material slots of a foe kind in ONE instanced draw call directly in vertex_hook from a
// Dual-Quaternion pose bank packed into `bones[(*v).list + ...]` with Warmap-style sign-matched 2-row
// blending, analytic ground-slope foot conformity, per-slot material palette (base, emissive, rim, nearGlow)
// in m.c[1..45], each slot's colour map read under its colour as the foe drawn whole reads it (up to SWARM_MAPS of
// a kind's, `t_extra0..3`), its vertices' own colours (a sculpted foe's: `packedVertex`), its crust over lava (the
// Cinder Brute's), and full kit surface effects (dissolve, frost, char, hit flash, rim, near-glow).
import type { LitMaterial, Texture } from '../api/index.ts';
import { NEAR_GLOW } from '../../core/materials';
import { CRUST_WGSL } from './lavaCrust';
import { rustLook, rustShader, type RustLook, type RustShader } from '../custom';

export const SWARM_MAX_SLOTS = 15;
/** the maps a kind's copies read, one in each of a look's four (`RustLook.maps`) */
export const SWARM_MAPS = 4;
/** the slots whose map numbers each of two floats holds, a digit each in base `SWARM_MAPS + 1` (5^8 < 2^24) */
const SLOTS_A_FLOAT = 8;
/** the vec4 of the look's numbers whose first two hold the slots' glow map numbers, past the palette */
const GLOW_PACKS = 1 + SWARM_MAX_SLOTS * 3;
/** the vec4 after them: its crust over lava (`SwarmCrust`) */
const CRUST = GLOW_PACKS + 1;
/** how many bones a packed vertex's number holds, and how finely a colour's channel is kept (12 bits: two and a bone
 *  number fit a float whole) */
const BONES_PACKED = 128;
const TONE_STEPS = 4095;

/** A copy's vertex as the four floats of its colour hold it: its two bones and its slot in the first, the first
 *  bone's weight in the second, its own colour (linear, 0 to 1) in the last two. */
export function packedVertex(out: Float32Array, at: number, bones: readonly [number, number], weight: number, slot: number,
  tone: readonly [number, number, number]): void {
  const step = (channel: number): number => Math.round(Math.min(1, Math.max(0, channel)) * TONE_STEPS);
  out[at] = bones[0] + BONES_PACKED * (bones[1] + BONES_PACKED * slot);
  out[at + 1] = weight;
  out[at + 2] = step(tone[0]) + (TONE_STEPS + 1) * step(tone[1]);
  out[at + 3] = step(tone[2]);
}
/** A packed vertex bound to its first bone alone (the far copies'), in place. */
export function boundToOne(out: Float32Array, at: number): void {
  const slot = Math.floor(out[at] / (BONES_PACKED * BONES_PACKED));
  out[at] = (out[at] % BONES_PACKED) + BONES_PACKED * BONES_PACKED * slot;
  out[at + 1] = 1;
}

const SWARM_SHADER: RustShader = rustShader({
  name: 'swarm-kit',
  group: 'battle',
  hooks: /* wgsl */ `${CRUST_WGSL}
fn swarm_hash(start: vec3f) -> f32 {
  var p = fract(start * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
fn swarm_noise3(x: vec3f) -> f32 {
  let i = floor(x);
  var f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(swarm_hash(i), swarm_hash(i + vec3f(1.0, 0.0, 0.0)), f.x),
      mix(swarm_hash(i + vec3f(0.0, 1.0, 0.0)), swarm_hash(i + vec3f(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(swarm_hash(i + vec3f(0.0, 0.0, 1.0)), swarm_hash(i + vec3f(1.0, 0.0, 1.0)), f.x),
      mix(swarm_hash(i + vec3f(0.0, 1.0, 1.0)), swarm_hash(i + vec3f(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}

fn swarm_load_dq(list: u32, row: u32, stride: u32, bone: u32) -> mat2x4<f32> {
  let idx = row * stride + bone;
  let packed = bones[list + (idx >> 1u)];
  let odd = (idx & 1u) != 0u;
  return mat2x4<f32>(select(packed[0], packed[2], odd), select(packed[1], packed[3], odd));
}

fn swarm_blend_row(list: u32, rowA: u32, rowB: u32, w: f32, stride: u32, bone: u32) -> mat2x4<f32> {
  let a = swarm_load_dq(list, rowA, stride, bone);
  let b = swarm_load_dq(list, rowB, stride, bone);
  // Sign-matched rotation blending (Warmap pose_bank POSE_PASS) prevents long-arc flips.
  let s = select(1.0, -1.0, dot(a[0], b[0]) < 0.0);
  return mat2x4<f32>(mix(a[0], b[0] * s, w), mix(a[1], b[1] * s, w));
}

fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let list = (*v).list;
  let bankRows = u32(m.c[0].x + 0.5);
  let stride = u32(m.c[0].y + 0.5);
  let inst = bones[list + bankRows + instance];

  let pos = inst[0].xyz;
  let cy = inst[0].w;
  let scale = inst[1].x;
  let rowA = u32(inst[1].y + 0.5);
  let rowB = u32(inst[1].z + 0.5);
  let blendW = inst[1].w;
  let slope = inst[3].xy;
  let sy = inst[3].z;

  // (its two bones, their weight, its slot and its own colour in its four floats: packedVertex)
  let packed = (*v).color;
  let numbers = u32(packed.x + 0.5);
  let b0 = numbers % ${BONES_PACKED}u;
  let b1 = (numbers / ${BONES_PACKED}u) % ${BONES_PACKED}u;
  let slot = f32(numbers / ${BONES_PACKED * BONES_PACKED}u);
  // (rounded, never + 0.5: past 2^23 that lands on the next even number, and a full red came out as none, sand teal)
  let tones = u32(round(packed.z));
  (*v).color = vec4f(vec3f(f32(tones % ${TONE_STEPS + 1}u), f32(tones / ${TONE_STEPS + 1}u), packed.w) / ${TONE_STEPS}.0, 1.0);
  let w0 = packed.y;
  let w1 = 1.0 - w0;

  let dq0 = swarm_blend_row(list, rowA, rowB, blendW, stride, b0);
  var qr = dq0[0] * w0;
  var qd = dq0[1] * w0;
  if (w1 > 0.001) {
    let dq1 = swarm_blend_row(list, rowA, rowB, blendW, stride, b1);
    let s1 = select(1.0, -1.0, dot(dq0[0], dq1[0]) < 0.0);
    qr += dq1[0] * (s1 * w1);
    qd += dq1[1] * (s1 * w1);
  }
  let invLen = inverseSqrt(max(dot(qr, qr), 1e-12));
  qr *= invLen;
  qd *= invLen;

  let p = (*v).rest;
  let n = (*v).rest_normal;
  let qv = qr.xyz;
  let qw = qr.w;
  let sn = n + 2.0 * cross(qv, cross(qv, n) + qw * n);
  let sp = p + 2.0 * cross(qv, cross(qv, p) + qw * p) + 2.0 * (qw * qd.xyz - qd.w * qv + cross(qv, qd.xyz));

  let rx = (sp.x * cy + sp.z * sy) * scale;
  let rz = (-sp.x * sy + sp.z * cy) * scale;
  let ry = sp.y * scale;
  // Analytic ground-slope foot conformity: feet track local terrain grade while torso stays upright.
  let footWeight = 1.0 - smoothstep(0.0, 0.75, p.y);
  let slopeShift = (slope.x * rx + slope.y * rz) * footWeight;

  (*v).position = vec3f(pos.x + rx, pos.y + ry + slopeShift, pos.z + rz);
  (*v).normal = normalize(vec3f(sn.x * cy + sn.z * sy, sn.y, -sn.x * sy + sn.z * cy));
  (*v).c0 = vec4f(p, slot);
  (*v).c1 = inst[3];
  (*v).c2 = inst[2];
}

// how alight a crust over lava is at a point (kit.ts's own, its map read along each axis of the body at rest): the way
// it faces there is its faces', as no room is left to hand it over
fn swarm_crust(at: vec3f, gx: vec3f, gy: vec3f, open: f32) -> vec2f {
  let crust = m.c[${CRUST}u];
  var share = pow(abs(normalize(cross(gx, gy) + vec3f(1e-9))), vec3f(4.0));
  share = share / (share.x + share.y + share.z);
  let t = crust.z;
  let near_seam = textureSampleGrad(t_extra0, samp, at.zy * t, gx.zy * t, gy.zy * t).b * share.x
    + textureSampleGrad(t_extra0, samp, at.xz * t, gx.xz * t, gy.xz * t).b * share.y
    + textureSampleGrad(t_extra0, samp, at.xy * t, gx.xy * t, gy.xy * t).b * share.z;
  return crust_heat(near_seam, crust.y, open, max(length(gx), length(gy)) * t);
}

const SWARM_POW5 = array<u32, 8>(1u, 5u, 25u, 125u, 625u, 3125u, 15625u, 78125u);

fn swarm_map(packs: vec2f, slot: u32, uv: vec2f, across: vec2f, down: vec2f) -> vec3f {
  let packed = u32(select(packs.x, packs.y, slot >= ${SLOTS_A_FLOAT}u) + 0.5);
  var pow5 = SWARM_POW5;
  let place = pow5[slot % ${SLOTS_A_FLOAT}u];
  let which = (packed / place) % 5u;
  if (which == 1u) { return textureSampleGrad(t_extra0, samp, uv, across, down).rgb; }
  if (which == 2u) { return textureSampleGrad(t_extra1, samp, uv, across, down).rgb; }
  if (which == 3u) { return textureSampleGrad(t_extra2, samp, uv, across, down).rgb; }
  if (which == 4u) { return textureSampleGrad(t_extra3, samp, uv, across, down).rgb; }
  return vec3f(1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  // (the map's derivatives before any pixel is dropped or a slot chosen: taken in a branch they're undefined)
  let across = dpdx(in.uv);
  let down = dpdy(in.uv);
  let dissolve = in.c2.x;
  let frozen = in.c2.y;
  let char = in.c2.z;
  let hit = in.c2.w;
  let at = in.c0.xyz;
  let slot = min(u32(in.c0.w + 0.5), ${SWARM_MAX_SLOTS - 1}u);
  let at_across = dpdx(at);
  let at_down = dpdy(at);
  var heat = vec2f(-1.0, 0.0);
  if (abs(in.c0.w + 1.0 - m.c[${CRUST}u].x) < 0.5) { heat = swarm_crust(at, at_across, at_down, in.uv.x); }
  var dn = 0.0;
  if (max(dissolve, char) > 0.0) { dn = swarm_noise3(at * 7.0) * 0.65 + swarm_noise3(at * 19.0) * 0.35; }
  if (dissolve > 0.0 && dn < dissolve) { return false; }

  let pal0 = m.c[1u + slot * 3u];
  let pal1 = m.c[2u + slot * 3u];
  let pal2 = m.c[3u + slot * 3u];
  let own = pal0.rgb * in.color.rgb * swarm_map(m.c[0].zw, slot, in.uv, across, down);
  let frost = mix(own * (1.0 - 0.8 * max(heat.x, 0.0) * heat.y), vec3f(0.55, 0.8, 1.0), frozen * 0.75);
  (*s).base = vec4f(mix(frost, vec3f(0.045, 0.035, 0.03), char * 0.9), 1.0);
  (*s).roughness = pal0.w;
  (*s).metalness = pal1.w;

  var edge = 0.0;
  if (dissolve > 0.0) { edge = 1.0 - smoothstep(dissolve, dissolve + 0.09, dn); }
  let facing = clamp(dot((*s).normal, normalize(g.cam_pos.xyz - in.world)), 0.0, 1.0);
  let near = clamp(pow(in.depth / ${NEAR_GLOW.ref.toFixed(1)}, ${NEAR_GLOW.pow.toFixed(2)}), ${NEAR_GLOW.min.toFixed(2)}, 1.0);
  let glowScale = in.c1.w;
  var glowMap = swarm_map(m.c[${GLOW_PACKS}u].xy, slot, in.uv, across, down);
  if (heat.x >= 0.0) { glowMap = crust_light(heat); }
  (*s).emissive = (pal1.rgb * glowMap * glowScale * mix(1.0, near, pal2.w) + pal2.rgb * pow(1.0 - facing, 3.0)
      + vec3f(0.49, 1.0, 0.82) * edge * 3.0 + vec3f(0.25, 0.55, 0.9) * frozen * 0.35) * (1.0 - 0.7 * char)
    + vec3f(1.0, 0.32, 0.06) * char * smoothstep(0.6, 0.78, dn) * 1.6 * near
    + vec3f(1.0, 0.9, 0.85) * hit * 0.45 * near;
  return true;
}
`,
});

export interface SwarmPaletteEntry {
  baseR: number;
  baseG: number;
  baseB: number;
  roughness: number;
  emissiveR: number;
  emissiveG: number;
  emissiveB: number;
  metalness: number;
  rimR: number;
  rimG: number;
  rimB: number;
  nearGlow: number;
}

/** A kind's crust over lava: which slot wears it, how wide its seams stand (its material's `molten`), its map's tiles a metre;
 *  its map is the kind's first. */
export interface SwarmCrust {
  slot: number;
  width: number;
  tiles: number;
}

export interface SwarmLookConfig {
  bankMatRows: number;
  boneStride: number;
  palette: readonly SwarmPaletteEntry[];
  paletteVersion: () => number;
  /** the kind's maps, and which each slot reads (0 none, 1 on the map at that place less one) */
  maps: readonly Texture[];
  slotMap: readonly number[];
  slotGlowMap: readonly number[];
  crust: SwarmCrust | null;
  list: () => Float32Array;
}

/** The slots' map numbers as two floats, a base-5 digit a slot, eight a float. */
function packedSlotMaps(slotMap: readonly number[], half: number): number {
  let packed = 0;
  for (let digit = SLOTS_A_FLOAT - 1; digit >= 0; digit--) {
    packed = packed * (SWARM_MAPS + 1) + (slotMap[half * SLOTS_A_FLOAT + digit] ?? 0);
  }
  return packed;
}

/** Attaches the single-draw GPU pose-banked swarm look (only re-describes if a deferred PBR map mean arrives). */
export function attachSwarmLook(material: LitMaterial, cfg: SwarmLookConfig): RustLook {
  const numbersUsed = CRUST * 4 + 4;
  let lastVersion = cfg.paletteVersion();
  const look: RustLook = {
    shader: SWARM_SHADER,
    maps: Array.from({ length: SWARM_MAPS }, (_, at) => cfg.maps[at] ?? null),
    casts: false,
    static: true,
    numbersUsed,
    moved() {
      const v = cfg.paletteVersion();
      if (v === lastVersion) return false;
      lastVersion = v;
      return true;
    },
    numbers(out) {
      out[0] = cfg.bankMatRows;
      out[1] = cfg.boneStride;
      out[2] = packedSlotMaps(cfg.slotMap, 0);
      out[3] = packedSlotMaps(cfg.slotMap, 1);
      out[GLOW_PACKS * 4] = packedSlotMaps(cfg.slotGlowMap, 0);
      out[GLOW_PACKS * 4 + 1] = packedSlotMaps(cfg.slotGlowMap, 1);
      out[CRUST * 4] = cfg.crust ? cfg.crust.slot + 1 : 0;
      out[CRUST * 4 + 1] = cfg.crust?.width ?? 0;
      out[CRUST * 4 + 2] = cfg.crust?.tiles ?? 0;
      const n = Math.min(cfg.palette.length, SWARM_MAX_SLOTS);
      for (let i = 0; i < n; i++) {
        const p = cfg.palette[i];
        const at = 4 + i * 12;
        out[at] = p.baseR;
        out[at + 1] = p.baseG;
        out[at + 2] = p.baseB;
        out[at + 3] = p.roughness;
        out[at + 4] = p.emissiveR;
        out[at + 5] = p.emissiveG;
        out[at + 6] = p.emissiveB;
        out[at + 7] = p.metalness;
        out[at + 8] = p.rimR;
        out[at + 9] = p.rimG;
        out[at + 10] = p.rimB;
        out[at + 11] = p.nearGlow;
      }
    },
    list: cfg.list,
  };
  rustLook(material, look);
  return look;
}

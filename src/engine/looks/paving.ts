// The square and roads share a patch field. Walk each shifted scan before blending, so colour,
// polished edges and normal stay on the same displaced stone at a seam.
import { RELIEF, reliefNumbers } from './relief';
import { rainContact, type RainField } from './rain';
import { LANTERN_POOLS, type LanternPools } from './lanternPools';
import { ClampToEdgeWrapping, DataTexture, LinearFilter, NoColorSpace, RGBAFormat } from '../api/index.ts';
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';
import { noiseTable, noiseWgsl } from './noiseTable';
import { bakePavingTintPixels, PAVING_SCALE, PAVING_SIDE, PAVING_SPAN } from '../../core/groundBakes';
import type { Spot } from '../../data/village';

/** Static village paving variation map (512x512 RGBA8 = 1 MB covering [-56, +56] m):
 *  RGB = combined 3-octave broad shade * stain tint divided by 1.25, replacing 4 textureGather fetches per pixel. */
let pavingTintTex: DataTexture | null = null;

/** Seed precomputed paving tint map bytes (e.g. from a worker) so `pavingTintMap` is O(1) on the main thread. */
export function seedPavingTintMap(data: Uint8Array, side = PAVING_SIDE): void {
  pavingTintTex = new DataTexture(data, side, side, RGBAFormat);
  pavingTintTex.colorSpace = NoColorSpace;
  pavingTintTex.minFilter = pavingTintTex.magFilter = LinearFilter;
  pavingTintTex.wrapS = pavingTintTex.wrapT = ClampToEdgeWrapping;
  pavingTintTex.generateMipmaps = false;
  pavingTintTex.needsUpdate = true;
}

function pavingTintMap(edges: readonly Spot[][]): DataTexture {
  if (pavingTintTex) return pavingTintTex;
  const data = bakePavingTintPixels(edges, PAVING_SIDE, PAVING_SPAN, PAVING_SCALE);
  pavingTintTex = new DataTexture(data, PAVING_SIDE, PAVING_SIDE, RGBAFormat);
  pavingTintTex.colorSpace = NoColorSpace;
  pavingTintTex.minFilter = pavingTintTex.magFilter = LinearFilter;
  pavingTintTex.wrapS = pavingTintTex.wrapT = ClampToEdgeWrapping;
  pavingTintTex.generateMipmaps = false;
  pavingTintTex.needsUpdate = true;
  return pavingTintTex;
}

const PAVING: RustShader = rustShader({
  name: 'paving-unrepeated',
  hooks: RELIEF + LANTERN_POOLS + rainContact('t_extra3') + /* wgsl */ `
${noiseWgsl('ground_noise', 't_extra0')}
// (the table's red: the paving's hash, noiseTable.ts)
fn pave_noise(p: vec2f) -> f32 { return ground_noise_r(p); }

fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let xz = in.world.xz;
  let wash = pave_noise(xz * 0.23);
  // Water gathers in patches between the crowns. Reuse the field that breaks up the scan.
  var top = vec3f(0.0);
  if (m.c[1].y > 0.0) { top = rain_at(xz); }
  let wet = m.c[1].y * (1.0 - smoothstep(0.05, 0.22, top.x - in.world.y));
  let patches = ground_noise_g(xz * 0.57);
  let damp = 1.0 - 0.31 * wet;
  let pool = lantern_wash(xz, m.c[1].x);
  let pick = wash * 7.0 + patches * 1.35;
  let k = floor(pick);
  let fpick = fract(pick);
  let between = smoothstep(0.42, 0.58, fpick);
  // Keep more of the scan's detail as the path recedes. Never bias by a whole mip.
  let dx = dpdx(in.uv) * 0.78;
  let dy = dpdy(in.uv) * 0.78;
  let single = between <= 0.0 || between >= 1.0;
  let a = sin(vec2f(3.0, 7.0) * (k + select(0.0, 1.0, between >= 1.0)));
  let b = sin(vec2f(3.0, 7.0) * (k + 1.0));
  var ua = in.uv + a;
  var ub = in.uv + b;
  if (g.shelter_lit.z <= 1.5 && m.c[0].w > 0.0) {
    ua = relief_uv(ua, dx, dy, in.world, m.c[0]).xy;
    if (!single) { ub = relief_uv(ub, dx, dy, in.world, m.c[0]).xy; }
  }
  var stone: vec4f;
  if (single) {
    stone = textureSampleGrad(t_base, samp, ua, dx, dy);
  } else {
    stone = mix(textureSampleGrad(t_base, samp, ua, dx, dy), textureSampleGrad(t_base, samp, ub, dx, dy), between);
  }
  // The first centimetres run between stones. As the pool deepens, the crowns disappear below it.
  let relief = clamp((stone.g - 0.024) * 0.7, -0.018, 0.04);
  let film = pooled(top.y - relief, m.c[1].z);
  let dampStone = stone.rgb * damp * (1.0 - film * 0.46);
  let still = dampStone + vec3f(0.003, 0.004, 0.005) * film;
  // (the barest level, the level's fraction in shelter_lit.z: its stones unrepeated still, their broad shade
  // by the noise that picks them and no stains)
  if (fract(g.shelter_lit.z) > 0.1) {
    (*s).base = vec4f(still * m.base.rgb * in.color.rgb * mix(2.5, 3.9, wash) * pool, (*s).base.a);
    return true;
  }
  // Static 3-octave broad shade + stain tint baked into t_extra1 (1 sample instead of 4 textureGather calls).
  let wear = textureSampleLevel(t_extra1, samp, xz / ${PAVING_SPAN.toFixed(1)} + 0.5, 0.0);
  let tint = wear.rgb * ${PAVING_SCALE.toFixed(2)};
  let edge = wear.a * (1.0 - 0.65 * smoothstep(0.006, 0.026, stone.g));
  let stain = mix(vec3f(0.56, 0.36, 0.21), vec3f(0.39, 0.58, 0.19), smoothstep(0.35, 0.66, wash));
  let road = 3.65 * still * m.base.rgb * in.color.rgb * tint * pool;
  (*s).base = vec4f(road * mix(vec3f(1.0), stain, edge), (*s).base.a);
  // (the plain levels read no surface map, as the engine's own reads: Low and Very low)
  if (g.shelter_lit.z > 1.5) { return true; }
  if (m.flags.w % 2.0 > 0.5) {
    var rough: vec4f;
    if (single) {
      rough = textureSampleGrad(t_orm, samp, ua, dx, dy);
    } else {
      rough = mix(textureSampleGrad(t_orm, samp, ua, dx, dy), textureSampleGrad(t_orm, samp, ub, dx, dy), between);
    }
    // Recessed joints hold dark earth, polished crowns catch the sun.
    let crown = smoothstep(0.25, 0.68, rough.r);
    (*s).base = vec4f((*s).base.rgb * mix(0.56, 1.12, crown), (*s).base.a);
    (*s).roughness = mix(mix(m.params.x * rough.g, 0.93, edge), 0.44, wet * 0.33 + film * 0.64);
    if (wet > 0.0) { (*s).lights = vec2f(0.46, 1.0 - 0.83 * wet); }
  }
  if (m.flags.z > 0.5) {
    var bent: vec4f;
    if (single) {
      bent = textureSampleGrad(t_normal, samp, ua, dx, dy);
    } else {
      bent = mix(textureSampleGrad(t_normal, samp, ua, dx, dy), textureSampleGrad(t_normal, samp, ub, dx, dy), between);
    }
    // A finer course of chipped stone, independent of the large stones' shifts. The aligned
    // colour and normal detail repeat nearly three times as often as the original 1.5 m tile.
    let fine = vec2f(xz.x, -xz.y) * 1.83;
    let offset = (mix(ua - a, ub - b, between) - in.uv) * 1.83 / m.c[0].y;
    let grit = textureSampleGrad(t_base, samp, fine + offset, dpdx(fine), dpdy(fine));
    let chip = textureSampleGrad(t_normal, samp, fine + offset, dpdx(fine), dpdy(fine));
    (*s).base = vec4f((*s).base.rgb * clamp(0.85 + grit.g * 13.0, 0.78, 1.25), (*s).base.a);
    let grain = vec3f(bent.xy + (chip.xy - 0.5) * 0.24, bent.z);
    (*s).normal = mapped_normal(normalize(in.normal), in.world, in.uv, grain);
    if (film > 0.0) {
      // Wind breaks up the sky in the pools. Keep the direct lamp reflection broad and dim.
      let wind = vec2f(sin(xz.x * 29.0 + xz.y * 12.0 + g.cam_pos.w * 3.0), cos(xz.y * 35.0 - g.cam_pos.w * 2.0));
      (*s).normal = normalize(mix((*s).normal, in.normal + vec3f(wind.x, 0.0, wind.y) * 0.022, 0.93 * film));
      let eye = normalize(g.cam_pos.xyz - in.world);
      let glancing = 1.0 - clamp(dot((*s).normal, eye), 0.0, 1.0);
      (*s).mirror += film * (1.42 + 2.15 * glancing * glancing);
    }
  }
  return true;
}
`,
});

/** The paving's look: its maps read unrepeated, its vertices where its mesh has them. */
export const pavingLook = (edges: readonly Spot[][], span: number, pools: LanternPools, rain: RainField): RustLook => movedByNumbers({
  shader: PAVING, maps: [noiseTable(), pavingTintMap(edges), pools.map, rain.map], casts: true, numbersUsed: 7,
  numbers(out) {
    reliefNumbers(out, 0, { depth: 0.047, perMetre: 1 / span, fade: 34 });
    out[4] = pools.night;
    out[5] = rain.wet;
    out[6] = rain.pooled;
  },
});

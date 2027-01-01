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

// Two outward-moving crests from a planted boot. Bend only the reflection over
// standing water. The cobbles underneath it stay in place.
fn boot_wave(p: vec2f, step: vec4f) -> vec2f {
  if (step.w <= 0.0) { return vec2f(0.0); }
  let delta = p - step.xy;
  let r = length(delta);
  let front = r - (0.095 + step.z * (0.47 + 0.35 * step.w));
  let envelope = (1.0 - smoothstep(0.0, 0.115, abs(front + 0.032)))
    * (1.0 - smoothstep(0.09, 0.56, step.z));
  return delta / max(0.04, r) * (sin(front * 81.0) * 0.145 * envelope * step.w);
}

// Follow the reflected ray through the same roof, fountain and prop heights the drops hit.
// Keep the floor visible through the water at steep angles. At grazing angles the surface
// reflects silhouettes and the open sky. A lamp in front of a roof stays visible.
fn puddle(s: ptr<function, Surface>, world: vec3f, film: f32, bed: f32) {
  let p = world.xz;
  let t = g.cam_pos.w;
  let wave = vec2f(sin(p.x * 29.0 + p.y * 12.0 + t * 3.0), cos(p.y * 35.0 - t * 2.0));
  let ripple = wave * 0.011 + (vec2f(pave_noise(p * 19.0 + t * 0.52), ground_noise_g(p * 36.0 - t * 0.77)) - 0.5) * 0.043;
  let crest = boot_wave(p, m.c[2]) + boot_wave(p, m.c[3]);
  // A thin skin follows the rough stone. As the joint floods, the air-water
  // interface flattens and only the waves disturb the reflection.
  let deep = smoothstep(0.0, 0.145, water_depth(bed, m.c[1].z));
  let slope = ripple + crest + (*s).normal.xz * (0.115 * (1.0 - deep));
  let water = normalize(vec3f(slope.x, 1.0, slope.y));
  // Preserve the stone's relief under the water, especially at the edges.
  (*s).normal = normalize(mix((*s).normal, water, film * mix(0.34, 0.94, deep)));
  let eye = normalize(g.cam_pos.xyz - world);
  let ray = reflect(-eye, water);
  let facing = clamp(dot(eye, water), 0.0, 1.0);
  let fresnel = 0.021 + 0.979 * pow(1.0 - facing, 5.0);
  let distance_to_light = (m.c[1].w - world.y) / max(0.06, ray.y);
  var sky = 1.0;
  var lamp = 1.0;
  // The plain ground levels skip the height march, but still have the sky and lanterns.
  let steps = select(8, 0, g.shelter_lit.z > 1.5 || fract(g.shelter_lit.z) > 0.1);
  for (var i = 1; i <= steps; i++) {
    let d = f32(i * i) * 0.235;
    let point = world + ray * d;
    let h = rain_height(rain_cell(point.xz));
    let clearance = smoothstep(-0.04, 0.13 + 0.012 * d, point.y - h);
    sky = min(sky, clearance);
    if (d < distance_to_light - 0.65) { lamp = min(lamp, clearance); }
  }
  // Keep the colour of the lit street. A constant sky term here painted the whole
  // pool grey even in the shadow of a house at midnight.
  let reflection = fresnel * (0.075 + 0.925 * sky);
  let edge = dot(crest, eye.xz);
  let transmission = 1.0 - film * (mix(0.09, 0.25, deep) + 0.47 * fresnel + 1.65 * edge);
  (*s).base = vec4f((*s).base.rgb * transmission, (*s).base.a);
  (*s).mirror = film * reflection * mix(1.72, 1.35, m.c[1].x);
  // A narrow glancing reflection of the horizon, broken up by roofs and waves.
  // Below it the sky gets dark quickly. Keep the moonlight out of the shaded side of a crest.
  let horizon = smoothstep(0.0, 0.12, ray.y) * (1.0 - smoothstep(0.12, 0.56, ray.y));
  let sheen = reflection * horizon + max(0.0, -edge) * 2.8;
  (*s).emissive += vec3f(0.011, 0.018, 0.031) * (sheen * film * m.c[1].x);
  if (m.c[1].x > 0.0 && distance_to_light < 23.0) {
    // Across the reflection the lantern stays narrow. Along it, alternate facets of
    // rippled water see the lamp a little nearer or farther away.
    let projected = ray.xz * distance_to_light;
    let glass = reflected_lamp(p + projected) * 0.8
      + (reflected_lamp(p + projected * 0.83) + reflected_lamp(p + projected * 1.17)) * 0.1;
    let glint = glass * lamp * m.c[1].x * (1.0 - smoothstep(14.0, 23.0, distance_to_light));
    (*s).emissive += vec3f(0.48, 0.23, 0.074) * glint * film * min(1.0, 0.34 + 4.8 * fresnel);
  }
}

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
  // The plain presets use just the broad hollows. Dark stains aren't low spots.
  var bed = top.y;
  var film = pooled(bed, m.c[1].z);
  var openness = 1.0;
  let still = stone.rgb * damp;
  // (the barest level, the level's fraction in shelter_lit.z: its stones unrepeated still, their broad shade
  // by the noise that picks them and no stains)
  if (fract(g.shelter_lit.z) > 0.1) {
    (*s).base = vec4f(still * m.base.rgb * in.color.rgb * mix(2.5, 3.9, wash) * pool, (*s).base.a);
    if (film > 0.0) { puddle(s, in.world, film, bed); }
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
  if (g.shelter_lit.z > 1.5) {
    if (film > 0.0) { puddle(s, in.world, film, bed); }
    return true;
  }
  if (m.flags.w % 2.0 > 0.5) {
    var rough: vec4f;
    if (single) {
      rough = textureSampleGrad(t_orm, samp, ua, dx, dy);
    } else {
      rough = mix(textureSampleGrad(t_orm, samp, ua, dx, dy), textureSampleGrad(t_orm, samp, ub, dx, dy), between);
    }
    // Red holds the scanned height, sampled at the same parallax hit as the normal.
    // Centre the 4.7 cm relief on the scan's mean so the boot and the waterline
    // agree across a whole sole. The joints fill before the crowns go under.
    bed -= (rough.r - 0.59) * 0.32;
    film = pooled(bed, m.c[1].z);
    let crown = smoothstep(0.25, 0.68, rough.r);
    let cavity = clamp((1.0 - rough.b) * 1.85, 0.0, 1.0);
    openness = (1.0 - cavity) * (0.26 + 0.74 * crown);
    let diffuse = mix(0.62, 1.14, crown) * (1.0 - 0.49 * cavity);
    (*s).base = vec4f((*s).base.rgb * diffuse, (*s).base.a);
    let damp_rough = mix(mix(m.params.x * rough.g, 0.93, edge), 0.44, wet * 0.33);
    (*s).roughness = mix(damp_rough, 0.35, film * 0.86);
    if (wet > 0.0) { (*s).lights = vec2f(0.46, 1.0 - 0.83 * wet); }
  }
  if (m.flags.z > 0.5) {
    var bent: vec4f;
    if (single) {
      bent = textureSampleGrad(t_normal, samp, ua, dx, dy);
    } else {
      bent = mix(textureSampleGrad(t_normal, samp, ua, dx, dy), textureSampleGrad(t_normal, samp, ub, dx, dy), between);
    }
    // The normal, cavity and waterline all belong to the same displaced stone.
    (*s).normal = mapped_normal(normalize(in.normal), in.world, in.uv, bent.xyz);
    // In overcast weather even a soaked stone can have no direct light at all.
    // Its rounded shoulders reflect the bright part of the sky above the roofline.
    // Facets facing the street and crevices in shadow stay dark.
    if (wet > 0.0 && film < 1.0) {
      let eye = normalize(g.cam_pos.xyz - in.world);
      let n = (*s).normal;
      let ray = reflect(-eye, n);
      let fresnel = 0.023 + 0.977 * pow(1.0 - clamp(dot(eye, n), 0.0, 1.0), 5.0);
      let sky = smoothstep(0.025, 0.33, ray.y) * (1.0 - 0.72 * smoothstep(0.42, 0.95, ray.y));
      let light = mix(vec3f(0.19, 0.222, 0.253), vec3f(0.038, 0.044, 0.063), m.c[1].x);
      (*s).emissive += light * min(0.32, fresnel) * sky * openness * wet * (1.0 - film);
    }
  }
  if (film > 0.0) { puddle(s, in.world, film, bed); }
  return true;
}
`,
});

/** The paving's look: its maps read unrepeated, its vertices where its mesh has them. */
export const pavingLook = (edges: readonly Spot[][], span: number, pools: LanternPools, rain: RainField): RustLook => movedByNumbers({
  shader: PAVING, maps: [noiseTable(), pavingTintMap(edges), pools.map, rain.map], casts: true, numbersUsed: 16,
  numbers(out) {
    reliefNumbers(out, 0, { depth: 0.047, perMetre: 1 / span, fade: 34 });
    out[4] = pools.night;
    out[5] = rain.wet;
    out[6] = rain.pooled;
    out[7] = pools.height;
    out.set(rain.waves, 8);
  },
});

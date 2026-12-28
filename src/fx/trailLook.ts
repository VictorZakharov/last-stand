// What a swung weapon's trail is made of (fx/swingTrail.ts), and the crescent a full side cut throws off (fx/cutSweep.ts): a
// white-hot edge, and behind it light that streams back in torn tongues, its hem burning as it's eaten away, with glints
// caught in it. (A thin even sheet, it was a hairline beside the bare-handed skills: from the owner, "tracers VFX is not
// very cool, need to make it fancier, berserker is much fancier now than armed, we need to catch up".)
import { AdditiveBlending, Attribute, DoubleSide, DynamicDrawUsage, Geometry, LookMaterial } from '../engine/api/index.ts';
import { nearGlow } from '../core/materials';
import { effectLook, effectShader, num } from '../engine/effects';

/** the trail for the Rust engine (src/engine/effects.ts). The engine hands a vertex its
 *  position, normal, uv and colour alone, so there the trail's three numbers ride as its colour (`trailGeometry`):
 *  a normal is packed to a unit's length, and the trail went out in every view when they rode as that. */
const TRAIL_HOOKS = /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // One shared material. The across-blade coordinate is 0..1 in three
  // separate intervals, distinguished before raster interpolation.
  let tint = round(((*v).color.y - 0.5) * 0.5);
  (*v).c0 = vec4f((*v).color.x, (*v).color.y - 2.0 * tint, (*v).color.z, tint);
  (*v).color = vec4f(1.0);
  (*v).normal = vec3f(0.0, 1.0, 0.0);
}

fn trail_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.547); }
fn trail_noise(p: vec2f) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(trail_hash(i), trail_hash(i + vec2f(1.0, 0.0)), f.x),
    mix(trail_hash(i + vec2f(0.0, 1.0)), trail_hash(i + vec2f(1.0, 1.0)), f.x), f.y);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let age = clamp(in.c0.x, 0.0, 1.0);
  // (never out of 0..1: past the ribbon's side by a hair, where a pixel's corner is off it, a power was no number, and
  // the bloom made a yellow square of it)
  let across = clamp(in.c0.y, 0.0, 1.0);
  let strength = in.c0.z * m.c[0].x;
  let clock = m.c[0].z;
  let left = 1.0 - age;
  // tongues that stream back along the way it went, wandering more the older they are
  // (each fades to as bright as its mix was as it gets finer than a pixel: from over his shoulder they broke up into a comb's teeth)
  let pixel = fwidth(in.c0.y);
  let wander = (trail_noise(vec2f(across * 3.0 + 2.0, age * 4.0 - clock * 2.6)) - 0.5) * 0.5 * age;
  let at = across + wander;
  let coarse = mix(trail_noise(vec2f(at * 9.0, age * 2.6 - clock * 1.7)), 0.55, smoothstep(0.25, 0.8, pixel * 9.0));
  let fine = mix(trail_noise(vec2f(at * 34.0 + 9.0, age * 4.6 - clock * 2.9)), 0.55, smoothstep(0.25, 0.8, pixel * 34.0));
  let tongue = coarse * 0.62 + fine * 0.38;
  // eaten away from the hand's side out as it ages, and burning where it's being eaten
  let holds = tongue * 0.72 + across * 0.5;
  let eaten = age * 1.02 - 0.06;
  let kept = smoothstep(eaten, eaten + 0.16, holds);
  let hem = kept * (1.0 - smoothstep(eaten + 0.12, eaten + 0.34, holds)) * smoothstep(0.06, 0.3, age);
  // (drawn in to a point behind it, a crescent: as wide at its tail as at the blade, it was a strip of cloth)
  let waned = pow(age, 0.8) * 0.85;
  let inner = smoothstep(waned, waned + 0.55 * left + 0.12, across);
  let sheet = kept * inner * (0.16 + 2.1 * pow(tongue, 2.4)) * pow(left, 1.35);
  // the edge's own path, a hot line that thins out behind the blade, with its glow; and the sheen just behind the blade
  let line = smoothstep(1.0 - 0.10 * left - 0.014, 1.0 - 0.02 * left, across) * pow(left, 1.3);
  let halo = pow(across, 4.0) * pow(left, 1.8);
  let sheen = pow(left, 8.0) * smoothstep(0.0, 0.7, across);
  // glints: a few points of light carried back in it
  let grid = vec2f(at * 15.0, age * 12.0 - clock * 5.0);
  let cell = floor(grid);
  let off = grid - cell - vec2f(0.3 + 0.4 * trail_hash(cell + 3.7), 0.3 + 0.4 * trail_hash(cell + 9.1));
  let glint = step(0.86, trail_hash(cell)) * (1.0 - smoothstep(0.0, 0.24, length(off))) * kept * inner * left * (1.0 - smoothstep(0.1, 0.4, pixel * 15.0));
  let light = strength * (sheet * m.c[0].y + line * 1.55 + halo * 0.30 + sheen * 0.12 + hem * inner * left * 0.42 + glint * 1.5);
  // cold steel; a strike held to its full strength runs hot; a pair's hands an orange and a blue
  let tint = in.c0.w;
  let hot = step(1.5, tint);
  let paired = abs(tint) * (1.0 - hot);
  var deep = mix(vec3f(0.07, 0.24, 1.0), vec3f(1.0, 0.15, 0.02), hot);
  var bright = mix(vec3f(0.46, 0.80, 1.0), vec3f(1.0, 0.62, 0.22), hot);
  deep = mix(deep, mix(vec3f(0.02, 0.32, 1.0), vec3f(1.0, 0.16, 0.02), step(0.0, tint)), paired);
  bright = mix(bright, mix(vec3f(0.38, 0.84, 1.0), vec3f(1.0, 0.60, 0.24), step(0.0, tint)), paired);
  // (white at the edge and in the glints, its colour deepening behind)
  // (a hot one as white as it's bright: near the eye, dimmed, it was a grey veil)
  let white = clamp(line + glint, 0.0, 1.0) * mix(1.0, clamp(strength * fx_near(in.depth) * 0.6, 0.35, 1.0), hot);
  let heat = clamp(sheet * 1.1 * left + halo * 0.7, 0.0, 1.0);
  let colour = mix(mix(deep, bright, heat), vec3f(1.0, 0.97, 0.90), white);
  (*s).base = vec4f(colour * light * fx_near(in.depth), clamp(light, 0.0, 1.0));
  (*s).fog = 0.0;
  return true;
}
`;

/** the one material of every trail: `uGlow` how bright, `uBand` its sheet's share of that, `uClock` the game's (s) */
export const trailMaterial = effectLook(nearGlow(new LookMaterial({
  uniforms: { uGlow: { value: 1.6 }, uBand: { value: 1.25 }, uClock: { value: 0 } },
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
})), 'swing-trail', TRAIL_HOOKS, {
  numbers(u, out) { out[0] = num(u, 'uGlow'); out[1] = num(u, 'uBand'); out[2] = num(u, 'uClock'); },
});

/** The geometry of a trail as long as it can be: a column of two points (nearest the hand, the edge) a step, the
 *  steps' quads indexed once. */
export function trailGeometry(columns: number): Geometry {
  const g = new Geometry();
  for (const name of ['position', 'trail']) {
    g.setAttribute(name, new Attribute(new Float32Array(columns * 6), 3).setUsage(DynamicDrawUsage));
  }
  // (the Rust engine's vertex has no attribute of the trail's own: it reads these numbers as its colour)
  g.setAttribute('color', g.getAttribute('trail'));
  const index: number[] = [];
  for (let c = 0; c + 1 < columns; c++) {
    const v = c * 2;
    index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  g.setIndex(index);
  return g;
}

// (its effect's shader listed for the engine as this module loads: joined with the other effects')
effectShader('swing-trail', TRAIL_HOOKS);

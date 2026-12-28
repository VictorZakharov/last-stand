// The fire a full cut across tears out of the air (fx/cutSweep.ts): a crescent as deep as it's told at each point along it, white-hot
// along the edge's own ragged way, licks lying back from there the way the blade came from, torn thinner till they're out.
// The noise lies along the arc in metres, so the fire is one piece from end to end. (Laid by its age, as a trail's is, the
// crescent was three glass hoops with spokes.)
import { AdditiveBlending, Attribute, DoubleSide, DynamicDrawUsage, Geometry, LookMaterial } from '../engine/api/index.ts';
import { nearGlow } from '../core/materials';
import { effectLook, effectShader, num } from '../engine/effects';

/** A vertex's numbers ride as its colour (its age, how far out from the fire's tips to the edge, how bright) and its uv's first (how
 *  far along the arc, m). */
const HOOKS = /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  (*v).c0 = vec4f((*v).color.xyz, (*v).uv.x);
  (*v).color = vec4f(1.0);
  (*v).normal = vec3f(0.0, 1.0, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let age = clamp(in.c0.x, 0.0, 1.0);
  let across = clamp(in.c0.y, 0.0, 1.0);
  let along = in.c0.w;
  let clock = m.c[0].y;
  let back = 1.0 - across;
  let wind = clock * 5.0;
  let w1 = fx_noise2(vec2f(along * 1.3 + wind * 0.5, back * 2.2 - clock * 2.5)) - 0.5;
  let w2 = fx_noise2(vec2f(along * 3.1 + wind + 7.0, back * 4.0 - clock * 4.0)) - 0.5;
  // (slanted: a lick's root is ahead of its tip)
  let a = along + back * 1.5 + w1 * 0.9 + w2 * 0.25;
  let b = back * 3.2 + w1 * 0.8 - age * 1.2;
  let lick = fx_noise2(vec2f(a * 2.1 + wind * 0.35, b * 1.1)) * 0.55 + fx_noise2(vec2f(a * 5.3 + wind * 0.7, b * 2.3 + 3.0)) * 0.3
    + fx_noise2(vec2f(a * 12.0 + wind, b * 5.0)) * 0.15;
  let rough = 0.10 * (fx_noise2(vec2f(along * 2.7, clock * 3.0)) - 0.2) + 0.05 * fx_noise2(vec2f(along * 9.0, clock * 6.0));
  let behind = 1.0 - rough * (0.4 + age) - across;
  let deep = clamp(behind / mix(1.0, 0.72, age), 0.0, 1.0);
  let body = lick * 1.35 - deep * 0.75 - age * 0.62 + 0.12;
  let lit = smoothstep(-0.012, 0.03, behind);
  // (its thin parts cut off: left in, they lay over the view as a brown veil)
  let flame = smoothstep(0.07, 0.4, body) * lit;
  let core = smoothstep(0.22, 0.62, body) * lit;
  let line = exp(-max(0.0, behind) * 26.0) * smoothstep(-0.02, 0.012, behind) * pow(1.0 - age, 2.2) * (0.45 + 0.9 * lick);
  // (as hot as it's bright: dimmed near the eye with its white kept, it was a grey haze)
  let heat = clamp((core * 0.9 + line * 1.2) * clamp(in.c0.z * fx_near(in.depth) * 0.75, 0.3, 1.0), 0.0, 1.0);
  let light = (flame * 0.5 + core * 1.35 + line * 2.3) * pow(1.0 - age, 0.7) * in.c0.z * m.c[0].x;
  let red = vec3f(1.0, 0.13, 0.015);
  let colour = mix(mix(red, vec3f(1.0, 0.46, 0.1), smoothstep(0.05, 0.5, heat)), vec3f(1.0, 0.9, 0.66), smoothstep(0.5, 1.0, heat));
  (*s).base = vec4f(colour * light * fx_near(in.depth), clamp(light, 0.0, 1.0));
  (*s).fog = 0.0;
  return true;
}
`;

/** the fire's one material: `uGlow` how bright it is, `uClock` the game's clock (s) */
export const sweepMaterial = effectLook(nearGlow(new LookMaterial({
  uniforms: { uGlow: { value: 1.6 }, uClock: { value: 0 } },
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
})), 'cut-sweep', HOOKS, { numbers(u, out) { out[0] = num(u, 'uGlow'); out[1] = num(u, 'uClock'); } });

/** `sheets` strips of fire, each of `columns` pairs of points (a lick's tip, the edge). */
export function sweepGeometry(sheets: number, columns: number): Geometry {
  const geometry = new Geometry(), points = sheets * columns * 2, index: number[] = [];
  geometry.setAttribute('position', new Attribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('color', new Attribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('uv', new Attribute(new Float32Array(points * 2), 2));
  for (let sheet = 0; sheet < sheets; sheet++) for (let c = 0; c + 1 < columns; c++) {
    const v = (sheet * columns + c) * 2;
    index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  }
  geometry.setIndex(index);
  return geometry;
}

effectShader('cut-sweep', HOOKS);

import { LitMaterial } from '../engine/api/index.ts';
import { rustLook, rustShader } from '../engine/custom';

// World-space highlights keep their scale from a drinking pail to a stock trough.
const ripples = rustShader({
  name: 'vessel-water',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = in.world.xz;
  let t = g.cam_pos.w;
  let a = sin(dot(p, vec2f(29.0, 16.7)) - t * 1.7);
  let b = cos(dot(p, vec2f(11.0, -47.0)) + t * 1.1 + 0.6 * a);
  let n = normalize(vec3f(a * 0.095, 1.0, b * 0.08));
  let v = normalize(g.cam_pos.xyz - in.world);
  let edge = pow(clamp(1.0 - dot(v, n), 0.0, 1.0), 3.0);
  let glint = smoothstep(1.35, 2.0, a + b);
  (*s).base = vec4f(mix(vec3f(0.027, 0.092, 0.098), vec3f(0.29, 0.49, 0.54),
    0.17 + 0.12 * b + 0.5 * edge + 0.2 * glint), 1.0);
  (*s).mirror = 0.63 + 0.34 * edge;
  (*s).lights = vec2f(0.11, 0.86);
  return true;
}
`,
});

export function vesselWater(): LitMaterial {
  return rustLook(new LitMaterial({ roughness: 0.13, metalness: 0.16 }),
    { shader: ripples, static: true, numbersUsed: 1, numbers() {} });
}

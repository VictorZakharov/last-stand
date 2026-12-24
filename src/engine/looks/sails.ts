// A windmill's sails going round their shaft (world/places/windmill.ts), on the engine's clock alone: every point turned
// about the hub, so the material is described once and nothing is sent a frame.
import { rustShader, type RustLook, type RustShader } from '../custom';

const SAILS: RustShader = rustShader({
  name: 'mill-sails',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let t = g.cam_pos.w;
  let hub = m.c[0].xyz;
  let shaft = m.c[1].xyz;
  // (the wind comes and goes: they ease on and off it, never still)
  let turned = t * m.c[0].w + 0.35 * sin(t * 0.21) + 0.12 * sin(t * 0.53);
  let c = cos(turned);
  let s = sin(turned);
  let p = (*v).position - hub;
  (*v).position = hub + p * c + cross(shaft, p) * s + shaft * dot(shaft, p) * (1.0 - c);
  let n = (*v).normal;
  (*v).normal = n * c + cross(shaft, n) * s + shaft * dot(shaft, n) * (1.0 - c);
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
});

/** Sails turning about `hub` round `shaft` (its way, one long), `speed` radians a second. */
export const sailsLook = (hub: { x: number; y: number; z: number }, shaft: { x: number; y: number; z: number }, speed: number): RustLook => ({
  shader: SAILS,
  static: true,
  numbersUsed: 7,
  numbers(out) {
    out[0] = hub.x; out[1] = hub.y; out[2] = hub.z; out[3] = speed;
    out[4] = shaft.x; out[5] = shaft.y; out[6] = shaft.z;
  },
});

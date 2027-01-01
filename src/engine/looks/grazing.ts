import { rustShader, type RustLook } from '../custom';

// One flock per stretch of country. The wool, ears, face and neck share a
// phase, with increasing travel from the shoulder to the muzzle.
export const grazing: RustLook = {
  static: true, numbersUsed: 1, numbers() {},
  shader: rustShader({ name: 'grazing', hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let phase = (*v).uv.x;
  let weight = (*v).uv.y;
  let t = g.cam_pos.w;
  let scan = smoothstep(0.22, 0.89, sin(t * 0.82 + phase + 0.38 * sin(t + phase)));
  let nibble = sin(t * 4.15 + phase) * 0.033 + sin(t * 6.9 + phase) * 0.012;
  let lift = scan * 0.49 + (1.0 - scan) * nibble;
  (*v).position += vec3f(0.057 * sin(phase + t * 1.7), lift, 0.038 * cos(t + phase)) * weight;
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
` }),
};

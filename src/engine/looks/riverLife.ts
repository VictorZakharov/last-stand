// What grows in the river (world/riverLife.ts), moved by the engine's clock alone, so nothing is sent a frame: the
// bulrushes, bent by the wind that goes down the river. Its fish are `fish.ts`.
import { rustShader, type RustLook, type RustShader } from '../custom';

const RUSHES: RustShader = rustShader({
  name: 'river-rushes',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let t = g.cam_pos.w;
  // (uv: how high over its root, m, and how easily it bends)
  let high = (*v).uv.x;
  let gives = (*v).uv.y;
  let at = (*v).position;
  let gust = 0.55 + 0.45 * sin(t * 0.7 - at.z * 0.32 + at.x * 0.15);
  let shiver = sin(t * 2.6 + at.x * 3.1 + at.z * 2.3) * 0.35 + sin(t * 4.3 + at.z * 7.0) * 0.12;
  let bend = high * high * gives * (0.045 + 0.09 * gust + 0.035 * shiver);
  (*v).position = at + vec3f(bend, -bend * bend * 0.4 / max(high, 0.2), bend * 0.45);
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
});

/** The bulrushes and sedges by a river: each point's uv how high over its root it is (m) and how easily it bends. */
export const rushesLook: RustLook = { shader: RUSHES, static: true, numbersUsed: 1, numbers() {} };

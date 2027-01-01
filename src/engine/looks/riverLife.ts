// The wind catches the tips. Up to four passing heroes part the stems without moving their roots.
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';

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
  var away = vec2f(bend, bend * 0.45);
  for (var i = 0; i < 4; i++) {
    let offset = at.xz - m.c[i].xy;
    let d = length(offset);
    let pressure = (1.0 - smoothstep(0.12, 0.91, d)) * high * gives * 0.54;
    away += offset * pressure / max(0.08, d);
  }
  (*v).position = at + vec3f(away.x, -dot(away, away) * 0.44 / max(high, 0.2), away.y);
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
});

/** The bulrushes and sedges by a river: each point's uv how high over its root it is (m) and how easily it bends. */
export const rushContact = new Float32Array(16).fill(-500);
export const rushesLook: RustLook = movedByNumbers({
  shader: RUSHES, numbersUsed: 16, numbers(out) { out.set(rushContact); },
});

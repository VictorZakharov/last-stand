// Washing on a line in the wind (world/washingLine.ts): each point swings out about the rope it's pegged to, farther
// the lower it hangs, in gusts that travel along the line, with ripples running down the cloth and folds from its pegs.
// The engine's clock alone moves it, so its material is described once and nothing is sent a frame.
import { rustShader, type RustLook, type RustShader } from '../custom';

const WASHING: RustShader = rustShader({
  name: 'washing-line',
  hooks: /* wgsl */ `
/// How hard it blows at \`along\` (m, along the line) now, 0 to 1: a breeze never still, and gusts passing.
fn washing_gust(along: f32, time: f32) -> f32 {
  let slow = 0.5 + 0.5 * sin(time * 0.62 - along * 0.35 + sin(time * 0.23) * 2.0);
  let quick = 0.5 + 0.5 * sin(time * 1.37 - along * 0.8 + 1.7);
  return 0.18 + 0.62 * slow * slow + 0.2 * quick;
}
/// How far out of its plane the cloth is (m) at \`along\` and \`down\` (m under the rope).
fn washing_out(along: f32, down: f32, time: f32) -> f32 {
  let gust = washing_gust(along, time);
  let swing = down * (0.1 + 0.42 * gust) * (0.7 + 0.3 * down);
  let belly = 0.11 * gust * sin(min(down, 1.3) * 2.4);
  let beat = time * (3.2 + 0.3 * sin(along * 1.3)) - down * 5.2 - along * 1.9;
  let ripple = (0.012 + 0.05 * gust) * min(down * 1.3, 1.0) * sin(beat);
  let folds = 0.022 * sin(along * 21.0 + sin(along * 5.0)) * min(down * 2.2, 1.0) * (1.0 - 0.45 * gust);
  return swing + belly + ripple + folds;
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let time = g.cam_pos.w;
  let along = (*v).uv.x;
  let down = (*v).uv.y;
  let way = (*v).normal;
  let side = vec3f(way.z, 0.0, -way.x);
  let out = washing_out(along, down, time);
  let over_x = (washing_out(along + 0.03, down, time) - out) / 0.03;
  let over_down = (washing_out(along, down + 0.03, time) - out) / 0.03;
  // (the cloth is as long blown out as hanging: what swings out rises)
  let rise = min(out * out / max(down * 2.0, 0.05), down * 0.4);
  let drift = down * 0.05 * sin(time * 0.9 + along * 0.4);
  (*v).position = (*v).position + way * out + side * drift + vec3f(0.0, max(rise, 0.0), 0.0);
  (*v).normal = normalize(way - side * over_x + vec3f(0.0, over_down, 0.0));
  // (its folds' own shade, as a flag's)
  (*v).color = vec4f((*v).color.rgb * clamp(1.0 - over_x * 0.35 - over_down * 0.12, 0.62, 1.2), (*v).color.a);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
});

/** Cloth pegged to a line: its uv is how far along the line it is and how far under the rope (m), its normal its way. */
export const washingLook: RustLook = { shader: WASHING, static: true, numbersUsed: 1, numbers() {} };

// What lives in the river (world/riverLife.ts), moved by the engine's clock alone, so nothing is sent a frame: the fish,
// each holding its place against the current with its tail going, drifting, darting now and then, a few of them leaping;
// and the bulrushes, bent by the wind that goes down the river.
import { rustShader, type RustLook, type RustShader } from '../custom';

const FISH: RustShader = rustShader({
  name: 'river-fish',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let t = g.cam_pos.w;
  // (uv: its number and, past the point, where in its turn a leaper is; how far along its body, m, its nose over 0)
  let number = floor((*v).uv.x);
  let turn = fract((*v).uv.x);
  let along = (*v).uv.y;
  let way = (*v).color.rg * 2.0 - 1.0;
  let every = (*v).color.b * 100.0;
  let head = vec3f(way.x, 0.0, way.y);
  let side = vec3f(-way.y, 0.0, way.x);
  let seed = number * 2.399;
  let dart = pow(max(0.0, sin(t * 0.37 + seed * 1.7)), 14.0);
  let hold = head * (0.3 * sin(t * 0.31 + seed) + 0.75 * dart) + side * (0.24 * sin(t * 0.23 + seed * 2.1) + 0.1 * sin(t * 0.71 + seed));
  let back = clamp(0.5 - along * 2.4, 0.0, 1.2);
  let beat = t * (7.0 + 9.0 * dart) + seed + along * 13.0;
  var at = (*v).position + side * sin(beat) * (0.008 + 0.05 * back * back) * (1.0 + 0.5 * dart);
  if (every > 0.5) {
    let since = fract(t / every + turn) * every;
    if (since < 0.75) {
      let u = since / 0.75;
      let climb = 1.05 * (1.0 - 2.0 * u);
      let lift = 4.0 * u * (1.0 - u) * 0.74;
      let pitch = climb * 0.95;
      // (turned about its middle to the way it goes)
      at += head * (u * 0.7 + along * (cos(pitch) - 1.0)) + vec3f(0.0, lift + along * sin(pitch), 0.0);
    } else { at += head * 0.7 * (1.0 - smoothstep(0.75, 6.0, since)) + hold * smoothstep(0.75, 2.5, since) * (1.0 - smoothstep(every - 1.5, every, since)); }
  } else { at += hold; }
  (*v).position = at;
  (*v).normal = normalize((*v).normal + side * cos(beat) * 0.3 * back);
  (*v).c0 = vec4f((*v).position.y, along, (*v).normal.y, fract(seed));
  (*v).color = vec4f(1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  // (an olive back spotted dark, a pale gold side, a white belly)
  let up = in.c0.z;
  let along = in.c0.y;
  let spots = step(0.86, sin(along * 95.0 + in.c0.w * 20.0) * sin(up * 13.0 + along * 40.0 + in.c0.w * 9.0));
  let back = mix(vec3f(0.105, 0.108, 0.055), vec3f(0.16, 0.12, 0.06), in.c0.w);
  let flank = vec3f(0.42, 0.36, 0.2);
  let belly = vec3f(0.62, 0.6, 0.52);
  var tone = mix(mix(belly, flank, smoothstep(-0.8, -0.1, up)), back, smoothstep(0.0, 0.62, up));
  tone = mix(tone, vec3f(0.035, 0.03, 0.02), spots * smoothstep(-0.2, 0.3, up) * 0.8);
  (*s).base = vec4f(tone, 1.0);
  return true;
}
`,
});

/** A river's fish, all one mesh: each point's uv its fish's number (and where in its turn a leaper is) and how far along
 *  its body it is; its colour the way it faces and how often it leaps (s / 100; 0: never). */
export const fishLook: RustLook = { shader: FISH, static: true, numbersUsed: 1, numbers() {} };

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

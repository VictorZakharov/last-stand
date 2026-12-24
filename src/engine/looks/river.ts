// The village's river (world/places/river.ts): water running down its bed, on the engine's clock alone. Its picture runs
// along it (uv: m down the river, m across it), so the ripples bend with it: long ones drawn out by the current, short
// ones crossing them. Clear by the banks, where the stones of its bed show (`shore.ts`), greener over the deep of it, a
// thin lace of foam at its edge, broken round the stones that stand in it, and rings where a fish leaps (`riverLife.ts`).
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';

const RIVER: RustShader = rustShader({
  name: 'village-river',
  hooks: /* wgsl */ `
const RIVER_TURN = mat2x2f(0.8, 0.6, -0.6, 0.8);
fn river_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn river_noise(p: vec2f) -> f32 {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(river_hash(cell), river_hash(cell + vec2f(1.0, 0.0)), u.x),
    mix(river_hash(cell + vec2f(0.0, 1.0)), river_hash(cell + vec2f(1.0, 1.0)), u.x), u.y);
}
/// The water's height at p (m down the river, m across), its ripples carried down it.
fn river_wave(p: vec2f, t: f32) -> f32 {
  let long = river_noise(vec2f(p.x * 0.9 - t * 1.05, p.y * 2.6));
  let cross = river_noise(RIVER_TURN * vec2f(p.x * 2.4 - t * 2.1, p.y * 3.1));
  let fine = river_noise(vec2f(p.x * 5.6 - t * 3.6, p.y * 7.5) + long * 1.5);
  return long * 0.55 + cross * 0.3 + fine * 0.15;
}
/// Rings going out from where a fish left the water and where it fell back, \`since\` s ago: how high they stand at xz.
fn river_ring(xz: vec2f, at: vec2f, since: f32) -> f32 {
  if (since < 0.0 || since > 2.6) { return 0.0; }
  let d = distance(xz, at);
  let front = since * 0.62;
  let near = exp(-pow((d - front) / 0.13, 2.0));
  return near * sin((d - front) * 34.0) * (1.0 - since / 2.6);
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // (how far down it and how far across it, m; its colour carries the way it runs, x and z, and how near a bank)
  (*v).c0 = vec4f((*v).uv, (*v).color.rg * 2.0 - 1.0);
  (*v).c1 = vec4f((*v).color.b * 4.0, 0.0, 0.0, 0.0);
  (*v).color = vec4f(1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let t = g.cam_pos.w;
  let p = in.c0.xy;
  let edge = in.c1.x;
  let xz = in.world.xz;
  let down = normalize(in.c0.zw + vec2f(1e-5));
  let side = vec2f(-down.y, down.x);
  let here = river_wave(p, t);
  let e = 0.05;
  let slope = vec2f(river_wave(p + vec2f(e, 0.0), t) - here, river_wave(p + vec2f(0.0, e), t) - here) / e;
  var tilt = (down * slope.x + side * slope.y) * 0.1;
  var white = 0.0;
  let lace = river_noise(vec2f(p.x * 5.0 - t * 1.6, p.y * 13.0)) * 0.55 + river_noise(vec2f(p.x * 13.0 - t * 2.4, p.y * 21.0)) * 0.45;
  // (the stones it breaks round: a collar of foam, and a wake drawn out below each)
  for (var k = 0; k < 8; k++) {
    let stone = m.c[3 + k];
    if (stone.z <= 0.0) { continue; }
    let off = xz - stone.xy;
    let along = dot(off, down);
    let across = dot(off, side);
    if (abs(across) > 1.2 || along < -1.2 || along > 3.2) { continue; }
    let d = length(off) - stone.z;
    let collar = 1.0 - smoothstep(0.02, 0.2, d);
    let tail = select(0.0, exp(-along * 0.9) * (1.0 - smoothstep(0.02, 0.16, abs(abs(across) - stone.z * 0.85 - along * 0.13))), along > 0.0);
    white = max(white, max(collar * 0.8, tail * 0.45) * smoothstep(0.46, 0.8, lace));
  }
  // (the fish that leap: rings where they rose and where they fell)
  for (var k = 0; k < 3; k++) {
    let leap = m.c[11 + k];
    if (leap.w <= 0.0) { continue; }
    let since = fract(t / leap.w + leap.z) * leap.w;
    let ring = river_ring(xz, leap.xy, since) + river_ring(xz, leap.xy, since - 0.75);
    tilt += normalize(xz - leap.xy + vec2f(1e-4)) * ring * 0.3;
    white = max(white, abs(ring) * 0.3);
  }
  let normal = normalize((*s).normal - vec3f(tilt.x, 0.0, tilt.y));
  (*s).normal = normal;
  let facing = clamp(dot(normal, normalize(g.cam_pos.xyz - in.world)), 0.0, 1.0);
  let deep = smoothstep(0.05, 1.15, edge);
  let rim = (1.0 - smoothstep(0.01, 0.11, edge)) * smoothstep(0.42, 0.72, lace);
  let riffle = smoothstep(0.7, 0.92, river_noise(vec2f(p.x * 0.8 - t * 0.75, p.y * 7.0))) * smoothstep(0.5, 0.8, lace) * deep;
  white = clamp(max(white * 0.75, rim * 0.5) + riffle * 0.14, 0.0, 0.8);
  // (clear by the banks, where its bed shows, greener and darker over the deep of it)
  let body = mix((*s).base.rgb * vec3f(1.9, 1.7, 1.2), (*s).base.rgb, deep);
  let veil = mix(0.08, 0.5, deep);
  (*s).base = vec4f(mix(body, vec3f(0.72, 0.79, 0.8) * m.c[0].y, white), max(mix(veil, 0.94, pow(1.0 - facing, 3.2)), white));
  (*s).mirror = m.c[0].y * (1.0 - white);
  (*s).lights = m.c[0].zw;
  return true;
}
`,
});

/** A stone the water breaks round: where it stands and how wide it is at the water (m). */
export interface Breaks { x: number; z: number; r: number }
/** A fish that leaps: where, how often (s) and where in its turn it is as the clock starts (0 to 1). */
export interface Leap { x: number; z: number; every: number; turn: number }

/** The river's water, mirroring `sky` of the sky, the lights round it seen as `rough` and `shine` say, breaking round
 *  `stones` (8 at most), ringed where the fish leap (3 at most). */
export const riverLook = (sky: { value: number }, lit: { rough: number; shine: number }, stones: readonly Breaks[], leaps: readonly Leap[]): RustLook => movedByNumbers({
  shader: RIVER,
  numbersUsed: 56,
  numbers(out) {
    out[0] = 0; out[1] = sky.value; out[2] = lit.rough; out[3] = lit.shine;
    for (let k = 0; k < 8; k++) {
      const stone = stones[k];
      out[12 + k * 4] = stone?.x ?? 0; out[13 + k * 4] = stone?.z ?? 0; out[14 + k * 4] = stone?.r ?? 0; out[15 + k * 4] = 0;
    }
    for (let k = 0; k < 3; k++) {
      const leap = leaps[k];
      out[44 + k * 4] = leap?.x ?? 0; out[45 + k * 4] = leap?.z ?? 0; out[46 + k * 4] = leap?.turn ?? 0; out[47 + k * 4] = leap?.every ?? 0;
    }
  },
});

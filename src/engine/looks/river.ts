// The village's river (world/places/river.ts): water running down its bed, on the engine's clock alone. Its picture runs
// along it (uv: m down the river, m across it), so the ripples bend with it: long ones drawn out by the current, short
// ones crossing them. Clear by the banks, where the stones of its bed show (`shore.ts`), greener over the deep of it, a
// thin lace of foam at its edge, broken round the stones that stand in it, combed white by the water gates' bars, and
// parted round whoever wades in it, rings going out from each step and each fish (world/river/water.ts).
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
  // (all of it at the river's one speed, a hair apart so that they work through each other: from Kenneth, "river not
  // flowing quickly enough", each had gone at a crawl of its own)
  let long = river_noise(vec2f(p.x * 0.9 - t * 1.75, p.y * 2.6));
  let cross = river_noise(RIVER_TURN * vec2f(p.x * 2.4 - t * 4.3, p.y * 3.1));
  let fine = river_noise(vec2f(p.x * 5.2 - t * 9.6, p.y * 7.5) + long * 1.5);
  // (and a chop too small to be told apart, that breaks a lamp's glint into sparks: whole, it lay on the water in flakes
  // like torn paper)
  let chop = river_noise(vec2f(p.x * 15.0 - t * 27.0, p.y * 19.0 + cross));
  return long * 0.5 + cross * 0.28 + fine * 0.15 + chop * 0.075;
}
/// The rings going out from \`at\` \`age\` s after it was stirred: how steep the water stands there, away from it. A few
/// crests close together that lengthen and spread as they go, the first ahead, and lie down with the distance.
fn river_ring(d: f32, age: f32, strong: f32) -> f32 {
  let front = 0.06 + age * (0.95 - age * 0.09);
  let long = 0.1 + age * 0.17;
  let off = d - front + long * 0.7;
  if (abs(off) > long * 1.9) { return 0.0; }
  let crest = sin(off * mix(52.0, 19.0, min(1.0, age * 0.6)));
  return crest * exp(-off * off / (long * long)) * strong * pow(1.0 - age / 2.6, 1.4) / (1.0 + d * 1.1);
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
  let e = 0.03;
  let slope = vec2f(river_wave(p + vec2f(e, 0.0), t) - here, river_wave(p + vec2f(0.0, e), t) - here) / e;
  var tilt = (down * slope.x + side * slope.y) * 0.1;
  var white = 0.0;
  let lace = river_noise(vec2f(p.x * 4.2 - t * 6.6, p.y * 13.0)) * 0.55 + river_noise(vec2f(p.x * 11.0 - t * 15.5, p.y * 21.0)) * 0.45;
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
  // (the rings its steps, its fish and its drinkers make)
  for (var k = 0; k < 14; k++) {
    let one = m.c[11 + k];
    if (one.w <= 0.0) { continue; }
    let away = xz - one.xy;
    let d = length(away);
    if (d > 2.6) { continue; }
    let ring = river_ring(d, one.z, one.w);
    tilt += away / max(d, 0.02) * ring * 0.85;
    white = max(white, smoothstep(0.2, 0.8, ring) * (0.1 + 0.34 * smoothstep(0.3, 0.7, lace)));
  }
  // (whoever stands in it: heaped up against the legs, a trough behind them and a wake opening out either side)
  for (var k = 0; k < 4; k++) {
    let one = m.c[25 + k];
    let fast = length(one.zw);
    if (fast <= 0.02) { continue; }
    let past = one.zw / fast;
    let off = xz - one.xy;
    let along = dot(off, past);
    let across = dot(off, vec2f(-past.y, past.x));
    if (abs(across) > 1.4 || along < -0.6 || along > 3.0) { continue; }
    let much = min(1.0, fast * 0.6);
    let d = length(off) - 0.17;
    let collar = (1.0 - smoothstep(0.0, 0.15, d)) * (0.55 + 0.45 * (1.0 - smoothstep(-0.3, 0.2, along)));
    let arm = abs(across) - 0.17 - max(along, 0.0) * 0.36;
    let wake = select(0.0, exp(-along * 1.05), along > 0.0) * exp(-arm * arm * 90.0);
    white = max(white, max(collar * 0.95 * smoothstep(0.3, 0.62, lace), wake * 0.7 * smoothstep(0.36, 0.72, lace)) * much);
    tilt += vec2f(-past.y, past.x) * sign(across) * wake * (sin(arm * 34.0) * 0.5 - 0.35) * much * 0.55;
  }
  // (the water gates' grates: combed by the bars, a white thread off each)
  for (var k = 0; k < 2; k++) {
    let on = p.x - m.c[1][k];
    if (on < -0.12 || on > 3.0) { continue; }
    let bar = abs(fract(p.y / 0.235 + 0.5) - 0.5) * 0.235;
    let thread = (1.0 - smoothstep(0.012, 0.05 + max(on, 0.0) * 0.045, bar)) * exp(-max(on, 0.0) * 1.3) * smoothstep(-0.12, 0.0, on);
    white = max(white, thread * smoothstep(0.28, 0.66, lace) * 0.9);
  }
  let normal = normalize((*s).normal - vec3f(tilt.x, 0.0, tilt.y));
  (*s).normal = normal;
  let facing = clamp(dot(normal, normalize(g.cam_pos.xyz - in.world)), 0.0, 1.0);
  let deep = smoothstep(0.05, 1.15, edge);
  let rim = (1.0 - smoothstep(0.01, 0.11, edge)) * smoothstep(0.42, 0.72, lace);
  let riffle = smoothstep(0.7, 0.92, river_noise(vec2f(p.x * 0.55 - t * 1.05, p.y * 7.0))) * smoothstep(0.5, 0.8, lace) * deep;
  white = clamp(max(white * 0.75, rim * 0.5) + riffle * 0.2, 0.0, 0.8);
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
/** The river's water, mirroring `sky` of the sky, the lights round it seen as `rough` and `shine` say, breaking round
 *  `stones` (8 at most), through grates at `gates` (m down it), and stirred as `stirred` lays into its numbers: 14 rings
 *  and 4 waders, 4 numbers each. */
export const riverLook = (sky: { value: number }, lit: { rough: number; shine: number }, stones: readonly Breaks[], gates: readonly [number, number],
  stirred: (out: Float32Array, at: number) => void): RustLook => movedByNumbers({
  shader: RIVER,
  numbersUsed: 116,
  numbers(out) {
    out[0] = 0; out[1] = sky.value; out[2] = lit.rough; out[3] = lit.shine;
    out[4] = gates[0]; out[5] = gates[1];
    for (let k = 0; k < 8; k++) {
      const stone = stones[k];
      out[12 + k * 4] = stone?.x ?? 0; out[13 + k * 4] = stone?.z ?? 0; out[14 + k * 4] = stone?.r ?? 0; out[15 + k * 4] = 0;
    }
    stirred(out, 44);
  },
});

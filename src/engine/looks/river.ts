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
/// Value and the two derivatives of one smooth noise cell. One lookup supplies both
/// components of the water normal instead of sampling the wave field three times.
fn river_noise(p: vec2f) -> vec3f {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = river_hash(cell);
  let b = river_hash(cell + vec2f(1.0, 0.0));
  let c = river_hash(cell + vec2f(0.0, 1.0));
  let d = river_hash(cell + vec2f(1.0, 1.0));
  let rows = mix(vec2f(a, c), vec2f(b, d), u.x);
  let slope = vec2f(mix(b - a, d - c, u.y), rows.y - rows.x) * 6.0 * f * (1.0 - f);
  return vec3f(mix(rows.x, rows.y, u.y), slope);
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
  // A slow eddy bends successive ripples across the current. Offset the moving
  // coordinates rather than scaling time by position, which stretches them as time passes.
  let eddy = river_noise(RIVER_TURN * vec2f(p.x * 0.84 - t * 0.46, p.y * 1.24));
  let flow = p - vec2f(1.82 * t, 0.0) + vec2f(eddy.z * 0.085, -eddy.y * 0.07);
  let swell = river_noise((flow - vec2f(0.08 * t, 0.0)) * vec2f(1.65, 2.3));
  let crossWave = river_noise(RIVER_TURN * (flow * vec2f(3.8, 2.1)) + vec2f(t * 0.24, 0.0));
  let small = river_noise(flow * vec2f(7.0, 5.0) + vec2f(swell.x, crossWave.x) * 1.1);
  let chop = river_noise(flow * vec2f(14.0, 19.0) + small.x);
  let view = normalize(g.cam_pos.xyz - in.world);
  let footprint = length(g.cam_pos.xyz - in.world) / max(0.09, view.y);
  let detail = 1.0 - smoothstep(8.0, 35.0, footprint);
  let deep = smoothstep(0.02, 1.35, edge);
  let slope = swell.yz * vec2f(0.09, 0.14)
    + transpose(RIVER_TURN) * crossWave.yz * vec2f(0.15, 0.09)
    + small.yz * vec2f(0.1, 0.075) * (0.45 + 0.55 * detail)
    + chop.yz * 0.06 * detail;
  var tilt = (down * slope.x + side * slope.y) * mix(0.48, 1.0, deep);
  var white = 0.0;
  let lace = river_noise(RIVER_TURN * (flow * vec2f(6.0, 9.0)) + vec2f(crossWave.x, small.x)).x * 0.64 + chop.x * 0.36;
  // (the stones it breaks round: a collar of foam, and a wake drawn out below each)
  for (var k = 0; k < 8; k++) {
    let stone = m.c[3 + k];
    if (stone.z <= 0.0) { continue; }
    let off = xz - stone.xy;
    let along = dot(off, down);
    let across = dot(off, side);
    if (abs(across) > 1.2 || along < -1.2 || along > 3.2) { continue; }
    // Water piles up at the upstream face. Split the current into two broken trails,
    // widening and curling downstream as the crests pass the stone.
    let distance = length(off);
    let d = distance - stone.z + (small.x - 0.5) * 0.11;
    let front = 1.0 - smoothstep(-stone.z, stone.z, along);
    let collar = 1.0 - smoothstep(0.015, 0.14 + front * 0.15, d);
    let past = max(0.0, along);
    let curl = (swell.x - 0.5 + 0.32 * eddy.y) * min(0.5, past * 0.54);
    let arm = abs(across + curl) - stone.z - past * (0.09 + 0.17 * crossWave.x);
    let wake = smoothstep(-0.1, 0.22, along) * exp(-past * 1.24);
    let tail = wake * (1.0 - smoothstep(0.02, 0.15 + past * 0.06, abs(arm)));
    let froth = max(collar * (0.68 + front * 0.42), tail * 0.9);
    white = max(white, froth * (0.12 * collar + 0.88 * smoothstep(0.35, 0.76, lace)));
    tilt += off / max(distance, 0.02) * collar * 0.19
      + side * sign(across) * tail * sin(arm * 26.0 + small.x * 2.0) * 0.24;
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
  let facing = clamp(dot(normal, view), 0.0, 1.0);
  let sky = m.c[0].y;
  let rim = (1.0 - smoothstep(0.02, 0.16, edge)) * smoothstep(0.38, 0.72, lace);
  // Away from obstacles only the tips of crossing ripples catch white.
  // Use their changing heights rather than drawing long parallel strips of foam.
  let tips = smoothstep(0.61, 0.86, crossWave.x * 0.55 + small.x * 0.45);
  let riffle = tips * smoothstep(0.42, 0.76, lace) * deep;
  white = min(0.9, max(white, rim * 0.48) + riffle * 0.19);
  // Keep the gravel visible at the bank. Across the deeper channel, alternate
  // dark troughs with patches of reflected sky on the faces turned to the viewer.
  let glance = pow(1.0 - facing, 3.2);
  let reflected = reflect(-view, normal).y;
  let shine = smoothstep(0.16, 0.74, reflected);
  let crest = smoothstep(0.16, 0.37, facing - view.y) * (0.42 + 0.58 * detail);
  let shallows = (*s).base.rgb * vec3f(2.0, 2.2, 1.75);
  let channel = (*s).base.rgb * vec3f(0.53, 1.05, 1.32) * (0.66 + 0.65 * swell.x);
  let body = mix(shallows, channel, deep);
  let veil = mix(0.12, 0.53, deep) + deep * (crossWave.x - 0.5) * 0.09;
  let cover = mix(veil, 0.96, glance);
  (*s).base = vec4f(mix(body, vec3f(0.72, 0.8, 0.8), white), mix(cover, 0.96, white));
  let silver = (0.1 + 0.9 * sky) * (0.42 + 0.58 * deep);
  (*s).emissive += silver * (vec3f(0.13, 0.26, 0.38) * shine * (0.12 + glance)
    + vec3f(0.54, 0.72, 0.78) * (0.49 * crest + 0.24 * white));
  (*s).mirror = sky * (1.0 - white);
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

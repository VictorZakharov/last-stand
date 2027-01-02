// What's seen past the village's palisade from its watchtowers, too far off to be built leaf by leaf: hills under woods,
// meadows and fallow fields cut up by their hedges, and mountains past them with snow in their gullies; and the lake,
// its water stirred by the wind in patches and mirroring the sky. Each is one mesh whose detail is all drawn here.
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';

const NOISE = /* wgsl */ `
fn far_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn far_noise(p: vec2f) -> f32 {
  let cell = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(far_hash(cell), far_hash(cell + vec2f(1.0, 0.0)), u.x), mix(far_hash(cell + vec2f(0.0, 1.0)), far_hash(cell + vec2f(1.0, 1.0)), u.x), u.y);
}
fn far_drift(p: vec2f) -> f32 { return far_noise(p) * 0.55 + far_noise(p * 2.3 + 7.1) * 0.3 + far_noise(p * 5.1 + 3.7) * 0.15; }
`;

const LAND: RustShader = rustShader({
  name: 'far-land',
  hooks: NOISE + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // (its uv: which range it's of, 0 the hills and 1 the mountains, and how high up it a point is, 0 to 1)
  (*v).c0 = vec4f((*v).uv, 0.0, 0.0);
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = in.world.xz;
  let up = in.c0.y;
  var tone = vec3f(0.0);
  if (in.c0.x < 0.5) {
    // (fields a furlong wide, each its own crop, hedges between them, and woods lying over them in drifts)
    let turned = vec2f(p.x * 0.88 + p.y * 0.47, p.y * 0.88 - p.x * 0.47) + (far_noise(p * 0.05) - 0.5) * 7.0;
    let q = turned / vec2f(15.0, 10.5);
    let field = floor(q);
    let within = abs(fract(q) - 0.5) * vec2f(15.0, 10.5);
    let hedge = min(7.5 - within.x, 5.25 - within.y);
    let crop = far_hash(field);
    tone = mix(vec3f(0.115, 0.165, 0.045), vec3f(0.2, 0.225, 0.065), crop);
    if (crop > 0.72) { tone = vec3f(0.38, 0.29, 0.095); }
    if (crop < 0.14) { tone = vec3f(0.16, 0.105, 0.06); }
    tone *= 0.86 + 0.16 * sin((turned.x * step(0.5, fract(crop * 7.0)) + turned.y * step(fract(crop * 7.0), 0.5)) * 4.2) + 0.12 * (far_noise(p * 1.4) - 0.5);
    let leaf = far_noise(p * 1.9) * 0.6 + far_noise(p * 4.3) * 0.4;
    let wood = smoothstep(0.5, 0.56, far_drift(p * 0.045 + 3.0) + up * 0.16);
    let trees = max(wood, 1.0 - smoothstep(0.5, 0.95, hedge + (leaf - 0.5) * 1.1));
    tone = mix(tone, mix(vec3f(0.022, 0.045, 0.014), vec3f(0.085, 0.125, 0.034), smoothstep(0.25, 0.75, leaf)), trees);
    (*s).fog = 0.82;
  } else {
    // (rock over a skirt of firs, its faces lit from one side and blue on the other, snow in its gullies and on its
    // heads, thin where it's steep: all snow, they stood as paper cut-outs)
    let along = p.x * 0.24 + p.y * 0.2;
    let rib = far_drift(vec2f(along * 0.9 + in.world.y * 0.16, in.world.y * 0.1));
    let grain = far_drift(vec2f(along * 2.6, in.world.y * 0.62));
    let n = normalize((*s).normal);
    let steep = 1.0 - clamp(n.y, 0.0, 1.0);
    let lit = smoothstep(-0.12, 0.16, rib - far_drift(vec2f((along + 0.42) * 0.9 + in.world.y * 0.16, in.world.y * 0.1)));
    tone = mix(vec3f(0.085, 0.095, 0.12), vec3f(0.23, 0.215, 0.205), clamp(grain * 0.7 + lit * 0.45 - 0.1, 0.0, 1.0));
    tone = mix(vec3f(0.028, 0.05, 0.03), tone, smoothstep(0.26, 0.46, up + (grain - 0.5) * 0.3 + (rib - 0.5) * 0.25));
    let snow = smoothstep(0.5, 0.74, up + (rib - 0.5) * 0.85 + (grain - 0.5) * 0.45) * (1.0 - smoothstep(0.66, 0.92, steep + (grain - 0.5) * 0.5));
    tone = mix(tone, mix(vec3f(0.27, 0.34, 0.47), vec3f(0.6, 0.63, 0.67), lit), snow);
    (*s).fog = 0.5;
  }
  (*s).base = vec4f(tone, 1.0);
  (*s).roughness = 0.95;
  return true;
}
`,
});
/** The hills and the mountains past them: nothing of them moves. */
export const farLandLook: RustLook = { shader: LAND, static: true, numbersUsed: 1, numbers() {} };

const LAKE: RustShader = rustShader({
  name: 'far-lake',
  hooks: NOISE + /* wgsl */ `
fn lake_wave(p: vec2f, t: f32) -> f32 {
  return far_noise(vec2f(p.x * 1.1 - t * 0.5, p.y * 2.6 + t * 0.16)) * 0.6 + far_noise(vec2f(p.x * 2.7 + t * 0.4, p.y * 5.3 - t * 0.62)) * 0.4;
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) { (*v).c0 = vec4f((*v).uv, 0.0, 0.0); }
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let t = g.cam_pos.w;
  let p = in.world.xz;
  // (how far in from its shore, m)
  let out = in.c0.x;
  let puff = smoothstep(0.42, 0.7, far_noise(p * 0.11 - vec2f(t * 0.05, t * 0.03)));
  let here = lake_wave(p, t);
  let e = 0.08;
  let slope = vec2f(lake_wave(p + vec2f(e, 0.0), t) - here, lake_wave(p + vec2f(0.0, e), t) - here) / e;
  (*s).normal = normalize((*s).normal - vec3f(slope.x, 0.0, slope.y) * (0.035 + 0.075 * puff));
  let facing = clamp(dot((*s).normal, normalize(g.cam_pos.xyz - in.world)), 0.0, 1.0);
  let deep = smoothstep(0.0, 4.5, out);
  var tone = mix(vec3f(0.16, 0.17, 0.1), vec3f(0.025, 0.075, 0.085), deep);
  // (a pale line lapping at its edge, and glints where the wind lies on it)
  let lap = (1.0 - smoothstep(0.0, 0.55, abs(out - 0.35 - 0.2 * sin(t * 0.8 + p.x * 0.35 + p.y * 0.2)) * 2.4)) * far_noise(p * 1.7 + t * 0.2);
  let sparks = smoothstep(0.76, 0.9, here) * puff * 0.3;
  tone = mix(tone, vec3f(0.7, 0.78, 0.8) * m.c[0].y, clamp(lap * 0.5 + sparks, 0.0, 0.8));
  (*s).base = vec4f(tone, 1.0);
  (*s).mirror = m.c[0].y * (0.55 + 0.45 * pow(1.0 - facing, 2.0));
  (*s).lights = m.c[0].zw;
  return true;
}
`,
});
/** The lake, mirroring `sky` of the sky; its uv says how far in from its shore a point is (m). */
export const lakeLook = (sky: { value: number }): RustLook => movedByNumbers({
  shader: LAKE,
  numbersUsed: 4,
  numbers(out) { out[0] = 0; out[1] = sky.value; out[2] = 0.3; out[3] = 0.2; },
});

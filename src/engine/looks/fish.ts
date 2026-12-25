// The river's fish (world/river/fish.ts), all one mesh: each one's own row of numbers says where it is, which way it
// faces, how far through its tail's beat it is and how hard it beats, so the swimming runs on with no jump as it
// hurries (its rate had been multiplied by the time, and every change of pace flung the tail through whole rounds).
import { rustShader, type RustLook, type RustShader } from '../custom';

const FISH: RustShader = rustShader({
  name: 'river-fish',
  hooks: /* wgsl */ `
fn fish_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
/// Spots strewn over p, a cell each: how near the nearest one's middle p is (0 its middle, 1 its edge).
fn fish_spots(p: vec2f, size: f32) -> f32 {
  var near = 9.0;
  let cell = floor(p);
  for (var i = -1; i <= 1; i++) { for (var j = -1; j <= 1; j++) {
    let c = cell + vec2f(f32(i), f32(j));
    let at = c + 0.25 + 0.5 * vec2f(fish_hash(c), fish_hash(c + 17.3));
    near = min(near, distance(p, at) / (size * (0.6 + 0.6 * fish_hash(c + 5.1))));
  } }
  return near;
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let row = bones[(*v).list + u32((*v).uv.x + 0.5)];
  let share = (*v).uv.y;
  let facing = row[0].w;
  let pitch = row[1].x;
  let phase = row[1].y;
  let much = row[1].z;
  let long = row[2].x;
  // (the wave runs down it from behind its head, wider to the tail; and it bends as it turns)
  let back = 0.5 - share;
  let wide = (0.012 + 0.098 * back * back) * much;
  let wave = sin(phase - back * 5.0);
  let bent = row[1].w * 0.34 * back * back;
  let slope = -cos(phase - back * 5.0) * 5.0 * wide + sin(phase - back * 5.0) * 0.196 * back * much + row[1].w * 0.68 * back;
  var p = (*v).position;
  p.z += (wave * wide + bent) * long;
  var n = (*v).normal;
  n = normalize(vec3f(n.x + slope * n.z, n.y, n.z));
  let cp = cos(pitch);
  let sp = sin(pitch);
  let head = vec3f(sin(facing), 0.0, cos(facing));
  let side = vec3f(cos(facing), 0.0, -sin(facing));
  let ahead = head * cp + vec3f(0.0, sp, 0.0);
  let up = vec3f(0.0, cp, 0.0) - head * sp;
  (*v).position = row[0].xyz + ahead * p.x + up * p.y + side * p.z;
  (*v).normal = ahead * n.x + up * n.y + side * n.z;
  (*v).c0 = vec4f(share, (*v).color.b, (*v).color.r * 8.0, (*v).color.g);
  (*v).c1 = vec4f(row[2].y, p.y / long, long, 0.0);
  (*v).color = vec4f(1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let share = in.c0.x;
  // (how far round it is to its back: 0 its belly's middle, 1 the ridge of its back)
  let round = clamp(in.c0.y, 0.0, 1.0);
  let kind = i32(in.c0.z + 0.5);
  let fin = in.c0.w;
  let seed = in.c1.x;
  let high = in.c1.y;
  var back = vec3f(0.12, 0.1, 0.045);
  var flank = vec3f(0.36, 0.27, 0.1);
  var belly = vec3f(0.66, 0.58, 0.38);
  var fins = vec3f(0.24, 0.17, 0.07);
  let skin = vec2f(share * 15.0 + seed * 31.0, round * 6.0);
  var mark = 0.0;
  var dark = vec3f(0.025, 0.02, 0.015);
  var red = 0.0;
  if (kind == 0) {
    // (a brown trout: dark spots in pale rings over its back and side, a few red ones along its middle)
    let spot = fish_spots(skin, 0.27);
    mark = (1.0 - smoothstep(0.75, 1.0, spot)) * smoothstep(0.36, 0.52, round);
    flank = mix(flank, vec3f(0.6, 0.5, 0.28), (1.0 - smoothstep(1.1, 1.7, spot)) * 0.6);
    let one = fish_spots(vec2f(share * 9.0 + seed * 13.0, round * 5.0 + 2.5), 0.17);
    red = (1.0 - smoothstep(0.7, 1.0, one)) * smoothstep(0.38, 0.45, round) * (1.0 - smoothstep(0.62, 0.7, round));
  } else if (kind == 1) {
    // (a perch: bars down a green gold side, its lower fins and tail red)
    back = vec3f(0.07, 0.095, 0.035);
    flank = vec3f(0.33, 0.33, 0.09);
    belly = vec3f(0.68, 0.6, 0.4);
    let bar = sin((share + 0.33) * 48.0 + sin(round * 5.0) * 0.4);
    mark = smoothstep(0.1, 0.65, bar) * smoothstep(0.3, 0.55, round) * smoothstep(-0.36, -0.3, share) * (1.0 - smoothstep(0.24, 0.3, share)) * 0.85;
    dark = vec3f(0.03, 0.045, 0.02);
    fins = mix(vec3f(0.62, 0.13, 0.03), vec3f(0.16, 0.17, 0.08), smoothstep(0.02, 0.1, high));
  } else if (kind == 2) {
    // (a dace: silver, blue grey over the back, its scales in rows)
    back = vec3f(0.075, 0.11, 0.12);
    flank = vec3f(0.5, 0.54, 0.52);
    belly = vec3f(0.78, 0.78, 0.74);
    fins = vec3f(0.36, 0.24, 0.14);
    let scale = abs(sin(share * 70.0)) * abs(sin(round * 26.0 + share * 35.0));
    flank *= 0.84 + 0.24 * scale;
  } else if (kind == 3) {
    // (a pike: olive, flecked pale in broken rows)
    back = vec3f(0.06, 0.075, 0.025);
    flank = vec3f(0.17, 0.19, 0.06);
    belly = vec3f(0.6, 0.56, 0.36);
    fins = vec3f(0.26, 0.14, 0.05);
    let fleck = fish_spots(vec2f(share * 22.0, round * 9.0), 0.34);
    mark = (1.0 - smoothstep(0.7, 1.0, fleck)) * smoothstep(0.25, 0.4, round) * (1.0 - smoothstep(0.85, 0.97, round)) * 0.75;
    dark = vec3f(0.46, 0.44, 0.2);
  } else {
    // (a minnow: brown over, a dark line down its side)
    back = vec3f(0.13, 0.11, 0.055);
    flank = vec3f(0.42, 0.38, 0.24);
    mark = (1.0 - smoothstep(0.04, 0.1, abs(round - 0.56))) * 0.8;
  }
  var tone = mix(belly, flank, smoothstep(0.14, 0.42, round));
  tone = mix(tone, back, smoothstep(0.58, 0.88, round));
  tone = mix(tone, dark, mark);
  tone = mix(tone, vec3f(0.55, 0.08, 0.02), red);
  // (its gill's edge, and its eye: a dark pupil in a gold ring)
  let gill = share - 0.275 + (round - 0.5) * (round - 0.5) * 0.16;
  tone *= 1.0 - 0.45 * exp(-gill * gill * 9000.0) * (1.0 - smoothstep(0.8, 0.95, round));
  let eye = length(vec2f((share - 0.425) / 0.02, (round - 0.68) / 0.13));
  tone = mix(tone, vec3f(0.6, 0.45, 0.12), 1.0 - smoothstep(0.9, 1.05, eye));
  tone = mix(tone, vec3f(0.01), 1.0 - smoothstep(0.55, 0.68, eye));
  // (a fin: its rays, paler and thinner to its edge)
  let ray = 0.8 + 0.3 * sin(share * 210.0 + high * 160.0);
  tone = mix(tone, fins * ray * 1.25, step(0.5, fin));
  (*s).base = vec4f(tone, 1.0);
  return true;
}
`,
});

/** Fish, all one mesh: `rows` 16 numbers each (where, the way it faces; its pitch, its tail's phase, how hard it beats, how
 *  it's bent; how long it is, its own dice). Each point's uv says which fish it's of and how far along it. */
export const fishLook = (rows: Float32Array): RustLook => ({ shader: FISH, static: true, numbersUsed: 1, numbers() {}, list: () => rows });

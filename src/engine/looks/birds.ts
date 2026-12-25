// The village's birds (world/birds/model.ts), all one mesh, posed and coloured here. Each has a row of numbers of its own:
// where its feet are and which way it faces; how far its body leans and banks, how far its wings are out and where they
// are in their beat; how hard it beats, how its head's turned and its tail held; how big it is, which kind and what its
// dice are. A feather is painted by how far along and across it a pixel is: its shaft, its barbs, its pale edge.
import { rustShader, type RustLook, type RustShader } from '../custom';
import { BIRD_KINDS, BIRDS, HANGS } from '../../world/birds/model';

const f = (n: number): string => n.toFixed(4);
const v3 = (at: readonly number[]): string => `vec3f(${at.map(f).join(', ')})`;

const BIRD: RustShader = rustShader({
  name: 'village-birds',
  hooks: /* wgsl */ `
const BIRD_NECK = ${v3(HANGS.neck)};
const BIRD_SHOULDER = ${v3(HANGS.shoulder)};
const BIRD_TAIL = ${v3(HANGS.tail)};
const BIRD_FEET = array<f32, ${BIRD_KINDS.length}>(${BIRD_KINDS.map((kind) => f(0.2 + BIRDS[kind].legs)).join(', ')});
fn bird_x(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
fn bird_y(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
fn bird_z(p: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
fn bird_hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453); }
fn bird_noise(p: vec2f) -> f32 {
  let i = floor(p);
  let q = fract(p);
  let u = q * q * (3.0 - 2.0 * q);
  return mix(mix(bird_hash(i), bird_hash(i + vec2f(1.0, 0.0)), u.x), mix(bird_hash(i + vec2f(0.0, 1.0)), bird_hash(i + vec2f(1.0, 1.0)), u.x), u.y);
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let code = floor((*v).uv.x + 0.5);
  let number = floor(code / 16.0);
  let part = i32(code - number * 16.0 + 0.5);
  let row = bones[(*v).list + u32(number)];
  let facing = row[0].w;
  let leans = row[1].x;
  let banks = row[1].y;
  let out = row[1].z;
  let phase = row[1].w;
  let much = row[2].x;
  let turns = row[2].y;
  let nods = row[2].z;
  let fan = row[2].w;
  let size = row[3].x;
  let kind = i32(row[3].y + 0.5);
  let tucked = row[3].w;
  let feet = BIRD_FEET[kind];
  var p = (*v).position;
  var n = (*v).normal;
  let side = sign(p.x);
  if (part == 3) {
    // (spread: its arm beats from the shoulder and its hand after it, drawn in a little on the way up; shut, it's gone
    // under the folded one)
    let beat = sin(phase) * much;
    let trails = sin(phase - 1.05) * much * 0.75;
    let rise = 1.0 - 0.2 * max(0.0, cos(phase)) * min(1.0, much);
    let far = max(0.0, abs(p.x) - BIRD_SHOULDER.x) * mix(0.12, 1.0, out) * rise;
    let arm = min(far, 0.44);
    let hand = far - arm;
    let up = p.y - BIRD_SHOULDER.y;
    let a = beat + 0.1;
    let b = a + trails * smoothstep(0.0, 0.5, hand) - 0.12;
    let bend = select(a, b, far > 0.44);
    p = vec3f(side * (BIRD_SHOULDER.x - 0.03 + cos(a) * arm + cos(b) * hand - sin(bend) * up), BIRD_SHOULDER.y + sin(a) * arm + sin(b) * hand + cos(bend) * up,
      p.z - (1.0 - out) * far * 1.1 - (1.0 - rise) * hand * 0.6);
    n = vec3f(n.x * cos(bend) - side * n.y * sin(bend), n.y * cos(bend) + side * n.x * sin(bend), n.z);
    if (out < 0.04) { p = vec3f(0.0, 0.0, 0.0); }
  } else if (part == 2) {
    let kept = 1.0 - smoothstep(0.1, 0.55, out);
    p = mix(vec3f(side * 0.1, 0.0, 0.05), p, kept);
  } else if (part == 1 || part == 6 || part == 7) {
    let q = bird_y(bird_x(p - BIRD_NECK, nods), turns);
    p = BIRD_NECK + q;
    n = bird_y(bird_x(n, nods), turns);
  } else if (part == 4) {
    var q = p - BIRD_TAIL;
    q.x *= mix(0.36, 1.35, fan);
    q = bird_x(q, row[3].z);
    p = BIRD_TAIL + q;
    n = bird_x(n, row[3].z);
  }
  if (part == 5) {
    // (its legs stand under it however it leans, and are drawn up behind it as it flies)
    let q = vec3f(p.x, (p.y + 0.12) * mix(1.0, 0.45, tucked), p.z);
    let r = bird_x(q, tucked * 1.15);
    p = vec3f(r.x, r.y - 0.12, r.z);
    if (tucked > 0.02) { let l = bird_x(p, leans * tucked); p = l; }
  } else {
    p = bird_x(p, leans);
    n = bird_x(n, leans);
  }
  p = bird_z(p, banks);
  n = bird_z(n, banks);
  (*v).position = row[0].xyz + bird_y(vec3f(p.x, p.y + feet, p.z) * size, facing);
  (*v).normal = bird_y(n, facing);
  (*v).c0 = vec4f((*v).rest, f32(part));
  (*v).c1 = vec4f((*v).uv.y, (*v).color.r, (*v).color.g, (*v).color.b);
  (*v).c2 = vec4f(f32(kind), number, 0.0, 0.0);
  (*v).color = vec4f(1.0);
}

/// A feather's own paint over \`tone\`: its shaft, its barbs swept out to its edge, darker where the next lies over it.
fn bird_vane(tone: vec3f, edge: vec3f, along: f32, across: f32, pale: f32) -> vec3f {
  let off = across - 0.42;
  let barb = 0.93 + 0.1 * sin((along * 60.0 - abs(off) * 46.0) * 2.0);
  var paint = tone * barb * mix(0.72, 1.06, smoothstep(0.0, 0.5, along));
  paint = mix(paint, edge, smoothstep(0.34, 0.56, abs(off)) * pale + smoothstep(0.86, 1.0, along) * pale * 0.8);
  return paint * (1.0 - 0.4 * (1.0 - smoothstep(0.01, 0.045, abs(off))));
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = in.c0.xyz;
  let part = i32(in.c0.w + 0.5);
  let along = in.c1.x;
  let across = in.c1.y;
  let shade = in.c1.z;
  // (a feather's row: 0.2 the small coverts, 0.48 the greater, 0.72 the secondaries, 0.95 the primaries; a tail's, how far out it is)
  let row = in.c1.w;
  let kind = i32(in.c2.x + 0.5);
  if (part == 6) {
    (*s).base = vec4f(vec3f(0.008, 0.006, 0.005), 1.0);
    (*s).roughness = 0.12;
    return true;
  }
  let feathered = part == 2 || part == 3 || part == 4;
  let head = part == 1;
  // (small feathers all over it, laid like slates)
  let slate = vec2f(atan2(p.x, p.y + 0.02) * 5.5, p.z * 19.0);
  let scale = abs(fract(slate.x + 0.5 * floor(slate.y)) - 0.5) + fract(slate.y) * 0.4;
  let down = 0.88 + 0.16 * bird_noise(vec2f(p.z * 70.0, p.x * 34.0 + p.y * 30.0)) + 0.08 * smoothstep(0.25, 0.7, scale);
  var back = vec3f(0.2, 0.15, 0.09);
  var belly = vec3f(0.62, 0.56, 0.46);
  var breast = belly;
  var wing = back;
  var tip = back * 0.7;
  var edge = back * 1.5;
  var tail = back;
  var bill = vec3f(0.06, 0.045, 0.035);
  var legs = vec3f(0.16, 0.1, 0.06);
  var pale = 0.35;
  var crown = back;
  let neck = p.z - 0.33;
  if (kind == 0) {
    // (a robin: olive brown, orange from its brow to its breast in a rim of blue grey, white under)
    breast = vec3f(0.72, 0.2, 0.035);
    crown = back;
    if (head) {
      let face = smoothstep(-0.02, 0.05, neck + (0.1 - abs(p.x)) * 0.2) * (1.0 - smoothstep(0.31, 0.36, p.y + abs(p.x) * 0.12 - neck * 0.35));
      crown = mix(back, breast, face);
      crown = mix(crown, vec3f(0.3, 0.33, 0.34), exp(-pow((neck + 0.02) / 0.035, 2.0)) * (1.0 - smoothstep(0.3, 0.36, p.y)) * 0.8);
    }
    legs = vec3f(0.24, 0.11, 0.05);
  } else if (kind == 1) {
    // (a goldfinch: a red face, black and white behind it, a gold bar on a black wing)
    back = vec3f(0.4, 0.25, 0.12);
    belly = vec3f(0.72, 0.66, 0.56);
    breast = vec3f(0.58, 0.42, 0.26);
    wing = vec3f(0.02, 0.018, 0.018);
    tip = wing;
    edge = vec3f(0.7, 0.68, 0.62);
    tail = wing;
    pale = 0.5;
    if (feathered && part != 4) { wing = mix(wing, vec3f(0.95, 0.62, 0.03), step(0.34, row) * (1.0 - step(0.8, row)) + step(0.8, row) * (1.0 - smoothstep(0.42, 0.52, along))); }
    if (head) {
      crown = vec3f(0.74, 0.7, 0.62);
      crown = mix(crown, vec3f(0.015), smoothstep(0.33, 0.36, p.y + neck * 0.25) + (1.0 - smoothstep(0.01, 0.03, abs(neck - 0.03 + p.y * 0.12))) * step(0.12, p.y));
      crown = mix(crown, vec3f(0.62, 0.025, 0.015), smoothstep(0.1, 0.125, neck));
    }
    bill = vec3f(0.78, 0.66, 0.52);
    legs = vec3f(0.45, 0.28, 0.2);
  } else if (kind == 2) {
    // (a blackbird: soot black, its bill and the ring of its eye orange)
    back = vec3f(0.018, 0.016, 0.016);
    belly = vec3f(0.024, 0.021, 0.019);
    breast = belly;
    wing = back;
    tip = back * 0.8;
    edge = vec3f(0.06, 0.05, 0.042);
    tail = back;
    crown = back;
    pale = 0.5;
    bill = vec3f(0.86, 0.36, 0.02);
    legs = vec3f(0.06, 0.045, 0.035);
  } else if (kind == 3) {
    // (a dove: blue grey, wine at its breast, green and purple at its neck, white on its neck and wing)
    back = vec3f(0.27, 0.31, 0.37);
    belly = vec3f(0.56, 0.54, 0.56);
    breast = vec3f(0.5, 0.31, 0.32);
    wing = vec3f(0.36, 0.38, 0.42);
    tip = vec3f(0.07, 0.07, 0.08);
    edge = vec3f(0.62, 0.64, 0.67);
    tail = mix(vec3f(0.3, 0.33, 0.38), vec3f(0.05, 0.05, 0.06), smoothstep(0.62, 0.72, along));
    crown = vec3f(0.3, 0.35, 0.42);
    if (head) {
      let sheen = 0.5 + 0.5 * sin(p.y * 40.0 + p.x * 24.0);
      crown = mix(crown, mix(vec3f(0.08, 0.3, 0.18), vec3f(0.34, 0.16, 0.36), sheen), 1.0 - smoothstep(0.14, 0.2, p.y + neck * 0.4));
      crown = mix(crown, vec3f(0.86), (1.0 - smoothstep(0.02, 0.045, abs(p.y - 0.15 + neck * 0.3))) * smoothstep(0.08, 0.1, abs(p.x)) * (1.0 - smoothstep(0.0, 0.05, neck)));
    }
    if (feathered && part != 4) { wing = mix(wing, vec3f(0.88), step(0.34, row) * (1.0 - step(0.6, row)) * smoothstep(0.55, 0.7, along) * 0.85); }
    bill = vec3f(0.62, 0.3, 0.16);
    legs = vec3f(0.5, 0.13, 0.12);
  } else if (kind == 4) {
    // (a magpie: black and white, green and violet on its wing and its long tail)
    let sheen = 0.5 + 0.5 * sin(along * 5.0 + row * 7.0);
    back = vec3f(0.014, 0.015, 0.02);
    belly = vec3f(0.86, 0.85, 0.82);
    breast = back;
    crown = back;
    wing = mix(vec3f(0.01, 0.045, 0.11), vec3f(0.015, 0.09, 0.09), sheen);
    tip = back;
    edge = wing * 1.6;
    tail = mix(vec3f(0.01, 0.1, 0.075), vec3f(0.07, 0.03, 0.13), smoothstep(0.55, 0.85, along));
    if (feathered && part != 4) {
      wing = mix(wing, vec3f(0.88), (1.0 - step(0.3, row)));
      if (part == 3 && row > 0.8) { wing = mix(vec3f(0.88), back, smoothstep(0.72, 0.8, along) + smoothstep(0.32, 0.42, abs(across - 0.42))); tip = wing; edge = back; }
    }
    legs = vec3f(0.02);
    bill = vec3f(0.02, 0.02, 0.022);
  } else {
    // (a swallow: steel blue over, rust at its brow and throat, cream under)
    back = vec3f(0.018, 0.045, 0.15);
    belly = vec3f(0.78, 0.66, 0.52);
    breast = belly;
    wing = vec3f(0.025, 0.04, 0.1);
    tip = vec3f(0.025, 0.025, 0.035);
    edge = wing * 1.8;
    tail = vec3f(0.02, 0.03, 0.08);
    tail = mix(tail, vec3f(0.8), (1.0 - smoothstep(0.03, 0.06, abs(along - 0.62))) * (1.0 - smoothstep(0.2, 0.36, abs(across - 0.42))) * 0.9);
    crown = back;
    if (head) {
      crown = mix(back, vec3f(0.42, 0.075, 0.03), max(smoothstep(0.17, 0.2, neck) * step(0.25, p.y), smoothstep(0.02, 0.06, neck) * (1.0 - smoothstep(0.2, 0.225, p.y))));
      crown = mix(crown, back, (1.0 - smoothstep(0.0, 0.03, abs(p.y - 0.06 + neck * 0.1))) * 0.9);
    }
    legs = vec3f(0.03);
  }
  var tone = back;
  if (part == 0) {
    // (its back run into its flank and its flank into its belly, its breast over its front)
    let low = 1.0 - smoothstep(-0.06, 0.1, p.y + 0.02 * sin(p.z * 40.0));
    let front = smoothstep(select(0.02, 0.1, kind == 4), 0.2, p.z + p.y * 0.15);
    let under = mix(belly, breast, front * select(1.0, smoothstep(-0.24, -0.1, p.y), kind == 0));
    tone = mix(back, under, low);
    if (kind == 4) { tone = mix(back, belly, (1.0 - smoothstep(0.05, 0.11, abs(p.y + 0.03) + max(0.0, p.z - 0.05) * 0.6)) * smoothstep(-0.34, -0.28, p.z)); }
    tone *= down;
  } else if (head) {
    tone = crown;
    if (kind == 3 || kind == 1 || kind == 5) { tone = mix(tone, breast, 1.0 - smoothstep(-0.02, 0.08, p.y - neck * 0.1)); }
    // (a ring round its eye, and its cheek a shade darker)
    let ring = length(vec2f((p.z - 0.33 - 0.135 * 0.95) / 0.05, (p.y - 0.13 - 0.165) / 0.05));
    let rim = select(tone * 1.9, vec3f(0.86, 0.4, 0.03), kind == 2);
    tone = mix(tone, rim, (1.0 - smoothstep(0.75, 1.0, ring)) * 0.75);
    tone *= down;
  } else if (part == 2 || part == 3) {
    let dark = mix(wing, tip, smoothstep(0.8, 0.9, row) * smoothstep(0.35, 0.8, along));
    tone = bird_vane(dark, edge, along, across, pale) * shade;
    if (row < 0.15) { tone = wing * down; }
  } else if (part == 4) {
    tone = bird_vane(tail, edge, along, across, pale * 0.6) * shade;
    if (kind == 1) { tone = mix(tone, vec3f(0.8), smoothstep(0.86, 0.93, along) * 0.8); }
  } else if (part == 5) {
    tone = select(legs * (0.86 + 0.2 * sin(p.y * 260.0)), belly * down * 0.9, row < 0.3);
    if (row > 0.8) { tone = legs * 0.7; }
  } else {
    tone = bill * (0.85 + 0.25 * shade);
    (*s).roughness = 0.4;
  }
  (*s).base = vec4f(tone, 1.0);
  return true;
}
`,
});

/** Birds, all one mesh: `rows`, 16 numbers each. Feet at (x, y, z), the way it faces; how far it leans (rad, over 0 its
 *  tail up) and banks, how far its wings are out (0 to 1), where they are in their beat (rad); how far they beat (rad),
 *  its head's turn and its nod (rad), its tail's fan (0 to 1); how long its body is (m), its kind, its tail's lift (rad),
 *  its legs drawn up (0 to 1). */
export const birdsLook = (rows: Float32Array): RustLook => ({ shader: BIRD, static: true, numbersUsed: 1, numbers() {}, list: () => rows });

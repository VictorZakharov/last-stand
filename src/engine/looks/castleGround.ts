// The castle's ground (world/castleRoom.ts): a meadow cropped short, not a green sheet. Grass of several greens and
// straw in patches metres across and clumps a hand across, bare earth worn into it along the walls' feet (where rain
// runs off them and feet go) and on the track to the gate, stones' dust and mud darker in the wet at the very foot,
// all from the pixel's place in the world, the finest fading where a pixel spans more than a few centimetres. Its
// numbers: the castle's plan (`m.c[0]`: the wall's half, its thickness, a tower's radius, the keep's half;
// `m.c[1].x`: the gate's width).
import { rustShader, type RustLook } from '../custom';

const ground = rustShader({
  name: 'castle-ground',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn castle_ground_hash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.1030));
  let r = q + dot(q, q.yx + 33.33);
  return fract((r.x + r.y) * r.x);
}

/// the noise read on a grid turned off the world's axes, and each octave turned again, so no square of its cells
/// shows where a patch is cut out of it by a threshold
const CASTLE_GROUND_TURN = mat2x2f(0.8, 0.6, -0.6, 0.8);

fn castle_ground_noise(at: vec2f) -> f32 {
  let p = CASTLE_GROUND_TURN * at;
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(castle_ground_hash(i), castle_ground_hash(i + vec2f(1.0, 0.0)), u.x),
    mix(castle_ground_hash(i + vec2f(0.0, 1.0)), castle_ground_hash(i + vec2f(1.0, 1.0)), u.x), u.y);
}

/// how far (m) the pixel lies from the castle's nearest stone, outside or in: its walls, towers and keep
fn castle_ground_from(p: vec2f) -> f32 {
  let plan = m.c[0];
  let a = abs(p);
  let wall = abs(max(a.x, a.y) - plan.x) - plan.y * 0.5;
  let tower = length(a - vec2f(plan.x)) - plan.z;
  let keep = max(a.x, a.y) - plan.w;
  return max(min(min(wall, tower), keep), 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = in.world.xz;
  let fine = 1.0 - smoothstep(0.02, 0.08, length(fwidth(in.world)));
  // --- the grass: greens and straw in patches, clumps ---
  let patches = castle_ground_noise(p * 0.07) * 0.5 + castle_ground_noise(CASTLE_GROUND_TURN * p * 0.19) * 0.3
    + castle_ground_noise(CASTLE_GROUND_TURN * CASTLE_GROUND_TURN * p * 0.53) * 0.2;
  let clumps = castle_ground_noise(p * 4.0) * 0.6 + castle_ground_noise(p * 17.0) * 0.4;
  var colour = mix(vec3f(0.13, 0.19, 0.06), vec3f(0.22, 0.27, 0.09), patches);
  colour = mix(colour, vec3f(0.36, 0.32, 0.16), smoothstep(0.62, 0.85, patches) * 0.5);
  colour = colour * (1.0 + (clumps - 0.5) * 0.35 * fine);
  // --- bare earth: along the walls' feet, on the track to the gate, broken at its edges ---
  let away = castle_ground_from(p);
  let edge = (castle_ground_noise(p * 1.3) - 0.5) * 1.2 + (castle_ground_noise(p * 6.0) - 0.5) * 0.5;
  let foot = 1.0 - smoothstep(0.9, 2.6, away + edge);
  let gate = m.c[1].x;
  let track = (1.0 - smoothstep(gate * 0.35, gate * 0.6, abs(p.x) + edge))
    * step(p.y, -m.c[0].x) * (1.0 - smoothstep(m.c[0].x + 30.0, m.c[0].x + 45.0, -p.y));
  let worn = clamp(max(foot, track), 0.0, 1.0);
  let earth = mix(vec3f(0.22, 0.18, 0.13), vec3f(0.3, 0.26, 0.19), castle_ground_noise(p * 2.5))
    * (1.0 + (clumps - 0.5) * 0.25 * fine);
  colour = mix(colour, earth, worn);
  // (wet and dark at the very foot, where the wall's rain falls)
  colour = colour * mix(0.72, 1.0, smoothstep(0.0, 0.7, away + edge * 0.3));
  (*s).base = vec4f(colour, (*s).base.a);
  (*s).roughness = mix(0.95, 0.85, worn);
  // (the ground's own lie: tufts and ruts, a slope of a few degrees, finest near)
  let e = 0.05;
  let h = castle_ground_noise(p * 3.0) * 0.6 + castle_ground_noise(p * 11.0) * 0.4 * fine;
  let hx = castle_ground_noise((p + vec2f(e, 0.0)) * 3.0) * 0.6
    + castle_ground_noise((p + vec2f(e, 0.0)) * 11.0) * 0.4 * fine;
  let hz = castle_ground_noise((p + vec2f(0.0, e)) * 3.0) * 0.6
    + castle_ground_noise((p + vec2f(0.0, e)) * 11.0) * 0.4 * fine;
  let slope = vec2f(hx - h, hz - h) / e * 0.05;
  (*s).normal = normalize((*s).normal + vec3f(-slope.x, 0.0, -slope.y));
  return true;
}
`,
});

/** The castle's ground round `plan`: the wall's half and thickness, a tower's radius, the keep's half, the gate's
 *  width (m). */
export function castleGround(plan: { half: number; thick: number; tower: number; keep: number; gate: number }):
  RustLook {
  return {
    shader: ground, casts: false, static: true, numbersUsed: 8,
    numbers(out) {
      out.set([plan.half, plan.thick, plan.tower, plan.keep, plan.gate, 0, 0, 0]);
    },
  };
}

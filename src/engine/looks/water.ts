// The square's three pools share one draw. Reconstruct the closest pair of impacts from the
// spill radii, then mix their ripples with the sky and the moving light on the basin floor.
// The little indoor fountain has one central ripple and no scallops.
import { movedByNumbers, rustShader, type RustLook, type RustShader } from '../custom';

const WATER: RustShader = rustShader({
  name: 'fountain-water',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // (from its middle, in the world: the pool lies flat, so its own x and z are the world's but for where it stands)
  (*v).c0 = vec4f((*v).position.xz, 0.0, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let t = g.cam_pos.w;
  let ripple = in.c0.xy;
  // Fold the surface into one octant. The nearest scallop lies on its axis or diagonal,
  // and each spout sits halfway between spills, so the arcs clear the curtains.
  let p = abs(ripple);
  let axis = select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), p.x > p.y) * sign(ripple);
  let spoke = select(axis, sign(ripple) * 0.70710678, min(p.x, p.y) > max(p.x, p.y) * 0.41421356);
  let basin = m.c[1].x > 0.0 && in.world.y < m.c[1].x;
  let fall = ripple - spoke * select(m.c[1].z, m.c[1].y, basin);
  let north = m.c[2].xy;
  let east = vec2f(north.y, -north.x);
  let along = dot(ripple, north);
  let across = dot(ripple, east);
  let nozzle = select(north * sign(along), east * sign(across), abs(across) > abs(along));
  let jet = ripple - nozzle * m.c[1].w;
  let d = length(fall);
  let j = length(jet);
  let r = length(ripple);
  // Short crossing wavelets disturb the fronts and break each reflected ring into glints.
  let chop = sin(dot(ripple, vec2f(39.0, 27.0)) + t * 3.2) * cos(dot(ripple, vec2f(21.0, -46.0)) - t * 2.7);
  let phase = d * 43.0 - t * 8.3 + dot(spoke, vec2f(3.1, 5.3)) + 0.8 * sin(ripple.x * 11.0 + t) + chop;
  let arc = j * 51.0 - t * 9.2 + dot(nozzle, vec2f(4.2, 1.7)) - chop;
  let waves = select(0.0, exp(-d * 4.5), m.c[0].x > 0.0 && in.world.y < m.c[0].x);
  let spray = select(0.0, exp(-j * 5.0), basin);
  var slope = fall / (d + 0.001) * (sin(phase) * waves * 0.34);
  slope += jet / (j + 0.001) * (sin(arc) * spray * 0.42);
  slope += ripple / (r + 0.001) * (cos(r * 19.0 - t * 4.0) * 0.045);
  let swell = sin(dot(ripple, vec2f(6.5, 4.7)) - t * 1.8);
  let crossWave = cos(dot(ripple, vec2f(-5.1, 8.3)) + t * 2.2);
  slope += vec2f(swell, crossWave) * 0.065;
  slope += vec2f(cos(37.0 * ripple.y + swell + t * 2.9), sin(29.0 * ripple.x + crossWave - t * 3.3)) * 0.045;
  let normal = normalize((*s).normal + vec3f(slope.x, 0.0, slope.y));
  (*s).normal = normal;
  let view = normalize(g.cam_pos.xyz - in.world);
  let facing = clamp(dot(normal, view), 0.0, 1.0);
  let glance = pow(1.0 - facing, 3.0);
  let sky = m.c[0].y;
  let crest = waves * smoothstep(0.65, 1.0, cos(phase)) + spray * smoothstep(0.62, 1.0, cos(arc));
  let foam = smoothstep(0.37, 1.0, waves + spray + 0.12 * crossWave * swell + 0.15 * chop);
  let gleam = smoothstep(0.06, 0.64, reflect(-view, normal).y);
  (*s).base = vec4f((*s).base.rgb, mix(0.54, 0.91, glance));
  (*s).emissive += (0.14 + sky * 0.86) * (vec3f(0.22, 0.34, 0.42) * glance * gleam
    + vec3f(0.45, 0.69, 0.72) * ((0.23 + 0.2 * chop) * crest + 0.32 * foam));
  (*s).mirror = sky;
  (*s).lights = m.c[0].zw;
  return true;
}
`,
});

const FALLING: RustShader = rustShader({
  name: 'fountain-falling',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // Scroll from the frame clock so the material can stay cached.
  (*v).uv += vec2f(0.0, fract(g.cam_pos.w * m.c[0].y));
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  // Broken highlights on the threads where the sheet curls away from the stone.
  let view = normalize(g.cam_pos.xyz - in.world);
  let rim = 1.0 - abs(dot(view, (*s).normal));
  let strand = sin(in.uv.x * 91.0 + sin(in.uv.y * 18.84956));
  let silver = 0.28 * rim * rim + 0.44 * smoothstep(0.58, 1.0, strand);
  (*s).emissive += vec3f(0.51, 0.72, 0.81) * (0.18 + 0.82 * m.c[0].x) * (0.12 + silver);
  (*s).mirror = m.c[0].x;
  return true;
}
`,
});

/** Still foam and the four turning splashes share one draw. Splash UVs start two tiles to the right. */
export const foamLook: RustLook = {
  shader: rustShader({
    name: 'fountain-foam',
    hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  if ((*v).uv.x > 1.5) {
    let p = (*v).uv - vec2f(2.5, 0.5);
    let turn = g.cam_pos.w * 0.6;
    (*v).uv = vec2f(0.5) + cos(turn) * p + sin(turn) * vec2f(-p.y, p.x);
  }
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
  }),
  numbersUsed: 0,
  numbers() {},
};

const CAUSTICS: RustShader = rustShader({
  name: 'fountain-caustics',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  (*v).c0 = vec4f((*v).rest.xz, 0.0, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  var t = g.cam_pos.w;
  var p = in.c0.xy * 2.6;
  var web = 0.0;
  for (var k = 0; k < 2; k++) {
    let q = p + vec2f(sin(p.y * 1.3 + t * 0.9), cos(p.x * 1.1 - t * 0.7)) * 0.7;
    let lines = abs(sin(q.x * 2.2 + sin(q.y * 1.7 + t)) * sin(q.y * 2.4 + sin(q.x * 1.5 - t * 0.8)));
    web += pow(1.0 - lines, 7.0);
    p = p * 1.6 + vec2f(1.7, 9.2);
    t *= 1.3;
  }
  (*s).emissive += (*s).base.rgb * web * 0.35 * m.c[0].y;
  return true;
}
`,
});

/** How the lights round the water see it. */
interface Lit { rough: number; shine: number }

/** A pool's water, on the engine's frame time (`g.cam_pos.w`), mirroring `sky` of the sky, lit as `lit` says. */
export const waterLook = (sky: { value: number }, lit: Lit,
  landings?: { bowl: number; top: number; lower: number; upper: number; jet: number; jetX: number; jetZ: number }): RustLook => movedByNumbers({
  shader: WATER,
  numbersUsed: 10,
  numbers(out) {
    out[1] = sky.value; out[2] = lit.rough; out[3] = lit.shine;
    if (!landings) return;
    out[0] = landings.top;
    out[4] = landings.bowl; out[5] = landings.lower; out[6] = landings.upper; out[7] = landings.jet;
    out[8] = landings.jetX; out[9] = landings.jetZ;
  },
});

/** The falling water scrolls at `speed` texture repeats per second, mirroring `sky` of the sky. */
export const fallingLook = (sky: { value: number }, speed: number): RustLook => movedByNumbers({
  shader: FALLING,
  numbersUsed: 2,
  numbers(out) { out[0] = sky.value; out[1] = speed; },
});

/** The basin's floor under the water: its web of light on `g.cam_pos.w`, by how much of the sky's light there is. */
export const causticsLook = (light: { value: number }): RustLook => movedByNumbers({
  shader: CAUSTICS,
  casts: true,
  numbersUsed: 2,
  numbers(out) { out[1] = light.value; },
});

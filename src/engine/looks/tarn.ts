// The water of Highwarden's pass (`world/castle/pass/water.ts`): the tarn lying still, and the stream running over its stones,
// white where it drops. Each corner's colour says which: red how fast it runs, green how shallow it is, and its uv is laid
// across and along it in metres. Opaque: it's never seen from nearer than the walls.
import { rustShader, type RustLook, type RustShader } from '../custom';
import { noiseTable, noiseWgsl } from './noiseTable';

const TARN: RustShader = rustShader({
  name: 'tarn-water',
  hooks: noiseWgsl('swell', 't_extra0') + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let t = g.cam_pos.w;
  let runs = in.color.r;
  let shallow = in.color.g;
  let away = distance(in.world, g.cam_pos.xyz);
  let p = vec2f(in.uv.x, in.uv.y - t * (0.25 + runs * 2.6));
  let still = in.world.xz * 0.21 + vec2f(t * 0.03, t * 0.02);
  let a = swell_r(mix(still, vec2f(p.x * 1.1, p.y * 0.3), step(0.02, runs)));
  let b = swell_g(mix(still * 2.7 - t * 0.05, vec2f(p.x * 2.3, p.y * 0.8), step(0.02, runs)));
  let calm = 1.0 / (1.0 + away * 0.012);
  (*s).normal = normalize(vec3f((a - 0.5) * (0.12 + runs * 0.5) * calm, 1.0, (b - 0.5) * (0.12 + runs * 0.5) * calm));
  // (green over the stones by the shore, near black where it's deep)
  var colour = mix(vec3f(0.012, 0.03, 0.034), vec3f(0.06, 0.082, 0.052), shallow);
  // (a breeze crossing it: ruffled water is paler than still)
  colour += vec3f(0.02, 0.026, 0.03) * smoothstep(0.5, 0.75, swell_b(in.world.xz * 0.028 + t * 0.006)) * (1.0 - runs);
  // (white in threads down the current, thickest where it drops, and along its edges)
  // (broad ones from afar: as fine there as by him, each was a pixel or two and the stream was paved with white tiles)
  let q = vec2f(in.uv.x, in.uv.y - t * (0.5 + runs * 3.4));
  let afar = smoothstep(25.0, 90.0, away);
  let by_him = swell_r(vec2f(q.x * 2.9 + a * 1.2, q.y * 0.55)) * 0.5 + swell_g(vec2f(q.x * 6.3 + b, q.y * 1.3 + 9.0)) * 0.32
    + swell_b(vec2f(q.x * 11.0, q.y * 3.1)) * 0.18;
  let across = swell_r(vec2f(q.x * 0.8 + a * 0.9, q.y * 0.13)) * 0.6 + swell_g(vec2f(q.x * 1.7 + b * 0.7, q.y * 0.31 + 9.0)) * 0.4;
  let threads = mix(by_him, across, afar);
  let edge = smoothstep(0.6, 1.0, shallow) * 0.1;
  let foam = smoothstep(0.74 - runs * 0.36 - edge, 0.92 - runs * 0.24 - edge + afar * 0.1, threads) * smoothstep(0.03, 0.3, runs);
  colour = mix(colour, vec3f(0.5, 0.56, 0.58), foam * mix(0.75, 0.6, afar));
  // (the bed's stones standing out of it by its banks, wet: its two edges were ruled lines, and it read as a road)
  let stones = swell_r(in.world.xz * 1.3 + 20.0) * 0.6 + swell_g(in.world.xz * 3.1) * 0.4;
  let dry = smoothstep(0.98, 1.12, shallow * 0.62 + stones) * step(0.02, runs);
  colour = mix(colour, vec3f(0.105, 0.098, 0.084) * (0.5 + 0.9 * swell_b(in.world.xz * 2.3)), dry);
  (*s).base = vec4f(colour, 1.0);
  (*s).roughness = mix(0.16, 0.6, max(foam, dry));
  (*s).mirror = 0.6 * (1.0 - max(foam, dry));
  return true;
}
`,
});

/** The pass's water. */
export const tarnLook = (): RustLook => ({ shader: TARN, static: true, casts: false, maps: [noiseTable()], numbers() { /* none */ } });

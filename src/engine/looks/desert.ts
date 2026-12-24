// The Sunscour's sand under the Rust engine: the floor's ripples and grit (its own maps, 4 m a tile) under drifts of
// paler and redder sand laid along the wind in world space, too big to tile, and the trodden ways from its gates.
import { rustShader, type RustLook, type RustShader } from '../custom';
import { noiseTable, noiseWgsl } from './noiseTable';

const SAND: RustShader = rustShader({
  name: 'desert-sand',
  group: 'battle',
  hooks: noiseWgsl('sand_table', 't_extra0') + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let xz = in.world.xz;
  // (turned to the wind: the drifts long across it)
  let wind = vec2f(xz.x * 0.94 + xz.y * 0.34, xz.y * 0.94 - xz.x * 0.34);
  let drift = sand_table_b(vec2f(wind.x * 0.06, wind.y * 0.17)) * 0.65 + sand_table_b(wind * vec2f(0.21, 0.5) + 9.0) * 0.35;
  let fine = sand_table_g(xz * 2.3);
  let pale = smoothstep(0.52, 0.82, drift);
  let red = 1.0 - smoothstep(0.2, 0.48, drift);
  var tint = mix(vec3f(1.0), vec3f(1.16, 1.15, 1.12), pale);
  tint = mix(tint, vec3f(0.87, 0.74, 0.62), red * 0.75);
  // (packed darker underfoot along the four approaches and round the dais, inside the walls alone)
  let inside = 1.0 - smoothstep(25.0, 31.0, length(xz));
  let track = (1.0 - smoothstep(0.7, 3.0, min(abs(xz.x), abs(xz.y)) + drift * 1.4 + fine * 0.3)) * inside;
  let court = 1.0 - smoothstep(6.0, 9.5, max(abs(xz.x), abs(xz.y)) + drift * 1.6);
  tint *= mix(vec3f(1.0), vec3f(0.82, 0.77, 0.71), max(track, court) * 0.7);
  (*s).base = vec4f((*s).base.rgb * tint * (0.94 + fine * 0.12), (*s).base.a);
  return true;
}
`,
});

/** The Sunscour's sand, over the material's own maps. */
export const sandLook = (): RustLook => ({
  shader: SAND,
  casts: true,
  static: true,
  maps: [noiseTable()],
  numbersUsed: 0,
  numbers() { /* none: its pattern lies in the world */ },
});

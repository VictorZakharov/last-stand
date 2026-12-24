// Brass fillets in the two tiers of the dais and along the crypt walks.
// A single continuous border goes round the union of the ring and the approaches.
import { ARENA } from '../../data/balance';
import { movedByNumbers, rustShader, type RustLook } from '../custom';
import { noiseTable, noiseWgsl } from './noiseTable';
import { RELIEF, reliefNumbers } from './relief';

const STONE = rustShader({
  name: 'inlaid-stone',
  hooks: noiseWgsl('wear', 't_extra0') + RELIEF + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = abs(in.world.xz);
  let top = step(0.9, in.normal.y);
  let walks = m.c[1].y > 0.5;
  let relief = m.c[0] * vec4f(top, 1.0, 1.0, 1.0);
  _ = weathered_floor(s, in, relief, select(0.025, 0.055, walks));
  let along = min(p.x, p.y);
  let tier = m.c[1].x + select(0.7, 0.0, in.world.y > 0.27);
  let edge = select(tier - max(p.x, p.y), max(1.6 - along, 1.1 - abs(length(p) - 18.5)), walks);
  let aa = max(0.006, fwidth(edge) * 0.6);
  let width = select(0.28, 0.19, walks);
  let line = min(abs(edge - 0.065), abs(edge - width));
  let diamond = abs(fract(along * 1.25 + 0.5) - 0.5) * 0.6 + abs(edge - 0.172);
  let cut = min(line - 0.022, select(diamond - 0.065, 1.0, walks));
  let grain = wear_g(in.world.xz * 8.0);
  let stain = wear_r(in.world.xz * 0.74 + grain * 0.12);
  let trim = top * (1.0 - smoothstep(-aa, aa, cut)) * (0.38 + grain * 0.62) * select(0.74, 0.37, walks);
  let recess = 1.0 - smoothstep(width, width + 0.055, edge);
  let stone = (*s).base.rgb * (0.75 + stain * 0.58) * (1.0 - recess * 0.55);
  let brass = mix(vec3f(0.125, 0.17, 0.115), vec3f(0.56, 0.31, 0.105), smoothstep(0.14, 0.58, stain));
  (*s).base = vec4f(mix(stone, brass, trim), (*s).base.a);
  (*s).roughness = mix((*s).roughness, 0.38, trim);
  (*s).metalness = mix((*s).metalness, 0.48, trim);
  return true;
}
`,
});

export const inlaidStone = (perMetre: number, walks = false): RustLook => movedByNumbers({
  shader: STONE,
  casts: true,
  ownMaps: true,
  maps: [noiseTable()],
  numbersUsed: 6,
  numbers(out) {
    reliefNumbers(out, 0, { perMetre, depth: walks ? 0.02 : 0.032, fade: 40 });
    out[4] = ARENA.daisHalf;
    out[5] = Number(walks);
  },
});

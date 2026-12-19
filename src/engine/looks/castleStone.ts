// The castle's stone (world/castleRoom.ts): its millimetres, from its maps (world/castleMaps.ts: the drag's lines,
// pits, grain, colour within a stone), read from each face's own side (triplanar, the world's metres), each stone
// from a place of the tile its tint picks, so no two stones beside each other show the same patch; then, from the
// pixel's place in the world alone, the wall's weathering across its stones (broad patches, damp rising
// from the ground, streaks run down from the tops), cool grey and warm ochre within each stone, and lichen in spots,
// more on what faces up, the finest of it fading where a pixel spans more than a few centimetres (the references:
// out/refs-style pictures of weathered limestone ashlar). Drawn on the engine's clusters as on any draw: a cluster's
// material is its mesh's, its hooks the same.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from '../api/index.ts';
import { rustShader, type RustLook } from '../custom';

const stone = rustShader({
  name: 'castle-stone',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn castle_hash(p: vec3f) -> f32 {
  let q = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  let r = q + dot(q, q.yxz + 33.33);
  return fract((r.x + r.y) * r.z);
}

fn castle_noise(p: vec3f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = mix(mix(castle_hash(i), castle_hash(i + vec3f(1.0, 0.0, 0.0)), u.x),
    mix(castle_hash(i + vec3f(0.0, 1.0, 0.0)), castle_hash(i + vec3f(1.0, 1.0, 0.0)), u.x), u.y);
  let b = mix(mix(castle_hash(i + vec3f(0.0, 0.0, 1.0)), castle_hash(i + vec3f(1.0, 0.0, 1.0)), u.x),
    mix(castle_hash(i + vec3f(0.0, 1.0, 1.0)), castle_hash(i + vec3f(1.0, 1.0, 1.0)), u.x), u.y);
  return mix(a, b, u.z);
}

/// the side of the maps' tile (m): world/castleMaps.ts' TILE
const CASTLE_TILE = 0.6;

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let p = in.world;
  // --- the maps, read from each face's own side, the stone's place on the tile from its tint ---
  let n = normalize((*s).normal);
  var w = pow(abs(n), vec3f(8.0));
  w = w / (w.x + w.y + w.z);
  let o = fract(in.color.rgb * vec3f(71.31, 53.77, 97.13)) * 3.0;
  let t = p / CASTLE_TILE;
  let ux = vec2f(t.z, -t.y) + o.xy;
  let uy = vec2f(t.x, t.z) + o.yz;
  let uz = vec2f(t.x, -t.y) + o.zx;
  let cx = textureSample(t_extra0, samp, ux);
  let cy = textureSample(t_extra0, samp, uy);
  let cz = textureSample(t_extra0, samp, uz);
  let rx = textureSample(t_extra1, samp, ux);
  let ry = textureSample(t_extra1, samp, uy);
  let rz = textureSample(t_extra1, samp, uz);
  let read = cx * w.x + cy * w.y + cz * w.z;
  // (each side's slope onto the face, the height outward whichever way the face looks: its slope across the world)
  let sx = rx.xy * 2.0 - 1.0;
  let sy = ry.xy * 2.0 - 1.0;
  let sz = rz.xy * 2.0 - 1.0;
  (*s).normal = normalize(n + vec3f(0.0, -sx.y, sx.x) * w.x + vec3f(sy.x, 0.0, sy.y) * w.y
    + vec3f(sz.x, -sz.y, 0.0) * w.z);
  (*s).roughness = read.a;
  // (how much of the fine work a pixel can hold: none of it where a pixel spans more than a few centimetres, so the
  // far walls don't sparkle)
  let fine = 1.0 - smoothstep(0.01, 0.05, length(fwidth(p)));
  // (the wall's own weathering, across stones: broad patches darker or lighter, damp rising from the ground, and long
  // streaks run down from the tops)
  var colour = (*s).base.rgb * read.rgb * 2.0 * (0.86 + castle_noise(p * 0.3) * 0.24);
  // (the damp and the splash on a wall's face, never on what faces up: on the hall's floor, its flags at the
  // ground's height, they laid the whole floor dark brown with earth)
  let side = 1.0 - smoothstep(0.5, 0.9, abs(in.normal.y));
  colour *= mix(1.0, mix(0.8, 1.0, smoothstep(0.0, 2.2, p.y)), side);
  // (the ground's own on the stone's foot: earth splashed up by rain a hand or two, in a ragged line, darker still)
  let splash = (1.0 - smoothstep(0.0, 0.18 + castle_noise(p * vec3f(3.0, 0.5, 3.0)) * 0.3, p.y)) * side;
  colour = mix(colour, vec3f(0.36, 0.31, 0.24) * (0.8 + castle_noise(p * 20.0) * 0.4 * fine), splash * 0.75);
  // (the streaks run down a face: on a floor, the same noise stretched along nothing, they lay clouds across its
  // flags)
  let run = castle_noise(vec3f(p.x * 1.6, p.y * 0.07, p.z * 1.6));
  colour *= 1.0 - smoothstep(0.58, 0.85, run) * 0.16 * side;
  // (within a stone: grey against ochre a few decimetres across, finer blotches over them)
  let patches = castle_noise(p * 2.2) * 0.65 + castle_noise(p * 7.0) * 0.35;
  let ochre = vec3f(1.1, 1.0, 0.84);
  let grey = vec3f(0.88, 0.93, 1.0);
  // (on a floor, worn flat underfoot, half as strong: they too lay clouds across its flags)
  let worn = mix(0.5, 1.0, side);
  colour *= mix(vec3f(1.0), mix(grey, ochre, smoothstep(0.3, 0.7, patches)), worn);
  colour *= 1.0 + ((castle_noise(p * 4.0) - 0.5) * 0.22 + (castle_noise(p * 18.0) - 0.5) * 0.22 * fine) * worn;
  // (lichen: a stain of grey-green or yellow-ochre over the stone, not a paint of its own, in sparse spots on the
  // faces and more on what faces up, but never on a floor that's walked, under head height: on the hall's flags its
  // spots lay ochre clouds across the floor)
  let up = clamp(in.normal.y, 0.0, 1.0);
  let walked = smoothstep(0.5, 0.9, up) * (1.0 - smoothstep(2.0, 3.0, p.y));
  let spots = castle_noise(p * 9.0) * 0.6 + castle_noise(p * 37.0) * 0.4 * fine;
  let lichen = smoothstep(0.8 - up * 0.2, 0.86 - up * 0.2, spots) * (1.0 - walked);
  let tint = mix(vec3f(0.82, 0.88, 0.72), vec3f(1.0, 0.9, 0.62), castle_hash(floor(p * 6.0)));
  colour = mix(colour, colour * tint, lichen * 0.8);
  (*s).base = vec4f(colour, (*s).base.a);
  return true;
}
`,
});

/** A map of the stone's: `side` texels a side, tiling, read smoothly and finer far off. */
function tiled(bytes: Uint8Array, side: number): DataTexture {
  const map = new DataTexture(bytes, side, side);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** The castle's stone, with its maps (world/castleMaps.ts): colour and roughness, then slope, cavity and height. */
export function castleStone(colour: Uint8Array, relief: Uint8Array, side: number): RustLook {
  return {
    shader: stone, casts: true, static: true, numbersUsed: 0, numbers() {},
    maps: [tiled(colour, side), tiled(relief, side)],
  };
}

// The ground of Highwarden's pass (`world/castle/pass/sheet.ts`): turf, dry on the rises and deep in the hollows, rock where it's
// steep and scree under it, the woods' floor, the roads' ruts with grass between them, the stream's stones and old snow in the
// highest gullies. Which is where comes from each corner's colour (red how far from the road's middle, green how thick the
// woods are, blue how far from the water, alpha how open to the sky) and the slope, and what each looks like from two
// pictures and the noise table: a map of the whole land at a road's sharpness would be 60 MB.
import type { Texture } from '../api/index.ts';
import { rustShader, type RustLook, type RustShader } from '../custom';
import { noiseTable, noiseWgsl } from './noiseTable';

/** The pass's rock, the same on a mountain's face and on a block fallen from it: its colour at a spot, from its two sides,
 *  whichever it faces most (from above, a cliff's picture hung down it in threads), and how its picture bends its normal. */
const ROCK = /* wgsl */ `
struct Rock { colour: vec3f, bent: vec3f }

fn rock_at(at: vec3f, n: vec3f, away: f32, near: f32, fine: f32, mid: f32, broad: f32, plain: bool) -> Rock {
  let share = smoothstep(0.3, 0.7, abs(n.x) / max(1e-4, abs(n.x) + abs(n.z)));
  let scale = mix(0.12, 0.27, near);
  let from_x = vec2f(at.z, -at.y) * scale;
  let from_z = vec2f(at.x, -at.y) * scale;
  let level = log2(1.0 + away * scale * 0.55);
  let gx = textureSampleLevel(t_extra2, samp, from_x, level).g;
  let gz = textureSampleLevel(t_extra2, samp, from_z, level).g;
  // (its picture is spotted with lichen: at a cliff's size, and in full, it was a leopard's hide)
  let stone = mix(1.0, clamp(mix(gz, gx, share) * m.c[0].y, 0.3, 1.8), 0.42);
  // (beds of it, paler and darker, dipping a little to the east, and cracks across them)
  let slant = at.y + at.x * 0.09 - at.z * 0.04;
  // (thin by him and broad across the valley: thin ones there ruled a mountain like a page)
  let far = smoothstep(55.0, 150.0, away);
  let thin = land_r(vec2f(slant * 0.34 + mid * 1.6, 3.0 + broad * 6.0)) * 0.6 + land_g(vec2f(slant * 1.05 + mid * 2.2, 9.0)) * 0.4;
  let thick = land_r(vec2f(slant * 0.085 + mid * 1.3 + broad * 2.0, 21.0 + broad * 3.0)) * 0.65 + land_g(vec2f(slant * 0.21 + mid * 1.9, 15.0)) * 0.35;
  let bed = mix(thin, thick, far * 0.8);
  // (each bed's upper edge a ledge, lit on top and dark under it: of colour alone, a mountain across the valley was wet plaster)
  let under = land_r(vec2f((slant - 2.6) * 0.085 + mid * 1.3 + broad * 2.0, 21.0 + broad * 3.0)) * 0.65 + land_g(vec2f((slant - 2.6) * 0.21 + mid * 1.9, 15.0)) * 0.35;
  let ledge = clamp((under - thick) * 5.0, -1.0, 1.0) * far;
  // (and clefts a stride or two wide, down it and along its beds: a cliff is read from afar by what's dark in it)
  var cleft = 0.0;
  if (far > 0.0) {
    let down = abs(land_b(vec2f((at.x - at.z) * 0.062 + mid * 0.8, at.y * 0.017 + broad * 2.0 + 4.0)) - 0.5);
    let along = abs(land_g(vec2f((at.x + at.z) * 0.021 + broad, slant * 0.082 + mid * 0.7 + 11.0)) - 0.5);
    cleft = max(1.0 - smoothstep(0.012, 0.075, down), (1.0 - smoothstep(0.01, 0.06, along)) * 0.8) * far;
  }
  // (its faces weathered in streaks down them)
  let streak = land_b(vec2f((at.x + at.z) * 0.24 + mid * 1.5, at.y * 0.035)) * 0.6 + land_r(vec2f((at.x - at.z) * 0.61, at.y * 0.06 + 40.0)) * 0.4;
  let crack = (1.0 - smoothstep(0.0, 0.05, abs(land_b(vec2f((at.x - at.z) * 0.2, slant * 0.055 + 4.0)) - 0.5))) * (1.0 - far);
  let seam = (1.0 - smoothstep(0.0, 0.06, abs(land_g(vec2f((at.x + at.z) * 0.045, slant * 0.4 + 11.0)) - 0.5))) * (1.0 - far);
  var out: Rock;
  out.colour = mix(vec3f(0.112, 0.108, 0.104), vec3f(0.262, 0.243, 0.212), smoothstep(mix(0.22, 0.37, far), mix(0.78, 0.6, far), bed)) * stone * (0.62 + 0.7 * streak);
  out.colour *= (0.8 + 0.4 * fine) * (1.0 - 0.5 * max(crack, seam * 0.7)) * (1.0 + 0.4 * ledge) * (1.0 - 0.52 * cleft);
  // (rust and pale lichen, in stains)
  out.colour = mix(out.colour, vec3f(0.2, 0.145, 0.085), smoothstep(0.6, 0.8, land_b(at.xz * 0.06 + at.y * 0.05)) * 0.35);
  out.bent = vec3f(0.0);
  if (!plain) {
    let lx = textureSampleLevel(t_normal, samp, from_x, level).xy * 2.0 - 1.0;
    let lz = textureSampleLevel(t_normal, samp, from_z, level).xy * 2.0 - 1.0;
    out.bent = vec3f(lz.x * (1.0 - share), mix(lz.y, lx.y, share), lx.x * share) * 1.3 + vec3f(0.0, ledge * 0.7, 0.0);
  }
  return out;
}
`;

/** The meadow's turf at a spot, from the noise there broad, middling and fine: the ground's, and each blade's that stands on it. */
const TURF = /* wgsl */ `
fn turf_at(xz: vec2f, y: f32, broad: f32, mid: f32, fine: f32, open: f32, woods: f32) -> vec3f {
  let dry = smoothstep(0.38, 0.72, broad * 0.55 + mid * 0.35 + open * 0.28 - 0.06);
  let heath = smoothstep(0.56, 0.7, land_b(xz * 0.05 + 50.0) + (fine - 0.5) * 0.3 + y * 0.004) * (1.0 - woods);
  let grass = mix(mix(vec3f(0.052, 0.088, 0.018), vec3f(0.17, 0.158, 0.052), dry), vec3f(0.088, 0.062, 0.036), heath * 0.72);
  return grass * (0.72 + 0.56 * fine);
}
`;

const HIGHLAND: RustShader = rustShader({
  name: 'highland',
  hooks: noiseWgsl('land', 't_extra0') + ROCK + TURF + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let at = in.world;
  let xz = at.xz;
  let n = normalize(in.normal);
  let plain = g.shelter_lit.z > 1.5;
  let away = distance(at, g.cam_pos.xyz);
  let near = 1.0 - smoothstep(18.0, 70.0, away);
  let broad = land_r(xz * 0.019 + 31.0);
  let mid = land_g(xz * 0.093 + 7.0);
  let fine = land_r(xz * 0.47 + 3.0);
  let grit = mix(0.5, land_g(xz * 2.3), 1.0 - smoothstep(30.0, 110.0, away));
  let road = abs(in.color.r - 0.5) * 16.0 + (1.0 - in.uv.x) * 40.0;
  let dug = in.uv.y;
  let woods = in.color.g;
  let water = in.color.b * 10.0;
  let open = in.color.a;

  // The soil's picture, a tile every 2.7 m by him and every 13 m away, as a share of its own mean.
  let turf = textureSample(t_base, samp, xz * 0.37).g * near + textureSample(t_base, samp, xz.yx * 0.077).g * (1.0 - near);
  let crumb = clamp(turf * m.c[0].x, 0.35, 1.9);

  // --- turf ---
  var grass = turf_at(xz, at.y, broad, mid, fine, open, woods) * mix(1.0, 0.7 + 0.6 * grit, near) * mix(1.0, crumb, 0.55);
  // (by him the soil's picture again, a tile every 70 cm, and the blades between the blades: short strokes two ways, sharp,
  // where smooth ones were fur)
  let close = 1.0 - smoothstep(7.0, 32.0, away);
  var grain = 1.0;
  if (close > 0.0) {
    grain = clamp(textureSampleLevel(t_base, samp, xz.yx * 1.43, log2(1.0 + away * 0.55)).g * m.c[0].x, 0.3, 2.2);
    let sharp = 1.0 - smoothstep(9.0, 20.0, away);
    let one = mix(0.5, smoothstep(0.36, 0.64, land_g(vec2f(xz.x * 47.0 + fine * 9.0, xz.y * 11.3))), sharp);
    let two = mix(0.5, smoothstep(0.36, 0.64, land_r(vec2f((xz.x + xz.y) * 9.1, (xz.y - xz.x) * 36.5 + mid * 7.0))), sharp);
    let clump = land_b(xz * 1.7 + 12.0) * 0.6 + land_g(xz * 5.9) * 0.4;
    grass *= mix(1.0, (0.5 + 0.42 * one + 0.42 * two) * (0.72 + 0.56 * clump) * mix(1.0, grain, 0.5), close);
    grain = mix(1.0, grain, close);
  }
  var colour = grass;
  var rough = 0.96;

  // --- under the trees ---
  let litter = mix(vec3f(0.03, 0.034, 0.012), vec3f(0.075, 0.05, 0.024), fine) * (0.6 + 0.6 * crumb * grit);
  colour = mix(colour, litter, smoothstep(0.12, 0.6, woods + (fine - 0.5) * 0.3) * 0.9);

  // --- rock and scree ---
  let steep = 1.0 - n.y;
  let edge = (mid - 0.5) * 0.16 + (fine - 0.5) * 0.2 + (grit - 0.5) * 0.1;
  let rock = smoothstep(0.2, 0.3, steep + edge + at.y * 0.0009) * (1.0 - dug);
  let scree = smoothstep(0.13, 0.2, steep + edge * 0.8 + at.y * 0.0009) * (1.0 - rock) * (1.0 - woods * 0.7) * (1.0 - dug);
  colour = mix(colour, vec3f(0.17, 0.158, 0.138) * (0.45 + 0.9 * grit * crumb), scree * 0.8);
  // (the ditch's banks are dug earth, the turf creeping back over them)
  let bare = dug * smoothstep(0.1, 0.24, steep + edge * 1.4);
  if (bare > 0.0) {
    // (its pictures laid down the bank: from above, they hung in threads)
    let bank = xz - n.xz / max(0.25, length(n.xz)) * at.y;
    let level = log2(1.0 + away * 0.4);
    let clod = clamp(textureSampleLevel(t_base, samp, bank * 0.61, level).g * m.c[0].x, 0.35, 1.9);
    let bits = mix(1.0, clamp(textureSampleLevel(t_base, samp, bank.yx * 1.9, level + 1.6).g * m.c[0].x, 0.4, 1.9), close);
    // (the turf's dark root over paler subsoil, in beds)
    let bed = land_r(vec2f(at.y * 1.5 + mid * 2.0, broad * 4.0));
    let earth = mix(vec3f(0.062, 0.044, 0.028), vec3f(0.142, 0.108, 0.072), bed) * (0.55 + 0.5 * clod) * bits;
    colour = mix(colour, earth, bare * 0.88);
  }
  var bent = n;
  if (rock > 0.0) {
    let faced = rock_at(at, n, away, near, fine, mid, broad, plain);
    // (moss and grass on every ledge)
    let face = mix(faced.colour, grass * 0.9, smoothstep(0.52, 0.78, n.y + (fine - 0.5) * 0.5) * 0.75);
    colour = mix(colour, face, rock);
    rough = mix(rough, 0.86, rock);
    bent = normalize(n + faced.bent * rock);
  }
  if (!plain) {
    // Hummocks a stride across, lit by the sun: flat, a hillside was a carpet.
    let step = 0.35 + away * 0.004;
    let scale = 0.47;
    let east = land_r((xz + vec2f(step, 0.0)) * scale + 3.0);
    let south = land_r((xz + vec2f(0.0, step)) * scale + 3.0);
    let lift = (0.34 - 0.2 * smoothstep(60.0, 200.0, away)) * (1.0 - rock) / step;
    bent = normalize(bent + vec3f(fine - east, 0.0, fine - south) * lift);
  }

  // --- the road: two ruts, grass between them, and stones where the wheels have dug ---
  let wander = (mid - 0.5) * 0.7 + (fine - 0.5) * 0.5;
  let made = 1.0 - smoothstep(1.55, 2.3, road + wander);
  if (made > 0.0) {
    let rut = 1.0 - smoothstep(0.16, 0.5, abs(road - 0.82 + (fine - 0.5) * 0.12));
    let middle = (1.0 - smoothstep(0.2, 0.52, road + (grit - 0.5) * 0.4)) * smoothstep(0.35, 0.6, mid + fine * 0.3);
    let stones = smoothstep(0.62, 0.78, land_b(xz * 5.3)) * near;
    var earth = mix(vec3f(0.19, 0.142, 0.092), vec3f(0.115, 0.08, 0.05), rut) * (0.55 + 0.5 * crumb) * (0.8 + 0.4 * grit) * mix(1.0, grain, 0.7);
    earth = mix(earth, vec3f(0.23, 0.215, 0.19) * (0.7 + 0.5 * grit), stones * 0.8);
    colour = mix(colour, mix(earth, grass, middle * 0.85), made);
    rough = mix(rough, 0.93, made);
  }

  // --- by the water: cobbles, then mud ---
  let shore = 1.0 - smoothstep(0.3, 2.3, water + (fine - 0.5) * 2.2 + (mid - 0.5) * 2.4);
  if (shore > 0.0) {
    let cobble = mix(0.5, land_b(xz * 2.9) * 0.6 + land_g(xz * 6.7) * 0.4, 1.0 - smoothstep(35.0, 110.0, away));
    let bank = mix(vec3f(0.066, 0.057, 0.042), vec3f(0.122, 0.114, 0.098), smoothstep(0.25, 0.85, cobble)) * (0.65 + 0.4 * crumb);
    colour = mix(colour, bank, shore);
  }

  // --- last winter's snow, in the high gullies ---
  let snow = smoothstep(66.0, 92.0, at.y + (0.62 - open) * 60.0 + (mid - 0.5) * 34.0 + (fine - 0.5) * 12.0) * (1.0 - smoothstep(0.2, 0.36, steep + edge));
  colour = mix(colour, vec3f(0.62, 0.66, 0.72), snow);

  // (its hollows darker, whatever lies in them)
  colour *= mix(0.42, 1.12, smoothstep(0.18, 0.95, open)) * mix(1.0, 0.72, woods * 0.6);
  (*s).base = vec4f(colour, 1.0);
  (*s).roughness = rough;
  (*s).normal = bent;
  return true;
}
`,
});

const CRAG: RustShader = rustShader({
  name: 'highland-crag',
  hooks: noiseWgsl('land', 't_extra0') + ROCK + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let at = in.world;
  let n = normalize(in.normal);
  let away = distance(at, g.cam_pos.xyz);
  let near = 1.0 - smoothstep(18.0, 70.0, away);
  let fine = land_r(at.xz * 0.47 + at.y * 0.31 + 3.0);
  let mid = land_g(at.xz * 0.093 + 7.0);
  let faced = rock_at(at, n, away, near, fine, mid, land_r(at.xz * 0.019 + 31.0), g.shelter_lit.z > 1.5);
  // (its top under moss and turf, its foot damp)
  let moss = smoothstep(0.55, 0.85, n.y + (fine - 0.5) * 0.7 + (mid - 0.5) * 0.4);
  let grown = mix(vec3f(0.05, 0.075, 0.018), vec3f(0.13, 0.13, 0.045), mid) * (0.7 + 0.6 * fine);
  (*s).base = vec4f(mix(faced.colour, grown, moss * 0.8) * mix(0.62, 1.05, smoothstep(-0.6, 0.5, n.y)), 1.0);
  (*s).roughness = 0.9;
  (*s).normal = normalize(n + faced.bent * (1.0 - moss * 0.6));
  return true;
}
`,
});

const MEADOW_GRASS: RustShader = rustShader({
  name: 'highland-grass',
  hooks: noiseWgsl('land', 't_extra0') + TURF + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  // (each mat out of step with its neighbours by where it lies)
  let mat_at = (*v).origin.xz;
  let time = g.cam_pos.w;
  let height = (*v).position.y;
  let gust = sin(time * 1.3 + mat_at.x * 0.35 + mat_at.y * 0.22) * 0.75 + sin(time * 3.1 + mat_at.x * 0.9 - mat_at.y * 0.6) * 0.25;
  (*v).position += vec3f(0.8, 0.0, 0.6) * (gust * height * height * 0.9);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let xz = in.world.xz;
  let up = in.color.r;
  let turf = turf_at(xz, in.world.y, land_r(xz * 0.019 + 31.0), land_g(xz * 0.093 + 7.0), land_r(xz * 0.47 + 3.0), in.color.b, 0.0);
  // (dark where it's rooted among the others, pale and a little yellow at its tip)
  let lit = mix(turf * 0.42, turf * 1.55 + vec3f(0.02, 0.016, 0.002), up) * in.color.g;
  (*s).base = vec4f(lit * mix(0.42, 1.12, smoothstep(0.18, 0.95, in.color.b)), 1.0);
  (*s).roughness = 0.92;
  // (lit as the turf is, whichever of its sides is seen: turned to the eye, half of them were black)
  let way = normalize(in.normal);
  (*s).normal = normalize(vec3f(way.x * 0.6, abs(way.y) + 0.25, way.z * 0.6));
  return true;
}
`,
});

/** The grass stood on that ground (`pass/grasses.ts`), each blade the turf's own colour. */
export const meadowGrassLook = (): RustLook => ({ shader: MEADOW_GRASS, static: true, maps: [noiseTable()], numbersUsed: 0, numbers() { /* none */ } });

/** Its rocks, over the same material: they're drawn as clusters, so nothing of theirs is in their corners' colours. */
export const cragLook = (rock: Texture, means: readonly [soil: number, rock: number]): RustLook => ({
  shader: CRAG, static: true, casts: true, maps: [noiseTable(), null, rock], numbersUsed: 4,
  numbers(out) { [out[0], out[1]] = means; },
});

/** The pass's ground, over a material of the soil's picture and the rock's normals. `means`: what the soil's green and the
 *  rock's are multiplied by to be 1 on the whole. */
export const highlandLook = (rock: Texture, means: readonly [soil: number, rock: number]): RustLook => ({
  shader: HIGHLAND, static: true, casts: true, maps: [noiseTable(), null, rock], numbersUsed: 4,
  numbers(out) { [out[0], out[1]] = means; },
});

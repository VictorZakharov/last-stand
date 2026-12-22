// A hung flag in the wind (the training yard's banners, world/places/yard.ts): each point blown off its pole along its
// cloth's own way, farther the lower it hangs, in slow gusts with ripples running down it. The engine's clock alone moves
// it, so its material is described once and nothing is sent a frame.
import { rustShader, type RustLook, type RustShader } from '../custom';

const FLAG: RustShader = rustShader({
  name: 'yard-flag',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let time = g.cam_pos.w;
  let long = m.c[0].z;
  let at = (*v).position;
  // (how far down its cloth, and how far across it, by its picture: a merged mesh's own points are told from its middle)
  let down = clamp((m.c[0].x - (*v).uv.y) / m.c[0].y, 0.0, 1.0);
  let across = fract((*v).uv.x * m.c[0].w);
  // (each flag out of step with the others by where it stands)
  let place = dot(floor(at.xz / 4.0), vec2f(1.9, 1.4));
  let gust = 0.5 + 0.3 * sin(time * 0.7 + place) + 0.2 * sin(time * 1.13 + place * 1.7);
  let swell = 0.06 + 0.3 * gust;
  let deep = 0.035 + 0.06 * gust;
  let beat = time * 3.1 - down * 6.0 - across * 2.2 + place;
  let out = down * sqrt(down) * swell + deep * down * (1.0 + sin(beat));
  // (its slopes, down it and across it, turn its light with it)
  let slope = (1.5 * sqrt(down) * swell + deep * (1.0 + sin(beat)) - deep * down * 6.0 * cos(beat)) / long;
  let lean = -deep * down * 2.2 * cos(beat) / m.c[1].x;
  let way = (*v).normal;
  let side = vec3f(way.z, 0.0, -way.x);
  // (it swings along its bar as well: blown out alone, it stood still to an eye straight before it)
  let swing = down * down * (0.05 + 0.09 * gust) * (sin(time * 1.3 + place * 2.3) + 0.35 * sin(beat));
  (*v).position = at + way * out + side * swing + vec3f(0.0, out * out * 0.45, 0.0);
  // (its folds' own shade: in the open shade of the trees a turned face takes much the same light)
  (*v).color = vec4f((*v).color.rgb * (1.0 + 0.34 * min(1.0, down * 2.5) * cos(beat)), (*v).color.a);
  (*v).normal = normalize(way + vec3f(0.0, slope, 0.0) - side * lean);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`,
});

/** A flag's cloth, as its look needs it told. */
export interface FlagCloth {
  /** its picture's top on its map, and how much of the map's height it is */
  top: number; tall: number;
  /** how many flags stand side by side over the map's whole width, were it full of them */
  columns: number;
  /** its length and its width (m) */
  long: number; wide: number;
}

export const flagLook = ({ top, tall, columns, long, wide }: FlagCloth): RustLook => ({
  shader: FLAG,
  static: true,
  numbersUsed: 5,
  numbers(out) { out[0] = top; out[1] = tall; out[2] = long; out[3] = columns; out[4] = wide; },
});

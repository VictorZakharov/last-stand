// Washing on a line in the wind (world/washingLine.ts): each point swings out about the rope it's pegged to, farther
// the lower it hangs, in gusts that travel along the line, each piece in its own time and by its own weight. Each is
// drawn in its own cloth: linen's threads and slubs, creased from the tub, its hems turned and stitched; a quilt's
// patches, each of another stuff, puffed between its seams; wool's twill; a stocking's ribs and rings; a shirt's lacing.
// The engine's clock alone moves it, so its material is described once and nothing is sent a frame.
import { rustShader, type RustLook, type RustShader } from '../custom';

/** how many numbers it's told of each piece */
export const WASHING_ROW = 12;

const WASHING: RustShader = rustShader({
  name: 'washing-line',
  hooks: /* wgsl */ `
/// How hard it blows at \`along\` (m, along the line) now, 0 to 1: a breeze never still, and gusts passing.
fn washing_gust(along: f32, time: f32) -> f32 {
  let slow = 0.5 + 0.5 * sin(time * 0.62 - along * 0.35 + sin(time * 0.23) * 2.0);
  let quick = 0.5 + 0.5 * sin(time * 1.37 - along * 0.8 + 1.7);
  return 0.16 + 0.6 * slow * slow + 0.24 * quick;
}
/// How far out of its plane a piece is (m), \`light\` of cloth (1 thin linen), \`own\` its own time.
fn washing_out(along: f32, down: f32, time: f32, light: f32, own: f32) -> f32 {
  let gust = washing_gust(along + own, time) * light;
  let swing = down * (0.05 + 0.36 * gust) * (0.7 + 0.3 * down) + down * 0.035 * sin(time * 1.9 + own);
  let belly = 0.09 * gust * sin(min(down, 1.3) * 2.4);
  let beat = time * (2.5 + 0.3 * sin(along * 1.3)) - down * 4.4 - along * 1.9 + own;
  let ripple = (0.006 + 0.034 * gust) * min(down * 1.3, 1.0) * sin(beat);
  return swing + belly + ripple;
}
fn washing_dice(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.11369));
  let r = q + dot(q, q.yx + 19.19);
  return fract((r.x + r.y) * r.x);
}
fn washing_noise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(washing_dice(i), washing_dice(i + vec2f(1.0, 0.0)), u.x), mix(washing_dice(i + vec2f(0.0, 1.0)), washing_dice(i + vec2f(1.0, 1.0)), u.x), u.y);
}
/// How creased it is at \`p\` (m): sharp ridges, as cloth wrung out dries.
fn washing_crease(p: vec2f) -> f32 {
  let a = 1.0 - abs(washing_noise(p * vec2f(11.0, 7.0)) * 2.0 - 1.0);
  let b = 1.0 - abs(washing_noise(p * vec2f(27.0, 19.0) + 7.3) * 2.0 - 1.0);
  return a * a * 0.0065 + b * b * 0.0022;
}
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let time = g.cam_pos.w;
  let piece = floor((*v).uv.x / 16.0);
  let along = (*v).uv.x - piece * 16.0 - 8.0;
  let code = floor((*v).uv.y / 2.0);
  let down = (*v).uv.y - code * 2.0;
  let row = u32(piece) * 3u;
  let kind = m.c[row].y;
  let own = m.c[row + 1u].w;
  let light = select(select(1.0, 0.72, kind == 4.0), 0.5, kind == 1.0 || kind == 2.0);
  let way = (*v).normal;
  let side = vec3f(way.z, 0.0, -way.x);
  let out = washing_out(along, down, time, light, own);
  let over_x = (washing_out(along + 0.03, down, time, light, own) - out) / 0.03;
  let over_down = (washing_out(along, down + 0.03, time, light, own) - out) / 0.03;
  // (the cloth is as long blown out as hanging: what swings out rises)
  let rise = min(out * out / max(down * 2.0, 0.05), down * 0.4);
  let drift = down * 0.04 * sin(time * 0.9 + along * 0.4 + own);
  (*v).position = (*v).position + way * out + side * drift + vec3f(0.0, max(rise, 0.0), 0.0);
  // (the way its cloth faces, hung still, tilted as it's blown)
  let nx = (*v).color.g * 2.0 - 1.0;
  let ny = (*v).color.b * 2.0 - 1.0;
  let nz = sqrt(max(0.0, 1.0 - nx * nx - ny * ny)) * select(-1.0, 1.0, code - 2.0 * floor(code / 2.0) > 0.5);
  (*v).normal = normalize(side * (nx - over_x * nz) + vec3f(0.0, ny + over_down * nz, 0.0) + way * nz);
  (*v).c0 = vec4f(along - m.c[row].x, down, piece, select(0.0, 1.0, code > 1.5));
  (*v).c1 = vec4f(way, nz);
  (*v).uv = vec2f(along, down);
  let shade = (*v).color.r;
  (*v).color = vec4f(vec3f(shade * clamp(1.0 - over_x * 0.25 * sign(nz) - over_down * 0.08, 0.7, 1.15)), 1.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let row = u32(in.c0.z + 0.5) * 3u;
  let kind = i32(m.c[row].y + 0.5);
  let wide = m.c[row].z;
  let drop = m.c[row].w;
  let dye = m.c[row + 1u].rgb;
  let own = m.c[row + 1u].w;
  let trim = m.c[row + 2u].rgb;
  let p = in.c0.xy;
  let sleeve = in.c0.w > 0.5;
  let near = length(g.cam_pos.xyz - in.world);
  // (threads finer than a pixel are left out: they'd crawl)
  let fine = 1.0 - smoothstep(1.6, 4.5, near);
  let coarse = 1.0 - smoothstep(5.0, 13.0, near);
  var tone = dye;
  var bump = vec2f(0.0);
  var creased = 1.0;
  if (kind == 1) {
    // (a quilt: hand and a half patches, each of its own stuff, puffed between the seams that run through it)
    let patch_wide = 0.18;
    let q = (p + vec2f(wide * 0.5, 0.0)) / patch_wide;
    let cell = floor(q);
    let f = fract(q) - 0.5;
    let which = i32(cell.x * 3.0 + cell.y * 5.0) % 7;
    var stuff = array<vec3f, 7>(vec3f(0.434, 0.098, 0.042), vec3f(0.775, 0.672, 0.479), vec3f(0.159, 0.292, 0.434), vec3f(0.584, 0.319, 0.05), vec3f(0.815, 0.76, 0.631), vec3f(0.174, 0.231, 0.08), vec3f(0.195, 0.08, 0.138));
    tone = stuff[which];
    let print = (which + i32(cell.x)) % 4;
    let at = p * 55.0;
    if (print == 1) { tone = mix(tone, tone * 0.45, (1.0 - smoothstep(0.12, 0.2, abs(fract(at.x) - 0.5))) * 0.5 * coarse); tone = mix(tone, tone * 0.45, (1.0 - smoothstep(0.12, 0.2, abs(fract(at.y) - 0.5))) * 0.5 * coarse); }
    if (print == 2) { let o = fract(at * 0.6 + vec2f(0.5 * floor(fract(at.y * 0.3) * 2.0), 0.0)) - 0.5; tone = mix(tone, vec3f(0.85, 0.8, 0.68), (1.0 - smoothstep(0.14, 0.22, length(o))) * 0.75 * coarse); }
    if (print == 3) { tone = mix(tone, tone * 1.5 + 0.05, smoothstep(0.55, 0.8, sin((p.x + p.y) * 160.0) * 0.5 + 0.5) * 0.5 * coarse); }
    let seam = min(0.5 - abs(f.x), 0.5 - abs(f.y)) * patch_wide;
    bump = -f * 2.0 * smoothstep(vec2f(0.03), vec2f(0.5), abs(f)) * vec2f(0.9) * (1.0 - 0.3 * coarse);
    tone *= 0.55 + 0.45 * smoothstep(0.0, 0.016, seam);
    let run = select(p.x, p.y, abs(f.x) > abs(f.y));
    tone = mix(tone, vec3f(0.8, 0.76, 0.66), (1.0 - smoothstep(0.0012, 0.0024, abs(seam - 0.012))) * step(0.5, fract(run * 70.0)) * fine);
    let edge = min(wide * 0.5 - abs(p.x), min(drop - p.y, p.y));
    if (edge < 0.036) { tone = trim * (0.75 + 0.35 * smoothstep(0.0, 0.02, edge) * (1.0 - smoothstep(0.024, 0.036, edge))); bump = vec2f(0.0); }
    creased = 0.5;
  } else if (kind == 2) {
    // (breeches: wool twill, a waistband, a fly, a seam down each leg and a patch on one knee)
    let mottle = washing_noise(p * 38.0) * 0.5 + washing_noise(p * 90.0) * 0.5;
    tone *= 0.78 + 0.44 * mottle;
    tone *= 1.0 + 0.16 * sin((p.x + p.y) * 1150.0) * fine;
    if (p.y < 0.05) { tone = trim * (0.9 + 0.2 * mottle); }
    let knee = abs(p - vec2f(0.118, 0.56)) - vec2f(0.05, 0.062);
    let patched = max(knee.x, knee.y);
    if (patched < 0.0) { tone = mix(tone, vec3f(0.12, 0.13, 0.075) * (0.8 + 0.4 * mottle), 0.9); tone = mix(tone, vec3f(0.6, 0.5, 0.33), (1.0 - smoothstep(0.0012, 0.0026, abs(patched + 0.007))) * step(0.45, fract((p.x + p.y) * 62.0)) * coarse); }
    let line = min(select(1.0, abs(p.x), p.y < 0.24), min(abs(p.y - 0.05), abs(drop - 0.03 - p.y)));
    tone *= 1.0 - 0.45 * (1.0 - smoothstep(0.001, 0.005, line));
    creased = 0.6;
  } else if (kind == 3) {
    // (stockings: knitted, ringed below a plain top, ribbed at it, toe and heel of the trim)
    let ring = step(0.5, fract(p.y / 0.11)) * step(p.y, 0.36) * step(0.055, p.y);
    tone = mix(dye, trim, max(ring, step(0.44, p.y)));
    let ribs = sin(p.x * select(620.0, 420.0, p.y < 0.055));
    tone *= 0.93 + 0.12 * ribs * fine + 0.06 * sin(p.y * 900.0 + ribs * 1.6) * fine;
    bump = vec2f(cos(p.x * 420.0) * 0.25 * fine, 0.0);
    creased = 0.2;
  } else {
    // (linen: threads over and under, some of them thick, washed uneven)
    let slub = washing_noise(vec2f(p.x * 9.0 + own, p.y * 230.0)) + washing_noise(vec2f(p.x * 230.0, p.y * 9.0 + own));
    tone *= 1.0 + (slub - 1.0) * 0.2 * coarse;
    let over = sin(p.x * 1900.0) * sin(p.y * 1900.0);
    tone *= 1.0 + 0.11 * over * fine;
    bump += vec2f(cos(p.x * 1900.0), cos(p.y * 1900.0)) * 0.13 * fine;
    tone *= 0.94 + 0.1 * washing_noise(p * 5.0 + own);
    var edge = drop - p.y;
    if (kind == 0) {
      edge = min(min(edge, p.y), select(1.0, wide * 0.5 - abs(p.x), wide > 0.62));
      // (a woven band over its hem, two lines beside it)
      let band = abs(drop - 0.13 - p.y);
      let broad = 1.0 - smoothstep(0.026, 0.029, band);
      let beside = 1.0 - smoothstep(0.003, 0.0055, abs(band - 0.042));
      tone = mix(tone, trim * (0.9 + 0.2 * slub * 0.5), max(broad, beside) * (0.86 + 0.14 * over * fine));
    } else {
      // (a shirt: cuffs, a yoke's seam, a neck slit laced across)
      if (sleeve) { edge = 1.0; if (p.y > 0.5) { tone = trim * (0.9 + 0.2 * slub * 0.5); } }
      else {
        let yoke = abs(p.y - 0.15);
        tone *= 1.0 - 0.3 * (1.0 - smoothstep(0.001, 0.004, yoke));
        let slit = step(p.y, 0.3) * step(0.0, in.c1.w);
        tone = mix(tone, tone * 0.2, (1.0 - smoothstep(0.002, 0.007, abs(p.x) - max(0.0, 0.3 - p.y) * 0.05)) * slit);
        let laces = abs(abs(p.x) - 0.022 * abs(fract(p.y / 0.05) * 2.0 - 1.0));
        tone = mix(tone, trim, (1.0 - smoothstep(0.0022, 0.0042, laces)) * slit * step(0.11, p.y));
      }
    }
    // (a hem turned under: twice as thick, darker, a row of stitches)
    tone *= 1.0 - 0.13 * (1.0 - smoothstep(0.026, 0.031, edge));
    tone *= 1.0 - 0.35 * (1.0 - smoothstep(0.001, 0.0032, abs(edge - 0.03))) * step(0.35, fract((p.x + p.y) * 95.0)) * coarse;
  }
  let e = 0.004;
  let here = washing_crease(p + own);
  bump += vec2f(washing_crease(p + own + vec2f(e, 0.0)) - here, washing_crease(p + own + vec2f(0.0, e)) - here) / e * 1.5 * creased * coarse;
  let way = in.c1.xyz;
  let side = vec3f(way.z, 0.0, -way.x);
  (*s).normal = normalize((*s).normal - side * bump.x + vec3f(0.0, bump.y, 0.0));
  // (damp still, down at its foot)
  let damp = smoothstep(0.55, 1.0, p.y / drop) * (0.6 + 0.4 * washing_noise(vec2f(p.x * 9.0 + own, 1.0)));
  (*s).base = vec4f((*s).base.rgb * tone * (1.0 - 0.14 * damp), (*s).base.a);
  (*s).roughness = mix(0.95, 0.72, damp * 0.6);
  (*s).sun_through = select(select(0.12, 0.42, kind == 0 || kind == 4), 0.05, kind == 1);
  return true;
}
`,
});

/** Cloth pegged to a line, `rows` told of each piece on it (`washingLine.ts` `told`): its uv says which piece a point is
 *  of, how far along the line it is and how far under the rope (m), its normal the way the wind takes it. */
export const washingLook = (rows: Float32Array): RustLook => ({ shader: WASHING, static: true, numbersUsed: rows.length, numbers(out) { out.set(rows); } });

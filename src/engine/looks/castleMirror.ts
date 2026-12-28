// A looking glass in the castle (`world/castle/comforts.ts`): what stands in its room, seen in polished steel. The room is a
// box with its panelling, its carpet and its window, and what stands in it a few round shapes, so a glass costs its own
// pixels and no second drawing of the room; and as it's worked out from the eye, it turns as he walks by. Before, a glass
// was two painted sheens, and mirrored nothing.
import { rustShader, type RustLook, type RustShader } from '../custom';

/** What a glass stands in and has before it, in the place's own metres. */
export interface Mirrored {
  /** the room's walls and ceiling */
  x: readonly [number, number]; z: readonly [number, number]; high: number;
  /** its carpet: its middle, how wide and how deep, its colour (linear) */
  rug?: { x: number; z: number; wide: number; deep: number; colour: readonly [number, number, number] };
  /** its window: its middle, on whichever wall that's in, and half how wide */
  window?: { x: number; y: number; z: number; half: number };
  /** where its light hangs */
  lamp: readonly [x: number, y: number, z: number];
  /** what stands in it: where, how high and how wide it is at its foot, how wide at its top (a share of that), its colour */
  stands: readonly { x: number; z: number; high: number; r: number; taper: number; colour: readonly [number, number, number] }[];
}
/** the most things a glass has before it */
const STANDS = 6;

const MIRROR: RustShader = rustShader({
  name: 'castle-mirror',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

// 1 where x is under edge, 0 past it, soft either side of it
fn under(edge: f32, soft: f32, x: f32) -> f32 { return 1.0 - smoothstep(edge - soft, edge + soft, x); }

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let at = in.world;
  let eye = normalize(at - g.cam_pos.xyz);
  var face = normalize(in.normal);
  if (dot(face, eye) > 0.0) { face = -face; }
  // (hammered flat by hand: what's in it bends a little)
  let wave = vec3f(sin(at.y * 9.0 + at.x * 4.0), sin(at.x * 7.0 + at.z * 8.0 + at.y * 3.0), sin(at.y * 6.0 - at.z * 5.0)) * 0.0045;
  let ray = reflect(eye, normalize(face + wave));
  let way = select(ray, vec3f(0.0001), abs(ray) < vec3f(0.0001));
  let wall = select(m.c[0].xyz, m.c[1].xyz, way > vec3f(0.0));
  let reach = (wall - at) / way;
  let far = min(reach.x, min(reach.y, reach.z));
  let hit = at + way * far;
  let soft = 0.012 + far * 0.016;

  // --- the room: boards and a carpet, a beamed ceiling, panelling under limewash, the window ---
  var seen = vec3f(0.0);
  if (far == reach.y) {
    if (way.y < 0.0) {
      let board = smoothstep(0.0, soft + 0.02, abs(fract(hit.x / 0.24) - 0.5) * 0.24);
      seen = vec3f(0.1, 0.062, 0.036) * mix(0.7, 1.0, board);
      let out = max(abs(hit.x - m.c[2].x) - m.c[2].z, abs(hit.z - m.c[2].y) - m.c[2].w);
      let border = under(0.2, soft, -out) * (1.0 - under(0.08, soft, -out));
      seen = mix(seen, mix(m.c[3].rgb, vec3f(0.3, 0.22, 0.12), border * 0.7), under(0.0, soft, out));
    } else {
      let beam = under(0.1, soft, abs(fract(hit.z / 1.1) - 0.5) * 1.1);
      seen = mix(vec3f(0.17, 0.12, 0.075), vec3f(0.055, 0.034, 0.02), beam);
    }
  } else {
    let across = select(hit.x, hit.z, far == reach.x);
    let stile = under(0.05, soft, abs(fract(across / 0.62) - 0.5) * 0.62);
    let rail = max(under(0.05, soft, abs(hit.y - 1.42)), under(0.09, soft, hit.y));
    let oak = vec3f(0.115, 0.068, 0.038) * mix(0.72, 1.25, max(stile, rail));
    seen = mix(oak, vec3f(0.36, 0.29, 0.2), 1.0 - under(1.46, soft, hit.y));
    let off = max(length(hit.xz - m.c[4].xz) - m.c[4].w, abs(hit.y - m.c[4].y) - m.c[4].w * 1.8);
    seen = mix(seen, vec3f(0.62, 0.66, 0.7), under(0.0, soft * 1.5, off) * step(0.001, m.c[4].w));
  }
  // (brighter by its lamp, darker into its corners)
  let corner = min(min(hit.x - m.c[0].x, m.c[1].x - hit.x), min(hit.z - m.c[0].z, m.c[1].z - hit.z));
  seen *= (0.5 + 1.1 / (1.0 + dot(hit - m.c[5].xyz, hit - m.c[5].xyz) * 0.14)) * mix(0.62, 1.0, smoothstep(-0.05, 0.7, corner + hit.y * 0.2));

  // --- what stands in it, the nearest last ---
  var nearest = far;
  for (var k = 0; k < ${STANDS}; k++) {
    let stand = m.c[6 + k * 2];
    let dyed = m.c[7 + k * 2];
    if (stand.w <= 0.0) { continue; }
    let along = dot(stand.xy - at.xz, way.xz) / max(0.0001, dot(way.xz, way.xz));
    if (along <= 0.05 || along >= nearest) { continue; }
    let y = at.y + way.y * along;
    let wide = stand.w * mix(1.0, dyed.w, smoothstep(0.0, 0.72, y / stand.z));
    let off = length(at.xz + way.xz * along - stand.xy);
    let blur = 0.01 + along * 0.014;
    let cover = under(wide, blur, off) * under(stand.z, blur, y) * step(0.0, y);
    let across = dot(at.xz + way.xz * along - stand.xy, normalize(vec2f(way.z, -way.x))) / wide;
    let round = sqrt(max(0.0, 1.0 - across * across));
    // (cloth in folds, its shoulders sloped)
    let fold = 0.78 + 0.22 * cos(across * 15.0 + y * 1.3);
    let slope = under(stand.z - 0.22 * across * across, blur, y);
    seen = mix(seen, dyed.rgb * (0.3 + 0.8 * round) * fold, cover * slope);
    if (cover > 0.5) { nearest = along; }
  }
  // (steel, never silver: a grey of its own over everything in it, more of it at a slant)
  let slant = 1.0 + dot(face, eye);
  let steel = mix(seen * vec3f(1.0, 0.83, 0.6), vec3f(0.2, 0.215, 0.23), 0.06 + 0.12 * slant * slant);
  // (what it shows is lit where it stands, whichever way the glass hangs: lit as a board is, it was near black)
  (*s).base = vec4f(steel * 0.3, 1.0);
  (*s).emissive = steel * 0.95;
  (*s).roughness = 0.62;
  return true;
}
`,
});

/** A glass with `room` in it. */
export const castleMirrorLook = (room: Mirrored): RustLook => ({
  shader: MIRROR,
  static: true,
  casts: true,
  numbersUsed: (6 + STANDS * 2) * 4,
  numbers(out) {
    const { x, z, high, rug, window: pane, lamp } = room;
    out.fill(0, 0, (6 + STANDS * 2) * 4);
    out.set([x[0], 0, z[0], 0, x[1], high, z[1], 0], 0);
    if (rug) out.set([rug.x, rug.z, rug.wide / 2, rug.deep / 2, ...rug.colour, 0], 8);
    if (pane) out.set([pane.x, pane.y, pane.z, pane.half], 16);
    out.set(lamp, 20);
    for (const [k, stand] of room.stands.slice(0, STANDS).entries()) {
      out.set([stand.x, stand.z, stand.high, stand.r, ...stand.colour, stand.taper], 24 + k * 8);
    }
  },
});

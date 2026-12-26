// A fire's flames under the Rust engine: `world/fireNodes.ts`'s ray march, its WGSL as it is there (`flameWgsl`), in
// the engine's surface hook; the baked loop is the look's volume. (The flames fade as the prop under
// them dissolves, and the embers' own look on the bed and the logs.)
import type { VolumeTexture } from '../api/index.ts';
import { emberWgsl, flameWgsl, type EmberLooks, type FlameShape, type FlameUniforms } from '../../world/fireNodes';
import { movedByNumbers, type RustLook, type RustShader } from '../custom';
import { Vec3 } from '../api/index.ts';
import { G } from '../../state';
import { propFadeAt } from '../../core/seeThrough';

/** how many points along the view through the flames' middle their fade is the mean of, and how far either side of
 *  it they reach (of the box's half width) */
const FADE_POINTS = 5;
const FADE_REACH = 0.8;
const fadeEye = new Vec3();
const fadeMiddle = new Vec3();
const fadeAlong = new Vec3();
const fadePoint = new Vec3();

/** The share of the flames dropped by the props' hole, as one: the hole's fade at points along the view through their
 *  middle, their mean (as the game's shader faded them). Each pixel by its own place on the box's faces, the hole's end
 *  across the box cut the fire in two, from play: "a plane that cuts the fire in two parts" (`lab fire`'s fade). */
function flamesFade(uniforms: FlameUniforms): number {
  G.camera.getWorldPosition(fadeEye);
  const centre = uniforms.uCentre.value;
  fadeMiddle.set(centre.x, centre.y + uniforms.uHeight.value / 2, centre.z);
  fadeAlong.copy(fadeMiddle).sub(fadeEye);
  if (fadeAlong.lengthSq() < 1e-8) return 0;
  fadeAlong.normalize().multiplyScalar(uniforms.uBox.value.x * FADE_REACH);
  let sum = 0;
  for (let point = 0; point < FADE_POINTS; point++) {
    const share = (point / (FADE_POINTS - 1)) * 2 - 1;
    fadePoint.copy(fadeAlong).multiplyScalar(share).add(fadeMiddle);
    sum += propFadeAt(fadePoint, fadeEye);
  }
  return sum / FADE_POINTS;
}

/** the logs a fire's flames know at most, each two ends (`LOGS_MOST` in world/fire.ts) */
const LOG_ENDS = 16;
/** where the logs' ends begin in `m.c`, in vec4s */
const LOGS_AT = 8;

/** the flames' shader, made once: the march is the same for every fire. Drawn by a module of its own, never joined
 *  with the other looks' (`RUST_SHADERS`): its ray march would weigh on every look's pixels in a module they shared */
let shader: RustShader | null = null;
function flameShader(shape: FlameShape): RustShader {
  shader ??= {
    name: 'fire-flames',
    hooks: 'const LIGHTS_ITSELF = true;\nconst NEVER_THINNED = true;\n' + flameWgsl(shape) + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let centre = m.c[0].xyz;
  let eye = g.cam_pos.xyz - centre;
  let dir = normalize(in.world - g.cam_pos.xyz);
  var logs = 1e9;
  for (var i = 0u; i < ${LOG_ENDS / 2}u; i++) {
    logs = min(logs, fireLog(eye, dir, m.c[${LOGS_AT}u + i * 2u], m.c[${LOGS_AT + 1}u + i * 2u]));
  }
  // (its moment of the loop, its puff and its fade as one its own: ownNumbers.ts)
  (*s).base = (1.0 - in.own0.z) * fireLight(in.world, g.cam_pos.xyz, centre, in.clip.xy, t_volume, samp_clamp, m.c[0].w * in.own0.y, m.c[1].y,
    m.c[1].x, in.own0.x, m.c[1].zw, m.c[2].x, m.c[3].xy, m.c[3].zw, m.c[4].xy, logs, m.c[2].y, m.c[2].z);
  (*s).fog = 0.0;
  return true;
}
`,
  };
  return shader;
}

/** A fire's flames' look, from its uniforms as `world/fire.ts` keeps them. */
export function flameLook(uniforms: FlameUniforms, shape: FlameShape): RustLook {
  return movedByNumbers({
    shader: flameShader(shape),
    numbersUsed: (LOGS_AT + LOG_ENDS) * 4,
    volume: () => uniforms.uFlames.value as VolumeTexture,
    own(out, at) {
      out[at] = uniforms.uFrame.value;
      out[at + 1] = uniforms.uPuff.value;
      out[at + 2] = flamesFade(uniforms);
      out.fill(0, at + 3, at + 8);
    },
    numbers(out) {
      const centre = uniforms.uCentre.value;
      out[0] = centre.x; out[1] = centre.y; out[2] = centre.z;
      out[3] = uniforms.uHeight.value;
      out[4] = uniforms.uBox.value.x;
      out[5] = uniforms.uBox.value.y;
      out[6] = uniforms.uTurn.value.x; out[7] = uniforms.uTurn.value.y;
      out[8] = uniforms.uGlow.value; out[9] = uniforms.uStepShare.value; out[10] = uniforms.uLite.value;
      const [foot, belly, rim] = uniforms.uBowl.value;
      out[12] = foot.x; out[13] = foot.y; out[14] = belly.x; out[15] = belly.y;
      out[16] = rim.x; out[17] = rim.y;
      const logs = uniforms.uLogs.value;
      const count = logs.length < LOG_ENDS ? logs.length : LOG_ENDS;
      for (let index = 0; index < count; index++) {
        const end = logs[index], off = (LOGS_AT + index) * 4;
        out[off] = end.x; out[off + 1] = end.y; out[off + 2] = end.z; out[off + 3] = end.w;
      }
    },
  });
}

/** how much of a standard material's sheen char keeps (world/fire.ts's `CHAR_SHEEN`) */
const CHAR_SHEEN = 0.2;

/** the embers' shader, made once (as it's first asked for: `emberWgsl` reads three's nodes, not yet there as this
 *  module loads), drawn by a module of its own */
let embers: RustShader | null = null;
function emberShader(): RustShader {
  embers ??= {
    name: 'fire-embers',
    hooks: emberWgsl() + /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let centre = m.c[0].xyz;
  let radius = m.c[0].w;
  let heat = m.c[1].x;
  (*s).base = vec4f((*s).base.rgb * emberChar(in.world, centre, radius, heat), (*s).base.a);
  // (its clock its own: ownNumbers.ts)
  (*s).emissive += emberGlow(in.world, normalize(in.normal).y, in.own0.x, centre, radius, heat);
  // (char is matte)
  (*s).specular = ${CHAR_SHEEN};
  return true;
}
`,
  };
  return embers;
}

/** A fire's bed and its charred logs: darkened to char and ash, glowing through their cracks. */
export const emberLook = (looks: EmberLooks): RustLook => movedByNumbers({
  shader: emberShader(),
  casts: true,
  numbersUsed: 5,
  own(out, at) {
    out[at] = looks.time.value;
    out.fill(0, at + 1, at + 8);
  },
  numbers(out) {
    const centre = looks.centre.value;
    out[0] = centre.x; out[1] = centre.y; out[2] = centre.z;
    out[3] = looks.radius.value; out[4] = looks.heat.value;
  },
});

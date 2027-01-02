// A body drawn finer near by and coarser from afar, one coming as the other goes: across a few metres both are drawn,
// each in the pixels the other leaves, so nowhere does one turn into the other at once. From Kenneth, of the sheep:
// "transition should be seamless between detail".
import { movedByNumbers, rustShader, type RustLook } from '../custom';

const LEVELS = rustShader({
  name: 'levels-of-detail',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let far = distance(g.cam_pos.xyz, in.world);
  // (the share of the pixels it has come to by now, and the share it has left to the next)
  let came = smoothstep(m.c[0].x, m.c[0].y, far);
  let gone = smoothstep(m.c[0].z, m.c[0].w, far);
  let grain = fract(52.982 * fract(dot(floor(in.clip.xy), vec2f(0.06711056, 0.00583715))));
  return grain < came && grain >= gone;
}
`,
});

/** Where a body comes and where it goes (m from the eye: each from and to), as they are now. */
export const levelLook = (bands: () => readonly [number, number, number, number]): RustLook => movedByNumbers({
  shader: LEVELS, casts: true, numbersUsed: 4,
  numbers(out) { out.set(bands()); },
});

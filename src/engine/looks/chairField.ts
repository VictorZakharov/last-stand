// The chair field's look (engine/chairField.ts): the chair's own pictures on its clusters, where its first draw
// averaged each to one colour. The clustered path draws the whole field with one material, so each vertex's uv
// carries its material besides its own (chairFieldGlb.ts' `MATERIAL_U`): the hook reads them apart, samples its
// material's picture of the chair's three (the material's map and the look's two, all repeated: one read a pixel)
// and takes its material's colour and finish from the look's numbers.
import type { RustLook, RustShader } from '../custom';
import type { Texture } from '../api/index.ts';
import { MATERIAL_U, type ChairMaterial } from '../chairFieldGlb';

/** how many materials the look's numbers hold: two vec4s a material (its colour and picture, its finish) */
export const CHAIR_MATERIALS = 8;

// (not joined into the world's module of looks, `rustShader`: a module of its own, compiled as the field first draws,
// so its pixels are shaded by its hook alone, not the world's every look's; and no player's world module grows by it.
// Joined, the field cost the GPU 1.4 to 2.8 ms more by view, its pictures read or not)
const CHAIR: RustShader = {
  name: 'chair-field',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let which = floor((in.uv.x + ${MATERIAL_U / 2}.0) / ${MATERIAL_U}.0);
  let at = vec2f(in.uv.x - which * ${MATERIAL_U}.0, in.uv.y);
  // (only its material's picture read, by the uv's slopes taken where every pixel takes them)
  let across = dpdx(at);
  let down = dpdy(at);
  let k = u32(clamp(which, 0.0, ${CHAIR_MATERIALS - 1}.0));
  let tint = m.c[k * 2u];
  let finish = m.c[k * 2u + 1u];
  var picture = vec3f(1.0);
  if (tint.w > 2.5) {
    picture = textureSampleGrad(t_extra1, samp, at, across, down).rgb;
  } else if (tint.w > 1.5) {
    picture = textureSampleGrad(t_extra0, samp, at, across, down).rgb;
  } else if (tint.w > 0.5) {
    picture = textureSampleGrad(t_base, samp, at, across, down).rgb;
  }
  (*s).base = vec4f(tint.rgb * picture, 1.0);
  (*s).roughness = finish.x;
  (*s).metalness = finish.y;
  return true;
}
`,
};

/** The look of the chair's `materials`, its pictures the material's map and `extra` (the second and third). */
export function chairFieldLook(materials: readonly ChairMaterial[], extra: readonly (Texture | null)[]): RustLook {
  if (materials.length > CHAIR_MATERIALS) {
    throw new Error(`chair field: ${materials.length} materials, its look holds ${CHAIR_MATERIALS}`);
  }
  return {
    shader: CHAIR,
    maps: extra,
    casts: true,
    static: true,
    numbersUsed: CHAIR_MATERIALS * 8,
    numbers(out) {
      materials.forEach((material, k) => {
        out.set([...material.color, material.picture + 1, material.roughness, material.metalness, 0, 0], k * 8);
      });
    },
  };
}

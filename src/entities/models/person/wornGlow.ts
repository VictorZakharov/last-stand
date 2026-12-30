// The glow of what's worn (models/itemGlow.ts) on the clothes a hero's grown body comes in: the module's own look for
// cloth, with the kit's tendrils of light laid under it, told by numbers past the ones it reads.
import { Color, type LookMaterial } from '../../../engine/api/index.ts';
import { ITEM_GLOW, itemGlowUniforms } from '../../../core/materials';
import { rustLook, type RustShader } from '../../../engine/custom';
import { AURA_WGSL } from '../../../engine/looks/aura';

/** where they begin, in floats (`m.c[8]` on), and how many */
const FROM = 32, FLOATS = 12;
const HOOK = 'fn surface_hook(';
const GLOWS = /* wgsl */ `
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let aura = m.c[8];
  // (not his trousers, swatch 4: they are no item's)
  if (aura.r + aura.g + aura.b > 0.0 && floor(in.c0.w + 0.05) != 4.0) {
    (*s).emissive += aura.rgb * m.c[10].w * aura_tendrils(in.c0.xyz, fract(g.cam_pos.w * aura.w), m.c[9], m.c[10]);
  }
  return person_surface(s, in);
}
`;
/** The clothes' look (`hooks`) with the glow in it. */
export const glowing = (hooks: string): string => `${AURA_WGSL}${hooks.replace(HOOK, 'fn person_surface(')}${GLOWS}`;

/** `material` drawn by `shader` and `numbers` still, and glowing in the colour given back (black: not at all). */
export function glowOn(material: LookMaterial, shader: RustShader, numbers: readonly number[]): Color {
  const aura = new Color(0);
  let red = -1, green = -1, blue = -1, shape = -1, version = -1;
  rustLook(material, {
    shader, casts: true, maps: [], numbersUsed: FROM + FLOATS,
    moved() {
      // (asked of every piece of every man each frame)
      if (aura.r === red && aura.g === green && aura.b === blue && itemGlowUniforms.version === shape && material.version === version) return false;
      [red, green, blue, shape, version] = [aura.r, aura.g, aura.b, itemGlowUniforms.version, material.version];
      return true;
    },
    numbers(out) {
      out.fill(0, 0, FROM + FLOATS);
      out.set(numbers);
      aura.toArray(out, FROM);
      out[FROM + 3] = aura.r + aura.g + aura.b > 0 ? 1 / ITEM_GLOW.cycle : 0;
      itemGlowUniforms.shape.value.toArray(out, FROM + 4);
      itemGlowUniforms.loop.value.toArray(out, FROM + 8);
    },
  });
  return aura;
}

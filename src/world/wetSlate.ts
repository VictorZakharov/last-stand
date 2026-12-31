// Water fills the pits and darkens slate as it smooths out. Keep the
// original colour even on the village's and the castle's tinted PBR maps.
import type { LitMaterial } from '../engine/api/index.ts';

const slate = new Set<{
  ref: WeakRef<LitMaterial>; r: number; g: number; b: number; roughness: number;
}>();
let last = -1;

export function rainExposed(m: LitMaterial) {
  const { r, g, b } = m.color;
  slate.add({ ref: new WeakRef(m), r, g, b, roughness: m.roughness });
  last = -1;
  return m;
}

/** Only touch the material when the film of water changes. The cutaway
 * still owns opacity, and the registry never keeps a room alive. */
export function wetSlate(water: number) {
  if (water === last || (water > 0 && last > 0 && Math.abs(water - last) < 0.007)) return;
  last = water;
  for (const dry of slate) {
    const m = dry.ref.deref();
    if (!m) { slate.delete(dry); continue; }
    m.color.setRGB(dry.r * (1 - 0.31 * water), dry.g * (1 - 0.26 * water), dry.b * (1 - 0.19 * water));
    m.roughness = dry.roughness * (1 - 0.57 * water);
  }
}

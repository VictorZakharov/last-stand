import { cloth, pbrMaterialMaps, steel } from '../../core/textures';
import { DoubleSide, LitMaterial } from '../../engine/api/index.ts';
import type { Stuff } from './dress';
import { surface } from './surfaceMaps';

let stuffs: Record<Stuff, LitMaterial> | null = null;
/** the materials every body's clothes are drawn in, and what of him they leave bare */
export function dressMaterials(): Record<Stuff, LitMaterial> {
  if (stuffs) return stuffs;
  const white = { color: 0xffffff, vertexColors: true, side: DoubleSide } as const;
  const weave = pbrMaterialMaps(cloth(), 1, 0.9);
  const plate = pbrMaterialMaps(steel(), 1, 0.4);
  return (stuffs ??= {
    cloth: new LitMaterial({ ...white, map: surface('weave'), normalMap: weave.normalMap, normalScale: weave.normalScale, roughness: 0.92 }),
    metal: new LitMaterial({ ...white, map: surface('burnish'), normalMap: plate.normalMap, normalScale: plate.normalScale, roughness: 0.42,
      metalness: 0.72 }),
    // (in the clothes' weave, a bare arm read as a knitted sleeve)
    skin: new LitMaterial({ ...white, roughness: 0.62 }),
  });
}

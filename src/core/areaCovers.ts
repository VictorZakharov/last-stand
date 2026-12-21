// Page side. Only the selected parts may open over visible ground. Other meshes can share their materials.
import type { Material, Mesh, Node } from '../engine/api/index.ts';
import { seeThrough } from './seeThrough';

/** Prepare once per area. The switch returns true when a fade needs to re-read its materials. */
export function areaCovers(parts: readonly Node[], mode: 'solid' | 'fade' = 'solid'): (on: boolean) => boolean {
  const copies = new Map<Material, Material>();
  const meshes: [Mesh, Mesh['material'], Mesh['material']][] = [];
  function cover(material: Material): Material {
    if (mode === 'solid' && material.transparent) return material;
    const saved = copies.get(material);
    if (saved) return saved;
    const copy = seeThrough(material.clone(), 'areaCover');
    if (mode === 'fade') {
      // A fading twin must still open over visible ground. Writing depth lit the air through black fog,
      // and drawing only its nearest layer speckled the last frames before the solid came back.
      copy.userData.inLayers = false;
      copy.depthWrite = false;
      copy.userData.fadeBase = (material.userData.fadeBase as number | undefined) ?? material.opacity;
    }
    copies.set(material, copy);
    return copy;
  }

  for (const part of parts) part.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const own = mesh.material;
    const covered = Array.isArray(own) ? own.map(cover) : cover(own);
    if (covered !== own) meshes.push([mesh, own, covered]);
  });
  let active = false;
  return (on) => {
    if (active === on) return false;
    active = on;
    for (const [mesh, own, covered] of meshes) mesh.material = on ? covered : own;
    return true;
  };
}

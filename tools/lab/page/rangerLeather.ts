// The ranger uses one hide for both bracers and the matching straps and grips.
// Identify its material and the equipped copies without changing any of the game's parts.
import { LitMaterial, Mesh, type Node } from './sceneApi';

/** Return a switch that removes or restores the maps on every visible copy of the ranger's leather. */
export function rangerLeather(root: Node) {
  const hides = new Set<LitMaterial>();
  root.traverseVisible(node => {
    if (!(node instanceof Mesh)) return;
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (material instanceof LitMaterial && material.color.getHex() === 0x643e2d
        && material.map && material.normalMap && material.roughnessMap) hides.add(material);
    }
  });
  if (!hides.size) throw new Error('bracercost found no textured ranger leather');
  const saved = [...hides].map(material => {
    const { map, normalMap, roughnessMap } = material;
    return { material, map, normalMap, roughnessMap };
  });
  return (full: boolean): void => {
    for (const { material, map, normalMap, roughnessMap } of saved) {
      material.map = full ? map : null;
      material.normalMap = full ? normalMap : null;
      material.roughnessMap = full ? roughnessMap : null;
      material.needsUpdate = true;
    }
  };
}

// Reveal the gallery along the open stair. Keep the live board, actors and lamps under
// their existing parents. A second copy of a moving figure would freeze in its opening pose.
import { inLayers } from '../../core/inLayers';
import type { Material, Mesh, Node } from '../../engine/api/index.ts';
import { clamp } from '../../util';
import { LANDING } from './sweepLine';

export function stairFade(parts: Node[]) {
  const copies = new Map<Material, Material>();
  const changed = new Map<Mesh, Material>();
  let share = 1;
  const restore = () => {
    for (const [mesh, material] of changed) mesh.material = material;
    changed.clear();
  };
  const blend = (node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || changed.has(mesh)) return;
    const material = mesh.material;
    if (!material || Array.isArray(material)) return;
    let copy = copies.get(material);
    if (!copy) {
      copy = material.clone();
      if (!material.transparent) inLayers(copy);
      copy.transparent = true;
      copy.depthWrite = false;
      copies.set(material, copy);
    }
    changed.set(mesh, material);
    mesh.material = copy;
  };
  /** how much of it shows now: for a hero `y` up the stair, and at least `below` */
  return (y: number, below: number): number => {
    const u = Math.max(below, clamp((y - LANDING + 1.02) / 1.84, 0, 1));
    const next = u * u * (3 - 2 * u);
    if (next === share) return share;
    if (next === 0 || next === 1) restore();
    else {
      if (!changed.size) for (const part of parts) part.traverse(blend);
      for (const [solid, copy] of copies) copy.opacity = next * solid.opacity;
    }
    share = next;
    return share;
  };
}

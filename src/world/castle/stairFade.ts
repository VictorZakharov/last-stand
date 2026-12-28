// Reveal the gallery along the open stair. Keep the live board, actors and lamps under
// their existing parents. A second copy of a moving figure would freeze in its opening pose.
import { inLayers } from '../../core/inLayers';
import { UPPER } from '../../data/castleKeep';
import type { Material, Mesh, Node, NodeListener } from '../../engine/api/index.ts';
import { clamp } from '../../util';
import { LANDING } from './sweepLine';

/** The last wedge reaches deck height before the cut floor starts.
 * Upstairs rooms beyond the stair don't share that edge. */
export function onGallery(level: number, stairZ?: number): boolean {
  return level >= UPPER.top && (stairZ === undefined || stairZ >= UPPER.north);
}

/** how much of the upper floor shows for a hero `y` up the stair, and at least `below` */
export function shownFrom(y: number, below: number): number {
  const u = Math.max(below, clamp((y - LANDING + 1.02) / 1.84, 0, 1));
  return u * u * (3 - 2 * u);
}

/** `parts` shown in the share asked for, blended between none of them and all */
export function fading(parts: Node[]): (next: number) => void {
  const copies = new Map<Material, Material>();
  const changed = new Map<Mesh, Material>();
  let share = 1;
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
      copy.opacity = share * material.opacity;
      copies.set(material, copy);
    }
    changed.set(mesh, material);
    mesh.material = copy;
  };
  // A worker may change parent while the hero stands still on a step.
  // Follow only the crossing subtree, even when the share never changes.
  const enter: NodeListener = ({ child }) => (child as Node).traverse(blend);
  const leave: NodeListener = ({ child }) => (child as Node).traverse(node => {
    const mesh = node as Mesh;
    const original = changed.get(mesh);
    if (!original) return;
    mesh.material = original;
    changed.delete(mesh);
  });
  return (next) => {
    if (next === share) return;
    const active = share > 0 && share < 1;
    share = next;
    if (next === 0 || next === 1) {
      if (!active) return;
      for (const part of parts) {
        part.removeEventListener('childadded', enter);
        part.removeEventListener('childremoved', leave);
      }
      for (const [mesh, material] of changed) mesh.material = material;
      changed.clear();
    } else {
      if (!active) for (const part of parts) {
        part.addEventListener('childadded', enter);
        part.addEventListener('childremoved', leave);
        part.traverse(blend);
      }
      for (const [solid, copy] of copies) copy.opacity = next * solid.opacity;
    }
  };
}

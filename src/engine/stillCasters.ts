// What stands still in a place and casts a shadow, for the shadows of its still lights: the lamps' maps
// (lampShadows.ts) and a room's baked light (stillRooms.ts).
import type { Mesh, Node, SkinnedMesh } from './api/index.ts';
import { drawnInShadowsOnly } from '../world/culling';

/** What stands still under `shown` and casts a shadow: its shown meshes that cast one, none moved by its bones; and
 *  `merged`, those the shadows alone draw, hidden as they are: a place's still casters are merged into these
 *  (`bakeStaticShadows`), and by its shown meshes alone the hall of heroes had none. */
export function stillCasters(shown: Node, merged: boolean): Mesh[] {
  const casters: Mesh[] = [];
  shown.updateMatrixWorld(true);
  const walk = (part: Node): void => {
    const mesh = part as Mesh;
    if (!part.visible && !(merged && mesh.isMesh && drawnInShadowsOnly(mesh))) return;
    if (mesh.isMesh && mesh.castShadow && !(mesh as unknown as SkinnedMesh).isSkinnedMesh) casters.push(mesh);
    for (const child of part.children) walk(child);
  };
  walk(shown);
  return casters;
}

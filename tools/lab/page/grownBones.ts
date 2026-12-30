// What of a grown body (src/entities/models/person/dressed.ts) a point of its meshes hangs on: his clothes are one
// mesh, his coat's skirts, his trousers and his sleeves, which the checks tell apart on the game's own bodies by their
// meshes.
import { SkinnedMesh, type Mesh } from './sceneApi.ts';

/** The bone point `i` of `mesh` hangs most on, by its name on his body (`thigh.L`, `cell 12`: cloth that hangs). Empty
 *  for a mesh of the game's own. */
export function hangsOn(mesh: Mesh, i: number): string {
  if (!(mesh instanceof SkinnedMesh)) return '';
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  if (!skinIndex || !skinWeight) return '';
  let most = 0;
  for (let n = 1; n < 4; n++) if (skinWeight.getComponent(i, n) > skinWeight.getComponent(i, most)) most = n;
  const { name } = mesh.skeleton.bones[skinIndex.getComponent(i, most)] ?? { name: '' };
  return name.startsWith('dressed ') ? name.slice(8) : '';
}
/** Whether that's one of his arms': its hand holds what he carries, and is in it. */
export const ofArm = (bone: string): boolean => /^(arm|forearm|hand|finger|twist)/.test(bone);
/** Whether that's cloth that hangs. */
export const swings = (bone: string): boolean => bone.startsWith('cell');

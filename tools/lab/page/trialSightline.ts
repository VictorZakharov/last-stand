// `lab trialtunnel`'s line of sight from the camera: what of the room a ray meets as drawn, and whether a place is
// hidden from the eye by something drawn before it. The fog's spots are read round where they fall on screen
// (`trialFog.ts`), and a spot behind the tunnel's wall read the wall: at the bend, as the view came down from above
// over his shoulder, the east wall's foot fell on the tunnel's rock lit by the lantern, "drawn at 0.023 of white";
// and down the steps the waterfall's foot fell behind the Waking Stone's shaft of light, in the part of the chamber
// he sees, "drawn at 0.022 of white".
import { type Hit, type Mesh, type Node, Raycaster, Vec3 } from './sceneApi.ts';
import { rayChunks } from './rayChunks';
import { G } from '../../../src/state';
import type { Room } from '../../../src/world/rooms';

/** how much nearer than a place a thing must be met to hide it (m): the floor round a spot, a little over or under
 *  the height it's read at, is met short of it */
const HIDES_NEARER = 1;

/** The meshes shown under `root`. */
export function meshesUnder(root: Node): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverseVisible((node) => {
    if ((node as Mesh).isMesh) meshes.push(node as Mesh);
  });
  return meshes;
}

/** Whether what's behind `mesh` shows through it (a ghost, a veil: blended, writing no depth). */
export function seenThrough(mesh: Mesh): boolean {
  const material = mesh.material as { transparent?: boolean; depthWrite?: boolean };
  return !!material.transparent && material.depthWrite === false;
}

/** Whether something of the room or the hero stands between the camera and `place`: drawn and not seen through,
 *  or seen through where `sees` says he sees (its light, a shaft or a mist, is his to see, and drawn over the
 *  place). */
export function hiddenFromEye(room: Room, place: Vec3, sees: (x: number, z: number) => boolean): boolean {
  const eye = G.camera.getWorldPosition(new Vec3());
  const toPlace = place.clone().sub(eye);
  const far = toPlace.length();
  const ray = new Raycaster(eye, toPlace.normalize(), 0, far - HIDES_NEARER);
  const meshes = [...rayChunks(meshesUnder(room.group)), ...meshesUnder(G.player.model.root)];
  const hides = (met: Hit): boolean => !seenThrough(met.object as Mesh) || sees(met.point.x, met.point.z);
  return ray.intersectObjects(meshes, false).some(hides);
}

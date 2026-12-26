// What the castle's ward and its keep are both furnished with: boxes, drums and poles in the castle's materials, and
// the barrels, crates, sacks, buckets, banners and lamps that stand about in both (yard.ts, keepRooms.ts).
import { Mesh, Node, PointLight, Vec3, type Geometry, type InstancedMesh, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { boxWithUV, staticShadow, type Updater } from '../propKit';
import type { Seat } from '../seatKit';
import { piece } from '../solids';
import type { CastleMats } from './mats';

/** What a part of the castle is built into. */
export interface Yard { group: Node; mats: CastleMats; obstacles: Obstacle[]; updaters: Updater[]; seats?: Seat[] }
/** a light's colour, how bright it is and how far it reaches (m) */
export interface LightSpec { color: number; intensity: number; reach: number }

export function add(node: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  node.add(mesh);
  return mesh;
}
/** the least reach round a still part (m) whose shadow is drawn: a smaller one's is a texel or two of the sun's map */
const LEAST_CASTING = 0.095;
/** The small parts standing still under `root` cast nothing. The engine lights everything by the sun's shadow whatever it
 *  says, and takes what's said to receive one for a caster too (`TUNE.castAll`): so what casts nothing says it receives
 *  none, or the garden's every petal was drawn into the shadows. */
export function onlyLargeCast(root: Node): void {
  const size = new Vec3();
  root.traverse((one) => {
    const mesh = one as Mesh;
    if (!mesh.isMesh) return;
    if (mesh.castShadow && !mesh.userData.noMerge && !(mesh as InstancedMesh).isInstancedMesh) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      mesh.getWorldScale(size);
      if (mesh.geometry.boundingSphere!.radius * Math.max(size.x, size.y, size.z) < LEAST_CASTING) mesh.castShadow = false;
    }
    if (!mesh.castShadow && !mesh.userData.leafShade) mesh.receiveShadow = false;
  });
}

/** a box standing on y0, its grain along its longest side */
export const block = (node: Node, w: number, h: number, d: number, x: number, y0: number, z: number, material: Material): Mesh =>
  add(node, boxWithUV(w, h, d, 0.7, true), material, x, y0 + h / 2, z);
/** a drum standing on y0 */
export const drum = (node: Node, top: number, foot: number, h: number, x: number, y0: number, z: number, material: Material,
  sides = 16): Mesh => add(node, shapes.cylinder(top, foot, h, sides), material, x, y0 + h / 2, z);
/** a pole from `a` to `b` */
export function pole(node: Node, a: Vec3, b: Vec3, r: number, material: Material, sides = 8): Mesh {
  const along = b.clone().sub(a);
  const mesh = add(node, shapes.cylinder(r, r, along.length(), sides), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), along.normalize());
  return mesh;
}
/** a piece's node at (x, z), turned `turn` */
export function at(yard: Yard, name: string, x: number, z: number, turn = 0): Node {
  const node = piece(yard.group, name);
  node.position.set(x, 0, z);
  node.rotation.y = turn;
  return node;
}

/** A light of the castle's at (x, y, z), casting its still shadows where `casts`. */
export function light(yard: Yard, spec: LightSpec, x: number, y: number, z: number, casts = false): PointLight {
  const lamp = new PointLight(spec.color, spec.intensity, spec.reach, 2);
  lamp.position.set(x, y, z);
  if (casts) staticShadow(lamp);
  yard.group.add(lamp);
  return lamp;
}

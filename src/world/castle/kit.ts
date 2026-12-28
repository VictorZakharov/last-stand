// What the castle's ward and its keep are both furnished with: boxes, drums and poles in the castle's materials, and
// the barrels, crates, sacks, buckets, banners and lamps that stand about in both (yard.ts, keepRooms.ts).
import { within, type Frame } from '../../data/castlePlan';
import { Mesh, Node, PointLight, Vec3, type Geometry, type InstancedMesh, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { boxWithUV, staticShadow, type Updater } from '../propKit';
import type { Seat } from '../seatKit';
import { piece, standing, type Standing } from '../solids';
import type { CastleMats } from './mats';

/** Match the ward's visibility cells in cached and live merges. */
export const CELL = { size: 13, least: 3000 };

/** What a part of the castle is built into. `floorAt`: the height of its ground, where that isn't level at 0 (the ward's:
 *  data/castlePlan.ts `groundAt`). */
export interface Yard {
  group: Node;
  mats: CastleMats;
  obstacles: Obstacle[];
  updaters: Updater[];
  seats?: Seat[];
  floorAt?: (x: number, z: number) => number;
}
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
  for (const _ of castingSteps(root)) { /* the keep */ }
}

export function* castingSteps(root: Node, overhead?: Node[]): Generator<void> {
  const size = new Vec3();
  const stack = [root];
  let count = 0;
  root.updateMatrixWorld(true);
  while (stack.length) {
    if (count++ % 128 === 0) yield;
    const node = stack.pop()!;
    if (overhead && node.userData.overhead) overhead.push(node);
    const children = node.children;
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
    const mesh = node as Mesh;
    if (!mesh.isMesh) continue;
    if (mesh.userData.bakedCaster) continue;
    if (mesh.castShadow && !mesh.userData.noMerge && !(mesh as InstancedMesh).isInstancedMesh) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      size.setFromMatrixScale(mesh.matrixWorld);
      if (mesh.geometry.boundingSphere!.radius * Math.max(size.x, size.y, size.z) < LEAST_CASTING) mesh.castShadow = false;
    }
    if (!mesh.castShadow && !mesh.userData.leafShade) mesh.receiveShadow = false;
  }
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
/** a piece's node on the ground at (x, z), turned `turn` */
export function at(yard: Yard, name: string, x: number, z: number, turn = 0): Node {
  const node = piece(yard.group, name);
  node.position.set(x, yard.floorAt?.(x, z) ?? 0, z);
  node.rotation.y = turn;
  return node;
}
/** `node` stood round on the ground it's on (`at`). */
export const stand = (yard: Yard, node: Node, how: Standing = {}): Obstacle[] =>
  standing(node, yard.group, yard.obstacles, { floor: node.position.y, ...how });

/** A place in the ward by its own frame (data/castle.ts `PLACES`): what stands in it is `left` and `out` of its middle, or of
 *  the wall its back is to, and turned from its own way. */
export interface Nook {
  /** a piece's node in it, on the ground (`at`) */
  at(name: string, left: number, out: number, turn?: number): Node;
  /** a point of it in the ward, `y` over the ground its middle is on */
  spot(left: number, y: number, out: number): Vec3;
  light(spec: LightSpec, left: number, y: number, out: number, casts?: boolean): PointLight;
  /** a body kept `r` m off a point of it, by what's `h` high there */
  keepOff(left: number, out: number, r: number, h: number): void;
}
export function nook(yard: Yard, frame: Frame): Nook {
  const floor = yard.floorAt?.(frame.x, frame.z) ?? 0;
  const spot = (left: number, y: number, out: number): Vec3 => {
    const { x, z } = within(frame, left, out);
    return new Vec3(x, floor + y, z);
  };
  return {
    spot,
    at(name, left, out, turn = 0) {
      const { x, z } = within(frame, left, out);
      return at(yard, name, x, z, frame.turn + turn);
    },
    light(spec, left, y, out, casts) {
      const { x, y: high, z } = spot(left, y, out);
      return light(yard, spec, x, high, z, casts);
    },
    keepOff(left, out, r, h) {
      const { x, z } = within(frame, left, out);
      yard.obstacles.push({ x, z, r, h });
    },
  };
}

/** A light of the castle's at (x, y, z), casting its still shadows where `casts`. */
export function light(yard: Yard, spec: LightSpec, x: number, y: number, z: number, casts = false): PointLight {
  const lamp = new PointLight(spec.color, spec.intensity, spec.reach, 2);
  lamp.position.set(x, y, z);
  if (casts) staticShadow(lamp);
  yard.group.add(lamp);
  return lamp;
}

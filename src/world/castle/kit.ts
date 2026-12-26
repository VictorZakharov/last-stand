// What the castle's ward and its keep are both furnished with: boxes, drums and poles in the castle's materials, and
// the barrels, crates, sacks, buckets, banners and lamps that stand about in both (yard.ts, keepRooms.ts).
import { Mesh, Node, PointLight, Vec2, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { TAU } from '../../util';
import { boxWithUV, staticShadow, type Updater } from '../propKit';
import { keepApart } from '../rooms';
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

/** A coopered bucket, its hoops and its bail. */
export function bucket(node: Node, mats: CastleMats, x: number, y: number, z: number): Node {
  const pail = new Node();
  pail.position.set(x, y, z);
  node.add(pail);
  add(pail, shapes.cylinder(0.16, 0.13, 0.27, 14, 1, true), mats.planks, 0, 0.135, 0);
  add(pail, shapes.circle(0.15, 14).rotateX(-Math.PI / 2), mats.water, 0, 0.22, 0);
  for (const hoop of [0.05, 0.22]) {
    add(pail, shapes.torus(0.135 + hoop * 0.11, 0.009, 5, 18).rotateX(Math.PI / 2), mats.iron, 0, hoop, 0);
  }
  add(pail, shapes.torus(0.155, 0.008, 5, 14, Math.PI), mats.iron, 0, 0.26, 0);
  return pail;
}

/** A barrel: staves bellied, three hoops. */
export function barrel(node: Node, mats: CastleMats, x: number, z: number, size = 1, y = 0): void {
  const body = [0.24, 0.3, 0.32, 0.3, 0.24].map((r, k) => new Vec2(r * size, (k / 4) * 0.86 * size));
  add(node, shapes.lathe([new Vec2(0, 0), ...body, new Vec2(0.22 * size, 0.83 * size), new Vec2(0, 0.83 * size)], 18),
    mats.planks, x, y, z);
  for (const [at, r] of [[0.1, 0.268], [0.43, 0.325], [0.76, 0.268]]) {
    add(node, shapes.torus(r * size, 0.014 * size, 5, 20).rotateX(Math.PI / 2), mats.iron, x, y + at * size, z);
  }
}

/** A nailed crate. */
export function crate(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number, turn = 0): void {
  const box = new Node();
  box.position.set(x, y, z);
  box.rotation.y = turn;
  node.add(box);
  block(box, size, size, size, 0, 0, 0, mats.boards);
  for (const s of [-1, 1]) {
    for (const v of [0.06, size - 0.14]) block(box, size + 0.05, 0.09, 0.04, 0, v, s * (size / 2 + 0.01), mats.timber);
    for (const h of [-1, 1]) block(box, 0.08, size - 0.01, 0.045, h * (size / 2 - 0.034), 0.005, s * (size / 2 + 0.017), mats.timber);
  }
}

/** A tied sack, slumped. */
export function sack(node: Node, mats: CastleMats, x: number, y: number, z: number, size: number): void {
  const profile: [number, number][] = [[0, 0], [0.24, 0.02], [0.3, 0.16], [0.27, 0.34], [0.14, 0.5], [0.06, 0.55], [0.1, 0.64], [0, 0.62]];
  const mesh = add(node, shapes.lathe(profile.map(([r, h]) => new Vec2(r * size, h * size)), 14), mats.sack, x, y, z);
  mesh.scale.set(1.1, 1, 0.82);
}

/** A banner hung on a wall's face (its frame: the face at z = 0, out to +z). */
export function banner(parent: Node, x: number, y: number, z: number, wide: number, long: number, mats: CastleMats, updaters: Updater[]): void {
  const hung = new Node();
  hung.position.set(x, y, z);
  parent.add(hung);
  const cloth = add(hung, shapes.plane(wide, long, 6, 12).translate(0, -long / 2, 0), mats.banner);
  const { position } = cloth.geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, 0.035 * Math.sin(position.getX(i) * 7) * Math.min(1, -position.getY(i) / long * 2));
  cloth.geometry.computeVertexNormals();
  cloth.name = 'cloth';
  add(hung, shapes.cylinder(0.035, 0.035, wide + 0.25, 8).rotateZ(Math.PI / 2), mats.timber);
  keepApart(hung);
  billows(hung, updaters, x * 1.7 + z);
}

/** A lamp on a bracket or a post: an iron cage round a lit glass. */
export function cage(parent: Node, mats: CastleMats, x: number, y: number, z: number): void {
  drum(parent, 0.075, 0.075, 0.2, x, y, z, mats.window, 10).castShadow = false;
  drum(parent, 0.04, 0.13, 0.09, x, y + 0.21, z, mats.iron, 10);
  drum(parent, 0.11, 0.11, 0.025, x, y - 0.025, z, mats.iron, 10);
  for (let k = 0; k < 4; k++) {
    const angle = (TAU * k) / 4;
    block(parent, 0.014, 0.22, 0.014, x + Math.cos(angle) * 0.095, y, z + Math.sin(angle) * 0.095, mats.iron);
  }
}

/** A cloth hung before a wall, which the wind lifts away from it (+z) and lets fall straight, never into it. */
function billows(node: Node, updaters: Updater[], phase: number, by = 0.06): void {
  updaters.push((_dt, t) => {
    const lift = 0.5 + 0.35 * Math.sin(t * 1.1 + phase) + 0.15 * Math.sin(t * 2.3 + phase * 2);
    node.rotation.x = -by * lift;
  });
}

/** A cloth hung from a pole or a wall that stirs in the wind: `node` swung a little about its top. */
export function stirs(node: Node, updaters: Updater[], phase: number, by = 0.045): void {
  const { x: tilt } = node.rotation;
  updaters.push((_dt, t) => {
    node.rotation.x = tilt + by * (Math.sin(t * 1.1 + phase) + 0.5 * Math.sin(t * 2.3 + phase * 2));
  });
}

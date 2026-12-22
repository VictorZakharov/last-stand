// What stands before a house of a look of its own, whichever house it is: laid out in the cottage's own frame (x across
// its face, z out of its door), stood round as it's drawn (`solids.ts`), the ground under it trodden bare, its seats
// sat on. Casks and planted tubs, which more than one house has.
import { Geometry, Mesh, Node, Vec2, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Cottage, Spot } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import { Blocks, planted, shaded, type HouseMats } from './houseKit';
import type { MeadowMask } from './meadow';
import { laidProp, type Prop } from './propRows';
import type { Seat } from './seats';
import { piece, standing } from './solids';

/** Where a thing stands in the cottage's frame (m, `turn` about y). */
export interface YardSpot { x: number; z: number; turn: number }
/** A patch of ground trodden bare: its middle in the cottage's frame and how far round (m). */
export type Worn = readonly [x: number, z: number, r: number];

/** A point of the cottage's frame in the village's. */
const inVillage = (c: Cottage, x: number, z: number): Spot => {
  const cos = Math.cos(c.facing), sin = Math.sin(c.facing);
  return [c.x + (x * cos + z * sin) * c.size, c.z + (z * cos - x * sin) * c.size];
};

/** The ground trodden bare at each of `patches`, the grass thinned past it. */
export function wearGround(mask: MeadowMask, c: Cottage, patches: readonly Worn[]): void {
  for (const [grow, left] of [[0.75, 0.6], [0.35, 0.4], [0, 0.08]]) for (const [x, z, r] of patches) {
    const [wx, wz] = inVillage(c, x, z);
    mask.clearCircle(wx, wz, r + grow, left);
  }
}

/** The ground before cottage `c`, for what stands on it. */
export class Yard {
  readonly g = new Node();

  constructor(private readonly scene: Node, private readonly c: Cottage, private readonly obstacles: Obstacle[]) {
    this.g.position.set(c.x, 0, c.z);
    this.g.rotation.y = c.facing;
    this.g.scale.setScalar(c.size);
    scene.add(this.g);
  }

  /** What `build` draws stood `at`, bodies kept off it. */
  stand(name: string, at: YardSpot, build: (b: Blocks) => void): void {
    const node = piece(this.g, name);
    node.position.set(at.x, 0, at.z);
    node.rotation.y = at.turn;
    build(new Blocks(node));
    standing(node, this.scene, this.obstacles);
  }

  /** `prop` stood `at` to be sat on: a mesh of its own, as the square's benches, for it's pointed at and outlined. */
  seat(name: string, prop: Prop, geometry: Geometry, material: Material, at: YardSpot): Seat {
    const [x, z] = inVillage(this.c, at.x, at.z), laid = { x, z, yaw: this.c.facing + at.turn, y: 0.005 };
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.userData.noMerge = true;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(laid.x, laid.y, laid.z);
    mesh.rotation.y = laid.yaw;
    this.scene.add(mesh);
    return laidProp(prop, laid, this.obstacles, [mesh])!;
  }
}

const STAVES = [0x8a5a34, 0x7a4e2c, 0x966640], HOOP = 0x35322f;

/** A cask of staves, each its own shade, in four hoops. */
export function cask(b: Blocks, H: HouseMats, r: number, high: number, seed: number): void {
  const n = 12, outline: [number, number][] = [[0.82, 0], [0.96, 0.25], [1, 0.5], [0.96, 0.75], [0.82, 1]];
  const rng = mulberry(400 + seed), tones = Array.from({ length: n }, () => STAVES[Math.floor(rng() * STAVES.length)]);
  for (let k = 0; k < n; k++) {
    const stave = shapes.lathe(outline.map(([a, y]) => new Vec2(a * r, y * high)), 1, (k / n) * Math.PI * 2, Math.PI * 2 / n);
    b.mesh(stave, H.dressed, shaded(tones[k], 0, high * 0.35, 0.35));
  }
  for (const [y, at] of [[0.07, 0.87], [0.27, 0.975], [0.7, 0.98], [0.9, 0.885]]) {
    const hoop = b.mesh(shapes.cylinder(r * at + 0.008, r * at + 0.008, 0.045, n, 1, true), H.dressed, HOOP);
    hoop.position.y = y * high;
    hoop.castShadow = false;
  }
  const head = b.mesh(shapes.circle(r * 0.8, n).rotateX(-Math.PI / 2), H.dressed, 0x9a6c44);
  head.position.y = high - 0.02;
}

/** Half a cask `r` round and `high` tall, planted with the wall boxes' flowers. */
export function tub(b: Blocks, H: HouseMats, r: number, high: number, seed: number): void {
  cask(b, H, r, high, seed);
  planted(b, H.dressed, r * 0.62, high + 0.04, 0, r * 1.1, 9, mulberry(68 + seed));
}

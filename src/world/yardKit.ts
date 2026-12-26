// What stands before a house of a look of its own, whichever house it is: laid out in the cottage's own frame (x across
// its face, z out of its door), stood round as it's drawn (`solids.ts`), the ground under it trodden bare, its seats
// sat on. Casks and planted tubs, which more than one house has.
import { Color, Geometry, Mesh, Node, Outline, Vec2, type Material } from '../engine/api/index.ts';
import { coarseFromAfar } from './farCopies';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Cottage, Spot } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import { Blocks, planted, type HouseMats } from './houseKit';
import { soil } from './flowers';
import { laidProp, type Prop } from './propRows';
import type { Seat } from './seats';
import { piece, standing } from './solids';
import { landHeight } from './villageLand';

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
export function wornCircles(c: Cottage, patches: readonly Worn[]): [number, number, number, number][] {
  const circles: [number, number, number, number][] = [];
  for (const [grow, left] of [[0.75, 0.6], [0.35, 0.4], [0, 0.08]]) for (const [x, z, r] of patches) {
    const [wx, wz] = inVillage(c, x, z);
    circles.push([wx, wz, r + grow, left]);
  }
  return circles;
}

/** The ground before cottage `c`, for what stands on it. */
export class Yard {
  readonly g = new Node();
  /** the ground's height under it (the library's hill) */
  readonly floor: number;

  constructor(private readonly scene: Node, private readonly c: Cottage, private readonly obstacles: Obstacle[]) {
    // (merged among itself, so it's drawn only where it's in view: merged into the village's, every yard was drawn from
    // every stand)
    this.g.name = 'house yard';
    this.g.userData.mergeApart = true;
    coarseFromAfar(this.g);
    this.floor = landHeight(c.x, c.z);
    this.g.position.set(c.x, this.floor, c.z);
    this.g.rotation.y = c.facing;
    this.g.scale.setScalar(c.size);
    scene.add(this.g);
  }

  /** What `build` draws stood `at`, bodies kept off it. */
  stand(name: string, at: YardSpot, build: (b: Blocks) => void): void {
    const node = piece(this.g, name);
    // (down on its own ground, not the house's: the library's yard runs past its hill's flat top, and a fallen drum of
    // its colonnade hung in the air)
    const floor = landHeight(...inVillage(this.c, at.x, at.z));
    node.position.set(at.x, (floor - this.floor) / this.c.size, at.z);
    node.rotation.y = at.turn;
    build(new Blocks(node));
    standing(node, this.scene, this.obstacles, { floor });
  }

  /** What `build` draws laid flat on the ground: walked over, nothing kept off it. */
  lay(name: string, build: (b: Blocks) => void): void {
    build(new Blocks(piece(this.g, name)));
  }

  /** `prop` stood `at` to be sat on: a mesh of its own, as the square's benches, for it's pointed at and outlined. */
  seat(name: string, prop: Prop, geometry: Geometry, material: Material, at: YardSpot): Seat {
    const [x, z] = inVillage(this.c, at.x, at.z), laid = { x, z, yaw: this.c.facing + at.turn, y: this.floor + 0.005 };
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

/** A cask of staves, each its own shade with a dark joint to the next, in four riveted hoops; `open`, its staves stand up
 *  round it past what it holds (`inside` m down from its rim). */
export function cask(b: Blocks, H: HouseMats, r: number, high: number, seed: number, open?: { inside: number }): void {
  const n = 16, rows = 8, bulge = (t: number): number => 0.82 + 0.18 * Math.max(0, Math.sin(Math.PI * t)) ** 0.85;
  const rng = mulberry(400 + seed), wide = Math.PI * 2 / n;
  for (let k = 0; k < n; k++) {
    const tone = new Color(STAVES[Math.floor(rng() * STAVES.length)]).multiplyScalar(0.9 + rng() * 0.2), from = k * wide, stands = high * (1 - rng() * 0.012);
    const outline = Array.from({ length: rows + 1 }, (_, i) => new Vec2(bulge(i / rows) * r, i / rows * stands));
    if (open) outline.push(new Vec2(outline[rows].x - THICK, stands), new Vec2(bulge(1 - open.inside / high) * r - THICK, high - open.inside - 0.01));
    const stave = shapes.lathe(outline, 2, from, wide);
    b.mesh(stave, H.dressed, (x, y, z, into) => {
      const across = Math.abs((((Math.atan2(x, z) - from) / wide) % 1 + 1.5) % 1 - 0.5) * 2, grain = 0.9 + 0.1 * Math.sin(y * 34 + k * 5);
      return into.copy(tone).multiplyScalar((across > 0.9 ? 0.6 : 1.04) * grain * (0.62 + 0.38 * Math.min(1, y / (high * 0.35))));
    });
  }
  for (const [y, wideHoop] of [[0.055, 0.045], [0.27, 0.04], [0.72, 0.04], [0.93, 0.045]]) {
    const out = (at: number): number => bulge(at) * r + 0.007, half = wideHoop / 2 / high;
    const band = [[out(y - half) - 0.007, y - half], [out(y - half), y - half], [out(y + half), y + half], [out(y + half) - 0.007, y + half]];
    b.mesh(shapes.lathe(band.map(([a, up]) => new Vec2(a, up * high)), 28), H.dressed, HOOP).castShadow = false;
    const rivet = b.mesh(shapes.sphere(0.008, 6, 4), H.dressed, 0x4a4642), turn = seed + y * 9;
    rivet.position.set(Math.sin(turn) * out(y), y * high, Math.cos(turn) * out(y));
    rivet.castShadow = false;
  }
  if (open) return;
  for (let k = 0; k < 4; k++) {
    // (its head's boards)
    const [x0, x1] = [k, k + 1].map((e) => (e / 2 - 1) * r * 0.8), at = (x: number): number => Math.sqrt(Math.max(0, (r * 0.8) ** 2 - x * x));
    const steps = Array.from({ length: 5 }, (_, i) => x0 + (x1 - x0 - 0.004) * i / 4), ring = [...steps.map((x) => [x, -at(x)]), ...steps.reverse().map((x) => [x, at(x)])];
    const board = new Outline(ring.map(([x, z]) => new Vec2(x, z)));
    b.mesh(shapes.extrude(board, { depth: 0.008, bevelEnabled: false }).rotateX(-Math.PI / 2), H.dressed, k % 2 ? 0x9a6c44 : 0x8a5f3a).position.y = high - 0.02;
  }
}
/** how thick an open cask's staves are (m) */
const THICK = 0.018;

/** Half a cask `r` round and `high` tall, filled with earth a little under its rim and planted. */
export function tub(b: Blocks, H: HouseMats, r: number, high: number, seed: number): void {
  const inside = 0.035, rng = mulberry(68 + seed);
  cask(b, H, r, high, seed, { inside });
  const earth = b.mesh(soil(r * 0.83, rng), H.dressed);
  earth.position.y = high - inside;
  earth.castShadow = false;
  planted(b, H.dressed, r * 0.7, high - inside, 0, 0, Math.round(10 * Math.max(1, (r / 0.26) ** 2)), rng, true);
}

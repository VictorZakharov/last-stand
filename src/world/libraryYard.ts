// Before the library (`libraryHouse.ts`): a settle under its windows with books left on the wall's end, a barrow of
// books to borrow by the door, an armillary sphere on its pillar and tubs of flowers. In the cottage's own frame, clear
// of its door and the path from it (`yardKit.ts`). The settle is sat on.
import { Vec2, type Material, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SETTLE } from '../data/joinery';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import type { Blocks, HouseMats, OutsideMats } from './houseKit';
import { TOWER } from './libraryHouse';
import { geometryOfProp } from './propRows';
import type { Seat } from './seats';
import { Yard, tub, type Worn } from './yardKit';

const SETTLE_AT = { x: 1.68, z: 2.9, turn: 0 };
const BARROW = { x: -1.6, z: 3.72, turn: 0.35, wide: 0.95, deep: 0.34 };
const SPHERE = { x: 2.7, z: 4.75, turn: 0.4, r: 0.36, high: 0.95 };
const GOLD = 0xe0ad45, STONE = 0xb9b09f, OAK = 0x7a5432, DARK = 0x54381f;
const BINDINGS = [0x8a2f2a, 0x2f4f7a, 0x3d6a44, 0xa9782c, 0x5c3566, 0x7a4a2a, 0x27585c];

/** the ground trodden bare before the settle, by the barrow and round the sphere, and what the tower stands on */
export const LIBRARY_WORN: readonly Worn[] = [
  [SETTLE_AT.x, 3.35, 1.0], [BARROW.x, 3.95, 0.75], [SPHERE.x, SPHERE.z, 0.5], [TOWER.x, TOWER.z, TOWER.out + 0.25],
];

/** The library's front built into `scene` before cottage `c`; its seat returned. */
export function libraryYard(scene: Node, c: Cottage, M: OutsideMats & { rackPlanks: Material }, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house;
  yard.stand('book barrow', BARROW, (b) => barrow(b, H));
  yard.stand('armillary sphere', SPHERE, (b) => armillary(b, H));
  yard.stand('library tub', { x: 3.45, z: 2.75, turn: 0 }, (b) => tub(b, H, 0.25, 0.4, 14));
  yard.stand('library tub', { x: 1.0, z: 4.3, turn: 0 }, (b) => tub(b, H, 0.22, 0.36, 15));
  return [yard.seat('library settle', SETTLE, geometryOfProp(SETTLE), M.rackPlanks, SETTLE_AT)];
}

/** A row of books standing `across` m along x from the middle of `b`, their spines to +z. */
function row(b: Blocks, H: HouseMats, across: number, y: number, seed: number): void {
  const rng = mulberry(seed);
  for (let x = -across / 2; x < across / 2 - 0.07;) {
    const thick = 0.035 + rng() * 0.035, high = 0.2 + rng() * 0.08, tone = BINDINGS[Math.floor(rng() * BINDINGS.length)];
    b.trim(thick, high, 0.19, x + thick / 2, y, 0, H.dressed, tone);
    b.trim(thick + 0.003, 0.018, 0.194, x + thick / 2, y + high * 0.72, 0, H.dressed, GOLD);
    x += thick + 0.004;
  }
}

/** A barrow with two shelves of books under a little pitched roof, on two wheels and two legs. */
function barrow(b: Blocks, H: HouseMats): void {
  const { wide, deep } = BARROW;
  for (const s of [-1, 1]) {
    b.box(0.05, 1.12, deep, s * wide / 2, 0.24, 0, H.dressed, OAK);
    const wheel = b.mesh(shapes.cylinder(0.2, 0.2, 0.05, 16).rotateZ(Math.PI / 2), H.dressed, DARK);
    wheel.position.set(s * (wide / 2 + 0.06), 0.2, 0);
    const nave = b.mesh(shapes.cylinder(0.05, 0.05, 0.09, 8).rotateZ(Math.PI / 2), H.dressed, GOLD);
    nave.position.copy(wheel.position);
    nave.castShadow = false;
    const roof = b.box(wide + 0.22, 0.035, 0.34, 0, 0, 0, H.dressed, 0x40557e);
    roof.position.set(0, 1.44, s * 0.14);
    roof.rotation.x = s * 0.5;
  }
  b.box(wide, 1.0, 0.03, 0, 0.3, -deep / 2 + 0.02, H.dressed, DARK);
  for (const [y, seed] of [[0.32, 5], [0.74, 6]]) {
    b.trim(wide, 0.035, deep, 0, y, 0, H.dressed, OAK);
    row(b.at(0, 0, 0.03), H, wide - 0.08, y + 0.035, seed);
  }
}

/** Rings of gilt round a globe, tilted on a stone pillar. */
function armillary(b: Blocks, H: HouseMats): void {
  const { r, high } = SPHERE;
  const pillar: [number, number][] = [[0.001, 0], [0.25, 0], [0.25, 0.08], [0.17, 0.14], [0.13, 0.22], [0.12, high - 0.16], [0.2, high - 0.07], [0.2, high], [0.001, high]];
  b.mesh(shapes.lathe(pillar.map(([x, y]) => new Vec2(x, y)), 12), H.dressed, STONE);
  const at = b.at(0, high + r + 0.05, 0);
  at.g.rotation.z = 0.41;
  const hoop = (size: number, tilt: [number, number, number], thick = 0.014): void => {
    const mesh = at.mesh(shapes.torus(size, thick, 5, 28), H.dressed, GOLD);
    mesh.rotation.set(...tilt);
    mesh.castShadow = false;
  };
  hoop(r, [0, 0, 0], 0.02);
  hoop(r - 0.02, [0, Math.PI / 2, 0]);
  hoop(r - 0.01, [Math.PI / 2, 0, 0], 0.02);
  hoop(r - 0.04, [Math.PI / 2 - 0.41, 0, 0]);
  at.trim(0.016, r * 2.2, 0.016, 0, -r * 1.1, 0, H.dressed, GOLD);
  const globe = at.mesh(shapes.icosahedron(0.1, 2), H.dressed, 0x35608c);
  globe.castShadow = true;
  b.trim(0.05, 0.1, 0.05, 0, high - 0.01, 0, H.dressed, GOLD);
}

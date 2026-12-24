// Before the library (`libraryHouse.ts`): a settle under its windows with books left on the wall's end, a barrow of
// books to borrow by the door, an armillary sphere on its pillar and tubs of flowers. In the cottage's own frame, clear
// of its door and the path from it (`yardKit.ts`). The settle is sat on.
import { Color, Vec2, Vec3, type Material, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SETTLE } from '../data/joinery';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import { boundBook, planks, rod, spokedWheel, type Bound } from './cartKit';
import type { Blocks, HouseMats, OutsideMats, Tone } from './houseKit';
import { COURT_WORN, libraryCourt } from './libraryCourt';
import { TOWER } from './libraryHouse';
import { geometryOfProp } from './propRows';
import type { Seat } from './seats';
import { Yard, tub, type Worn } from './yardKit';

const SETTLE_AT = { x: 1.68, z: 2.9, turn: 0 };
const BARROW = { x: -1.6, z: 3.72, turn: 0.35, wide: 0.95, deep: 0.34 };
const SPHERE = { x: 2.7, z: 4.75, turn: 0.4, r: 0.36, high: 0.95 };
const STONE = 0xb9b09f, OAK = 0x7a5432, DARK = 0x54381f;
const BINDINGS = [0x8a2f2a, 0x2f4f7a, 0x3d6a44, 0xa9782c, 0x5c3566, 0x7a4a2a, 0x27585c];

/** the ground trodden bare before the settle, by the barrow and round the sphere, and what the tower stands on */
export const LIBRARY_WORN: readonly Worn[] = [
  [SETTLE_AT.x, 3.35, 1.0], [BARROW.x, 3.95, 0.75], [SPHERE.x, SPHERE.z, 0.5], [TOWER.x, TOWER.z, TOWER.out + 0.25],
  ...COURT_WORN,
];

/** The library's front built into `scene` before cottage `c`; its seat returned. */
export function libraryYard(scene: Node, c: Cottage, M: OutsideMats & { rackPlanks: Material }, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house;
  libraryCourt(yard, H);
  yard.stand('book barrow', BARROW, (b) => barrow(b, H));
  yard.stand('armillary sphere', SPHERE, (b) => armillary(b, H));
  yard.stand('library tub', { x: 3.45, z: 2.75, turn: 0 }, (b) => tub(b, H, 0.25, 0.4, 14));
  yard.stand('library tub', { x: 1.0, z: 4.3, turn: 0 }, (b) => tub(b, H, 0.22, 0.36, 15));
  return [yard.seat('library settle', SETTLE, geometryOfProp(SETTLE), M.rackPlanks, SETTLE_AT)];
}

/** A row of books `across` m from the middle of `b`, their spines to +z: some leant on their neighbours, a gap where
 *  one's been borrowed, and two lying on their sides at its end. */
function row(b: Blocks, H: HouseMats, across: number, y: number, seed: number): void {
  const rng = mulberry(seed), end = across / 2;
  let x = -end;
  const book = (most: number): Bound => ({
    thick: 0.022 + rng() ** 1.6 * 0.045, high: most * (0.68 + rng() * 0.32), deep: 0.15 + rng() * 0.04,
    tone: BINDINGS[Math.floor(rng() * BINDINGS.length)], titled: rng() > 0.3,
  });
  for (let k = 0; x < end - 0.3; k++) {
    const one = book(0.29), leans = k % 6 === 4, lean = leans ? 0.2 + rng() * 0.1 : (rng() - 0.5) * 0.012;
    const room = one.thick + (leans ? Math.sin(lean) * one.high : 0) + 0.002, at = b.at(x + (leans ? one.thick / 2 + 0.004 : one.thick / 2), y, 0.095 - one.deep / 2 - rng() * 0.014);
    at.g.rotation.z = -lean;
    boundBook(at, H, one);
    x += room;
  }
  let up = y;
  for (let k = 0; k < 3; k++) {
    const one = { ...book(0.25), deep: 0.17 }, at = b.at(end - 0.135, up + one.thick / 2, 0.0, (rng() - 0.5) * 0.25);
    at.g.rotation.order = 'YXZ';
    at.g.rotation.z = Math.PI / 2;
    at.g.position.x += one.high / 2;
    boundBook(at, H, one);
    up += one.thick;
  }
}

/** A barrow of books to borrow: two shelves of planks between framed ends, a shingled roof on a ridge board, two
 *  spoked wheels, a prop leg, and handles to wheel it in by. */
function barrow(b: Blocks, H: HouseMats): void {
  const { wide, deep } = BARROW, foot = 0.3, top = 1.3, tones = [0x8a6240, 0x7d5836, 0x966d48];
  for (const s of [-1, 1]) {
    const end = b.at(s * (wide / 2 + 0.02), 0, 0, Math.PI / 2);
    for (const e of [-1, 1]) end.box(0.055, top - foot + 0.06, 0.05, e * (deep / 2), foot - 0.06, 0, H.dressed, OAK);
    for (let k = 0; k < 4; k++) end.trim(deep / 4 - 0.008, top - foot - 0.04, 0.02, (k - 1.5) * deep / 4, foot, 0, H.dressed, tones[k % 3]);
    for (const y of [foot + 0.03, top - 0.12]) end.trim(deep + 0.03, 0.06, 0.056, 0, y, 0, H.dressed, DARK);
    spokedWheel(b.at(s * (wide / 2 + 0.115), 0.27, -0.02, Math.PI / 2), H, 0.27);
    rod(b, H, new Vec3(s * wide * 0.42, foot + 0.02, deep / 2 - 0.02), new Vec3(s * wide * 0.44, foot + 0.3, deep / 2 + 0.52), 0.018, OAK);
    b.box(0.05, foot, 0.05, s * wide * 0.36, 0, deep / 2 - 0.03, H.dressed, DARK);
  }
  rod(b, H, new Vec3(-wide / 2 - 0.16, 0.27, -0.02), new Vec3(wide / 2 + 0.16, 0.27, -0.02), 0.02, 0x3a3733);
  for (let k = 0; k < 7; k++) b.box(wide / 7 - 0.006, top - foot, 0.018, (k - 3) * wide / 7, foot, -deep / 2 + 0.01, H.dressed, tones[(k * 2) % 3]);
  for (const [y, seed] of [[foot, 5], [0.79, 6]]) {
    planks(b.at(0, 0, 0), H, wide, deep, 0.028, y, 3);
    b.trim(wide, 0.045, 0.02, 0, y - 0.01, deep / 2 + 0.008, H.dressed, DARK);
    row(b.at(0, 0, 0.03), H, wide - 0.05, y + 0.03, seed);
  }
  // (its roof: boards under three courses of shingles a side, a ridge over them)
  const rng = mulberry(77), pitch = 0.52;
  for (const s of [-1, 1]) {
    const side = b.at(0, top + 0.19, 0, s > 0 ? 0 : Math.PI);
    const slab = side.box(wide + 0.26, 0.03, 0.34, 0, 0, 0, H.dressed, DARK);
    slab.position.set(0, -0.083, 0.145);
    slab.rotation.x = pitch;
    for (let course = 0; course < 3; course++) for (let k = 0; k < 9; k++) {
      const each = (wide + 0.28) / 9, shingle = side.trim(each - 0.008, 0.016, 0.135, 0, 0, 0, H.dressed, ROOF[Math.floor(rng() * ROOF.length)]);
      const down = 0.27 - course * 0.105, shift = course % 2 ? each * 0.25 : -each * 0.25;
      shingle.position.set((k - 4) * each + shift * 0.6, -down * Math.sin(pitch) + 0.036 + rng() * 0.004, down * Math.cos(pitch) + 0.012);
      shingle.rotation.x = pitch - 0.07;
    }
  }
  b.box(wide + 0.3, 0.04, 0.06, 0, top + 0.215, 0, H.dressed, DARK);
}

/** An armillary sphere of aged brass, its rings graven with their degrees round a small painted globe, on a carved
 *  pillar the weather's been at. */
function armillary(b: Blocks, H: HouseMats): void {
  const { r, high } = SPHERE;
  // (the pillar: a square plinth, a fluted shaft between mouldings, an abacus; moss up its foot)
  const worn = (tone: number, low: number): Tone => (x, y, z, into) => {
    const damp = Math.max(0, 0.75 - (y - low) / 0.34 + Math.sin(x * 31 + z * 23) * 0.3 + Math.sin(z * 47 + y * 29) * 0.2);
    return into.set(tone).multiplyScalar(0.9 + 0.1 * Math.sin(x * 17 + y * 41 + z * 29)).lerp(MOSS, Math.min(0.75, damp * 0.8));
  };
  b.box(0.56, 0.1, 0.56, 0, 0, 0, H.dressed, worn(0x9a9182, 0.02));
  b.box(0.46, 0.09, 0.46, 0, 0.1, 0, H.dressed, worn(STONE, -0.05));
  const turned = (points: [number, number][], low: number): void => {
    b.mesh(shapes.lathe(points.map(([x, y]) => new Vec2(x, y)), 24), H.dressed, worn(STONE, low));
  };
  turned([[0.2, 0.19], [0.215, 0.215], [0.2, 0.245], [0.165, 0.26], [0.155, 0.29]], 0.1);
  const shaft = shapes.cylinder(0.118, 0.142, high - 0.47, 40, 4), at = shaft.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const x = at.getX(k), z = at.getZ(k), flute = 1 - 0.075 * Math.max(0, Math.cos(Math.atan2(x, z) * 10));
    at.setXYZ(k, x * flute, at.getY(k), z * flute);
  }
  shaft.computeVertexNormals();
  b.mesh(shaft, H.dressed, worn(STONE, -0.42)).position.y = 0.29 + (high - 0.47) / 2;
  turned([[0.125, high - 0.18], [0.15, high - 0.165], [0.15, high - 0.145], [0.125, high - 0.13], [0.2, high - 0.07], [0.215, high - 0.06], [0.215, high - 0.055]], -1);
  b.box(0.46, 0.055, 0.46, 0, high - 0.055, 0, H.dressed, worn(0xc2b9a7, -1));
  turned([[0.075, high], [0.09, high + 0.012], [0.05, high + 0.04], [0.03, high + 0.06], [0.028, high + 0.09]], -1);

  const ball = b.at(0, high + r + 0.09, 0);
  ball.g.rotation.z = 0.41;
  const brass = (x: number, y: number, z: number, into: Color): Color => into.set(BRASS)
    .lerp(VERDIGRIS, Math.min(0.55, Math.max(0, Math.sin(x * 19 + z * 7) * Math.sin(y * 23 + x * 11) - 0.15)));
  /** a flat ring `size` round, `wide` across its face, its degrees cut in both rims */
  const hoop = (size: number, tilt: [number, number, number], wide: number, marks: number): void => {
    const ring = ball.at(0, 0, 0), thick = 0.007;
    ring.g.rotation.set(...tilt);
    const face = [[size - thick, -wide], [size, -wide], [size, wide], [size - thick, wide], [size - thick, -wide]].map(([a, y]) => new Vec2(a, y));
    ring.mesh(shapes.lathe(face, 48), H.metal, brass).castShadow = marks > 0;
    for (let k = 0; k < marks; k++) {
      const a = k / marks * Math.PI * 2, mark = ring.trim(0.0035, k % 3 ? wide * 0.5 : wide * 1.1, 0.002, 0, 0, 0, H.dressed, 0x3b2a14);
      mark.position.set(Math.sin(a) * (size + 0.0006), k % 3 ? wide * 0.6 : wide * 0.3, Math.cos(a) * (size + 0.0006));
      mark.rotation.y = a;
    }
  };
  hoop(r, [Math.PI / 2, 0, 0], 0.017, 36);
  hoop(r - 0.012, [Math.PI / 2, Math.PI / 2, 0], 0.013, 0);
  hoop(r - 0.002, [0, 0, 0], 0.02, 36);
  hoop(r - 0.024, [0.41, 0, 0], 0.026, 24);
  for (const y of [0.42, -0.42]) {
    const small = ball.mesh(shapes.torus(Math.sqrt(1 - y * y) * (r - 0.014), 0.005, 5, 36).rotateX(Math.PI / 2), H.metal, brass);
    small.position.y = y * (r - 0.014);
    small.castShadow = false;
  }
  rod(ball, H, new Vec3(0, -r - 0.05, 0), new Vec3(0, r + 0.07, 0), 0.006, BRASS);
  ball.mesh(shapes.cone(0.016, 0.06, 8), H.metal, BRASS).position.y = r + 0.09;
  // (the world: its seas and lands, under a brass meridian)
  ball.mesh(shapes.sphere(0.098, 28, 18), H.dressed, (x, y, z, into) => {
    const land = Math.sin(x * 34 + 1) * Math.cos(z * 29) + Math.sin(y * 41 + x * 13) * 0.6;
    return into.set(land > 0.35 ? 0x8a7a42 : Math.abs(y) > 0.088 ? 0xe2dfd2 : 0x2f5f86);
  });
}
const BRASS = 0xc2974a, VERDIGRIS = new Color(0x5f8f78), MOSS = new Color(0x55662c), ROOF = [0x40557e, 0x4a618c, 0x384b70, 0x526a94];

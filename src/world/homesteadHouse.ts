// The Homestead from outside, the hero's own house (from Kenneth: "Homestead could look better, make look better"):
// a fieldstone foot under ochre limewash, framed in pegged oak with curved braces, a roof of split shakes gone mossy
// toward its eaves, a deep gabled porch on oak posts over its door, and window boxes in flower. Behind it stands the
// taller wing its living room and loft are in, built the same: its windows are the room's own (`House.windows`), where
// the room has them. Both keep their cottages' footprints, roofs' slopes, chimneys and door. What stands before it is
// `homesteadYard.ts`.
import { Color, Vec3, type Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { mulberry } from '../util';
import { Blocks, casement, doorLanterns, layTiles, ridgeTiles, shaded, type HouseMats, type Outside, type OutsideMats, type Slope, type Tiling } from './houseKit';
import { gableEnds, outlineOf, tiledRoof } from './houseRoof';
import { layBlock, type Opening } from './stonework';
import { COTTAGE } from './villagePlan';

const CREAM = 0xcfae79, BOARD = 0x634328, UNDER = 0x38291f;
const FIELD = [0x8f8778, 0xa1937c, 0x7f7b72, 0xac9c84, 0x94826a, 0x88857d];
const SHINGLES = [0x926943, 0x76563f, 0x9e7958, 0x745638, 0x937152, 0x796046], MOSS = new Color(0x5d6b2c);
const TILING: Tiling = { wide: 0.21, course: 0.31, thick: 0.036, tones: SHINGLES };
/** the fieldstone's courses over the ground, its top's height (m) */
const FOOT = [0.31, 0.19, 0.25, 0.19], FOOT_TOP = 0.94;
/** the porch: half between its posts, how far out they stand from the wall, its beam's height, its roof's half span,
 *  rise and overhang past the posts (m) */
export const PORCH = { half: 1.22, out: 1.3, beam: 2.62, span: 1.55, rise: 1.26, over: 0.24 };
/** an oak frame's timber: how far it stands out of the plaster, and a peg's radius; and the wing's back's posts (its
 *  wall's x), between its windows (`HOUSES.home.windows`) */
const WING_POSTS = [-0.72, 1.9], PROUD = 0.055, PEG = 0.016;

/** How mossy a shingle at `at` is, 0 to 1: in clouds, thickest toward the eaves at `low`. */
function mossy(at: Vec3, low: number, deep: number): number {
  const cloud = Math.sin(at.x * 1.9 + at.z * 0.7) + Math.sin(at.x * 4.3 - at.y * 2.1 + 1.7) * 0.6 + Math.sin(at.z * 5.1 + at.x * 0.9) * 0.4;
  return Math.min(0.85, Math.max(0, cloud * 0.55 - 0.1 - Math.max(0, at.y - low) / deep * 0.9));
}

/** The roof's look over plate `h`, rising `rise`. */
const roofLook = (h: number, rise: number, seed: number, keep?: (at: Vec3) => boolean): Parameters<typeof tiledRoof>[4] => ({
  tiling: { ...TILING, weather: (at, tone) => tone.lerp(MOSS, mossy(at, h, rise)) }, board: BOARD, under: UNDER, seed, keep,
});

/** A face `half` wide either way, framed from `low` to its plate `h` up: posts at its ends and at `posts`, a rail at
 *  each of `rails`, and a curved brace in each corner; every joint pegged. */
function framed(wall: Blocks, H: HouseMats, half: number, low: number, h: number, posts: readonly number[], rails: readonly number[]): void {
  const ends = [-half + 0.09, half - 0.09], levels = [low, ...rails, h - 0.17];
  for (const x of [...ends, ...posts]) {
    wall.trim(ends.includes(x) ? 0.2 : 0.15, h - low, PROUD * 2, x, low, 0, H.oak);
    for (const y of levels) for (const s of [-1, 1]) {
      const peg = wall.mesh(shapes.cylinder(PEG, PEG, 0.02, 6).rotateX(Math.PI / 2), H.render, 0x3c2716);
      peg.position.set(x + s * 0.035, y + 0.075 + s * 0.02, PROUD + 0.018);
      peg.castShadow = false;
    }
  }
  for (const y of levels) wall.trim(half * 2 - 0.02, 0.15, PROUD * 2 + 0.02, 0, y, 0, H.oak);
  for (const s of [-1, 1]) brace(wall, H, new Vec3(s * (half - 0.16), h - 0.95, 0), new Vec3(s * (half - 0.86), h - 0.14, 0), s);
}

/** A brace grown to its curve between two timbers, its belly toward the corner. */
function brace(wall: Blocks, H: HouseMats, from: Vec3, to: Vec3, side: number, deep = PROUD * 2 - 0.012): void {
  const steps = 6, thick = 0.065, inner: [number, number][] = [], outer: [number, number][] = [];
  const way = to.clone().sub(from), long = way.length();
  way.multiplyScalar(1 / long);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, bow = Math.sin(t * Math.PI) * long * 0.11 * side;
    const x = from.x + way.x * long * t + Math.abs(way.y) * bow, y = from.y + way.y * long * t + Math.abs(way.x) * bow * side;
    inner.push([x - way.y * thick, y + way.x * thick]);
    outer.push([x + way.y * thick, y - way.x * thick]);
  }
  const ring = [...outer, ...inner.reverse()], area = ring.reduce((sum, [x, y], k) => {
    const [nx, ny] = ring[(k + 1) % ring.length];
    return sum + x * ny - nx * y;
  }, 0);
  if (area < 0) ring.reverse();
  const mesh = wall.mesh(shapes.extrude(outlineOf([...ring, ring[0]]), { depth: deep, bevelEnabled: false }), H.render, 0x634327);
  mesh.position.z = from.z - deep / 2;
  mesh.castShadow = false;
}

/** The fieldstone foot round a house, open where `front` says; its core returned. */
function foot(b: Blocks, H: HouseMats, seed: number, front?: Opening[]): Mesh {
  const { w, d } = COTTAGE;
  const core = layBlock(b, {
    w: w + 0.2, d: d + 0.2, x: 0, y: 0, z: 0, courses: FOOT, least: 0.24, most: 0.7, sides: ['front', 'back', 'left', 'right'],
    quoins: 1.1, splash: 0.58, tones: FIELD, openings: front && { front },
  }, H.fieldstone, seed);
  const half = w / 2 + 0.08, open = front ? 0.66 : 0;
  for (const s of open ? [-1, 1] : [0]) {
    const wide = open ? half - open : half * 2;
    b.trim(wide, 0.045, 0.14, open ? s * (open + wide / 2) : 0, FOOT_TOP - 0.01, d / 2 + 0.05, H.fieldstone, 0xb0a48d);
  }
  b.trim(half * 2, 0.045, 0.14, 0, FOOT_TOP - 0.01, -d / 2 - 0.05, H.fieldstone, 0xb0a48d);
  for (const s of [-1, 1]) b.trim(0.14, 0.045, d + 0.1, s * (w / 2 + 0.05), FOOT_TOP - 0.012, 0, H.fieldstone, 0xb0a48d);
  return core;
}

/** The house's front part, the Hall of Records', built into `g`; its door and its chimney are its caller's. */
export function homesteadHouse(g: Node, M: OutsideMats, h: number, rise: number): Outside {
  const b = new Blocks(g), H = M.house, { w, d, eave } = COTTAGE, atWall = rise * eave / (d / 2 + eave);
  const base = foot(b, H, 611, [{ x0: w / 2 + 0.1 - 0.62, x1: w / 2 + 0.1 + 0.62, y0: 0.5, y1: FOOT_TOP }]);
  const body = b.box(w, h - 0.5 + atWall, d, 0, 0.5, 0, H.render, shaded(CREAM, -1.1, 0.35, 0.34), 1.55);
  const face = b.at(0, 0, d / 2), back = b.at(0, 0, -d / 2, Math.PI);
  framed(face, H, w / 2, FOOT_TOP + 0.02, h, [-0.84, 0.84], []);
  framed(back, H, w / 2, FOOT_TOP + 0.02, h, [-1, 1], []);
  for (const s of [-1, 1]) {
    const window = face.at(s * 1.98, 1.34, 0.01);
    casement(window, H, { x: 0, y: 0, lights: 2, wide: 0.38, high: 0.85, flowers: 41 + s });
    shutters(window, H, 0.505, 0.85);
    // The stone door jambs carry a single lintel under the porch.
    for (let row = 0; row < 5; row++) {
      face.trim(row % 2 ? 0.17 : 0.21, 0.307, 0.21, s * 0.687, 0.935 + row * 0.318, 0.045,
        H.fieldstone, FIELD[(row + s + 2) % FIELD.length], 1.12);
    }
    const end = b.at(s * w / 2, 0, 0, s * Math.PI / 2);
    framed(end, H, d / 2, FOOT_TOP + 0.02, h, [0], []);
  }
  face.trim(1.69, 0.165, 0.23, 0, 2.527, 0.051, H.fieldstone, 0xad9c7b, 1.1);
  doorLanterns(b, M, d / 2);
  const roof = [...tiledRoof(b, H, h, rise, roofLook(h, rise, 631)), ...porch(b, H)];
  gableEnds(b, H, h, rise, CREAM, (end) => gableFrame(end, H, h, rise));
  return { walls: [base, body], roof, sign: { y: PORCH.beam + 0.1, out: PORCH.out + 0.12 }, steps: FIELD };
}

/** A gable end's oak: a king post, a collar and two curved struts under the slopes. */
function gableFrame(end: Blocks, H: HouseMats, h: number, rise: number): void {
  end.trim(0.15, rise - 0.28, 0.07, 0, h, 0.02, H.gable, BOARD);
  end.trim(COTTAGE.d * 0.5, 0.13, 0.085, 0, h + rise * 0.4, 0.02, H.gable, BOARD);
  for (const s of [-1, 1]) brace(end, { ...H, render: H.gable }, new Vec3(s * 0.08, h + 0.12, 0.02), new Vec3(s * 1.02, h + rise * 0.4 + 0.03, 0.02), -s, 0.06);
}

/** The porch over the door: a gabled roof on two oak posts, each on a stone, braced to its beam; its slabs returned.
 *  Its posts are the yard's to stand (`homesteadYard.ts`), so bodies walk round them. */
function porch(b: Blocks, H: HouseMats): Mesh[] {
  const P = PORCH, wall = COTTAGE.d / 2, end = wall + P.out + P.over, slope = Math.hypot(P.span, P.rise), pitch = Math.atan2(P.rise, P.span);
  const base = P.beam + 0.12, long = end - wall + 0.42, slabs: Mesh[] = [];
  for (const s of [-1, 1]) b.box(0.15, 0.17, P.out + 0.16, s * P.half, P.beam, wall + P.out / 2, H.oak);
  b.box(P.half * 2 + 0.44, 0.19, 0.17, 0, P.beam - 0.005, wall + P.out, H.oak);
  for (const s of [-1, 1]) {
    const slab = b.box(slope, 0.08, long, 0, 0, 0, H.tiles, UNDER);
    slab.position.set(s * P.span / 2, base + P.rise / 2 - (s > 0 ? 0.002 : 0), end - long / 2);
    slab.rotation.z = -s * pitch;
    slabs.push(slab);
    const tiles: Slope = {
      corner: new Vec3(s * P.span, base, s > 0 ? end : end - long).add(new Vec3(s * Math.sin(pitch), Math.cos(pitch), 0).multiplyScalar(0.04)),
      along: new Vec3(0, 0, -s), up: new Vec3(-s * Math.cos(pitch), Math.sin(pitch), 0), long, deep: slope,
    };
    const look = roofLook(base, P.rise, 0).tiling;
    b.mesh(layTiles(tiles, { ...look, wide: 0.22, course: 0.21 }, 651 + s), H.tiles).castShadow = false;
    const barge = b.trim(slope + 0.08, 0.17, 0.05, 0, 0, 0, H.tiles, BOARD);
    barge.position.set(s * P.span / 2, base + P.rise / 2 - 0.02, end + 0.015 + s * 0.002);
    barge.rotation.z = -s * pitch;
  }
  ridgeTiles(b, new Vec3(0, base + P.rise + 0.05, end - long), new Vec3(0, base + P.rise + 0.05, end + 0.02), H.tiles, SHINGLES, 661);
  // Limewash behind the truss. Its centre post carries a carved sun above the name.
  const half = P.half + 0.16, low = P.rise * (1 - half / P.span), tri = outlineOf([[-half, 0], [half, 0], [half, low], [0, P.rise - 0.06], [-half, low], [-half, 0]]);
  const front = b.at(0, base + 0.05, wall + P.out);
  const infill = front.mesh(shapes.extrude(tri, { depth: 0.05, bevelEnabled: false }), H.gable, CREAM);
  infill.position.z = -0.03;
  infill.castShadow = false;
  front.trim(0.15, P.rise - 0.09, 0.11, 0, 0, 0.036, H.gable, BOARD);
  for (const s of [-1, 1]) {
    const strut = front.trim(1.02, 0.118, 0.085, 0, 0, 0.035, H.gable, BOARD);
    strut.position.set(s * 0.47, 0.39, 0.035);
    strut.rotation.z = -s * 0.68;
    front.trim(0.11, 0.51, 0.08, s * 0.74, 0, 0.019, H.gable, BOARD);
  }
  const sun = front.at(0, 0.675, 0.107);
  for (const [r, z, tone] of [[0.26, 0, BOARD], [0.222, 0.018, 0xba8747], [0.197, 0.027, UNDER], [0.071, 0.05, 0xd49b50]]) {
    const disc = sun.mesh(shapes.cylinder(r, r, 0.036, 20).rotateX(Math.PI / 2), H.gable, tone);
    disc.position.z = z;
    disc.castShadow = false;
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const ray = sun.trim(0.038, 0.125, 0.037, 0, 0, 0, H.gable, 0xcb944e);
    ray.position.set(0.116 * Math.sin(a), 0.116 * Math.cos(a), 0.046);
    ray.rotation.z = -a;
  }
  return slabs;
}

/** A pair of boarded oak shutters hung on the outer jambs. The sloping brace bears on the bottom hinge. */
function shutters(window: Blocks, H: HouseMats, edge: number, high: number): void {
  for (const s of [-1, 1]) {
    const leaf = window.at(s * edge, 0, 0.064, -s * 0.32);
    for (let k = 0; k < 3; k++) {
      leaf.trim(0.129, high + 0.012 - k * 0.006, 0.042, s * (0.071 + k * 0.134), -0.006, 0, H.oak, undefined, 1.45);
    }
    for (const y of [0.08, high - 0.16]) {
      leaf.trim(0.411, 0.08, 0.034, s * 0.205, y, 0.035, H.oak, undefined, 1.4);
      leaf.trim(0.29, 0.03, 0.018, s * 0.128, y + 0.023, 0.06, H.render, 0x322a24);
      for (const x of [0.055, 0.24]) {
        const pin = leaf.mesh(shapes.cylinder(0.012, 0.015, 0.018, 6).rotateX(Math.PI / 2), H.render, 0xa07d4a);
        pin.position.set(s * x, y + 0.04, 0.07);
        pin.castShadow = false;
      }
    }
    const brace = leaf.trim(0.072, Math.hypot(0.31, high - 0.32), 0.028, 0, 0, 0, H.oak, undefined, 1.3);
    brace.position.set(s * 0.205, high / 2, 0.034);
    brace.rotation.z = -s * Math.atan2(0.31, high - 0.32);
  }
}

/** The wing behind it, a storey and a half: its living room's windows and its loft's where the room has them. */
export function homesteadWing(g: Node, M: OutsideMats, h: number, rise: number): Outside {
  const b = new Blocks(g), H = M.house, { w, d, eave } = COTTAGE, atWall = rise * eave / (d / 2 + eave), floor = COTTAGE.h - 0.12;
  const base = foot(b, H, 671), body = b.box(w, h - 0.5 + atWall, d, 0, 0.5, 0, H.render, shaded(CREAM, -1.6, 0.3, 0.34), 1.55);
  const room = HOUSES.home, panes = room.windows ?? [], back = b.at(0, 0, -d / 2, Math.PI);
  // (its posts between its windows, clear of their shutters and of the loft's window over them: set by the wall's thirds,
  // each ran through a window, from Kenneth's play)
  framed(back, H, w / 2, FOOT_TOP + 0.02, h, WING_POSTS, [floor]);
  for (const s of [-1, 1]) framed(b.at(s * w / 2, 0, 0, s * Math.PI / 2), H, d / 2, FOOT_TOP + 0.02, h, [0], [floor]);
  for (const pane of panes) {
    const low = pane.high <= COTTAGE.h - 0.5;
    if (pane.side === 'back') {
      // (flowers under the low ones alone: the loft's would hang over the floor's rail)
      // (the room's x to the wall's; the wall's own frame looks out of the back, so its x runs the other way)
      casement(back.at(0, 0, 0.01), H, { x: -pane.x * (w / 2) / room.half[0], y: low ? 1.32 : floor + 0.27, lights: 2, wide: 0.38, high: low ? 0.74 : 0.6, flowers: low ? 47 + Math.round(pane.x) : undefined });
      if (low) shutters(back.at(-pane.x * (w / 2) / room.half[0], 1.32, 0.01), H, 0.505, 0.74);
      continue;
    }
    const s = pane.side === 'east' ? 1 : -1;
    casement(b.at(s * w / 2, 0, 0, s * Math.PI / 2).at(0, 0, 0.01), H, { x: s * d / 4, y: floor + 0.27, lights: 2, wide: 0.4, high: 0.66 });
  }
  const roof = tiledRoof(b, H, h, rise, roofLook(h, rise, 681));
  gableEnds(b, H, h, rise, CREAM, (end) => gableFrame(end, H, h, rise));
  return { walls: [base, body], roof, steps: FIELD };
}

/** The porch's posts and the stones they stand on, in the cottage's frame at (0, 0): one either side. */
export function porchPost(b: Blocks, H: HouseMats, side: number): void {
  const rng = mulberry(691 + side), P = PORCH;
  // A worn fieldstone plinth, a narrower cap and a riveted iron shoe on the oak.
  for (const [w, y, high] of [[0.41, -0.02, 0.145], [0.338, 0.122, 0.121]]) {
    const block = b.trim(w, high, w * 0.92, 0, y, 0, H.fieldstone, FIELD[Math.floor(rng() * FIELD.length)]);
    block.rotation.y = (rng() - 0.5) * 0.24;
  }
  b.trim(0.222, 0.045, 0.22, 0, 0.234, 0, H.metal, 0x413326);
  for (const face of [-1, 1])
    b.mesh(shapes.sphere(0.018, 8, 5), H.metal, 0xa27d48).position.set(0, 0.304, 0.104 * face);
  b.box(0.195, P.beam - 0.24, 0.19, 0, 0.24, 0, H.oak, undefined, 1.32);
  for (const y of [0.27, P.beam - 0.26]) {
    b.trim(0.207, 0.066, 0.204, 0, y, 0, H.render, 0x372f29);
  }
  b.trim(0.23, 0.1, 0.23, 0, P.beam - 0.11, 0, H.oak);
  brace(b, H, new Vec3(-side * 0.06, P.beam - 0.62, 0), new Vec3(-side * 0.6, P.beam + 0.02, 0), side, 0.09);
}

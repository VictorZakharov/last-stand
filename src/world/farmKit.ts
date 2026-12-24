// What the village's farmyard things are made of, in the houses' one grain (`houseKit.ts`): walls of boards each cut and
// weathered on its own, slatted crates, hay that's made of straws, sacks that sag, washing hung in folds, and the
// little boarded house the hens and the dog each have (from Kenneth, of plain boxes: "All models, all props,
// everything").
import { Attribute, Color, Geometry, Outline, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import { rod } from './cartKit';
import { straws } from './flowers';
import { layTiles, type Blocks, type HouseMats } from './houseKit';

type Rng = () => number;
const NAIL = 0x2f2a26, DARK = 0x4c3826, OAK = 0x7a5a3c, SHAKES = [0x7c6a55, 0x6a5946, 0x8a785f, 0x5e5142];
export const BOARDS = [0x94724c, 0x86663f, 0xa07d55, 0x7c5d3b], STRAW = [0xd8b86a, 0xc9a557, 0xe3ca85, 0xb08d44];
const SACKING = 0xb09a72;

/** A wall of `count` boards standing on `y`, `w` across, its face at `z` out along +z: each as high as `high` says at its
 *  edges (x from the wall's middle), its foot worn and its nails showing. */
export function boarded(b: Blocks, H: HouseMats, w: number, y: number, z: number, count: number, high: (x: number) => number, rng: Rng, tones = BOARDS): void {
  const each = w / count, thick = 0.028;
  for (let k = 0; k < count; k++) {
    const x0 = -w / 2 + k * each + 0.004, x1 = x0 + each - 0.008, drop = rng() * 0.014, tone = new Color(tones[Math.floor(rng() * tones.length)]).multiplyScalar(0.88 + rng() * 0.22);
    const board = new Outline([[x0, -drop], [x1, -drop], [x1, high(x1)], [x0, high(x0)]].map(([a, up]) => new Vec2(a, up)));
    const mesh = b.mesh(shapes.extrude(board, { depth: thick, bevelEnabled: false }), H.dressed, (x, up, _z, into) => into.copy(tone)
      .multiplyScalar((0.55 + 0.45 * Math.min(1, (up + 0.05) / 0.22)) * (0.93 + 0.08 * Math.sin(x * 170 + up * 3 + k))));
    mesh.position.set(0, y, z - thick - rng() * 0.006);
    for (const up of [0.07, high((x0 + x1) / 2) - 0.07]) b.trim(0.011, 0.011, 0.006, (x0 + x1) / 2 + (rng() - 0.5) * 0.02, y + up, z, H.dressed, NAIL);
  }
}

/** A crate `w` wide of slats nailed to corner posts, gaps between them, dark within. */
export function slatted(b: Blocks, H: HouseMats, w: number, seed: number, tones = BOARDS): void {
  const rng = mulberry(seed), high = w * 0.92, rows = 4, each = high / rows, half = w / 2;
  b.box(w - 0.07, high - 0.03, w - 0.07, 0, 0.005, 0, H.dressed, 0x2c2017);
  const shade = (k: number): ((x: number, y: number, z: number, into: Color) => Color) => {
    const tone = new Color(tones[Math.floor(rng() * tones.length)]).multiplyScalar(0.9 + rng() * 0.2);
    return (x, y, z, into) => into.copy(tone).multiplyScalar(0.93 + 0.08 * Math.sin((x + z) * 4 + y * 210 + k));
  };
  for (let side = 0; side < 4; side++) {
    const face = b.at(0, 0, 0, side * Math.PI / 2);
    for (let k = 0; k < rows; k++) {
      const slat = face.box(w - 0.004, each - 0.022, 0.018, 0, k * each + 0.008, half - 0.022, H.dressed, shade(k));
      slat.rotation.z = (rng() - 0.5) * 0.012;
      for (const s of [-1, 1]) face.trim(0.012, 0.012, 0.006, s * (half - 0.045), k * each + each / 2, half + 0.012, H.dressed, NAIL);
    }
    for (const s of [-1, 1]) face.box(0.075, high + 0.012, 0.02, s * (half - 0.036), 0, half - 0.002, H.dressed, shade(9));
  }
  const boards = 5, wide = w / boards;
  for (let k = 0; k < boards; k++) b.box(wide - 0.012, 0.018, w, (k + 0.5) * wide - half, high - 0.012, 0, H.dressed, shade(k * 3));
  for (const s of [-1, 1]) b.trim(w, 0.02, 0.07, 0, high + 0.006, s * (half - 0.09), H.dressed, shade(4));
}

/** A heap of hay `w` by `d`, `h` tall: a tumbled mound, its straws lying down its sides and standing out of its top. */
export function hayHeap(b: Blocks, H: HouseMats, w: number, h: number, d: number, seed: number, count = 340): void {
  const rng = mulberry(seed), g = shapes.sphere(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), at = g.attributes.position;
  const lump = (x: number, y: number, z: number): number => 1 + 0.06 * Math.sin(x * 6 + seed) * Math.cos(z * 5 + 1) + 0.045 * Math.sin(y * 9 + x * 4) + 0.03 * Math.sin(z * 13 + y * 5);
  const on = (x: number, y: number, z: number): Vec3 => { const r = lump(x, y, z); return new Vec3(x * w / 2 * r, Math.max(0, y) ** 0.8 * h * r, z * d / 2 * r); };
  for (let k = 0; k < at.count; k++) {
    const p = on(at.getX(k), at.getY(k), at.getZ(k));
    at.setXYZ(k, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const tone = new Color(STRAW[1]);
  b.mesh(g, H.dressed, (x, y, z, into) => into.copy(tone).multiplyScalar((0.72 + 0.4 * y / h) * (0.9 + 0.14 * Math.sin(x * 23 + y * 31) * Math.sin(z * 27 + y * 11))));
  const loose = straws(count, 0.24, STRAW, () => {
    const y = rng(), a = rng() * Math.PI * 2, flat = Math.sqrt(1 - y * y), out = new Vec3(Math.sin(a) * flat, y, Math.cos(a) * flat);
    const way = new Vec3(-out.z + rng() - 0.5, (rng() - 0.75) * 1.1, out.x + rng() - 0.5).multiplyScalar(rng() < 0.5 ? 1 : -1).addScaledVector(out, 0.45 + rng() * 0.4);
    return { root: on(out.x, out.y, out.z), way };
  }, rng);
  b.mesh(loose, H.dressed);
}

/** A bale of hay, `w` by `h` by `d`, swelling between its two cords, cut straw all over it. */
export function hayBale(b: Blocks, H: HouseMats, w: number, h: number, d: number, seed: number): void {
  const rng = mulberry(seed), g = shapes.box(w, h, d, 18, 5, 5), at = g.attributes.position, cord = w * 0.25;
  const swell = (x: number, y: number, z: number): Vec3 => {
    const tied = Math.min(1, Math.min(Math.abs(x - cord), Math.abs(x + cord)) / 0.13), k = 0.93 + 0.07 * Math.sqrt(tied);
    const ends = 1 - 0.05 * Math.max(0, Math.abs(x) / (w / 2) - 0.85) / 0.15, rough = 1 + 0.018 * Math.sin(x * 31 + y * 17) * Math.sin(z * 29 + seed);
    return new Vec3(x * (1 + 0.02 * Math.sin(y * 13 + z * 11)), y * k * ends * rough, z * k * ends * rough);
  };
  for (let k = 0; k < at.count; k++) {
    const p = swell(at.getX(k), at.getY(k), at.getZ(k));
    at.setXYZ(k, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const tone = new Color(STRAW[1]), bale = b.at(0, h / 2, 0);
  bale.mesh(g, H.dressed, (x, y, z, into) => into.copy(tone).multiplyScalar(0.72 + 0.15 * (y / h + 0.5) + 0.12 * Math.sin(x * 47 + z * 9) * Math.sin(y * 71 + z * 53)));
  const cut = straws(170, 0.085, STRAW, () => {
    const face = Math.floor(rng() * 5), u = rng() * 2 - 1, v = rng() * 2 - 1;
    const [x, y, z, nx, ny, nz] = [[u, 1, v, 0, 1, 0], [u, v, 1, 0, 0, 1], [u, v, -1, 0, 0, -1], [1, u, v, 1, 0, 0], [-1, u, v, -1, 0, 0]][face];
    const way = new Vec3(rng() - 0.5, rng() - 0.6, rng() - 0.5).addScaledVector(new Vec3(nx, ny, nz), 0.28);
    return { root: swell(x * w / 2, y * h / 2, z * d / 2), way };
  }, rng);
  bale.mesh(cut, H.dressed).castShadow = false;
  for (const s of [-1, 1]) {
    const loop = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => new Vec3(s * cord, y * h * 0.468, z * d * 0.468));
    loop.forEach((from, k) => rod(bale, H, from, loop[(k + 1) % 4], 0.009, 0x6f5a35, false));
  }
}

/** A sack stood on its base, tied at its neck, `high` tall: it sags over its foot in folds that gather to the cord. */
export function sagging(b: Blocks, H: HouseMats, high: number, seed = 1): void {
  const r = high * 0.34, shape: [number, number][] = [[0.02, 0], [0.82, 0.008], [1.06, 0.07], [1.13, 0.2], [1.05, 0.4], [0.86, 0.6], [0.56, 0.75], [0.27, 0.83], [0.25, 0.85], [0.36, 0.91], [0.5, 0.985], [0.4, 0.975], [0.2, 0.88]];
  const g = shapes.lathe(shape.map(([x, y]) => new Vec2(x * r, y * high)), 28), at = g.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const x = at.getX(k), y = at.getY(k), z = at.getZ(k), a = Math.atan2(x, z), up = y / high;
    const folds = Math.sin(a * 9 + seed) * 0.13 * Math.max(0, (up - 0.45) / 0.5), sags = 0.05 * Math.sin(a * 2 + seed * 2) + 0.025 * Math.sin(a * 5 + up * 7);
    const wide = 1 + folds + sags * (1 - up);
    at.setXYZ(k, x * wide, y * (1 + 0.02 * Math.sin(a * 3 + seed) * up), z * wide);
  }
  g.computeVertexNormals();
  const tone = new Color(SACKING);
  b.mesh(g, H.dressed, (x, y, z, into) => {
    const a = Math.atan2(x, z), up = y / high, weave = 0.95 + 0.06 * Math.sin(y * 420) * Math.sin(a * 60);
    return into.copy(tone).multiplyScalar(weave * (0.55 + 0.45 * Math.min(1, up / 0.3)) * (1 + 0.16 * Math.sin(a * 9 + seed) * Math.max(0, up - 0.45)));
  });
  for (const y of [0.832, 0.852]) {
    const tie = b.mesh(shapes.torus(r * 0.29, 0.009, 5, 14).rotateX(Math.PI / 2), H.dressed, 0x6b5636);
    tie.position.y = high * y;
    tie.castShadow = false;
  }
  rod(b, H, new Vec3(0, high * 0.84, r * 0.28), new Vec3(0.03, high * 0.68, r * 0.74), 0.006, 0x6b5636, false);
}

/** A cloth hung by its top edge along `line` (x to its height), pegged: `outline` gives how far out each side it reaches
 *  down its drop (0 to 1), as a share of `w`; it hangs in folds and blows a little out along +z. */
export function hung(b: Blocks, H: HouseMats, line: (x: number) => number, middle: number, w: number, drop: number, tone: number, seed: number,
  outline: (down: number) => number = () => 1, stripe = 0): void {
  const cols = 20, rows = 10, at: number[] = [], uv: number[] = [], fold = (i: number, down: number): number => Math.sin(i * 1.35 + seed) * (0.012 + 0.045 * down) + Math.sin(i * 0.55 + seed * 2) * 0.03 * down;
  const p = (i: number, j: number): Vec3 => {
    const down = j / rows, across = (i / cols - 0.5) * w * outline(down), top = line(middle + across) - 0.012 * Math.sin(i / cols * Math.PI * 3) ** 2;
    return new Vec3(middle + across, top - down * drop - 0.012 * down * Math.sin(i * 0.8 + seed), fold(i, down) + 0.09 * down * down);
  };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const quad = [p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i, j), p(i + 1, j + 1), p(i + 1, j)];
    for (const [corners, out] of [[quad, 0.004], [[...quad].reverse(), -0.004]] as const) for (const c of corners) {
      at.push(c.x, c.y, c.z + out);
      uv.push(c.x, c.y);
    }
  }
  const cloth = new Geometry(), dyed = new Color(tone), top = line(middle);
  cloth.setAttribute('position', new Attribute(new Float32Array(at), 3));
  cloth.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  cloth.computeVertexNormals();
  b.mesh(cloth, H.dressed, (_x, y, z, into) => {
    const down = (top - y) / drop, hem = down > 0.93 || down < 0.05 ? 0.86 : 1, band = stripe && Math.abs(down - 0.8) < 0.045 ? 1 : 0;
    into.copy(dyed);
    if (band) into.set(stripe);
    return into.multiplyScalar(hem * (0.93 + z * 1.1));
  });
  for (const s of [-1, 1]) {
    const x = middle + s * w * outline(0) * 0.44;
    for (const z of [-0.012, 0.012]) b.trim(0.014, 0.075, 0.01, x, line(x) - 0.045, z, H.dressed, 0xc09a68);
  }
}

/** What a little house is: its size, how far up it stands, its door's (its middle, how wide, how high) and its trim. */
export interface Hutch { w: number; h: number; d: number; up: number; door: { x: number; w: number; h: number }; trim: number }

/** A little house of boards with a shingled gable roof and a round-headed way in, its face +z. */
export function hutch(b: Blocks, H: HouseMats, { w, h, d, up, door, trim }: Hutch, seed: number): void {
  const rng = mulberry(seed), rise = w * 0.42, over = 0.13, gable = (x: number): number => h + rise * (1 - Math.abs(x) / (w / 2)) - 0.03;
  b.box(w - 0.08, h, d - 0.08, 0, up, 0, H.dressed, 0x33261a);
  for (const s of [1, -1]) boarded(b.at(0, 0, 0, s > 0 ? 0 : Math.PI), H, w, up, d / 2, Math.round(w / 0.13), gable, rng);
  for (const s of [1, -1]) boarded(b.at(0, 0, 0, s * Math.PI / 2), H, d, up, w / 2, Math.round(d / 0.13), () => h, rng);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.06, h + 0.02, 0.06, x * (w / 2 - 0.012), up - 0.02, z * (d / 2 - 0.012), H.dressed, trim);
  b.box(w + 0.05, 0.05, d + 0.05, 0, up - 0.045, 0, H.dressed, DARK);
  // (its roof: a board under each slope, shakes laid on it, a ridge and barge boards)
  const wide = w / 2 + over, slope = Math.hypot(wide, rise * wide / (w / 2)), fall = Math.atan2(rise, w / 2), long = d + 0.26, top = up + h + rise + 0.02;
  for (const s of [-1, 1]) {
    const up1 = new Vec3(-s * Math.cos(fall), Math.sin(fall), 0), eave = new Vec3(s * wide, top - Math.sin(fall) * slope, 0);
    const deck = b.box(slope, 0.022, long - 0.02, 0, 0, 0, H.dressed, DARK);
    deck.position.set(s * wide / 2, top - Math.sin(fall) * slope / 2 - 0.012, 0);
    deck.rotation.z = -s * fall;
    const along = new Vec3(0, 0, -s), corner = eave.clone().addScaledVector(along, -long / 2);
    const shakes = layTiles({ corner, along, up: up1, long, deep: slope }, { wide: 0.1, course: 0.115, thick: 0.014, tones: SHAKES,
      weather: (at, tone) => { if (Math.sin(at.x * 9 + 1) * Math.sin(at.z * 7 + seed) > 0.45) tone.lerp(new Color(0x5d7034), 0.55); } }, seed + s);
    b.mesh(shakes, H.dressed);
    for (const z of [-1, 1]) {
      const barge = b.box(slope + 0.02, 0.07, 0.025, 0, 0, 0, H.dressed, trim);
      barge.position.set(s * wide / 2, top - Math.sin(fall) * slope / 2 - 0.03, z * (long / 2 - 0.005));
      barge.rotation.z = -s * fall;
    }
  }
  b.box(0.075, 0.035, long + 0.02, 0, top - 0.002, 0, H.dressed, OAK);
  // (the way in: a dark arch in a raised frame, straw spilling over its sill)
  const arch = (grow: number): Outline => {
    const half = door.w / 2 + grow, tall = door.h - door.w / 2, at = [new Vec2(-half, 0), new Vec2(half, 0)];
    for (let k = 0; k <= 10; k++) at.push(new Vec2(Math.cos(k / 10 * Math.PI) * half, tall + Math.sin(k / 10 * Math.PI) * half));
    return new Outline(at);
  };
  const frame = b.mesh(shapes.extrude(arch(0.045), { depth: 0.02, bevelEnabled: false }), H.dressed, trim);
  frame.position.set(door.x, up + 0.03, d / 2 - 0.004);
  const within = b.mesh(shapes.extrude(arch(0), { depth: 0.004, bevelEnabled: false }), H.dressed, 0x140f0b);
  within.position.set(door.x, up + 0.04, d / 2 + 0.015);
  within.castShadow = false;
  const spilt = straws(34, 0.13, STRAW, () => ({ root: new Vec3(door.x + (rng() - 0.5) * door.w * 0.9, up + 0.045, d / 2 + 0.01), way: new Vec3(rng() - 0.5, 0.25 - rng() * 0.5, 0.35 + rng() * 0.4) }), rng);
  b.mesh(spilt, H.dressed).castShadow = false;
}

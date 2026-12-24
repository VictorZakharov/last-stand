// The kitchen garden's potting shed (its plan `SHED`, data/garden.ts; stood by world/places/garden.ts): oak posts on a
// rubble foot, woven hazel between them, open over the benches for the light, and a roof of split shakes. It was a
// greenhouse of white bars and glass (from Kenneth: "Greenhouse might be too modern for the time").
import { type Material, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SHED } from '../data/garden';
import { mulberry } from '../util';
import { leaf, LEAVES } from './cropKit';
import { BOARDS, boarded } from './farmKit';
import { type Blocks, hungLantern, layTiles, ridgeTiles, shaded, type HouseMats } from './houseKit';
import { bar } from './places/oddments';
import { tub } from './yardKit';

const OAK = 0x7a5a3c, DARK = 0x54402c, BOARD = 0x94724c, IRON = 0x3a3733, POT = 0xb5653f, SOIL = 0x3d2b1e;
const SHAKES = [0x7c6a55, 0x6a5946, 0x8a785f, 0x5e5142], HAZEL = [0x8a6c48, 0x77593a, 0x9a7c54, 0x6b5136];
const RUBBLE = [0x8d8576, 0x9a9282, 0x7f786a, 0x8a7c68], GREENS = [0x5e9440, 0x4c7f38, 0x74a84e];
const DRIED = [0x7d8a4c, 0x8f8650, 0x6c7f4a, 0x9a86a8];
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
type Rng = () => number;

/** A panel woven of hazel, `x0` to `x1` along its frame and from `y0` up to `y1`: stakes, and a withy a row going
 *  before one and behind the next, the next row the other way about. */
function wattle(b: Blocks, H: HouseMats, x0: number, x1: number, y0: number, y1: number, rng: Rng): void {
  const long = x1 - x0, gaps = Math.max(2, Math.round(long / 0.3)), each = 0.047, rows = Math.floor((y1 - y0) / each);
  for (let k = 0; k <= gaps; k++) {
    const x = x0 + (k / gaps) * long;
    bar(b, H, v(x, y0 - 0.05, 0), v(x + (rng() - 0.5) * 0.02, y1 + 0.05 + rng() * 0.05, 0), 0.017, DARK);
  }
  for (let row = 0; row < rows; row++) {
    const r = 0.021 + rng() * 0.006, g = shapes.cylinder(r, r * 0.8, long, 5, gaps * 2, true).rotateZ(Math.PI / 2);
    const at = g.attributes.position, other = row % 2 ? 1 : -1, phase = rng() * 6;
    for (let k = 0; k < at.count; k++) {
      const along = (at.getX(k) + long / 2) / long;
      at.setY(k, at.getY(k) + Math.sin(along * 5 + phase) * 0.006);
      at.setZ(k, at.getZ(k) + other * 0.03 * Math.cos(along * gaps * Math.PI));
    }
    g.computeVertexNormals();
    const withy = b.mesh(g, H.dressed, HAZEL[Math.floor(rng() * HAZEL.length)]);
    withy.position.set((x0 + x1) / 2, y0 + (row + 0.5) * each, 0);
    withy.castShadow = false;
  }
}

/** A clay pot of radius `r`; what's in it stands in the frame returned. */
function pot(b: Blocks, H: HouseMats, x: number, y: number, z: number, r: number, turn: number): Blocks {
  const at = b.at(x, y, z, turn);
  at.mesh(shapes.cylinder(r, r * 0.72, r * 1.7, 11), H.dressed, shaded(POT, -r, r, 0.3)).position.y = r * 0.85;
  at.mesh(shapes.cylinder(r * 1.12, r * 1.12, r * 0.34, 11), H.dressed, 0xc4754c).position.y = r * 1.6;
  at.trim(r * 1.3, 0.008, r * 1.3, 0, r * 1.77, 0, H.dressed, SOIL);
  return at.at(0, r * 1.78, 0);
}

/** Potted seedlings and herbs along a bench, empties on the shelf under it. */
function bench(b: Blocks, H: HouseMats, long: number, seed: number): void {
  const rng = mulberry(seed), high = 0.72;
  for (let k = 0; k < 4; k++) b.box(long, 0.035, 0.11, 0, high, -0.18 + k * 0.12, H.dressed, k % 2 ? BOARD : OAK);
  for (const x of [-long / 2 + 0.08, 0, long / 2 - 0.08]) {
    for (const z of [-0.18, 0.18]) b.box(0.06, high, 0.06, x, 0, z, H.dressed, DARK);
  }
  b.box(long, 0.03, 0.4, 0, 0.22, 0, H.dressed, OAK);
  const many = Math.floor(long / 0.33);
  for (let k = 0; k < many; k++) {
    const x = -long / 2 + 0.2 + k * (long - 0.4) / (many - 1), kind = (k + seed) % 3;
    const plant = pot(b, H, x, high + 0.035, (rng() - 0.5) * 0.16, 0.085, rng() * 6);
    for (let n = 0; n < (kind ? 7 : 9); n++) {
      leaf(plant, H, v(0, 0, 0), kind ? 0.2 + rng() * 0.1 : 0.15, kind === 1 ? 0.06 : 0.12, n * 2.4, 0.25 + (n % 3) * 0.3,
        GREENS[n % 3], kind ? undefined : LEAVES.lettuce);
    }
  }
  for (let k = 0; k < 4; k++) pot(b, H, -long / 2 + 0.3 + k * 0.34, 0.25, 0, 0.075, k);
}

/** A bunch of herbs hung head down by its string from `y`. */
function herbs(b: Blocks, H: HouseMats, x: number, y: number, z: number, tone: number, rng: Rng): void {
  const at = b.at(x, y, z, rng() * 6);
  bar(at, H, v(0, 0, 0), v(0, -0.1, 0), 0.004, 0xb09a72, false);
  bar(at, H, v(0, -0.1, 0), v(0, -0.2, 0), 0.016, 0x8a7a50, false);
  for (let k = 0; k < 9; k++) leaf(at, H, v(0, -0.17, 0), 0.24 + rng() * 0.1, 0.055, k * 2.4, 2.75 - (k % 3) * 0.14, tone);
}

/** Shelves across the far end: pots stacked and stood, and two sacks at their foot. */
function shelves(b: Blocks, H: HouseMats, wide: number, rng: Rng): void {
  for (const x of [-wide / 2, wide / 2]) b.box(0.05, 1.6, 0.26, x, 0, 0, H.dressed, DARK);
  for (const y of [0.62, 1.08, 1.54]) {
    b.box(wide, 0.03, 0.27, 0, y, 0, H.dressed, BOARD);
    for (let k = 0; k < 4; k++) {
      const x = -wide / 2 + 0.17 + k * (wide - 0.34) / 3, r = 0.062 + rng() * 0.02;
      if ((k + Math.round(y * 5)) % 3) pot(b, H, x, y + 0.03, 0, r, k);
      else for (let n = 0; n < 3; n++) pot(b, H, x, y + 0.03 + n * 0.055, 0, 0.066, n);
    }
  }
  for (const s of [-1, 1]) {
    const sack = b.at(s * 0.22, 0, 0.03, s * 0.4);
    sack.mesh(shapes.sphere(0.18, 11, 8).scale(1, 1.25, 0.85), H.dressed, shaded(0xb09a72, -0.2, 0.2, 0.3)).position.y = 0.2;
    sack.mesh(shapes.cone(0.09, 0.14, 9, 1, true).rotateX(Math.PI), H.dressed, 0xa08a62).position.y = 0.47;
  }
}

/** The roof: rafters under boards, split shakes over them, a ridge board capped. */
function roof(b: Blocks, H: HouseMats): void {
  const { halfX: X, halfZ: Z, eaves, ridge } = SHED, over = 0.24, rise = ridge - eaves, foot = eaves - rise * over / Z;
  const run = Z + over, long = X * 2 + 0.4, deep = Math.hypot(run, ridge - foot), pitch = Math.atan2(ridge - foot, run);
  for (const s of [-1, 1]) {
    const boards = b.box(long, 0.045, deep, 0, 0, 0, H.dressed, 0x6a5038);
    boards.position.set(0, (foot + ridge) / 2, s * run / 2);
    boards.rotation.x = s * pitch;
    const lift = v(0, Math.cos(pitch), s * Math.sin(pitch)).multiplyScalar(0.024);
    b.mesh(layTiles({
      corner: v(-s * long / 2, foot, s * run).add(lift), along: v(s, 0, 0), up: v(0, Math.sin(pitch), -s * Math.cos(pitch)),
      long, deep,
    }, { wide: 0.17, course: 0.21, thick: 0.03, tones: SHAKES }, 40 + s), H.tiles).castShadow = false;
    for (let k = 0; k < 6; k++) {
      const x = -X + 0.06 + k * (X * 2 - 0.12) / 5;
      bar(b, H, v(x, foot - 0.03, s * (run - 0.05)), v(x, ridge - 0.07, 0), 0.034, OAK, false);
    }
    // (a trough of split log along the eave, to the butt)
    if (s > 0) continue;
    const trough = shapes.cylinder(0.06, 0.06, long - 0.1, 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
    b.mesh(trough, H.dressed, DARK).position.set(0, foot - 0.02, s * (run + 0.05));
  }
  ridgeTiles(b, v(-long / 2, ridge + 0.0, 0), v(long / 2, ridge, 0), H.tiles, SHAKES, 47);
}

/** The shed, its middle the frame's: walls, roof, door stood open, and all that's in it. */
export function pottingShed(b: Blocks, H: HouseMats, lamp: { glass: Material; iron: Material }): void {
  const { halfX: X, halfZ: Z, foot, sill, eaves, ridge, door } = SHED, rng = mulberry(77);
  // its foot of field stones, a sill beam on it; the doorway through it in the end toward the beds
  const lay = (x: number, z: number, long: number, turn: number): void => {
    const side = b.at(x, 0, z, turn);
    side.box(long, foot, 0.16, 0, 0, 0, H.dressed, 0x6f675a);
    for (let row = 0; row < 2; row++) {
      for (let at = -long / 2; at < long / 2 - 0.05;) {
        const w = Math.min(long / 2 - at, 0.2 + rng() * 0.16);
        side.trim(w - 0.016, foot / 2 - 0.014, 0.2 + rng() * 0.03, at + w / 2, row * foot / 2 + 0.006, 0, H.dressed, RUBBLE[Math.floor(rng() * 4)]);
        at += w;
      }
    }
    side.box(long + 0.1, 0.09, 0.14, 0, foot, 0, H.oak);
  };
  lay(0, -Z, X * 2, 0);
  lay(0, Z, X * 2, 0);
  lay(X, 0, Z * 2, Math.PI / 2);
  for (const s of [-1, 1]) lay(-X, s * (Z + door) / 2, Z - door, Math.PI / 2);
  const low = foot + 0.09;
  // two long sides: posts, woven to the bench's height, a rail, open over it to the plate, braces in the corners
  for (const s of [-1, 1]) {
    const side = b.at(0, 0, s * Z, s > 0 ? 0 : Math.PI);
    for (const x of [-X, 0, X]) side.box(0.12, eaves - low, 0.12, x, low, 0, H.oak);
    side.box(X * 2 + 0.3, 0.12, 0.13, 0, eaves - 0.06, 0, H.oak);
    side.box(X * 2, 0.06, 0.11, 0, sill, 0, H.oak);
    for (const e of [-1, 1]) {
      wattle(side, H, e > 0 ? 0.07 : -X + 0.07, e > 0 ? X - 0.07 : -0.07, low, sill, rng);
      bar(side, H, v(e * X, eaves - 0.42, 0), v(e * (X - 0.38), eaves - 0.03, 0), 0.035, OAK);
      bar(side, H, v(0, eaves - 0.42, 0), v(e * 0.38, eaves - 0.03, 0), 0.035, OAK);
    }
  }
  // two ends, woven to the plate, their gables boarded; the doorway in the one
  const under = (x: number): number => Math.max(0.05, (ridge - eaves) * (1 - Math.abs(x) / Z) - 0.03);
  for (const s of [-1, 1]) {
    const end = b.at(s * X, 0, 0, s * Math.PI / 2);
    end.box(Z * 2, 0.12, 0.13, 0, eaves - 0.06, 0, H.oak);
    boarded(end, H, Z * 2, eaves + 0.05, 0.05, 13, under, rng, BOARDS);
    if (s > 0) {
      wattle(end, H, -Z + 0.07, Z - 0.07, low, eaves - 0.08, rng);
      continue;
    }
    for (const e of [-1, 1]) {
      end.box(0.12, eaves, 0.12, e * door, 0, 0, H.oak);
      wattle(end, H, e > 0 ? door + 0.07 : -Z + 0.07, e > 0 ? Z - 0.07 : -door - 0.07, low, eaves - 0.08, rng);
    }
  }
  roof(b, H);
  // its door of three boards on two battens, stood open against the end, on iron straps
  const hung = b.at(-X - 0.08, 0, door + 0.03, Math.PI / 2 + 0.28), wide = door * 2 - 0.06;
  boarded(hung.at(-wide / 2, 0, 0), H, wide, 0.05, 0, 4, () => eaves - 0.2, rng, [OAK, BOARD, 0x86663f]);
  for (const y of [0.35, eaves - 0.55]) {
    hung.box(wide - 0.06, 0.1, 0.03, -wide / 2, y, -0.045, H.dressed, DARK);
    hung.trim(wide * 0.7, 0.035, 0.012, -wide * 0.36, y + 0.03, 0.006, H.dressed, IRON);
  }
  // inside: a flagged floor, a bench down each side, shelves at the far end, herbs drying along a pole
  b.trim(X * 2 - 0.1, 0.025, Z * 2 - 0.1, 0, 0, 0, H.dressed, 0x857c6c);
  for (const s of [-1, 1]) bench(b.at(-0.12, 0, s * (Z - 0.34), s > 0 ? Math.PI : 0), H, X * 2 - 0.75, 20 + s);
  shelves(b.at(X - 0.24, 0, 0, -Math.PI / 2), H, 1.5, rng);
  for (const z of [-0.45, 0.45]) {
    bar(b, H, v(-X, eaves + 0.08, z), v(X, eaves + 0.08, z), 0.022, OAK, false);
    for (let k = 0; k < 6; k++) herbs(b, H, -X + 0.4 + k * 0.52 + (z > 0 ? 0.2 : 0), eaves + 0.07, z, DRIED[(k + (z > 0 ? 1 : 0)) % 4], rng);
  }
  hungLantern(b, lamp.glass, lamp.iron, -0.1, 2.2, 0);
  // a tub of flowers either side of its door
  for (const s of [-1, 1]) tub(b.at(-X - 0.28, 0, s * (Z - 0.22)), H, 0.2, 0.3, 90 + s);
}

// The knight's head, carved whole (world/chessPieces.ts): one distance field, meshed as the hands are
// (entities/models/surfaceNets.ts), facing +z. The one before it was built up of some fifty separate tubes and balls
// pushed into each other: every lock and lid stood on the horse with a seam round it, and nothing blended. Here the
// neck runs into the jowl and the jowl into the bridge, and the mane, the eyes, the nostrils and the mouth are cut into
// what's there, as a carver has them. Millimetres over the board, mirrored across x.
import { Box3, type Geometry, Vec3 } from '../engine/api/index.ts';
import { surfaceNets, type Field } from '../entities/models/surfaceNets';
import { smax, smin } from '../entities/models/sdf';
import { Carved, waxed, type GrainAt, type Patina } from './chessTurning';

/** the grid it's meshed on, and how much finer its normals read the carving than its corners do */
const CELL = 1.32, FINE = 0.3;
/** where the horse is meshed: from the base's top to the ears' tips */
const ROOM = { x: 12.5, y: [10.6, 65], z: [-19.5, 23.5] } as const;

type Section = readonly [y: number, z: number, wide: number, deep: number];
/** the neck from the chest up to the poll: each section's middle, half-width and half-depth */
const NECK: readonly Section[] = [
  [9, -0.2, 10.6, 10.8], [16, -1.2, 9.5, 10.6], [23, -3.4, 8, 9.9], [31, -5.4, 6.7, 9], [39, -5.7, 6, 8.3],
  [46, -4.2, 5.5, 7.4], [52, -1, 4.7, 5.6],
];
/** the mane's locks, in millimetres: how many of the crest each takes; how steeply each falls for every one it goes
 *  forward, as it leaves the crest and more for every one further on; how deep the cuts between them are; how far they
 *  stand off the neck, and the crest over them; how far round toward the throat they reach, their tips a scalloped edge */
const MANE = { pitch: 8.2, fall: 1.05, sweep: 0.042, cut: 1.05, proud: 1.4, crest: 2.1, front: 1.2, scallop: 2.4 } as const;

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** An ellipsoid's distance (near enough at its surface). */
function egg(x: number, y: number, z: number, cy: number, cz: number, rx: number, ry: number, rz: number, cx = 0,
  tilt = 0): number {
  const dx = x - cx;
  let dy = y - cy, dz = z - cz;
  if (tilt) {
    const c = Math.cos(tilt), s = Math.sin(tilt), t = dy * c + dz * s;
    dz = dz * c - dy * s;
    dy = t;
  }
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz), k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** A rod from a to b, its radius ra to rb, squashed across x by `flat`. */
function rod(x: number, y: number, z: number, a: readonly number[], b: readonly number[], ra: number, rb: number,
  flat = 1): number {
  const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
  const t = clamp01(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez));
  return (Math.hypot((x - a[0] - ex * t) / flat, y - a[1] - ey * t, z - a[2] - ez * t) - ra - (rb - ra) * t)
    * Math.min(1, flat);
}

/** The neck's distance at a point. */
function neck(x: number, y: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < NECK.length; i++) {
    const a = NECK[i - 1], b = NECK[i], ey = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ey, ez);
    const raw = ((y - a[0]) * ey + (z - a[1]) * ez) / (l * l);
    const t = i === NECK.length - 1 && raw > 1 ? 1 : clamp01(raw);
    const dy = y - a[0] - ey * t, dz = z - a[1] - ez * t;
    const wide = a[2] + (b[2] - a[2]) * t, deep = a[3] + (b[3] - a[3]) * t;
    const off = Math.hypot(dy, dz), k0 = Math.hypot(x / wide, off / deep);
    const k1 = Math.hypot(x / (wide * wide), off / (deep * deep));
    const d = k1 < 1e-6 ? -Math.min(wide, deep) : (k0 * (k0 - 1)) / k1;
    if (d < best) best = d;
  }
  return best;
}
/** How far back the neck's line lies at height y: a curve through `NECK`'s middles, on over the poll. (Read off the
 *  neck's nearest stretch, a lock jumped a millimetre wherever one stretch gave way to the next.) */
const spine = (y: number): number => {
  const t = (y - 9) / 48;
  return -0.2 - 21.6 * t * t * (1 - t) ** 1.1 * 1.75 - 3.2 * t * (1 - t) + 1.6 * t ** 6;
};

/** The horse without its mane and forelock: its neck, chest, jowls, bridge, muzzle and ears, its features cut. */
function bare(x: number, y: number, z: number, neckAt: number): number {
  let d = smin(neckAt, egg(x, y, z, 20, 5.2, 7.3, 9.5, 5.8), 3);
  // skull, jowl, bridge and muzzle, each eased into the last
  let head = smin(egg(x, y, z, 48.2, 3.4, 5.7, 6.4, 8), egg(x, y, z, 43.4, 4.3, 3.5, 6.3, 6.2, 2.7, -0.32), 1.6);
  head = smin(head, rod(x, y, z, [0, 49, 7], [0, 35.6, 14.9], 4.9, 3.6, 0.93), 2.4);
  head = smin(head, egg(x, y, z, 33.6, 15.7, 4.1, 4.1, 4.3, 0, 0.5), 1.8);
  head = smin(head, egg(x, y, z, 30.4, 14.1, 3, 2.3, 3.1), 1);
  head = smin(head, egg(x, y, z, 35, 18, 1.55, 1.9, 2, 2.5), 1);
  // the cheekbone's ridge from under the eye down the face, and the brow over it
  head = smin(head, rod(x, y, z, [5.3, 45.6, 8], [3.3, 38.6, 13.2], 0.9, 0.55), 1.3);
  head = smin(head, rod(x, y, z, [5, 51.6, 3.8], [4.2, 50.1, 10], 1.15, 0.8), 1.2);
  d = smin(d, head, 1.5);
  // the throat's hollow behind the jowl, the temple's over the eye
  d = smax(d, -rod(x, y, z, [6.9, 50, -1.7], [6.3, 37.4, 0.8], 1, 1.3), 1.6);
  d = smax(d, -egg(x, y, z, 53.2, 6.2, 1.2, 1.5, 2.4, 4.9), 1);
  // the eye: its socket sunk, the ball set in it, lids cut round it
  d = smax(d, -egg(x, y, z, 48, 8.1, 1.7, 1.75, 2.5, 6, 0.35), 0.7);
  d = smin(d, egg(x, y, z, 47.95, 7.9, 1.2, 1.35, 1.85, 4.75, 0.35), 0.18);
  // nostril and mouth
  d = smax(d, -egg(x, y, z, 35.1, 19, 0.85, 1.35, 0.85, 3.2, 0.5), 0.45);
  d = smax(d, -rod(x, y, z, [4.6, 33.6, 11.4], [3.9, 31.9, 16.4], 0.5, 0.42), 0.35);
  d = smax(d, -rod(x, y, z, [3.9, 31.9, 16.4], [0, 31.7, 20.2], 0.42, 0.42), 0.35);
  // ears pricked, hollowed to the front
  const ear = smin(rod(x, y, z, [3.2, 52.6, -0.4], [4.1, 57, 0], 2.3, 1.95), rod(x, y, z, [4.1, 57, 0], [4.7, 63.4, 1.4], 1.95, 0.35), 0.8);
  d = smin(d, smax(ear, -rod(x, y, z, [3.9, 55.2, 2], [4.7, 61.8, 2.4], 1.15, 0.5), 0.35), 0.9);
  return d;
}

/** a lock's section, 0 at the cuts either side of it to 1 along its back: a round back and a V between, no narrower
 *  than the grid can hold */
const lock = (phase: number): number => Math.sqrt(0.04 + 0.96 * Math.sin(phase * Math.PI) ** 2) * 1.25 - 0.25;

/** The horse whole, x either side alike. */
function horse(px: number, y: number, z: number): number {
  const x = Math.abs(px), neckAt = neck(x, y, z), fore = z - spine(Math.min(57, Math.max(9, y)));
  let d = bare(x, y, z, neckAt);
  // the mane lies over the back half of the neck, parted along a smooth crest, its locks falling down either side of it
  // (cut level round the neck, from behind, as white has its own knights all game, they read as a twist of rope)
  if (fore < 7 && neckAt < 7) {
    const on = Math.max(0, fore + 9);
    const phase = (y + on * MANE.fall + on * on * MANE.sweep + 0.9 * Math.sin(y * 0.17 + 1) + 2) / MANE.pitch;
    // (a lighter cut down the middle of each, run out before its tip)
    const shape = lock(phase) - 0.3 * (1 - lock(phase + 0.5)) * clamp01(1.1 - on / 11), low = clamp01((y - 11.5) / 9);
    const back = Math.exp(-((x / 2.6) ** 2)) * clamp01(-fore / 5);
    const top = neckAt - (MANE.proud + MANE.crest * back) * low * (2 - low) + MANE.cut * (1 - shape) * (1 - 0.9 * back);
    d = smin(d, smax(top, fore - MANE.front - MANE.scallop * shape * low, 1.6), 0.5);
  }
  // the forelock falling between the ears over the brow
  let fall = rod(x, y, z, [0, 57.6, -1.8], [0.7, 55, 5.4], 2.2, 1.75);
  fall = smin(fall, rod(x, y, z, [0.7, 55, 5.4], [0.5, 49.6, 10.9], 1.75, 0.5), 0.8);
  fall += 0.5 * (1 - lock((x + 0.12 * (y - 50)) / 2.4 + 0.5));
  return smin(d, fall, 0.4);
}

/** how open a point of the carving is along its normal, 0 to 1 */
function openness(x: number, y: number, z: number, n: readonly [number, number, number]): number {
  let shade = 0;
  for (const [far, share] of [[0.8, 0.6], [1.8, 0.33], [3.8, 0.14], [7, 0.045]] as const) {
    shade += Math.max(0, far - horse(x + n[0] * far, y + n[1] * far, z + n[2] * far)) * share;
  }
  return Math.max(0, 1 - 0.95 * shade);
}

export interface Carving { at: Float32Array; normals: Float32Array; open: Float32Array; edge: Float32Array;
  index: Uint32Array }
let carved: Carving | null = null;

/** The same surface, prepared before a room needs its first knight. */
export const knightReady = (): boolean => !!carved;
export function acceptKnight(result: Carving | null): void { carved ??= result; }

/** The carving, once: every knight of every set is the same horse in another wood. */
export function carving(): Carving {
  if (carved) return carved;
  const field: Field = horse;
  const net = surfaceNets(field, new Box3(new Vec3(-ROOM.x, ROOM.y[0], ROOM.z[0]), new Vec3(ROOM.x, ROOM.y[1], ROOM.z[1])), CELL);
  const count = net.positions.length / 3, normals = new Float32Array(count * 3);
  const open = new Float32Array(count), edge = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = net.positions.subarray(i * 3, i * 3 + 3), h = FINE;
    const nx = horse(x + h, y, z) - horse(x - h, y, z), ny = horse(x, y + h, z) - horse(x, y - h, z);
    const nz = horse(x, y, z + h) - horse(x, y, z - h), l = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / l, ny / l, nz / l] as const;
    normals.set(n, i * 3);
    open[i] = openness(x, y, z, n);
    // (what stands proud all round is rubbed paler: the field under it falls away faster than its depth)
    edge[i] = clamp01((horse(x - n[0] * 1.3, y - n[1] * 1.3, z - n[2] * 1.3) + 1.3) * 1.5);
  }
  return (carved = { at: net.positions, normals, open, edge, index: alongTheCuts(net.index, normals) });
}

/** `index`'s quads (two triangles each) split the way their corners' normals agree: split all one way, each cut
 *  between two locks ran in a sawtooth. */
function alongTheCuts(index: Uint32Array, normals: Float32Array): Uint32Array {
  const alike = (a: number, b: number): number =>
    normals[a * 3] * normals[b * 3] + normals[a * 3 + 1] * normals[b * 3 + 1] + normals[a * 3 + 2] * normals[b * 3 + 2];
  for (let i = 0; i < index.length; i += 6) {
    // (a, b, c and a, c, d, or a, c, b and a, d, c: the corner each half has to itself is b and d)
    const [a, p, q] = index.subarray(i, i + 3), out = index[i + 4] === q;
    const b = out ? p : q, c = out ? q : p, d = out ? index[i + 5] : index[i + 4];
    if (alike(b, d) <= alike(a, c)) continue;
    index.set(out ? [a, b, d, b, c, d] : [a, d, b, b, d, c], i);
  }
  return index;
}

/** The horse's head and neck in a wood of `patina`, its grain up it from `grain`. */
export function horseHead(grain: GrainAt, patina: Patina): Geometry {
  const { at, normals, open, edge, index } = carving(), out = new Carved();
  for (let i = 0; i < open.length; i++) {
    const [x, y, z] = at.subarray(i * 3, i * 3 + 3);
    // (sawn from a plank: the grain runs up it, one slab through, bent a little by the way the neck leans)
    out.add([x, y, z], [normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]],
      [(x * 0.9 + z * 0.62) / 70 + grain.u, (y - z * 0.18) / 70 + grain.v], waxed(open[i], edge[i], patina));
  }
  for (const v of index as Uint32Array) out.index.push(v);
  return out.geometry();
}

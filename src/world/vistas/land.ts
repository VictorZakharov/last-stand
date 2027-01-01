// The country all the views from the watchtowers stand in (world/places/vistas.ts): meadows running out to low hills
// under woods and hedged fields, mountains past them, tree lines and dry walls between, a hamlet or two with smoke over
// its thatch, and a flock or so at grass. All of it out where nobody walks, in a handful of draws.
import { Attribute, Color, Geometry, LitMaterial, Mesh, Node } from '../../engine/api/index.ts';
import { rustLook } from '../../engine/custom';
import { farLandLook } from '../../engine/looks/distance';
import * as shapes from '../../engine/api/shapes/index.ts';
import { seeThrough } from '../../core/seeThrough';
import { valueNoise3 } from '../../core/patterns';
import { TOWERS } from '../../data/watchtowers';
import { mulberry } from '../../util';
import { Blocks, type HouseMats } from '../houseKit';
import { inRiver, landHeight, riverComes, riverGoes } from '../villageLand';
import { broadleaf, fir, firTone, hewn, Pile, stone, tuft } from './pile';

const TAU = Math.PI * 2;
/** the hills: from how far off the village's middle they rise to how far their crest is, and where the mountains stand (m) */
const HILLS = { near: 98, crest: 131, far: 139, back: 158 };
const ridge = (a: number, k: number, seed: number): number => valueNoise3(Math.sin(a) * k + 9, Math.cos(a) * k + 9, seed, 11);
/** How high the hills are at the turn `a`, `out` of the way from their foot to their crest (0 to 1). */
function hill(a: number, out: number): number {
  const high = 5 + 11 * ridge(a, 2.6, 1) + 5 * ridge(a, 7, 4), s = out * out * (3 - 2 * out);
  return s * high + Math.sin(out * Math.PI) * 3.4 * (ridge(a, 9, 7) - 0.4);
}
const mountain = (a: number): number => 17 + 17 * ridge(a, 3.1, 21) ** 1.4 + 9 * ridge(a, 9, 23) + 5 * ridge(a, 27, 25) + 2.4 * ridge(a, 70, 27);

function ranges(scene: Node): void {
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  const sheet = (sides: number, rows: number, place: (a: number, row: number) => [r: number, y: number], kind: number): void => {
    const first = at.length / 3;
    for (let k = 0; k <= sides; k++) for (let j = 0; j <= rows; j++) {
      const a = k / sides * TAU, [r, y] = place(a, j / rows);
      at.push(Math.sin(a) * r, y, Math.cos(a) * r);
      uv.push(kind, j / rows);
      if (k === sides || j === rows) continue;
      const p = first + k * (rows + 1) + j, q = p + rows + 1;
      index.push(p, p + 1, q, q, p + 1, q + 1);
    }
  };
  sheet(180, 7, (a, t) => [HILLS.near + (HILLS.crest - HILLS.near) * t, -0.4 + hill(a, t)], 0);
  // (gullied down its face: each spur of it stands forward of the next)
  sheet(300, 5, (a, t) => [HILLS.far + (HILLS.back - HILLS.far) * t - 7 * (ridge(a, 21, 31) - 0.5) * (1 - t) * 2, mountain(a) * (t < 0.05 ? 0 : t ** 1.25) * (1 - 0.25 * (ridge(a, 34, 33 + t * 3) - 0.5) * (1 - t))], 1);
  const g = new Geometry();
  g.setAttribute('position', new Attribute(Float32Array.from(at), 3));
  g.setAttribute('uv', new Attribute(Float32Array.from(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new Mesh(g, rustLook(seeThrough(new LitMaterial({ color: 0xffffff, roughness: 0.95 }), 'prop'), farLandLook));
  mesh.name = 'hills';
  mesh.userData.noMerge = mesh.userData.noBake = true;
  scene.add(mesh);
}

/** A cottage of the hamlets, far off: whitewashed under thatch, a chimney, a lit window. */
export function croft(pile: Pile, rng: () => number, x: number, y: number, z: number, turn: number): void {
  const c = Math.cos(turn), s = Math.sin(turn), on = (px: number, pz: number): [number, number] => [x + px * c + pz * s, z + pz * c - px * s], w = 4.2 + rng() * 1.6, d = 3.1, h = 2;
  const put = (g: Geometry, tone: Parameters<Pile['put']>[1], px: number, py: number, pz: number, size: readonly [number, number, number], tip = 0): void => { const [ax, az] = on(px, pz); pile.put(g, tone, ax, y + py, az, turn, tip, 0, size); };
  put(hewn(1), (_x, py, _z, into) => into.set(0xd8cbb0).multiplyScalar(0.72 + 0.14 * py), 0, -0.2, 0, [w, h + 0.2, d]);
  for (const side of [-1, 1]) put(hewn(2 + side), (px, _y, pz, into) => into.set(0xa58a55).multiplyScalar(0.7 + 0.5 * valueNoise3(px * 3, pz * 9, side, 3)), 0, h - 0.28, side * 0.92, [w + 0.7, 0.3, 2.55], side * 0.72);
  for (const end of [-1, 1]) {
    const [ax, az] = on(end * w / 2 * 0.985, -d / 2), [bx, bz] = on(end * w / 2 * 0.985, d / 2), [tx, tz] = on(end * w / 2 * 0.985, 0), tone = [new Color(0xc9bb9e)];
    pile.face([[ax, y + h, az], [bx, y + h, bz], [tx, y + h + 1.38, tz], [bx, y + h, bz], [ax, y + h, az], [tx, y + h + 1.38, tz]], tone, [end * c, 0.1, -end * s]);
  }
  put(hewn(3), stone(0x8b8474, 3), w * 0.36, h + 0.3, 0.1, [0.55, 1.9, 0.55]);
  put(hewn(0), 0x3f2c1d, -w * 0.12, 0, d / 2 + 0.02, [0.8, 1.55, 0.08]);
  for (const px of [-0.36, 0.2]) { put(hewn(0), 0x4a3524, w * px, 0.72, d / 2 + 0.02, [0.72, 0.74, 0.07]); put(hewn(0), 0xffc878, w * px, 0.79, d / 2 + 0.05, [0.54, 0.58, 0.06]); }
}

const TUFT = shapes.sphere(0.5, 6, 4);
const BODY = shapes.sphere(0.5, 9, 7), LEG = shapes.cylinder(0.5, 0.4, 1, 5).translate(0, 0.5, 0);
/** A sheep at grass, or a cow (`big`), looking `turn`. */
export function grazer(pile: Pile, rng: () => number, x: number, y: number, z: number, turn: number, big = false): void {
  const s = Math.sin(turn), c = Math.cos(turn), k = big ? 1.75 : 1, coat = big ? [0x6b4028, 0x3a2a20, 0xb8a58c][Math.floor(rng() * 3)] : [0xe6dfcf, 0xd9d0bb, 0xe6dfcf][Math.floor(rng() * 3)], face = big ? 0x4a3020 : 0x2f2823, on = (side: number, ahead: number): [number, number] => [x + (side * c + ahead * s) * k, z + (ahead * c - side * s) * k];
  pile.put(BODY, (px, py, pz, into) => into.set(coat).multiplyScalar(0.62 + 0.3 * (py + 0.4) + 0.25 * valueNoise3(px * 9, py * 9, pz * 9, 2)), x, y + 0.56 * k, z, turn, 0, 0, [0.5 * k, 0.5 * k, 0.86 * k]);
  const down = rng() < 0.7 || !big, [hx, hz] = on(0, 0.52);
  const field = pile;
  if (!big) {
    pile = field.flock ??= new Pile();
    pile.bend = [x * 0.74 + z * 2.13, 1];
  }
  pile.put(BODY, face, hx, y + (down ? 0.24 : 0.78) * k, hz, turn, down ? 1.1 : 0.5, 0, [0.19 * k, 0.22 * k, 0.36 * k]);
  if (!big) {
    // The neck joins the muzzle to the shoulders even with its nose in the grass.
    const [nx, nz] = on(0, 0.37);
    pile.bend![1] = 0.45;
    pile.put(BODY, coat, nx, y + (down ? 0.43 : 0.68), nz, turn, down ? 0.77 : -0.48, 0, [0.31, 0.32, 0.49]);
    const wool = field.detail ??= new Pile();
    const tuft = (side: number, forward: number, up: number, size: [number, number, number], tint = coat, roll = 0): void => {
      const [tx, tz] = on(side, forward);
      const head = forward > 0.45;
      if (head) pile.bend![1] = 1;
      (head ? pile : wool).put(TUFT, tint, tx, y + up, tz, turn, 0, roll, size);
    };
    for (const d of [-1, 1]) {
      tuft(d * 0.135, 0.49, down ? 0.34 : 0.85, [0.16, 0.058, 0.084], face, -d * 0.32);
      for (let i = -1; i <= 1; i++) tuft(d * 0.167, i * 0.21, 0.57, [0.21, 0.34, 0.32], i ? coat : 0xd6cbb6);
    }
    tuft(0, -0.42, 0.53, [0.13, 0.21, 0.14]);
    tuft(0, 0.5, down ? 0.385 : 0.88, [0.215, 0.145, 0.19]);
    for (let i = -1; i <= 1; i++) tuft(0, i * 0.215, 0.72 - i * i * 0.035, [0.34, 0.23, 0.33]);
  }
  for (const side of [-0.14, 0.14]) for (const ahead of [-0.26, 0.26]) { const [lx, lz] = on(side, ahead); field.put(LEG, face, lx, y, lz, 0, 0, 0, [0.09 * k, 0.4 * k, 0.09 * k]); }
}
/** A post and rail fence along `way`, on ground `lies` high. */
export function railed(pile: Pile, way: readonly (readonly [number, number])[], lies: (x: number, z: number) => number, tone = 0x7a5f43): void {
  for (let i = 0; i + 1 < way.length; i++) {
    const [ax, az] = way[i], [bx, bz] = way[i + 1], long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / 2.1)), turn = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k < n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, nx = ax + (bx - ax) * (k + 1) / n, nz = az + (bz - az) * (k + 1) / n, y = lies(x, z), y1 = lies(nx, nz);
      pile.put(hewn(k), tone, x, y - 0.2, z, turn, 0, (k % 3 - 1) * 0.04, [0.13, 1.25, 0.13]);
      for (const up of [0.42, 0.82]) pile.put(hewn(k + 1), tone, (x + nx) / 2, (y + y1) / 2 + up, (z + nz) / 2, turn, -Math.atan2(y1 - y, long / n), 0, [0.06, 0.1, long / n + 0.12]);
    }
  }
}
/** A dry stone wall along `way`. */
export function dryWall(pile: Pile, rng: () => number, way: readonly (readonly [number, number])[], lies: (x: number, z: number) => number): void {
  for (let i = 0; i + 1 < way.length; i++) {
    const [ax, az] = way[i], [bx, bz] = way[i + 1], long = Math.hypot(bx - ax, bz - az), turn = Math.atan2(bx - ax, bz - az);
    for (let d = 0, k = 0; d < long; k++) {
      const wide = 0.55 + rng() * 0.6, x = ax + (bx - ax) * (d + wide / 2) / long, z = az + (bz - az) * (d + wide / 2) / long;
      pile.put(hewn(k), stone(k % 3 ? 0x8d8676 : 0x767062, k), x, lies(x, z) - 0.15, z, turn + (rng() - 0.5) * 0.1, 0, 0, [0.5, 0.62 + rng() * 0.12, wide]);
      if (k % 2) pile.put(hewn(k + 2), stone(0x9b9382, k + 5), x, lies(x, z) + 0.42, z, turn, 0, 0, [0.42, 0.28 + rng() * 0.14, wide * 1.3]);
      d += wide * 0.97;
    }
  }
}

/** Whether (x, z) is in the middle of what a tower looks out on, which is that view's own. */
const inView = (x: number, z: number, by: number): boolean => TOWERS.some(({ x: tx, z: tz, turn }) => { const dx = x - tx, dz = z - tz, far = Math.hypot(dx, dz); return far < 78 && -(dx * Math.sin(turn) + dz * Math.cos(turn)) / far > Math.cos(by); });

/** The river's banks on either way past the palisade: stones and rushes along them as in the village, thinner the further
 *  off, and trees closing over it where it comes from and where it goes. */
function alongRiver(rng: () => number, by: (x: number, z: number) => Pile, lies: (x: number, z: number) => number): void {
  for (const line of [riverComes, riverGoes]) {
    const far = line === riverComes ? 0 : line.length - 1, n = line.length;
    for (let k = 0; k < 74; k++) {
      // (`off` from the gate's end to the far one, more of them near)
      const off = rng() ** 1.35, i = Math.min(n - 2, Math.max(1, Math.round(far ? off * (n - 1) : (1 - off) * (n - 1)))), [x, z] = line[i], [ax, az] = line[i - 1], [bx, bz] = line[i + 1];
      const long = Math.hypot(bx - ax, bz - az), side = rng() < 0.5 ? -1 : 1, out = side * (1.5 + rng() * 1.3), px = x - (bz - az) / long * out, pz = z + (bx - ax) / long * out, y = landHeight(px, pz);
      if (Math.hypot(px, pz) > 97) continue;
      if (k % 5 < 3) { const size = 0.16 + rng() ** 3 * 0.55; by(px, pz).put(hewn(k), stone([0x9a958a, 0x8b8a84, 0xa79d8b][k % 3], k, 0.6), px, y - size * 0.3, pz, rng() * 6, 0.2, 0.15, [size * 1.35, size, size * 1.15]); } else tuft(by(px, pz), rng, px, y, pz, 7, 0.85, 0.28, k % 2 ? 0x6f8040 : 0x7d8a48, 0.05);
    }
    // (a wood round its far end, so that it's lost under the trees and not ended)
    const [ex, ez] = line[far], [ix, iz] = line[far ? far - 24 : 24];
    for (let k = 0; k < 15; k++) {
      const on = k / 14 * 1.35 - 0.15, side = k % 2 ? 1 : -1, wide = 3.6 + rng() * 2.6, dx = ix - ex, dz = iz - ez, long = Math.hypot(dx, dz), x = ex + dx * on - dz / long * side * wide, z = ez + dz * on + dx / long * side * wide;
      if (inRiver(x, z, 0.3)) continue;
      if (k % 3 === 2) broadleaf(by(x, z), rng, x, lies(x, z), z, 5 + rng() * 2.5, 0x55702f);
      else { const high = 6 + rng() * 4; by(x, z).put(fir(k % 4), firTone(0.8 + rng() * 0.35, high), x, lies(x, z) - 0.2, z, rng() * 6, 0, 0, [high * 1.05, high, high * 1.05]); }
    }
  }
}

export function buildLand(scene: Node, H: HouseMats): void {
  ranges(scene);
  // (in eighths of the round, so that only what's faced is drawn)
  const rng = mulberry(9117), piles = Array.from({ length: 8 }, () => new Pile()), by = (x: number, z: number): Pile => piles[Math.floor((Math.atan2(x, z) / TAU + 1) * 8) % 8], out = (r: number): number => Math.max(0, Math.min(1, (r - HILLS.near) / (HILLS.crest - HILLS.near)));
  const lies = (x: number, z: number): number => { const r = Math.hypot(x, z); return r < HILLS.near ? 0 : -0.4 + hill(Math.atan2(x, z), out(r)); };
  // (woods along the hills' feet and up them in drifts, thick firs and broad trees at their edge)
  for (let k = 0, stood = 0; stood < 250 && k < 4000; k++) {
    const a = rng() * TAU, r = 88 + rng() ** 1.5 * 38, x = Math.sin(a) * r, z = Math.cos(a) * r, wood = ridge(a, 5, 41) + (r - 88) * 0.004;
    if (wood < 0.56 || inRiver(x, z, 3) || (r < 97 && inView(x, z, 0.3))) continue;
    if (rng() < 0.72) { const high = 5.5 + rng() * 5; by(x, z).put(fir(Math.floor(rng() * 4)), firTone(0.75 + rng() * 0.45, high), x, lies(x, z) - 0.2, z, rng() * 6, 0, 0, [high * 1.05, high, high * 1.05]); }
    else if (stood % 3 === 0) broadleaf(by(x, z), rng, x, lies(x, z), z, 5 + rng() * 3, [0x5f7a35, 0x6d8038, 0x4e6b30][k % 3]);
    stood++;
  }
  // (a hamlet either side of the lake's view and one under the keep, their walls and their flocks)
  for (const [a, r, n] of [[1.02, 99, 3], [2.02, 97, 3], [2.62, 98, 2], [-2.45, 99, 3], [-0.9, 98, 2], [0.55, 98, 3]] as const) {
    const cx = Math.sin(a) * r, cz = Math.cos(a) * r;
    for (let k = 0; k < n; k++) { const x = cx + (k - 1) * 8.5 * Math.cos(a) + rng() * 3, z = cz - (k - 1) * 8.5 * Math.sin(a) + rng() * 3; croft(by(cx, cz), rng, x, lies(x, z), z, a + Math.PI + (rng() - 0.5) * 0.9); }
    const side = (t: number, d: number): [number, number] => [cx + t * Math.cos(a) - d * Math.sin(a), cz - t * Math.sin(a) - d * Math.cos(a)];
    dryWall(by(cx, cz), rng, [side(-15, 1), side(-13, 9), side(2, 11), side(14, 8)], lies);
    for (let k = 0; k < 6; k++) { const [x, z] = side(-10 + rng() * 21, 3 + rng() * 5.5); grazer(by(cx, cz), rng, x, lies(x, z), z, rng() * 6, a > 2.3); }
  }
  for (let k = 0; k < 90; k++) { const a = rng() * TAU, r = 70 + rng() * 26, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!inView(x, z, 0.45) && !inRiver(x, z, 2)) tuft(by(x, z), rng, x, 0, z, 5, 1.3, 0.8, 0x6d7f3a, 0.09); }
  alongRiver(rng, by, lies);
  for (const pile of piles) {
    const node = new Node();
    node.name = 'far country';
    node.userData.mergeApart = true;
    scene.add(node);
    pile.lay(new Blocks(node), H);
  }
}

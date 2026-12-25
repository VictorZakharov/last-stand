// The windmill the south watch looks out on, over its own land: a plastered tower on a stone foot with a stage round it,
// a boarded cap and cloth on its sails, turning; its miller's cottage; strips of wheat, plough, kale and stubble with the
// sheaves stood up; ricks, a cart half loaded, cattle behind a fence.
import { Color, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { Blocks, type HouseMats, type Tone } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { rise } from './keep';
import { croft, grazer, railed } from './land';
import { broadleaf, hewn, Pile, stone, tuft } from './pile';

const OAK = 0x6b4d31, THATCH = 0xb2935a, TAU = Math.PI * 2;
/** the sails: how fast they turn (rad/s) */
const TURNS = 0.42;

/** What's sown in a strip: how it stands (m) over its ridge, its foot's and its head's colours. */
const CROPS = { wheat: [0.95, 0x9a7a35, 0xd9b85c], kale: [0.42, 0x3f5a2c, 0x7d9a4a], plough: [0, 0x5a3f2a, 0x6e4e34], stubble: [0.16, 0x8f7a45, 0xb9a062], oats: [0.8, 0x7d8038, 0xb4ad5e] } as const;
function strip(pile: Pile, rng: () => number, x: number, z: number, wide: number, long: number, crop: keyof typeof CROPS): void {
  const [high, low, head] = CROPS[crop], rows = Math.round(wide / 0.62), steps = Math.round(long / 0.6), earth = new Color(0x5e432d);
  for (let r = 0; r < rows; r++) {
    const cx = x + (r + 0.5 - rows / 2) * 0.62;
    const at = (k: number, up: number): { p: [number, number, number][]; c: Color[] } => {
      const pz = z - long / 2 + k * long / steps, wobble = (valueNoise3(cx * 2, pz * 0.8, 1, 4) - 0.5) * 0.12, tall = 0.18 + (high ? high * (0.72 + 0.45 * valueNoise3(cx * 1.9, pz * 1.9, 2, 5)) * (0.9 + 0.2 * rng()) : 0), y = up ? tall : 0.02, half = up ? (high ? 0.2 : 0.09) : 0.29;
      const tone = new Color(up ? head : low).multiplyScalar(0.74 + 0.5 * valueNoise3(cx * 3, pz * 3, up, 6));
      return { p: [[cx - half + wobble, y, pz], [cx + half + wobble, y, pz]], c: [up ? tone : tone.lerp(earth, 0.5)] };
    };
    let was = [at(0, 0), at(0, 1)];
    for (let k = 1; k <= steps; k++) {
      const now = [at(k, 0), at(k, 1)], [f0, t0] = was, [f1, t1] = now;
      pile.face([f0.p[0], f1.p[0], t0.p[0], t0.p[0], f1.p[0], t1.p[0]], [f0.c[0], f1.c[0], t0.c[0], t0.c[0], f1.c[0], t1.c[0]], [-0.7, 0.7, 0]);
      pile.face([f0.p[1], t0.p[1], f1.p[1], f1.p[1], t0.p[1], t1.p[1]], [f0.c[0], t0.c[0], f1.c[0], f1.c[0], t0.c[0], t1.c[0]], [0.7, 0.7, 0]);
      pile.face([t0.p[0], t1.p[0], t0.p[1], t0.p[1], t1.p[0], t1.p[1]], [t0.c[0], t1.c[0], t0.c[0], t0.c[0], t1.c[0], t1.c[0]], [0, 1, 0]);
      was = now;
    }
  }
  if (crop !== 'stubble') return;
  // (its sheaves stood up in stooks)
  for (let k = 0; k < 9; k++) { const sx = x + (k % 3 - 1) * wide * 0.3, sz = z + (Math.floor(k / 3) - 1) * long * 0.28; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; pile.put(shapes.cone(0.24, 1.15, 6).translate(0, 0.57, 0), (_x, y, _z, into) => into.set(y > 0.72 ? 0xe0c06a : 0xb8974c).multiplyScalar(0.7 + 0.4 * y), sx + Math.sin(a) * 0.3, 0.1, sz + Math.cos(a) * 0.3, a, 0.22 * -1); } }
}

/** A rick: a round stack built up and thatched. */
function rick(pile: Pile, x: number, y: number, z: number, size: number): void {
  const hay: Tone = (px, py, pz, into) => into.set(0xc09a4e).multiplyScalar(0.62 + 0.3 * valueNoise3(px * 7, py * 16, pz * 7, 3) + 0.2 * py);
  pile.put(shapes.cylinder(1.18, 0.95, 1.5, 16, 2).translate(0, 0.75, 0), hay, x, y, z, 0, 0, 0, size);
  pile.put(shapes.cone(1.42, 1.45, 16, 3).translate(0, 0.72, 0), (px, py, pz, into) => into.set(THATCH).multiplyScalar(0.6 + 0.35 * valueNoise3(Math.atan2(px, pz) * 9, py * 3, 1, 4) + 0.16 * py), x, y + 1.42 * size, z, 0, 0, 0, size);
}

export function mill(b: Blocks, H: HouseMats, rng: () => number, kit: PlaceKit): void {
  const pile = new Pile(), lies = rise(pile, 0, 0, 12, 1.9, 57, (x, z) => Math.abs(x - 0.7 * Math.sin(z * 0.35)) + (z < 1.5 ? 9 : 0)), foot = 1.55;
  for (const [x, z, wide, long, crop] of [[-19.4, 5, 7.4, 23, 'wheat'], [-12, 9.5, 6.2, 17, 'kale'], [-5.6, 14.5, 5, 9, 'plough'], [6.6, 14.5, 6.2, 9, 'stubble'], [13.4, 9, 6.2, 17, 'oats'], [20.4, 5, 6.8, 23, 'wheat'], [-15, -14, 12, 12, 'stubble'], [15.5, -14, 12, 11, 'plough']] as const) strip(pile, rng, x, z, wide, long, crop);
  // --- its tower: courses of stone to a man's height, plaster over brick above, patched where it's come away
  for (let row = 0; row < 5; row++) for (let k = 0; k < 24; k++) { const a = (k + (row % 2) / 2) / 24 * TAU; pile.put(hewn(k + row), stone([0x968d7c, 0x7f7766, 0xa49b88][Math.floor(rng() * 3)], k + row), Math.sin(a) * (2.86 - row * 0.05), foot - 0.35 + row * 0.42, Math.cos(a) * (2.86 - row * 0.05), a, 0, 0, [0.8, 0.44, 0.5]); }
  const plaster: Tone = (x, y, z, into) => { const bare = valueNoise3(x * 1.1 + 3, y * 0.9, z * 1.1, 6), streak = valueNoise3(Math.atan2(x, z) * 7, y * 0.4, 3, 7); return bare > 0.7 ? into.set(0x9a5f42).multiplyScalar(0.7 + 0.35 * valueNoise3(x * 2, y * 9, z * 2, 2)) : into.set(0xd8ccb0).multiplyScalar(0.7 + 0.18 * streak + 0.12 * (y / 8)); };
  pile.put(shapes.cylinder(1.86, 2.72, 7.0, 32, 14).translate(0, 3.5, 0), plaster, 0, foot + 1.4, 0);
  // (the stage round it, on its struts, railed)
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * TAU, s = Math.sin(a), c = Math.cos(a);
    pile.put(hewn(k), k % 2 ? 0x84684a : 0x75593e, s * 3.2, foot + 3.35, c * 3.2, a, 0, 0, [0.92, 0.1, 1.7]);
    if (k % 2) continue;
    pile.put(hewn(k), OAK, s * 3.15, foot + 2.3, c * 3.15, a, 0.75, 0, [0.12, 1.45, 0.12]);
    pile.put(hewn(k), OAK, s * 3.95, foot + 3.4, c * 3.95, a, 0, 0, [0.09, 0.95, 0.09]);
    pile.put(hewn(k), OAK, s * 3.86, foot + 4.2, c * 3.86, a, 0, 0, [2.1, 0.08, 0.08]);
    pile.put(hewn(k), OAK, s * 3.86, foot + 3.85, c * 3.86, a, 0, 0, [2.1, 0.05, 0.05]);
  }
  // (its door with a hood, its windows framed)
  pile.put(hewn(0), 0x4c3320, 0, foot, 2.86, 0, -0.03, 0, [1.05, 1.95, 0.2]);
  for (const s of [-1, 1]) pile.put(hewn(1), OAK, s * 0.62, foot, 2.92, 0, -0.03, 0, [0.16, 2.1, 0.2]);
  pile.put(hewn(2), OAK, 0, foot + 2.02, 3.0, 0, 0.35, 0, [1.7, 0.12, 0.75]);
  for (const [y, z, a] of [[5.0, 2.28, 0], [6.9, 2.04, 0], [5.6, 2.2, 1.6], [5.6, 2.2, -1.6]]) { const s = Math.sin(a), c = Math.cos(a); pile.put(hewn(1), 0x4a3524, s * z, foot + y - 0.5, c * z, a, -0.12, 0, [0.86, 1.06, 0.16]); pile.put(hewn(1), 0xffc878, s * (z + 0.06), foot + y - 0.4, c * (z + 0.06), a, -0.12, 0, [0.62, 0.82, 0.14]); for (const bar of [0, 1]) pile.put(hewn(2), 0x4a3524, s * (z + 0.12), foot + y - 0.4 + (bar ? 0.38 : 0), c * (z + 0.12), a, -0.12, 0, bar ? [0.62, 0.06, 0.1] : [0.06, 0.82, 0.1]); }
  // (its cap: boards bent to a point on a kerb, and the tail pole it's winded by)
  const cap = foot + 8.4;
  pile.put(shapes.cylinder(2.12, 2.12, 0.3, 28).translate(0, 0.15, 0), 0x5e452d, 0, cap - 0.1, 0);
  for (let k = 0; k < 26; k++) { const a = k / 26 * TAU, a1 = (k + 1) / 26 * TAU, tone = [new Color([0x6f5a43, 0x7d664c, 0x645039][k % 3]).multiplyScalar(0.8 + rng() * 0.35)], ring = [[2.2, 0.16], [2.02, 0.85], [1.45, 1.6], [0.7, 2.1], [0.03, 2.38]]; for (let j = 0; j < 4; j++) { const [r0, y0] = ring[j], [r1, y1] = ring[j + 1], p = (t: number, r: number, y: number): [number, number, number] => [Math.sin(t) * r, cap + y, Math.cos(t) * r]; pile.face([p(a, r0, y0), p(a1, r0, y0), p(a, r1, y1), p(a, r1, y1), p(a1, r0, y0), p(a1, r1, y1)], tone); } }
  pile.put(shapes.sphere(0.16, 8, 6), 0x3a3733, 0, cap + 2.42, 0);
  for (const s of [-1, 1]) pile.put(hewn(1), OAK, s * 0.9, cap - 2.9, -4.1, 0, 0.52, s * 0.16, [0.13, 5.6, 0.13]);
  // (sacks and a grindstone at its foot, the miller's cart, his cottage and his ricks)
  for (let k = 0; k < 6; k++) pile.put(shapes.sphere(0.5, 9, 7).scale(0.62, 0.9, 0.55), (_x, y, _z, into) => into.set(0xc3ab7c).multiplyScalar(0.8 + 0.4 * y), 1.5 + (k % 3) * 0.5, foot + 0.32 + Math.floor(k / 3) * 0.45, 3.05 + (k % 2) * 0.1, k);
  pile.put(shapes.cylinder(0.72, 0.72, 0.2, 18).rotateX(Math.PI / 2), stone(0x9a9384, 2), -1.7, foot + 0.62, 3.05, 0.2, -0.22);
  const [kx, kz] = [5.4, 6.6], ky = lies(kx, kz) + 0.1;
  pile.put(hewn(2), 0x8a6a48, kx, ky + 0.72, kz, 0.5, 0.04, 0, [1.5, 0.12, 2.7]);
  for (const s of [-1, 1]) { pile.put(hewn(3), 0x7a5c3e, kx + Math.cos(0.5) * 0.74 * s, ky + 0.8, kz - Math.sin(0.5) * 0.74 * s, 0.5, 0.04, 0, [0.07, 0.5, 2.7]); pile.put(shapes.torus(0.62, 0.065, 6, 20).rotateY(Math.PI / 2), 0x5b4129, kx + Math.cos(0.5) * 0.92 * s, ky + 0.62, kz - Math.sin(0.5) * 0.92 * s, 0.5); for (let k = 0; k < 4; k++) pile.put(shapes.box(0.05, 1.2, 0.05), 0x6e5236, kx + Math.cos(0.5) * 0.92 * s, ky + 0.62, kz - Math.sin(0.5) * 0.92 * s, 0.5, k * Math.PI / 4); pile.put(hewn(1), 0x7a5c3e, kx + Math.cos(0.5) * 0.5 * s + Math.sin(0.5) * 2.2, ky + 0.42, kz - Math.sin(0.5) * 0.5 * s + Math.cos(0.5) * 2.2, 0.5, 0.18, 0, [0.08, 0.08, 2.1]); }
  for (let k = 0; k < 5; k++) pile.put(shapes.sphere(0.5, 9, 7).scale(0.7, 0.62, 1), (_x, y, _z, into) => into.set(0xc9a24f).multiplyScalar(0.72 + 0.5 * y), kx + (k % 2 - 0.5) * 0.7, ky + 1.1 + (k > 2 ? 0.4 : 0), kz + (k % 3 - 1) * 0.75, k);
  croft(pile, rng, -8.6, lies(-8.6, -2.6) - 0.1, -2.6, 0.45);
  for (const [x, z, s] of [[8.2, 0.6, 1.05], [10.6, -1.4, 0.95], [9.7, 2.6, 0.8]]) rick(pile, x, lies(x, z) - 0.05, z, s);
  // (cattle on the green behind, a fence round them, a hedge's worth of trees)
  railed(pile, [[-9, -9.5], [-3, -12.5], [6, -12.5], [9.5, -8]], () => 0);
  railed(pile, [[-23.6, 17.4], [-15.6, 18.8], [-8.6, 19.9], [-3, 20.2]], () => 0);
  railed(pile, [[2.6, 20.2], [10, 19.6], [17, 18.6], [24.4, 17.2]], () => 0);
  for (const [x, z] of [[-3, -17], [1.6, -15.4], [5.4, -18.6], [-6.5, -20]]) grazer(pile, rng, x, 0, z, rng() * 6, true);
  for (const [x, z, high] of [[-24.5, -7, 7], [-21.5, -20, 8], [-8, -23, 7.5], [9, -23.5, 8], [24, -19, 8.5], [27, -5, 6.5], [-11.6, -4.6, 4.6]]) broadleaf(pile, rng, x, Math.max(0, lies(x, z)), z, high, [0x5f7a35, 0x6d8038, 0x587030][Math.floor(rng() * 3)]);
  for (let k = 0; k < 90; k++) { const a = rng() * TAU, r = 3.6 + rng() * 9, x = Math.sin(a) * r, z = Math.cos(a) * r; tuft(pile, rng, x, lies(x, z), z, 6, 0.6, 0.4, k % 4 ? 0x74853f : 0xb09a56, 0.045); }
  pile.lay(b, H);
  sails(b, H, cap, kit);
}

/** Its four sails on their shaft: a stock each way, a lattice off each arm, its cloth spread on it and lashed. */
function sails(b: Blocks, H: HouseMats, cap: number, kit: PlaceKit): void {
  const node = new Node(), pile = new Pile();
  node.position.set(0, cap + 0.75, 2.55);
  node.rotation.x = -0.1;
  node.userData.noMerge = true;
  b.g.add(node);
  pile.put(shapes.cylinder(0.2, 0.24, 1.7, 10).rotateX(Math.PI / 2), OAK, 0, 0, -0.6);
  pile.put(shapes.sphere(0.27, 10, 8), 0x3a3733, 0, 0, 0.26);
  for (let k = 0; k < 4; k++) {
    const turn = k * Math.PI / 2 + 0.4, c = Math.cos(turn), s = Math.sin(turn), put = (kind: number, tone: Tone, x: number, y: number, z: number, size: readonly [number, number, number]): void => pile.put(hewn(kind), tone, x * c - y * s, x * s + y * c, z, 0, 0, turn, size);
    put(1, 0x7a5a3a, 0, 0, 0, [0.19, 6.1, 0.15]);
    for (let bar = 0; bar < 12; bar++) put(bar, 0x8a6a48, 0.5, 1.25 + bar * 0.42, 0.05 - bar * 0.004, [1.25, 0.05, 0.05]);
    for (const x of [0.42, 0.78, 1.1]) put(2, 0x8a6a48, x, 1.25, 0.03, [0.045, 4.65, 0.045]);
    // (its cloth bellies a little between the bars, a patch in one of them)
    const cloth = (n: number, x: number): [number, number, number] => { const y = 1.35 + n * 0.445, z = 0.085 + 0.07 * Math.sin(n * 1.9 + k) + (x > 0.6 ? 0.03 : 0); return [x * c - y * s, x * s + y * c, z]; };
    for (let n = 0; n < 10; n++) for (const [x0, x1] of [[0.1, 0.62], [0.62, 1.1]]) {
      const q = [cloth(n, x0), cloth(n, x1), cloth(n + 1, x1), cloth(n + 1, x0)], tone = [new Color(n === 4 && k === 1 && x0 > 0.3 ? 0xb9875a : 0xe4d8bd).multiplyScalar(0.84 + 0.14 * Math.sin(n * 2.1 + k))];
      pile.face([q[0], q[1], q[2], q[0], q[2], q[3]], tone);
      pile.face([q[0], q[2], q[1], q[0], q[3], q[2]], tone);
    }
  }
  pile.lay(new Blocks(node), H);
  kit.updaters.push((dt) => { node.rotation.z -= dt * TURNS; });
}

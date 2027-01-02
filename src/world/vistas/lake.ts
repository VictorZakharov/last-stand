// The lake the east watch looks out on: wind on its water, reeds and boulders along its shore, a ring of old stones on
// its island with a lintel or two still up, a fisherman's hut on piles with its boats and nets, and swans.
import { Attribute, Color, Geometry, LitMaterial, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { rustLook } from '../../engine/custom';
import { lakeLook } from '../../engine/looks/distance';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { seeThrough } from '../../core/seeThrough';
import { valueNoise3 } from '../../core/patterns';
import { skyOnWater } from '../fountain';
import { Blocks, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { boulderGeo } from '../rockGeo';
import { broadleaf, fir, firTone, hewn, ivy, Pile, stone, tuft } from './pile';

/** how far over the meadow the water stands (m): its blades grow under all that's out here */
const UP = 0.75;
const OAK = 0x6b4d31, GREY_WOOD = 0x857661;

/** The shore at the turn `a`, `grow` m out past it. */
const shore = (a: number, grow = 0): [number, number] => {
  const r = 1 + Math.sin(a * 3 + 1) * 0.09 + Math.sin(a * 5) * 0.05 + 0.02 * Math.sin(a * 11 + 2);
  return [Math.sin(a) * (24 * r + grow), Math.cos(a) * (13 * r + grow)];
};

function water(b: Blocks): void {
  const n = 96, rows = [0, 0.8, 2.2, 5, 9.5], at: number[] = [], uv: number[] = [], normal: number[] = [], index: number[] = [];
  for (let k = 0; k <= n; k++) rows.forEach((within, j) => {
    const [x, z] = shore(k / n * Math.PI * 2, -within), far = j === rows.length - 1;
    at.push(far ? x * 0.12 : x, 0.09, far ? z * 0.12 : z);
    uv.push(within, 0);
    normal.push(0, 1, 0);
    if (k === n || far) return;
    const p = k * rows.length + j, q = p + rows.length;
    index.push(p, q, p + 1, p + 1, q, q + 1);
  });
  const g = new Geometry();
  for (const [name, values, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2]] as const) g.setAttribute(name, new Attribute(Float32Array.from(values), size));
  g.setIndex(index);
  const mesh = new Mesh(g, rustLook(seeThrough(new LitMaterial({ color: 0x35606a, roughness: 0.12, metalness: 0.1 }), 'prop'), lakeLook(skyOnWater())));
  mesh.name = 'lake water';
  mesh.userData.noMerge = mesh.userData.noBake = true;
  b.g.add(mesh);
}

/** The bank: wet sand at the water, shingle over it, turf down its far side into the meadow. */
function bank(pile: Pile): void {
  const n = 120, rows: [grow: number, y: number, tone: number][] = [[-0.9, -0.05, 0x4d4630], [0, 0.1, 0x7a6a49], [0.8, 0.2, 0xa8946a], [2.1, 0.32, 0x9c8d66], [3.3, 0.24, 0x66733a], [5.4, -UP - 0.1, 0x55692e]];
  const point = (k: number, j: number): { p: [number, number, number]; c: Color } => {
    const a = (k % n) / n * Math.PI * 2, [grow, y, tone] = rows[j], w = (valueNoise3(Math.sin(a) * 9, Math.cos(a) * 9, j, 5) - 0.5), [x, z] = shore(a, grow + (j > 1 ? w * 1.6 : 0));
    return { p: [x, y + (j > 1 && j < 5 ? w * 0.16 : 0), z], c: new Color(tone).multiplyScalar(0.72 + 0.6 * valueNoise3(x * 1.3, z * 1.3, j, 6)) };
  };
  for (let k = 0; k < n; k++) for (let j = 0; j + 1 < rows.length; j++) {
    const [a, b, c, d] = [point(k, j), point(k, j + 1), point(k + 1, j), point(k + 1, j + 1)];
    pile.face([a.p, b.p, c.p, c.p, b.p, d.p], [a.c, b.c, c.c, c.c, b.c, d.c], [0, 1, 0.1]);
  }
}

/** The island: turf over rock, its old stones, each its own shape, two still bearing a lintel, one down. */
function isle(pile: Pile, rng: () => number, cx: number, cz: number): void {
  const n = 40, rings: [r: number, y: number, tone: number][] = [[6.6, -0.1, 0x5b5340], [5.9, 0.3, 0x7d725a], [5.2, 0.72, 0x5d7034], [3.4, 1.25, 0x68793a], [1.6, 1.42, 0x6d7c3f], [0, 1.45, 0x6d7c3f]];
  const lies = (k: number, j: number): { p: [number, number, number]; c: Color } => { const a = (k % n) / n * Math.PI * 2, [r, y, tone] = rings[j], w = valueNoise3(Math.sin(a) * 5, Math.cos(a) * 5, j * 0.7, 8) - 0.5; const q: [number, number, number] = [cx + Math.sin(a) * r * (1.15 + w * 0.5), y + (j && j < 5 ? w * 0.5 : 0), cz + Math.cos(a) * r * (0.9 + w * 0.4)]; return { p: q, c: new Color(tone).multiplyScalar(0.66 + 0.66 * valueNoise3(q[0] * 1.9, q[2] * 1.9, 3, 4)) }; };
  for (let k = 0; k < n; k++) for (let j = 0; j + 1 < rings.length; j++) { const [a, b, c, d] = [lies(k, j), lies(k, j + 1), lies(k + 1, j), lies(k + 1, j + 1)]; pile.face([a.p, c.p, b.p, c.p, d.p, b.p], [a.c, c.c, b.c, c.c, d.c, b.c]); }
  const stones = 9;
  for (let k = 0; k < stones; k++) {
    const a = k / stones * Math.PI * 2, x = cx + Math.sin(a) * 3.3, z = cz + Math.cos(a) * 3, high = 2.9 + rng() * 0.8 - (k === 4 ? 1.4 : 0);
    if (k === 6) { pile.put(hewn(k), stone(0x8f897c, k, 0.7), x + 0.5, 1.05, z + 0.4, a + 0.5, Math.PI / 2 - 0.12, 0, [1.0, 3, 0.55]); continue; }
    pile.put(hewn(k), stone([0x8f897c, 0x9b9585, 0x7f796c][k % 3], k, 0.5), x, 0.9, z, a, (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.12, [1.05 + rng() * 0.35, high, 0.62 + rng() * 0.2]);
    pile.put(hewn(k + 3), stone(0x89836f, k + 4, 0.6), x, 0.8 + high, z, a + 0.2, 0, 0, [0.72, 0.28, 0.45]);
    ivy(pile, rng, 16, 0.2, () => [x + (rng() - 0.5) * 0.9 * Math.cos(a) + Math.sin(a) * 0.38, 1 + rng() ** 2 * high * 0.7, z - (rng() - 0.5) * 0.9 * Math.sin(a) + Math.cos(a) * 0.38, a]);
  }
  // (a lintel from the second to the third, and from the eighth to the ninth)
  for (const k of [1, 7]) { const a = (k + 0.5) / stones * Math.PI * 2; pile.put(hewn(k), stone(0x98917f, k + 9, 0.6), cx + Math.sin(a) * 3.15, 4.05, cz + Math.cos(a) * 2.85, a, 0, 0.03, [3.2, 0.55, 0.75]); }
  pile.put(hewn(2), stone(0x857f70, 40, 0.8), cx, 1.35, cz, 0.4, 0, 0, [1.7, 0.6, 1]);
  broadleaf(pile, rng, cx - 5.1, 0.5, cz - 1.6, 5.6, 0x5a7436);
  pile.put(fir(1), firTone(0.95, 7), cx + 4.6, 0.55, cz - 1.8, 1, 0, 0.05, [6, 7, 6]);
  for (let k = 0; k < 22; k++) { const a = rng() * 6.28, r = 2 + rng() * 3.4; tuft(pile, rng, cx + Math.sin(a) * r, 1.15 - r * 0.1, cz + Math.cos(a) * r * 0.9, 8, 0.6, 0.35, 0x7d8c45); }
  for (let k = 0; k < 14; k++) { const a = rng() * 6.28; pile.put(boulderGeo(200 + k, 1, 1), stone(0x807968, k, 0.5), cx + Math.sin(a) * 7.1, 0, cz + Math.cos(a) * 5.7, rng() * 6, 0, 0, 0.3 + rng() * 0.45); }
}

/** A rowing boat by its ribs' curve, `tone` painted, at the bow a painter's ring; oars laid in it. */
function boat(pile: Pile, x: number, y: number, z: number, turn: number, tone: number): void {
  const n = 12, half = 1.75, c = Math.cos(turn), s = Math.sin(turn), on = (px: number, py: number, pz: number): [number, number, number] => [x + px * c + pz * s, y + py, z + pz * c - px * s];
  const side = (t: number): number => 0.66 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4)), sheer = (t: number): number => 0.42 + 0.2 * t * t, out = new Color(tone), within = new Color(0x8a6a47), rim = new Color(0xc9b48c);
  for (let k = 0; k < n; k++) {
    const [t0, t1] = [k, k + 1].map((i) => i / n * 2 - 1);
    for (const w of [-1, 1]) {
      const a = on(w * side(t0), sheer(t0), t0 * half), b = on(w * side(t1), sheer(t1), t1 * half), d = on(w * side(t0) * 0.45, -0.05, t0 * half * 0.86), e = on(w * side(t1) * 0.45, -0.05, t1 * half * 0.86), order = w > 0 ? [d, a, e, e, a, b] : [d, e, a, e, b, a];
      pile.face(order, [out]);
      pile.face([...order].reverse(), [within]);
      const a1 = on(w * (side(t0) + 0.05), sheer(t0) + 0.03, t0 * half), b1 = on(w * (side(t1) + 0.05), sheer(t1) + 0.03, t1 * half);
      pile.face(w > 0 ? [a, b, a1, a1, b, b1] : [a, a1, b, a1, b1, b], [rim], [0, 1, 0]);
    }
    const fl = on(0.3 * side(t0), 0.03, t0 * half * 0.86), fr = on(-0.3 * side(t0), 0.03, t0 * half * 0.86), gl = on(0.3 * side(t1), 0.03, t1 * half * 0.86), gr = on(-0.3 * side(t1), 0.03, t1 * half * 0.86);
    pile.face([fl, fr, gl, gl, fr, gr], [within], [0, 1, 0]);
  }
  for (const pz of [-0.55, 0.45]) { const [px, py, q] = on(0, 0.26, pz); pile.put(hewn(1), 0xa3845a, px, py, q, turn, 0, 0, [1.12, 0.06, 0.26]); }
  for (const w of [-0.18, 0.2]) { const [px, py, q] = on(w, 0.4, 0.1); pile.put(hewn(2), 0xb99a68, px, py, q, turn + w * 0.4, 0.05, 0, [0.06, 0.05, 2.7]); }
}

/** The fisherman's: a hut on piles over the shallows, planks silvered, its landing, his racks of net, his boats. */
function fisher(pile: Pile, rng: () => number): void {
  const [x, z] = [13.4, -8.6], put = (kind: number, tone: Parameters<Pile['put']>[1], px: number, y: number, pz: number, size: readonly [number, number, number], tip = 0, roll = 0): void => pile.put(hewn(kind), tone, x + px, y, z + pz, 0, tip, roll, size);
  const plank = (k: number): number => [GREY_WOOD, 0x786a56, 0x91836c][k % 3];
  for (const px of [-2.1, 0, 2.1]) for (const pz of [-1.6, 1.6, 3]) put(1, OAK, px, -0.6, pz, [0.22, 1.75, 0.22]);
  for (let k = 0; k < 13; k++) put(k, plank(k), 0, 1.02, -1.9 + k * 0.42, [4.9, 0.1, 0.38]);
  for (let k = 0; k < 11; k++) for (const face of [-1, 1]) put(k, plank(k + 1), -1.95 + k * 0.39, 1.1, face === 1 ? 1.45 : -1.7, [0.36, 1.95 + rng() * 0.05, 0.08]);
  for (let k = 0; k < 8; k++) for (const face of [-1, 1]) put(k, plank(k), face * 2.1, 1.1, -1.5 + k * 0.41, [0.08, 2.05 + (1 - Math.abs(k - 3.5) / 3.5) * 0.85, 0.38]);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) put(k, [0x5f5a4b, 0x6d6553, 0x545244][k % 3], 0, 2.95 + 0.98 * (1 - k / 6) - 0.06, s * (k + 0.5) * 0.36 - 0.12, [4.9, 0.1, 0.46], s * 0.46);
  put(0, 0x3a2a1c, -0.7, 1.12, 1.5, [0.85, 1.6, 0.07]);
  put(0, 0x4a3524, 0.95, 1.75, 1.5, [0.95, 0.75, 0.07]);
  put(0, 0xffc878, 0.95, 1.83, 1.54, [0.74, 0.58, 0.06]);
  put(4, stone(0x7f796c, 4), 1.6, 3, -0.9, [0.5, 1.7, 0.5]);
  // (the walk from it to the bank, and the net hung to dry on its landing)
  for (let k = 0; k < 12; k++) pile.put(hewn(k), plank(k), x + 3 + k * 0.42, 1 - k * 0.03, z - 0.4 - k * 0.05, 0, 0, 0, [0.38, 0.09, 1.1]);
  const mesh = new Color(0x4f4a3a);
  for (let k = 0; k < 16; k++) for (const lean of [-1, 1]) { const a: [number, number, number] = [x - 2.2 + k * 0.16, 2.5 - Math.sin(k / 15 * Math.PI) * 0.25, z + 3.1], b: [number, number, number] = [a[0] + lean * 0.35, 1.25, a[2] + 0.1]; pile.face([a, b, [b[0] + 0.035, b[1], b[2]], a, [b[0] + 0.035, b[1], b[2]], b], [mesh], [0, 0.2, 1]); }
  for (const px of [-2.3, 0.35]) put(1, OAK, px, 1, 3.1, [0.1, 1.6, 0.1]);
  boat(pile, x - 3.6, 0.02, z + 1.4, 0.35, 0x6f3527);
}

/** A swan on the water, its neck in an S. */
function swan(): Geometry[] {
  const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
  return [shapes.sphere(0.5, 12, 8).scale(0.62, 0.46, 1.1).translate(0, 0.16, 0), shapes.cone(0.24, 0.55, 8).rotateX(-2.1).translate(0, 0.3, -0.6), taperTube([v(0, 0.2, 0.42), v(0, 0.42, 0.62), v(0, 0.72, 0.5), v(0, 0.95, 0.5), v(0, 1.0, 0.64)], (t) => 0.085 * (1 - t * 0.45), 14, 7), shapes.sphere(0.075, 8, 6).scale(0.8, 0.85, 1.35).translate(0, 1.0, 0.68)];
}

export function lake(land: Blocks, H: HouseMats, rng: () => number, kit: PlaceKit): void {
  const b = land.at(0, UP, 0), pile = new Pile();
  water(b);
  bank(pile);
  isle(pile, rng, -3, -2.5);
  fisher(pile, rng);
  // (a jetty from the near shore, its planks laid by hand, a boat tied either side)
  const c = Math.cos(0.3), s = Math.sin(0.3), on = (x: number, z: number): [number, number] => [9 + x * c + z * s, 11.5 + z * c - x * s];
  for (let k = 0; k < 17; k++) { const [x, z] = on((rng() - 0.5) * 0.12, 3.6 - k * 0.47); pile.put(hewn(k), k % 3 ? GREY_WOOD : 0x94805f, x, 0.56, z, 0.3 + (rng() - 0.5) * 0.05, 0, 0, [1.7, 0.09, 0.42]); }
  for (const w of [-1, 1]) for (const z of [3, 0.6, -1.8, -4.1]) { const [x, q] = on(w * 0.82, z); pile.put(hewn(3), OAK, x, -0.5, q, 0.3, 0, 0, [0.19, z < -4 ? 1.95 : 1.55, 0.19]); }
  // Mooring coils and a line of floats on the working side of the landing.
  for (const [w, d] of [[-0.82, -4.1], [0.82, -1.8], [0.82, 0.6]]) {
    const [x, z] = on(w, d);
    for (let i = 0; i < 4; i++)
      pile.put(shapes.torus(0.146, 0.023, 5, 13), 0xb19a68, x, 0.74 + i * 0.04, z, 0, Math.PI / 2);
  }
  for (let i = 0; i < 19; i++) {
    const [x, z] = on(-4.3 - Math.sin(i * 0.23) * 0.52, 2.4 - i * 0.62);
    pile.put(shapes.sphere(0.094, 7, 4), i % 4 ? 0xc7ae7c : 0x97422e, x, 0.055, z, 0);
  }
  const [bx, bz] = on(2, -1.6), [ox, oz] = on(-2.1, -2.8);
  boat(pile, bx, 0.02, bz, 0.42, 0x7a3b2c);
  boat(pile, ox, 0.02, oz, 0.12, 0x3f5c66);
  // (reeds in beds along the shore, boulders and drift between them, lilies in the lee)
  for (let k = 0; k < 120; k++) {
    const a = rng() * 6.283;
    if (valueNoise3(Math.sin(a) * 4, Math.cos(a) * 4, 2, 3) < 0.46 || (Math.cos(a) > 0.82 && Math.abs(Math.sin(a) - 0.38) < 0.2)) continue;
    const [x, z] = shore(a, -0.7 + rng() * 1.2);
    tuft(pile, rng, x, 0, z, 12, 1.7, 0.75, 0x7f8a44, 0.045);
    for (let j = 0; j < 3; j++) pile.put(hewn(j), 0x5a3420, x + (rng() - 0.5) * 1.1, 1.35 + rng() * 0.35, z + (rng() - 0.5) * 1.1, 0, 0, (rng() - 0.5) * 0.2, [0.09, 0.32, 0.09]);
  }
  for (let k = 0; k < 46; k++) { const [x, z] = shore(rng() * 6.283, -0.6 + rng() * 2.4); pile.put(boulderGeo(120 + k % 9, 1, 1), stone([0x8d8573, 0x746e60, 0x9c9482][k % 3], k, 0.3), x, 0.12, z, rng() * 6, 0, 0, 0.16 + rng() ** 3 * 0.7); }
  const pad = [new Color(0x587a35), new Color(0x6b8a3e)];
  for (let k = 0; k < 60; k++) { const a = 5.1 + rng() * 0.8, [x, z] = shore(a, -1.6 - rng() * 2.6), r = 0.22 + rng() * 0.2, corners: [number, number, number][] = []; for (let j = 0; j < 6; j++) corners.push([x, 0.115, z], [x + Math.sin(j * 1.02) * r, 0.115, z + Math.cos(j * 1.02) * r], [x + Math.sin((j + 1) * 1.02) * r, 0.115, z + Math.cos((j + 1) * 1.02) * r]); pile.face(corners, [pad[k % 2]], [0, 1, 0]); }
  // (willows and alders behind it)
  for (const [x, z, high] of [[-27, -7, 7], [-23, -13, 8], [-13, -17.5, 8.5], [3, -19, 9], [23, -14, 8], [29, -7, 7.5], [31, 3, 6.5]]) broadleaf(pile, rng, x, -0.6, z, high, [0x6b8038, 0x5d7634, 0x78883f][Math.floor(rng() * 3)]);
  pile.lay(b, H);
  // (three swans, going round at their leisure)
  const birds: Node[] = [];
  for (let k = 0; k < 3; k++) {
    const node = new Node(), one = new Blocks(node);
    swan().forEach((g, part) => { one.mesh(g, H.dressed, part === 3 ? (_x, _y, z, into) => into.set(z > 0.72 ? 0xd9782c : 0xf4f1ea) : 0xf4f1ea).castShadow = false; });
    node.userData.noMerge = true;
    node.scale.setScalar(1.15);
    b.g.add(node);
    birds.push(node);
  }
  let t = 0;
  kit.updaters.push((dt) => {
    t += dt;
    birds.forEach((node, k) => {
      const a = t * 0.035 + k * 0.16, x = 7 + Math.sin(a) * 9.5 + k * 0.5, z = 3.4 + Math.cos(a) * 2.6 + k * 0.7;
      node.position.set(x, 0.1 + Math.sin(t * 1.3 + k * 2) * 0.012, z);
      node.rotation.y = Math.atan2(Math.cos(a) * 9.5, -Math.sin(a) * 2.6);
    });
  });
}

// The village's birds as they're made (from Kenneth: "add birds that fly around... I expect quality models for birds"):
// robins, goldfinches, blackbirds, doves, magpies and swallows. Each has a body of its kind's own shape, a round head
// with a bill and wet eyes, a wing folded on its side in rows of coverts over its flight feathers, the same wing spread,
// each of its nineteen feathers a vane of its own, a tail that fans, and legs with toes. All of them are one mesh
// that a shader poses (engine/looks/birds.ts), by where each part hangs from: built here standing, looking along +z, in
// its body's lengths, its feet on y 0.
import { InstancedGeometry, floats } from '../../engine/api/index.ts';

export type BirdKind = 'robin' | 'finch' | 'blackbird' | 'dove' | 'magpie' | 'swallow';
export const BIRD_KINDS: readonly BirdKind[] = ['robin', 'finch', 'blackbird', 'dove', 'magpie', 'swallow'];

/** A kind's shape: how long its body is (m), how round, how big its head and how far its bill, its tail's length and how
 *  forked (-1 round, 1 deeply), its wing's reach and depth, its legs' length (its body's lengths). */
export interface BirdShape { body: number; round: number; head: number; bill: readonly [long: number, deep: number]; tail: readonly [long: number, fork: number]; wing: readonly [reach: number, deep: number]; legs: number }
export const BIRDS: Record<BirdKind, BirdShape> = {
  robin: { body: 0.128, round: 1.12, head: 1.08, bill: [0.17, 0.036], tail: [0.62, 0], wing: [1.12, 0.56], legs: 0.34 },
  finch: { body: 0.118, round: 1.0, head: 1.0, bill: [0.17, 0.07], tail: [0.56, 0.3], wing: [1.18, 0.52], legs: 0.26 },
  blackbird: { body: 0.185, round: 0.98, head: 0.88, bill: [0.27, 0.05], tail: [0.86, -0.2], wing: [1.2, 0.54], legs: 0.34 },
  dove: { body: 0.225, round: 1.08, head: 0.7, bill: [0.16, 0.04], tail: [0.72, -0.3], wing: [1.3, 0.56], legs: 0.2 },
  magpie: { body: 0.215, round: 0.98, head: 0.86, bill: [0.27, 0.08], tail: [1.42, -1], wing: [1.12, 0.6], legs: 0.36 },
  swallow: { body: 0.122, round: 0.82, head: 0.9, bill: [0.09, 0.04], tail: [0.8, 1], wing: [1.75, 0.42], legs: 0.12 },
};

/** the parts it's posed by, as the shader numbers them */
export const PART = { body: 0, head: 1, folded: 2, spread: 3, tail: 4, leg: 5, eye: 6, bill: 7 } as const;
/** where they hang from, of a body one long with its middle at the origin: its neck, its shoulder, its tail's root */
export const HANGS = { neck: [0, 0.13, 0.33], shoulder: [0.17, 0.1, 0.24], tail: [0, 0.05, -0.43] } as const;
/** its left leg as made (the right's the other side): its hip in its thigh's feathers, its ankle, bent back, and how far
 *  over what it stands on its toes come together */
export const LEG = { hip: [0.085, -0.11, 0], ankle: [0.085, -0.225, -0.049], toes: 0.014 } as const;

class Shell {
  readonly at: number[] = []; readonly normal: number[] = []; readonly uv: number[] = []; readonly colour: number[] = []; readonly index: number[] = [];
  constructor(private readonly bird: number) {}
  /** which bird and part, how far along a feather it is; how far across it, its shade, and a dice of its own */
  put(part: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, along = 0, across = 0.5, shade = 1, dice = 0): number {
    this.at.push(x, y, z);
    this.normal.push(nx, ny, nz);
    this.uv.push(this.bird * 16 + part, along);
    this.colour.push(across, shade, dice);
    return this.at.length / 3 - 1;
  }
}

/** Rings along z closed into a body: each at `z`, `up` over and `down` under its middle `y`, `wide` across. */
function lofted(s: Shell, part: number, rings: readonly (readonly [z: number, y: number, up: number, down: number, wide: number])[], sides: number): void {
  let before: number[] = [];
  rings.forEach(([z, y, up, down, wide], k) => {
    const [z0, y0, up0, down0, wide0] = rings[Math.max(0, k - 1)], [z1, y1, up1, down1, wide1] = rings[Math.min(rings.length - 1, k + 1)], row: number[] = [];
    const slope = ((up0 + down0 + wide0 * 2) - (up1 + down1 + wide1 * 2)) / 4 / Math.max(1e-3, Math.abs(z1 - z0)) * Math.sign(z0 - z1), lifts = (y1 - y0) / (z1 - z0 || 1);
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 6.28319, u = Math.cos(a), o = Math.sin(a), h = u > 0 ? up : down;
      const nx = o / Math.max(0.02, wide), ny = u / Math.max(0.02, h), long = Math.hypot(nx, ny);
      row.push(s.put(part, o * wide, y + u * h, z, nx / long, ny / long, -slope - ny / long * lifts, k / (rings.length - 1), i / sides));
    }
    if (k) for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      s.index.push(before[i], before[n], row[i], before[n], row[n], row[i]);
    }
    before = row;
  });
}

/** A feather's vane from its root at `at`, `long` along `way` (unit, x and z), `wide` across, its tip rounded, hollowed a
 *  little and drooped by `droop` at its tip; `lift` its height from its neighbours. */
function vane(s: Shell, part: number, at: readonly [number, number, number], way: readonly [number, number], long: number, wide: number, droop: number, shade: number, dice: number, tip = 0.5): void {
  const rows = 4, [dx, dz] = way;
  let before: number[] = [];
  for (let k = 0; k <= rows; k++) {
    const t = k / rows, w = wide * Math.min(1, 0.45 + t * 2) * (t > 1 - tip * 0.5 ? Math.sqrt(Math.max(0.02, 1 - ((t - 1 + tip * 0.5) / (tip * 0.5)) ** 2)) : 1), row: number[] = [];
    for (const [side, rise] of [[-0.42, -0.05], [0, 0.03], [0.58, -0.05]] as const) {
      row.push(s.put(part, at[0] + dx * long * t + dz * w * side, at[1] + rise * wide - droop * t * t, at[2] + dz * long * t - dx * w * side, side * 0.5 * dz, 1, -side * 0.5 * dx, t, side + 0.42, shade, dice));
    }
    if (k) for (const i of [0, 1]) s.index.push(before[i], row[i], before[i + 1], before[i + 1], row[i], row[i + 1]);
    before = row;
  }
}

function sphere(s: Shell, part: number, x: number, y: number, z: number, r: readonly [number, number, number], round: number, up: number, dice = 0): void {
  const first = s.at.length / 3;
  for (let j = 0; j <= up; j++) for (let i = 0; i <= round; i++) {
    const b = Math.PI * j / up, a = 6.28319 * i / round, nx = Math.sin(b) * Math.sin(a), ny = Math.cos(b), nz = Math.sin(b) * Math.cos(a);
    s.put(part, x + nx * r[0], y + ny * r[1], z + nz * r[2], nx, ny, nz, j / up, i / round, 1, dice);
    if (j && i) { const c = first + j * (round + 1) + i, d = c - round - 1; s.index.push(d - 1, c - 1, d, d, c - 1, c); }
  }
}

/** Its body, breast to rump, before it's rounded by its kind: rings at z, their middle's height, how far over and under it
 *  they reach, and how wide. */
const TRUNK: readonly (readonly [z: number, y: number, up: number, down: number, wide: number])[] = [
  [0.47, 0.13, 0.03, 0.05, 0.05], [0.44, 0.1, 0.09, 0.11, 0.115], [0.37, 0.06, 0.145, 0.155, 0.165], [0.27, 0.02, 0.175, 0.19, 0.2], [0.14, -0.01, 0.185, 0.21, 0.215],
  [0, -0.02, 0.18, 0.205, 0.21], [-0.14, -0.015, 0.165, 0.18, 0.19], [-0.27, 0.005, 0.135, 0.14, 0.15], [-0.38, 0.03, 0.1, 0.095, 0.105], [-0.47, 0.045, 0.065, 0.055, 0.065], [-0.56, 0.05, 0.028, 0.025, 0.03],
];

function bird(s: Shell, { round, head, bill, tail, wing, legs }: BirdShape): void {
  const { body: BODY, head: HEAD, folded: FOLDED, spread: SPREAD, tail: TAIL, leg: LEG, eye: EYE, bill: BILL } = PART;
  // (its body: full at the breast, drawn in to its rump, its back flatter than its belly)
  const b = (z: number, y: number, up: number, down: number, wide: number) => [z, y, up * round, down * round, wide * round] as const;
  lofted(s, BODY, TRUNK.map((ring) => b(...ring)), 18);
  // (its head: a round skull run down into its neck, its cheeks full, and its brow over its bill)
  const [, ny, nz] = HANGS.neck, h = (z: number, y: number, up: number, down: number, wide: number) => [nz + z * head, ny + y * head, up * head, down * head, wide * head] as const;
  lofted(s, HEAD, [
    h(-0.25, -0.16, 0.05, 0.07, 0.07), h(-0.2, -0.1, 0.12, 0.13, 0.14), h(-0.12, 0, 0.14, 0.17, 0.152), h(-0.04, 0.07, 0.14, 0.18, 0.152), h(0.05, 0.12, 0.146, 0.2, 0.168), h(0.13, 0.145, 0.13, 0.155, 0.155),
    h(0.2, 0.145, 0.1, 0.1, 0.118), h(0.245, 0.135, 0.058, 0.058, 0.07), h(0.268, 0.13, 0.03, 0.032, 0.038),
  ], 16);
  const face = nz + 0.225 * head, beak = ny + 0.13 * head, [long, deep] = bill;
  for (const [dir, drop] of [[1, 0.02], [-1, 0.004]] as const) {
    let before: number[] = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, r = deep * head * (1 - t) ** 0.75 + 0.002, y = beak + dir * 0.004 - drop * t * t, z = face + long * (dir > 0 ? 1 : 0.92) * t, row: number[] = [];
      for (let i = 0; i <= 5; i++) { const a = Math.PI * i / 5, o = Math.cos(a), u = Math.sin(a) * dir; row.push(s.put(BILL, o * r * 1.05, y + u * r, z, o, u, 0.2, t, i / 5, dir > 0 ? 1 : 0.8)); }
      if (k) for (let i = 0; i < 5; i++) s.index.push(...(dir > 0 ? [before[i], row[i], before[i + 1], before[i + 1], row[i], row[i + 1]] : [before[i], before[i + 1], row[i], before[i + 1], row[i + 1], row[i]]));
      before = row;
    }
  }
  for (const side of [-1, 1]) {
    sphere(s, EYE, side * 0.134 * head, ny + 0.175 * head, nz + 0.135 * head, [0.026 * head, 0.036 * head, 0.036 * head], 12, 8);
    foldedWing(s, FOLDED, side, round, wing);
    spreadWing(s, SPREAD, side, wing);
    leg(s, LEG, side, legs);
  }
  // (its tail: twelve feathers, the middle ones on top)
  const [tlong, fork] = tail, [, ty, tz] = HANGS.tail;
  for (let k = 5; k >= 0; k--) for (const side of [-1, 1]) {
    const out = (k + 0.5) / 5.5, a = side * out * 0.34, shape = fork > 0 ? 1 - fork * 0.55 * (1 - out ** (fork > 0.8 ? 3 : 1.6)) : 1 + fork * 0.62 * out ** 1.3;
    vane(s, TAIL, [side * out * 0.035, ty - out * 0.012 - 0.004 * k, tz + 0.03], [Math.sin(a), -Math.cos(a)], tlong * shape + 0.05, fork > 0.8 && k === 5 ? 0.05 : 0.105, 0.012, 1 - 0.05 * (k % 2), side * out, fork > 0.8 && k === 5 ? 1.8 : 0.4);
  }
}

/** A wing shut on its side: a shell of small coverts at its shoulder, two rows of greater ones, its secondaries over its
 *  back and its primaries drawn together past its rump. */
function foldedWing(s: Shell, part: number, side: number, round: number, [reach]: readonly [number, number]): void {
  // (its flank under a feather, as wide as its body is there: laid by one round of its own, the wing stood off its back
  // and its shoulder like a shell)
  const flank = (z: number, y: number): number => {
    let k = 1;
    while (k < TRUNK.length - 1 && TRUNK[k][0] > z) k++;
    const [a, b] = [TRUNK[k - 1], TRUNK[k]], t = Math.min(1, Math.max(0, (a[0] - z) / (a[0] - b[0]))), at = (i: number): number => a[i] + (b[i] - a[i]) * t;
    const over = (y - at(1)) / ((y > at(1) ? at(2) : at(3)) * round);
    return at(4) * round * Math.sqrt(Math.max(0.3, 1 - over * over));
  };
  const lay = (z: number, y: number, long: number, wide: number, turn: number, out: number, shade: number, row: number): void => {
    // (each feather laid back along its side, its flat out: a vane stood on edge, its root under those before it)
    const rows = 3, way = [-Math.cos(turn), -Math.sin(turn)], first: number[][] = [];
    for (let k = 0; k <= rows; k++) {
      const t = k / rows, w = wide * Math.min(1, 0.6 + t * 1.4) * (t > 0.6 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.6) / 0.4) ** 2)) : 1), at: number[] = [];
      for (const e of [-0.5, 0, 0.5]) {
        const pz = z + way[0] * long * t - way[1] * w * e, py = y + way[1] * long * t + way[0] * w * e, over = (py + 0.02) / (0.2 * round);
        const px = Math.max(0.03, flank(pz, py)) + 0.003 + out * (0.15 + 0.85 * Math.min(1, t * 1.5)) + (e === 0 ? 0.005 : 0);
        at.push(s.put(part, side * px, py, pz, side * 0.92, 0.36 * Math.sign(over) * Math.min(1, Math.abs(over)) + 0.1, e * 0.4, t, e + 0.5, shade, row));
      }
      if (k) for (const i of [0, 1]) s.index.push(...(side > 0 ? [first[k - 1][i], at[i], first[k - 1][i + 1], first[k - 1][i + 1], at[i], at[i + 1]] : [first[k - 1][i], first[k - 1][i + 1], at[i], first[k - 1][i + 1], at[i + 1], at[i]]));
      first.push(at);
    }
  };
  const past = 0.5 + (reach - 1.1) * 0.55;
  for (let k = 0; k < 5; k++) lay(-0.12 - k * 0.012, 0.035 + k * 0.012, past - k * 0.05, 0.075, 0.05 - k * 0.012, 0.008 + k * 0.0018, 0.95 - 0.05 * (k % 2), 0.95);
  for (let k = 0; k < 6; k++) lay(0.08 - k * 0.022, -0.045 + k * 0.034, 0.44 - k * 0.022, 0.085, 0.02 + k * 0.01, 0.015 + k * 0.0015, 0.96 - 0.05 * (k % 2), 0.72);
  for (let k = 0; k < 6; k++) lay(0.18 - k * 0.012, -0.075 + k * 0.042, 0.2, 0.078, 0.12 - k * 0.03, 0.02, 1 - 0.04 * (k % 2), 0.48);
  for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) lay(0.27 - row * 0.055, -0.07 + k * 0.038 + row * 0.012, 0.125, 0.068, 0.2 - k * 0.05, 0.024 - row * 0.002, 1, 0.2);
}

/** A wing spread out flat from its shoulder: its arm under rows of coverts, its secondaries back off its forearm and its
 *  primaries off its hand, the outmost longest. `along` a vane of its own is kept for its feather; how far out, its x. */
function spreadWing(s: Shell, part: number, side: number, [reach, deep]: readonly [number, number]): void {
  const [sx, sy, sz] = HANGS.shoulder, elbow = reach * 0.4, out = (x: number): number => sz + 0.07 * Math.sin(Math.min(1, x / elbow) * Math.PI * 0.6) - 0.1 * Math.max(0, x - elbow);
  const feather = (x: number, z: number, y: number, a: number, long: number, wide: number, shade: number, row: number): void =>
    vane(s, part, [side * (sx + x), sy + y, z], [side * Math.sin(a), -Math.cos(a)], long, wide, long * 0.05, shade, row, 0.7);
  for (let k = 9; k >= 0; k--) {
    const t = k / 9, x = elbow + (reach * 0.72 - elbow) * t;
    feather(x, out(x) - 0.03, -0.012 - 0.0016 * k, 0.12 + 1.18 * t ** 1.15, deep * (0.92 + 0.24 * Math.sin(t * 2.4)) + (reach - 1.1) * 0.62 * t, 0.115 - 0.02 * t, 0.95 - 0.06 * (k % 2), 0.95);
  }
  for (let k = 0; k < 8; k++) { const x = elbow * (k + 0.2) / 7.4; feather(x, out(x) - 0.03, -0.008 + 0.001 * k, 0.02 + 0.012 * k, deep * 0.88, 0.115, 0.95 - 0.06 * (k % 2), 0.72); }
  for (let k = 0; k < 11; k++) { const x = (reach * 0.7) * (k + 0.3) / 11; feather(x, out(x) - 0.01, 0.006, 0.04 + 0.7 * (k / 11) ** 2.2, deep * 0.5 - 0.09 * (k / 11), 0.12, 1 - 0.04 * (k % 2), 0.48); }
  for (let k = 0; k < 11; k++) { const x = (reach * 0.72) * (k + 0.2) / 11; feather(x, out(x) + 0.02, 0.018, 0.04 + 0.6 * (k / 11) ** 2, deep * 0.28 - 0.04 * (k / 11), 0.11, 1, 0.2); }
  // (its leading edge, rounded over)
  let before: number[] = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8, x = reach * 0.74 * t, r = 0.036 * (1 - 0.72 * t), z = out(x) + 0.015, row: number[] = [];
    for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 1.3 - 0.45, o = Math.sin(a), u = Math.cos(a); row.push(s.put(part, side * (sx + x - 0.03), sy + 0.004 + u * r, z + o * r - 0.01, 0, u, o, t, 0.5, 1, 0.1)); }
    if (k) for (let i = 0; i < 6; i++) s.index.push(...(side > 0 ? [before[i], row[i], before[i + 1], before[i + 1], row[i], row[i + 1]] : [before[i], before[i + 1], row[i], before[i + 1], row[i + 1], row[i]]));
    before = row;
  }
}

/** A leg: a feathered thigh, a thin shank and three toes before and one behind, each with its claw. */
function leg(s: Shell, part: number, side: number, long: number): void {
  const [out, hip] = LEG.hip, [, knee, back] = LEG.ankle, x = side * out, foot = -0.2 - long, sole = foot + LEG.toes, tube = (from: readonly number[], to: readonly number[], r0: number, r1: number, sides: number, dice: number): void => {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], l = Math.hypot(...d), w = d.map((v) => v / l);
    const ax = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], p = [w[1] * ax[2] - w[2] * ax[1], w[2] * ax[0] - w[0] * ax[2], w[0] * ax[1] - w[1] * ax[0]], pl = Math.hypot(...p), u = p.map((v) => v / pl), q = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    let before: number[] = [];
    for (const [t, r] of [[0, r0], [1, r1]]) {
      const row: number[] = [];
      for (let i = 0; i < sides; i++) { const a = i / sides * 6.28319, c = Math.cos(a), e = Math.sin(a), n = [0, 1, 2].map((k) => u[k] * c + q[k] * e); row.push(s.put(part, from[0] + d[0] * t + n[0] * r, from[1] + d[1] * t + n[1] * r, from[2] + d[2] * t + n[2] * r, n[0], n[1], n[2], t, 0.5, 1, dice)); }
      if (t) for (let i = 0; i < sides; i++) { const m = (i + 1) % sides; s.index.push(before[i], before[m], row[i], before[m], row[m], row[i]); }
      before = row;
    }
  };
  tube([x, hip, 0], [x, knee, back], 0.062, 0.026, 8, 0.1);
  tube([x, knee, back], [x, sole, 0], 0.018, 0.013, 6, 0.5);
  for (const a of [-0.45, 0, 0.45]) {
    const mid = [x + Math.sin(a) * 0.07, foot + 0.016, Math.cos(a) * 0.07], tip = [x + Math.sin(a) * 0.135, foot + 0.006, Math.cos(a) * 0.135];
    tube([x, sole, 0], mid, 0.013, 0.011, 5, 0.65);
    tube(mid, tip, 0.011, 0.003, 5, 0.9);
  }
  tube([x, sole, 0], [x, foot + 0.006, -0.1], 0.012, 0.004, 5, 0.65);
}

/** how far under its middle a kind's feet are, stood (its body's lengths) */
export const footsUnder = (kind: BirdKind): number => 0.2 + BIRDS[kind].legs;

/** `birds`, each of its kind, as one geometry, a bird a step. */
export function* birdsGeometry(birds: readonly BirdKind[]): Generator<void, InstancedGeometry, undefined> {
  const g = new InstancedGeometry(), all = { at: [] as number[], normal: [] as number[], uv: [] as number[], colour: [] as number[], index: [] as number[] };
  g.instanceCount = 1;
  for (const [n, kind] of birds.entries()) {
    const s = new Shell(n), first = all.at.length / 3;
    bird(s, BIRDS[kind]);
    for (const key of ['at', 'normal', 'uv', 'colour'] as const) for (const v of s[key]) all[key].push(v);
    for (const v of s.index) all.index.push(v + first);
    yield;
  }
  g.setAttribute('position', floats(all.at, 3));
  g.setAttribute('normal', floats(all.normal, 3));
  g.setAttribute('uv', floats(all.uv, 2));
  g.setAttribute('color', floats(all.colour, 3));
  g.setIndex(all.index);
  g.computeBoundingSphere();
  // (they're about the whole village: never culled by where they were made)
  g.boundingSphere!.center.set(0, 4, 0);
  g.boundingSphere!.radius = 70;
  return g;
}

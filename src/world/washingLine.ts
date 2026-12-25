// The village's washing line (from Kenneth: "improve the clothes hanging, have them move with wind"): two ropes between
// posts, and a household's week pegged on them, each piece cut as it's worn, two cloths thick where it's worn on a body
// ("improve textures for hanging clothing, and also its thickness is too thin"). The cloth is one mesh the engine blows
// about and weaves (`looks/washing.ts`); the posts, ropes and pegs are the houses' grain as every other prop is.
import { Attribute, Color, Geometry, LitMaterial, Mesh, Vec3 } from '../engine/api/index.ts';
import { rustLook } from '../engine/custom';
import { WASHING_ROW, washingLook } from '../engine/looks/washing';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import type { Blocks, HouseMats } from './houseKit';

/** the line: from post to post, how high its ropes are tied, how far they sag, and how far apart they run (m) */
const LINE = { long: 6, high: 2.08, sag: 0.17, apart: 0.62 };
const OAK = 0x6f5236, ROPE = 0xb79c6a, PEG = 0xc09a68;
const LINEN = 0xe9e2d0, CREAM = 0xe4d6b8, RUST = 0xb0583a, SKY = 0x6f93b0, PLUM = 0x7a5068;

/** the rope's height at `x` along it */
const ropeAt = (x: number): number => LINE.high - LINE.sag * (1 - (2 * x / LINE.long) ** 2);

/** What a piece is of: its weave, and what's worked into it (`engine/looks/washing.ts` draws each). */
const CLOTH = { linen: 0, quilt: 1, wool: 2, knit: 3, shirt: 4 } as const;

/** A part of a piece, two faces with their cloth's thickness or a body's room between them: where a point of it lies,
 *  `u` across it and `v` down it (0 to 1), as how far along from the piece's middle and how far under the rope (m); how
 *  far each face stands off its middle there (m); whether it's open at its foot, dark within; and how finely it's cut. */
interface Panel { at(u: number, v: number): [number, number]; half(u: number, v: number): number; open?: boolean; sleeve?: boolean; across: number; down: number }

const bow = (u: number): number => Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))));
/** A sheet of cloth `w` wide at the rope and `foot` at its hem, `thick` through (m), its hems turned and stitched. */
const sheet = (w: number, foot: number, drop: number, thick: number): Panel => ({
  at: (u, v) => [(u - 0.5) * (w + (foot - w) * v), v * drop],
  half: (u, v) => thick / 2 * (Math.min(v * drop, (1 - v) * drop, Math.min(u, 1 - u) * w) < 0.032 ? 1.7 : 1),
  across: Math.ceil(Math.max(w, foot) / 0.048), down: Math.ceil(drop / 0.065),
});
/** A garment's length, two cloths with room between: from `w` wide to `foot`, from `from` down to `drop`, `room` deep. */
const length = (w: number, foot: number, from: number, drop: number, room: number, x = 0): Panel => ({
  at: (u, v) => [x + (u - 0.5) * (w + (foot - w) * v), from + v * (drop - from)],
  half: (u, v) => 0.006 + room * bow(u) * (from > 0 ? 1 : 0.25 + 0.75 * Math.min(1, v * 3)), open: true,
  across: Math.max(6, Math.ceil(Math.max(w, foot) / 0.035)), down: Math.ceil((drop - from) / 0.05),
});
/** A sleeve hanging from the shoulder on side `s`, its cuff out and down. */
const sleeve = (s: number, shoulder: number, long: number, wide: number): Panel => ({
  at: (u, v) => {
    const drop = 0.015 + v * long * 0.9, out = shoulder - 0.025 + v * long * 0.34, w = wide * (1 - 0.3 * v);
    return [s * (out + (u - 0.5) * -w * 0.75), drop + u * w * 0.8];
  },
  half: (u, v) => 0.005 + 0.036 * (1 - 0.35 * v) * bow(u), open: true, sleeve: true, across: 8, down: Math.ceil(long / 0.05),
});
const shirt = (w: number, drop: number): Panel[] => [
  // (its neck cut down from the rope, laced)
  {
    at: (u, v) => {
      const x = (u - 0.5) * w * (1 + 0.14 * v), neck = 0.09 * Math.max(0, 1 - (x / 0.11) ** 2);
      return [x, neck + v * (drop - neck) + 0.03 * v * Math.sin(Math.PI * u)];
    },
    half: (u, v) => 0.006 + 0.042 * bow(u) * Math.min(1, 0.2 + v * 2.2), open: true, across: 18, down: 17,
  },
  ...[-1, 1].map((s) => sleeve(s, w / 2, 0.52, 0.18)),
];
const breeches = (): Panel[] => [
  { ...length(0.42, 0.45, 0, 0.27, 0.035), open: false }, ...[-1, 1].map((s) => length(0.215, 0.165, 0.235, 0.88, 0.04, s * 0.118)),
];
const stocking = (x: number): Panel => ({
  // (a leg down to its heel, the foot turned out from it)
  at: (u, v) => [x + (u - 0.5) * (0.115 - 0.035 * v) + (v > 0.8 ? (v - 0.8) * 0.5 * u : 0), v * 0.52],
  half: (u) => 0.005 + 0.017 * bow(u), across: 6, down: 16,
});

/** What hangs on each rope: each piece's middle along it, what it's of, its dye and its trim's, how wide it is and how
 *  far down it comes (m), its parts, and where it's pegged. */
interface Hung { x: number; of: keyof typeof CLOTH; dye: number; trim: number; wide: number; drop: number; panels: Panel[]; pegs: readonly number[] }
const ROPES: readonly (readonly Hung[])[] = [
  [
    { x: -1.95, of: 'quilt', dye: LINEN, trim: PLUM, wide: 1.26, drop: 1.08, panels: [sheet(1.26, 1.26, 1.08, 0.03)], pegs: [-0.6, -0.2, 0.2, 0.6] },
    { x: -0.35, of: 'shirt', dye: LINEN, trim: 0x8d7a58, wide: 0.52, drop: 0.8, panels: shirt(0.52, 0.8), pegs: [-0.2, 0.2] },
    { x: 1.0, of: 'linen', dye: SKY, trim: CREAM, wide: 0.6, drop: 1.16, panels: [sheet(0.36, 0.78, 1.16, 0.009)], pegs: [-0.14, 0.14] },
    { x: 2.2, of: 'linen', dye: CREAM, trim: RUST, wide: 0.66, drop: 0.62, panels: [sheet(0.66, 0.66, 0.62, 0.012)], pegs: [-0.3, 0.3] },
  ],
  [
    { x: -2.25, of: 'wool', dye: 0x7a6248, trim: 0x54402c, wide: 0.44, drop: 0.88, panels: breeches(), pegs: [-0.17, 0.17] },
    { x: -0.75, of: 'linen', dye: LINEN, trim: SKY, wide: 1.45, drop: 1.16, panels: [sheet(1.45, 1.45, 1.16, 0.011)], pegs: [-0.69, -0.23, 0.23, 0.69] },
    { x: 0.95, of: 'shirt', dye: RUST, trim: CREAM, wide: 0.5, drop: 0.74, panels: shirt(0.5, 0.74), pegs: [-0.19, 0.19] },
    { x: 2.15, of: 'knit', dye: CREAM, trim: RUST, wide: 0.36, drop: 0.52, panels: [stocking(-0.12), stocking(0.12)], pegs: [-0.12, 0.12] },
  ],
];
const PIECES = ROPES.flat();

/** How far the cloth sags at `x` between the pegs that hold it (m), and past the last of them. */
function sags(x: number, pegs: readonly number[]): number {
  for (let k = 0; k + 1 < pegs.length; k++) if (x >= pegs[k] && x <= pegs[k + 1]) return 0.32 * (x - pegs[k]) * (pegs[k + 1] - x) / (pegs[k + 1] - pegs[k]);
  return Math.min(Math.abs(x - pegs[0]), Math.abs(x - pegs[pegs.length - 1])) * 0.3;
}
/** The folds that run down from the pegs: how far out of its plane it hangs at `x`, `down` under the rope (m). */
function folds(x: number, down: number, pegs: readonly number[], much: number): number {
  const apart = pegs.length > 1 ? pegs[1] - pegs[0] : 0.3, turn = (x - pegs[0]) / apart * Math.PI * 2;
  return much * (Math.cos(turn) * Math.min(1, down * 4) * (1 - 0.35 * down) + 0.45 * Math.sin(turn * 0.5 + 1 + down * 1.7) * Math.min(1, down * 1.6) + 0.25 * Math.cos(turn * 2.3 + 2 + down * 3) * Math.min(1, down * 2.5));
}

/** Every piece on both ropes as one mesh for the wind to move, hung still. Its uv says which piece a point is of, how
 *  far along the line it is and how far under the rope, which of its faces and whether it's a sleeve's; its colour how
 *  deep in shade it hangs and the way its cloth faces there; its normal, the way the wind takes it. */
function washed(): Geometry {
  const at: number[] = [], uv: number[] = [], normal: number[] = [], colour: number[] = [], index: number[] = [];
  const n = new Vec3(), a = new Vec3(), b = new Vec3();
  ROPES.forEach((rope, row) => rope.forEach((piece) => piece.panels.forEach((panel) => {
    const which = PIECES.indexOf(piece), { x: middle, pegs, of } = piece, much = of === 'quilt' ? 0.021 : of === 'linen' ? 0.026 : 0.009;
    const place = (u: number, v: number, face: number, into: Vec3): Vec3 => {
      const [across, down] = panel.at(u, v), x = middle + across, low = down + sags(across, pegs);
      return into.set(x, ropeAt(x) - low, (row - 0.5) * 2 * LINE.apart + folds(across, low, pegs, much) + face * panel.half(u, v));
    };
    const point = (p: Vec3, way: Vec3, down: number, face: number, shade: number): number => {
      at.push(p.x, p.y, p.z);
      uv.push(p.x + 8 + 16 * which, down + 2 * ((face > 0 ? 1 : 0) + (panel.sleeve ? 2 : 0)));
      normal.push(0, 0, 1);
      colour.push(shade, way.x * 0.5 + 0.5, way.y * 0.5 + 0.5);
      return at.length / 3 - 1;
    };
    const cols = panel.across, rows = panel.down, e = 0.004, faces: number[][] = [], p = new Vec3();
    for (const face of [1, -1]) {
      const grid: number[] = [];
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const u = i / cols, v = j / rows;
        a.copy(place(Math.min(1, u + e), v, face, a)).sub(place(Math.max(0, u - e), v, face, b));
        n.copy(place(u, Math.max(0, v - e), face, n)).sub(place(u, Math.min(1, v + e), face, b));
        n.crossVectors(a, n.clone()).normalize().multiplyScalar(face);
        if (n.z * face < 0) n.multiplyScalar(-1);
        const [, down] = panel.at(u, v);
        // (in the shade of its own folds and up at the rope)
        grid.push(point(place(u, v, face, p), n, down, face, Math.max(0.55, 0.9 + 0.1 * Math.min(1, down * 8) - Math.max(0, -folds(panel.at(u, v)[0], down, pegs, much) * face) * 7)));
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const q = j * (cols + 1) + i, r = q + cols + 1, turned = !!panel.sleeve && panel.at(1, 0.5)[0] < panel.at(0, 0.5)[0];
        const corners = [grid[q], grid[r], grid[r + 1], grid[q], grid[r + 1], grid[q + 1]];
        index.push(...((face > 0) !== turned ? corners : [corners[0], corners[2], corners[1], corners[3], corners[5], corners[4]]));
      }
      faces.push(grid);
    }
    // (its edges: a hem's thickness, or the dark within a cuff, a leg, a shirt's foot)
    const edges: { ring: [number, number][]; way: [number, number]; inside: boolean }[] = [
      { ring: Array.from({ length: rows + 1 }, (_, j) => [0, j]), way: [-1, 0], inside: false }, { ring: Array.from({ length: rows + 1 }, (_, j) => [cols, j]), way: [1, 0], inside: false },
      { ring: Array.from({ length: cols + 1 }, (_, i) => [i, 0]), way: [0, 1], inside: false }, { ring: Array.from({ length: cols + 1 }, (_, i) => [i, rows]), way: [0, -1], inside: !!panel.open },
    ];
    for (const { ring, way, inside } of edges) {
      const strip = ring.map(([i, j]) => [1, -1].map((face) => { const u = i / cols, v = j / rows; return point(place(u, v, face, p), n.set(way[0], way[1], 0), panel.at(u, v)[1], face, inside ? 0.16 : 0.82); }));
      for (let k = 0; k + 1 < strip.length; k++) {
        const [f0, b0] = strip[k], [f1, b1] = strip[k + 1];
        index.push(f0, b0, f1, f1, b0, b1, f0, f1, b0, f1, b1, b0);
      }
    }
  })));
  const cloth = new Geometry();
  for (const [name, values, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', colour, 3]] as const) {
    cloth.setAttribute(name, new Attribute(new Float32Array(values), size));
  }
  cloth.setIndex(index);
  // (blown out, it leaves the box it hangs in)
  cloth.computeBoundingSphere();
  cloth.boundingSphere!.radius += 1;
  return cloth;
}

/** What the look is told of each piece, `WASHING_ROW` numbers: its middle along the line, its weave, how wide and how
 *  long it is, its dye and its trim's. */
function told(): Float32Array {
  const rows = new Float32Array(PIECES.length * WASHING_ROW), dye = new Color(), trim = new Color();
  PIECES.forEach(({ x, of, wide, drop, dye: tone, trim: edge }, k) => {
    dye.set(tone);
    trim.set(edge);
    rows.set([x, CLOTH[of], wide, drop, dye.r, dye.g, dye.b, k * 7.3, trim.r, trim.g, trim.b, 0], k * WASHING_ROW);
  });
  return rows;
}

/** The cloth, to stand where the line does: a mesh of its own, for the wind moves it. */
export function washing(): Mesh {
  const linen = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 });
  const cloth = new Mesh(washed(), rustLook(seeThrough(linen, 'prop'), washingLook(told())));
  cloth.name = 'washing';
  cloth.receiveShadow = true;
  cloth.userData.noMerge = true;
  return cloth;
}

/** The posts, their arms and stays, the ropes, and a peg wherever something hangs. */
export function washingPosts(b: Blocks, H: HouseMats): void {
  const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
  const bar = (from: Vec3, to: Vec3, r: number, tone: number, casts = true): void => {
    const way = to.clone().sub(from), long = way.length();
    const mesh = b.mesh(shapes.cylinder(r * 0.94, r, long, 9), H.dressed, (x, y, z, into) => into.set(tone)
      .multiplyScalar(0.86 + 0.14 * Math.sin(Math.atan2(x, z) * 5 + y * 3)));
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), way.normalize());
    mesh.castShadow = casts;
  };
  const { long, high, apart } = LINE, end = long / 2;
  for (const s of [-1, 1]) {
    bar(v(s * end, 0, 0), v(s * (end + 0.05), high + 0.16, 0), 0.062, OAK);
    bar(v(s * (end + 0.045), high + 0.01, -apart - 0.12), v(s * (end + 0.045), high + 0.01, apart + 0.12), 0.036, OAK);
    for (const z of [-1, 1]) bar(v(s * (end + 0.035), high - 0.42, 0), v(s * (end + 0.045), high - 0.02, z * apart * 0.72), 0.024, OAK);
    // (stayed to a stake against the washing's pull)
    bar(v(s * (end + 0.05), high + 0.05, 0), v(s * (end + 0.95), 0.12, 0), 0.009, ROPE, false);
    bar(v(s * (end + 1.0), -0.05, 0), v(s * (end + 0.92), 0.24, 0), 0.028, OAK, false);
  }
  ROPES.forEach((rope, row) => {
    const z = (row - 0.5) * 2 * apart, parts = 12;
    for (let k = 0; k < parts; k++) {
      const x0 = -end + k * long / parts, x1 = x0 + long / parts;
      bar(v(x0, ropeAt(x0), z), v(x1, ropeAt(x1), z), 0.0085, ROPE, false);
    }
    for (const { x, pegs } of rope) for (const peg of pegs) for (const s of [-1, 1]) {
      b.trim(0.016, 0.085, 0.011, x + peg, ropeAt(x + peg) - 0.055, z + s * 0.013, H.dressed, PEG);
    }
  });
}

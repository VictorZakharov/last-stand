// The village's washing line (from Kenneth: "improve the clothes hanging, have them move with wind"): two ropes between
// posts, and a household's week pegged on them, each piece cut as it's worn. The cloth is one mesh the engine blows about
// (`looks/washing.ts`); the posts, ropes and pegs are the houses' grain as every other prop is.
import { Attribute, Color, DoubleSide, Geometry, LitMaterial, Mesh, Vec3 } from '../engine/api/index.ts';
import { rustLook } from '../engine/custom';
import { washingLook } from '../engine/looks/washing';
import * as shapes from '../engine/api/shapes/index.ts';
import { grunge, pbrMaterialMaps } from '../core/textures';
import { seeThrough } from '../core/seeThrough';
import type { Blocks, HouseMats } from './houseKit';

/** the line: from post to post, how high its ropes are tied, how far they sag, and how far apart they run (m) */
const LINE = { long: 6, high: 2.08, sag: 0.17, apart: 0.62 };
const OAK = 0x6f5236, ROPE = 0xb79c6a, PEG = 0xc09a68;
const LINEN = 0xe9e2d0, CREAM = 0xe4d6b8, RUST = 0xb0583a, SKY = 0x6f93b0, MOSS = 0x74854f, PLUM = 0x7a5068, OCHRE = 0xc9983f;

/** the rope's height at `x` along it */
const ropeAt = (x: number): number => LINE.high - LINE.sag * (1 - (2 * x / LINE.long) ** 2);

type Dye = (x: number, down: number, into: Color) => Color;
/** A piece of cloth: where a point of it lies, `u` across it and `v` down it (0 to 1), as how far along from the
 *  piece's middle and how far under the rope (m); its dye there; and how finely it's cut. */
interface Panel { at(u: number, v: number): [number, number]; dye: Dye; across: number; down: number }

/** `dye` darker in a hem's width of an edge at `drop`, as cloth turned under is */
const hemmed = (tone: number, drop: number, band?: number): Dye => (_x, d, into) =>
  into.set(band !== undefined && d > drop - 0.17 && d < drop - 0.09 ? band : tone).multiplyScalar(d > drop - 0.03 ? 0.8 : 1);

/** A straight fall of cloth `w` wide at the rope, `foot` at its hem. */
const fall = (w: number, foot: number, drop: number, dye: Dye, x = 0, from = 0): Panel => ({
  at: (u, v) => [x + (u - 0.5) * (w + (foot - w) * v), from + v * (drop - from)], dye, across: Math.ceil(Math.max(w, foot) / 0.045), down: Math.ceil((drop - from) / 0.06),
});
/** A sleeve hanging from the shoulder on side `s`, its cuff out and down. */
const sleeve = (s: number, shoulder: number, long: number, wide: number, dye: Dye): Panel => ({
  at: (u, v) => {
    const drop = 0.015 + v * long * 0.86, out = shoulder - 0.02 + v * long * 0.42;
    return [s * (out - u * wide * 0.5 * (1 - 0.2 * v)), drop + u * wide * 0.85];
  },
  dye, across: 4, down: Math.ceil(long / 0.06),
});
const shirt = (w: number, drop: number, tone: number, trim: number): Panel[] => {
  // (its neck cut down from the rope, laced)
  const dye: Dye = (x, d, into) => {
    if (Math.abs(x) < 0.012 && d < 0.25) return into.set(trim);
    return hemmed(tone, drop)(x, d, into);
  };
  const body: Panel = {
    at: (u, v) => {
      const x = (u - 0.5) * w * (1 + 0.12 * v), neck = 0.09 * Math.max(0, 1 - (x / 0.11) ** 2);
      return [x, neck + v * (drop - neck)];
    },
    dye, across: 14, down: 14,
  };
  return [body, ...[-1, 1].map((s) => sleeve(s, w / 2, 0.52, 0.17, (_x, d, into) => into.set(d > 0.52 ? trim : tone)))];
};
const breeches = (tone: number): Panel[] => [
  fall(0.42, 0.44, 0.24, (_x, d, into) => into.set(tone).multiplyScalar(d < 0.045 ? 0.7 : 1)),
  ...[-1, 1].map((s) => fall(0.215, 0.17, 0.86, hemmed(tone, 0.86), s * 0.118, 0.235)),
];
const stocking = (x: number, tone: number, band: number): Panel => ({
  // (a leg down to its heel, the foot turned out from it)
  at: (u, v) => [x + (u - 0.5) * (0.11 - 0.03 * v) + (v > 0.8 ? (v - 0.8) * 0.45 * u : 0), v * 0.5],
  dye: (_x, d, into) => into.set(Math.floor(d / 0.055) % 2 && d < 0.34 ? band : tone), across: 3, down: 12,
});
const QUILT = [RUST, CREAM, SKY, OCHRE, LINEN, MOSS, PLUM];
/** Patches a hand and a half square, stitched in rows, bound at the edge. */
const quilt = (w: number, drop: number): Panel => fall(w, w, drop, (x, d, into) => {
  const patch = 0.18, i = Math.floor((x + w / 2) / patch), j = Math.floor(d / patch);
  if (Math.abs(x) > w / 2 - 0.035 || d > drop - 0.04) return into.set(PLUM);
  const seam = Math.min(((x + w / 2) / patch) % 1, (d / patch) % 1) < 0.1 ? 0.78 : 1;
  return into.set(QUILT[(i * 3 + j * 5) % QUILT.length]).multiplyScalar(seam);
});

/** What hangs on each rope: each piece's middle along it, its panels, and where it's pegged. */
interface Hung { x: number; panels: Panel[]; pegs: readonly number[] }
const ROPES: readonly (readonly Hung[])[] = [
  [
    { x: -1.95, panels: [quilt(1.26, 1.08)], pegs: [-0.6, -0.2, 0.2, 0.6] },
    { x: -0.35, panels: shirt(0.52, 0.8, LINEN, 0xb8ab90), pegs: [-0.2, 0.2] },
    { x: 1.0, panels: [fall(0.36, 0.78, 1.16, hemmed(SKY, 1.16, CREAM))], pegs: [-0.14, 0.14] },
    { x: 2.2, panels: [fall(0.66, 0.66, 0.62, hemmed(CREAM, 0.62, RUST))], pegs: [-0.3, 0.3] },
  ],
  [
    { x: -2.25, panels: breeches(0x7a6248), pegs: [-0.17, 0.17] },
    { x: -0.75, panels: [fall(1.45, 1.45, 1.16, hemmed(LINEN, 1.16, SKY))], pegs: [-0.69, -0.23, 0.23, 0.69] },
    { x: 0.95, panels: shirt(0.5, 0.74, RUST, CREAM), pegs: [-0.19, 0.19] },
    { x: 2.15, panels: [stocking(-0.12, CREAM, RUST), stocking(0.12, CREAM, RUST)], pegs: [-0.12, 0.12] },
  ],
];

/** Every piece on both ropes as one sheet of points for the wind to move: hung still, its uv says where it's pegged from. */
function washed(): Geometry {
  const at: number[] = [], uv: number[] = [], normal: number[] = [], colour: number[] = [];
  const tone = new Color();
  ROPES.forEach((rope, row) => rope.forEach(({ x: middle, panels }) => panels.forEach((panel) => {
    const point = (i: number, j: number): void => {
      const [across, down] = panel.at(i / panel.across, j / panel.down), x = middle + across;
      at.push(x, ropeAt(x) - down, (row - 0.5) * 2 * LINE.apart);
      // (each rope's gusts a little behind the other's)
      uv.push(x + row * 3.1, down);
      normal.push(0, 0, 1);
      panel.dye(across, down, tone).toArray(colour, colour.length);
    };
    for (let i = 0; i < panel.across; i++) for (let j = 0; j < panel.down; j++) {
      for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]) point(a, b);
    }
  })));
  const cloth = new Geometry();
  for (const [name, values, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', colour, 3]] as const) {
    cloth.setAttribute(name, new Attribute(new Float32Array(values), size));
  }
  // (blown out, it leaves the box it hangs in)
  cloth.computeBoundingSphere();
  cloth.boundingSphere!.radius += 1;
  return cloth;
}

/** The cloth, to stand where the line does: a mesh of its own, for the wind moves it. */
export function washing(): Mesh {
  const maps = pbrMaterialMaps(grunge(), 1, 0.6);
  const linen = new LitMaterial({ map: maps.map, color: 0xffffff, vertexColors: true, roughness: 0.95, side: DoubleSide });
  const cloth = new Mesh(washed(), rustLook(seeThrough(linen, 'prop'), washingLook));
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

// Both Wardens in the far wall. Pose each carving about its foot before the chamber places it in its niche.
import { Geometry } from '../../engine/api/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { ease } from './shape';
import { carvedRune } from './runes';
import { wardenArms } from './wardenArms';
import { diamond, panel, type Point } from './wardenCarving';

/** How a Warden stands: his head bowed (rad, forward) and turned (rad), his cloak open at his right and left (rad
 *  from his front, each way), his sword tilted (rad, about its point), the side his belt's clasp shows on. */
export interface WardenPose { bow: number; turn: number; open: readonly [number, number]; tilt: number; clasp: 1 | -1 }

/** the two Wardens' poses (round 19, "varied poses"): the first upright, head raised a little, his cloak open evenly;
 *  the second, his blade broken, bowed over it, his head turned away, his cloak drawn across his right side */
export const WARDEN_POSES: readonly WardenPose[] = [
  { bow: 0.05, turn: 0.06, open: [0.85, 0.85], tilt: 0, clasp: 1 },
  { bow: 0.24, turn: -0.12, open: [0.5, 1.05], tilt: 0.05, clasp: -1 },
];

/** where his hood's opening stands forward of his middle (his face's dark set just inside it) */
const HOOD_FRONT = 2.32;
/** his plinth's tiers, foot to top: each its width, height and depth */
const PLINTH = [[13, 1.2, 9.5], [12.2, 0.3, 8.9], [11, 2, 8], [11.8, 0.3, 8.6], [10.4, 0.2, 7.4]] as const;
/** the runes on his plinth's face: how many, how tall, how far apart */
const RUNES = { count: 5, size: 1.05, apart: 2.05 };
const BELT_DEPTH = 0.62;
/** the belt: its band's foot and top, how far it stands out of the robe's cinch */
const BELT = { foot: 17.5, top: 18.8, out: 0.42 };

/** The parts a Warden is made of, each its own geometry (to be weathered as one). */
export type WardenParts = Record<string, Geometry[]>;

/** A lathe of `outline` (radius, height) `sides` round, `deep` of its width deep. */
function turned(outline: readonly (readonly [number, number])[], sides: number, deep: number): Geometry {
  return shapes.lathe(outline.map(([r, y]) => ({ x: r, y }) as never), sides).scale(1, 1, deep);
}

/** His plinth: a base, a moulding, a die with runes carved along its face, a cornice and a top step. */
function plinth(): Geometry[] {
  const parts: Geometry[] = [];
  let y = 0;
  for (const [wide, high, deep] of PLINTH) {
    const rim = Math.min(0.13, high * 0.27);
    const rows = [[0, rim, 0.36], [rim, 0, 0.68], [high - rim, 0, 1], [high, rim, 1.58]];
    const tier = panel(rows.map(([h, inset, shade]) => {
      const x = wide / 2 - inset, z = deep / 2 - inset, cut = 0.31;
      return [[-x + cut, z], [x - cut, z], [x, z - cut], [x, -z + cut], [x - cut, -z],
        [-x + cut, -z], [-x, -z + cut], [-x, z - cut], [-x + cut, z]]
        .map(([u, v]): Point => [u, y + h, v + 0.3, shade]);
    }), false, true).toNonIndexed();
    tier.computeVertexNormals();
    parts.push(tier);
    y += high;
  }
  // (a corner of the base broken off and lying at its foot)
  parts.push(shapes.box(1.5, 0.9, 1.2, 2, 1, 2).rotateY(0.6).rotateZ(0.25).translate(6.9, 0.45, 4.9));
  return parts;
}

/** The runes carved along the plinth's die, facing +z (a rune is carved facing -z: carved behind and turned round). */
function plinthRunes(seed: number): Geometry[] {
  const [, , die] = PLINTH, front = 0.3 + die[2] / 2 + 0.004, middle = PLINTH[0][1] + PLINTH[1][1] + die[1] / 2;
  const runes: Geometry[] = [];
  for (let k = 0; k < RUNES.count; k++) {
    const x = (k - (RUNES.count - 1) / 2) * RUNES.apart;
    runes.push(carvedRune(seed + k * 3, RUNES.size, -x, middle, -front, 0, 0.55).cut.rotateY(Math.PI));
  }
  return runes;
}

/** The robe's pleats run from the waist to the foot. Spend the columns on the front half, with
 *  a pair either side of each crease, and close the hidden back with a few broad planes. */
function robe(seed: number): Geometry {
  const profile = [[4.45, 3.97], [4.3, 4.55], [4, 6], [3.55, 12], [3.15, 17.6], [3.04, 19],
    [3.45, 22.8], [3.6, 26], [3.25, 27.8], [1.5, 29.1]];
  return panel(profile.map(([r, y]) => {
    const flare = 1 - ease(5, 19, y), row: Point[] = [];
    for (let i = -24; i <= 24; i++) {
      const u = i * Math.PI / 48;
      const a = u + 0.09 * flare * Math.sin(u * 3 + seed + y * 0.22);
      const fold = Math.cos(12 * u), depth = (0.14 + flare * 0.2) * fold;
      row.push([Math.sin(a) * (r + depth), y, Math.cos(a) * (r * 0.58 + depth), 0.86 + 0.53 * fold]);
    }
    for (let i = 1; i <= 8; i++) {
      const a = Math.PI * (0.5 + i / 8);
      row.push([Math.sin(a) * r, y, Math.cos(a) * r * 0.58, 0.5]);
    }
    row.push(row[0]);
    return row;
  }));
}

/** The cloak turns back into the robe at the edges. Its back is in the niche, so only a few columns
 *  span it. Shape the hanging folds themselves instead of sampling a wave on a dense cylinder. */
function cloak(open: readonly [number, number]): Geometry {
  const profile = [[4, 4.95], [5, 4.95], [8, 4.82], [13, 4.69], [17, 4.52],
    [21, 4.39], [24, 4.25], [26, 4.12], [28.2, 3.9], [29, 3.2]];
  return panel(profile.map(([y, r]) => {
    const side = (sign: number, gap: number): Point[] => {
      const fall = ease(5, 25, y), a = gap + 0.24 * (1 - fall) + 0.07 * Math.cos(y * 0.46 + sign);
      // Angle from the opening, radial offset, shade. The return goes deep enough to meet the robe.
      return [[0.04, -1.65, 0.28], [-0.05, -0.36, 0.54], [-0.05, -0.05, 1.45], [0, 0, 2.15],
        [0.04, -0.06, 0.9], [0.17, -0.35, 0.38], [0.3, 0.14, 1.1], [0.42, 0.22, 1.35],
        [0.53, -0.26, 0.4], [0.74, 0.16, 1.05], [1, 0, 0.64], [1.36, -0.12, 0.6]]
        .map(([offset, dr, shade]): Point => {
          const angle = a + offset;
          // Tuck the cloak behind the upper arm, clear of the crook of the elbow.
          const radius = r + dr - 0.79 * ease(18, 24, y) * (1 - ease(0.2, 0.96, offset));
          return [sign * Math.sin(angle) * radius, y, Math.cos(angle) * radius * 0.7, shade];
        });
    };
    return [...side(1, open[0]), [0, y, -r * 0.68, 0.45], ...side(-1, open[1]).reverse()];
  }));
}

/** Three overlapping folds fan from the brooch over each shoulder. Each row describes the path of
 *  a ridge from the breast to the back. The underside returns into the next fold in shadow. */
function mantle(): Geometry[] {
  const parts: Geometry[] = [];
  for (const sign of [-1, 1]) {
    const folds = [
      // x, y, depth of the upper edge, then the lower edge
      [[0, 28.5, 2.64, 0, 27.7, 2.64], [1.35, 29.46, 2.18, 1.5, 28.37, 2.52],
        [2.47, 29.74, 1.28, 2.95, 28.8, 2], [3.42, 29.3, 0.4, 3.78, 28.83, 1.02],
        [3.55, 28.8, -0.68, 3.98, 28.25, -0.68], [2.4, 28.42, -1.6, 3.4, 27.44, -1.6]],
      [[0, 28.23, 2.77, 0, 27.71, 2.75], [1.47, 28.78, 2.48, 1.5, 28.07, 2.65],
        [3, 29.06, 1.94, 3.18, 28.18, 2.25], [4.05, 28.86, 1.35, 4.25, 28.06, 1.56],
        [4.44, 28.53, 0.42, 4.65, 27.65, 0.42], [4.21, 28.25, -0.8, 4.6, 27.04, -0.91],
        [3.35, 28.03, -1.45, 3.78, 26.52, -1.57]],
      [[0, 28.06, 2.68, 0, 27.73, 2.62], [1.5, 28.12, 2.53, 1.5, 27.05, 2.64],
        [3.08, 28.2, 2.1, 3.15, 26.35, 2.5], [4.15, 27.99, 1.47, 4.21, 25.55, 1.82],
        [4.5, 27.44, 0.45, 4.76, 24.85, 0.52], [4.33, 27.2, -0.83, 4.65, 24.51, -0.92],
        [3.64, 26.6, -1.47, 3.86, 24.32, -1.63]],
    ];
    // A long inner pleat leads the eye from the clasp to the hands.
    parts.push(panel([[21, 2.25, 1.41], [23.9, 1.77, 1.9], [26.1, 1.06, 2.22], [27.98, 0.27, 2.59]]
      .map(([y, x, z]) => [[-0.46, -0.29, 0.29], [-0.31, 0.04, 1.32], [-0.19, 0.06, 1.39],
        [0.31, 0, 0.84], [0.55, -0.43, 0.25]].map(([dx, dz, shade]): Point =>
        [sign * (x + dx), y, z + dz, shade])), sign < 0));
    for (const fold of folds) {
      const cuts = [[1.04, -0.48, 0.21], [1, 0, 0.55], [0.91, 0.1, 2.1], [0.8, 0.09, 1.22],
        [0.68, 0.03, 0.51], [0.29, 0.04, 1.05], [0, -0.04, 0.33], [-0.08, -0.57, 0.38]];
      parts.push(panel(cuts.map(([t, raised, shade]) => fold.map(([x, y, z, bx, by, bz]): Point => {
        const side = ease(2.5, 4.45, x);
        return [sign * (x + (bx - x) * t + raised * side), y + (by - y) * t,
          z + (bz - z) * t + raised * (1 - side), shade];
      })), sign < 0));
    }
  }
  return parts;
}

/** His belt round the robe's cinch, and its clasp on `side` of his front: a buckle's frame, its tongue, a boss of a
 *  rivet either side, the belt's end hanging from it. */
function beltAndClasp(side: 1 | -1): { belt: Geometry[]; clasp: Geometry[] } {
  const r = 3.05 + BELT.out;
  const band = turned([[r - 0.1, BELT.foot], [r, BELT.foot + 0.1], [r, BELT.top - 0.1], [r - 0.1, BELT.top]], 20, BELT_DEPTH);
  // (where the clasp sits on the band's front, and the way it faces)
  const x = side * 1.5, z = r * BELT_DEPTH * Math.sqrt(1 - (x / r) ** 2) + 0.06;
  const face = Math.atan2((x / (r * r)) * 1.0, z / (r * BELT_DEPTH) ** 2), y = (BELT.foot + BELT.top) / 2;
  const onBelt = (g: Geometry): Geometry => g.rotateY(face).translate(x, y, z);
  const clasp = [
    onBelt(shapes.torus(0.62, 0.13, 4, 12).scale(1, 1.15, 1)),
    onBelt(shapes.box(0.2, 1.1, 0.16, 1, 2, 1).translate(0.18 * side, 0, 0.05)),
    ...[-1, 1].map((k) => onBelt(shapes.sphere(0.16, 6, 4).translate(k * 0.95, 0, -0.02))),
  ];
  const end = onBelt(shapes.box(0.62, 2.1, 0.14, 1, 4, 1).rotateZ(-0.12 * side).translate(-0.25 * side, -1.45, -0.02));
  return { belt: [band, end], clasp };
}

/** The stern mask under the hood. Coordinates across are shares of its half width, up from the chin. */
const FACE = { half: 1.065, chin: 30.03, crown: 32.84, back: 0.55 } as const;
const EYE = { across: 0.4, up: 0.65, out: 0.074 } as const;

/** A bump of height `high` at (`u`, `v`) on the face, `wide` across and `tall` up (shares of the face). */
function bump(u: number, v: number, at: readonly [number, number], wide: number, tall: number, high: number): number {
  return high * Math.exp(-(((u - at[0]) / wide) ** 2) - (((v - at[1]) / tall) ** 2));
}

/** How far his face's plain mask stands out at (`u`, `v`) (m): `u` across it (-1 his right to 1 his left), `v`
 *  up it (0 his chin, 1 his crown). Rounded, narrowing to the jaw, its sides and crown falling back into the hood's
 *  dark. */
function faceMask(u: number, v: number): number {
  const jaw = 0.85 + 0.15 * ease(0.05, 0.5, v), across = u / jaw;
  const z = 0.42 * Math.sqrt(Math.max(0, 1 - Math.min(1, across * across))) - 0.16 * (v - 0.6) ** 2;
  // (falling back round an oval, its outline the face's own: square, its corners read as a mask's)
  const out = Math.hypot(across, (v - 0.5) / 0.56);
  return z - 0.8 * ease(0.83, 1.07, out);
}

/** How far his face stands out at (`u`, `v`) (m): its mask (`faceMask`) and what's carved in it (`faceCarving`). */
function faceRelief(u: number, v: number): number {
  return faceMask(u, v) + faceCarving(u, v);
}

/** How far what's carved in his face stands out of its mask at (`u`, `v`) (m; under 0, sunk): a brow ridge over
 *  sunk sockets, a nose from its bridge to a broad tip over its nostrils, cheekbones with hollows under them, a
 *  mouth (two lips and the line between) and a chin. */
function faceCarving(u: number, v: number): number {
  let z = 0;
  // (the brow ridge over both sockets, a furrow between them over the nose)
  z += bump(Math.abs(u), v, [0.42, 0.704 + Math.abs(u) * 0.11], 0.39, 0.043, 0.17) - bump(u, v, [0, 0.8], 0.1, 0.05, 0.03);
  // (the sockets, sunk under the brow)
  z -= bump(Math.abs(u), v, [EYE.across, EYE.up], 0.2, 0.075, 0.24);
  // (the nose: a ridge from the bridge down, broadening and standing further out to its tip, cut under it)
  const down = ease(0.36, 0.42, v) * (1 - ease(0.62, 0.72, v));
  z += down * (0.1 + 0.22 * (1 - ease(0.4, 0.66, v))) * Math.exp(-((u / (0.09 + 0.07 * (1 - ease(0.4, 0.62, v)))) ** 2));
  z += bump(Math.abs(u), v, [0.15, 0.38], 0.08, 0.042, 0.09) - bump(Math.abs(u), v, [0.1, 0.35], 0.051, 0.02, 0.085);
  // (the cheekbones, and the hollows under them)
  z += bump(Math.abs(u), v, [0.6, 0.54], 0.22, 0.078, 0.13) - bump(Math.abs(u), v, [0.52, 0.34], 0.17, 0.09, 0.12);
  // (the mouth: the upper lip, the line, the lower lip, and the furrow over the lip under the nose)
  const mouth = Math.exp(-((u / 0.382) ** 4));
  z += mouth * (bump(0, v, [0, 0.27], 1, 0.025, 0.05) - bump(0, v, [0, 0.24], 1, 0.011, 0.092)
    + bump(0, v, [0, 0.205], 1, 0.025, 0.055));
  z -= bump(u, v, [0, 0.31], 0.05, 0.02, 0.02);
  // (the chin, and the hollow over it)
  return z + bump(u, v, [0, 0.09], 0.26, 0.06, 0.13) - bump(u, v, [0, 0.16], 0.26, 0.026, 0.063);
}

/** how much darker his face's carving is painted where it's sunk, and paler where it stands out (a share a metre),
 *  and the least and most of it: lit by nothing but the stone's faint spill, its relief alone read flat */
const CARVED_SHADE = { by: 5, least: 0.12, most: 1.75 } as const;

/** The shade of a point of his face carved `depth` m out of its mask. */
function carvedShade(depth: number): number {
  return Math.min(CARVED_SHADE.most, Math.max(CARVED_SHADE.least, 1 + CARVED_SHADE.by * depth));
}

/** Reserve close rows for lips, eyes and brow, broader ones for the forehead and cheeks. */
function carvedFace(): Geometry {
  const rows = [0, 0.045, 0.09, 0.12, 0.16, 0.185, 0.205, 0.225, 0.24, 0.255, 0.27, 0.31, 0.34, 0.36, 0.38, 0.42, 0.48, 0.54,
    0.585, 0.62, 0.63, 0.65, 0.68, 0.71, 0.735, 0.76, 0.79, 0.87, 0.95, 1];
  return panel(rows.map((v) => Array.from({ length: 33 }, (_, i): Point => {
    const u = i / 16 - 1;
    const edge = Math.hypot(u, 1.72 * (v - 0.52));
    const shade = carvedShade(faceCarving(u, v)) * (1 - 0.98 * ease(0.65, 1, edge)) * (1 - ease(0.72, 1, v));
    const jaw = 1 - ease(0, 0.43, v);
    const y = FACE.chin + v * (FACE.crown - FACE.chin) - 0.095 * Math.abs(u) * Math.exp(-(((v - 0.24) / 0.09) ** 2));
    return [u * FACE.half * (1 - 0.12 * jaw), y, HOOD_FRONT - FACE.back + faceRelief(u, v), shade];
  })));
}

/** The eyes taper into the corners of the sockets. */
function sunkEyes(): Geometry {
  const y = FACE.chin + EYE.up * (FACE.crown - FACE.chin);
  const z = HOOD_FRONT - FACE.back + faceRelief(EYE.across, EYE.up) + EYE.out;
  return mergeGeometries([-1, 1].map((side) => shapes.sphere(1, 8, 4).scale(0.19, 0.055, 0.078)
    .rotateZ(side * 0.19).translate(side * EYE.across * FACE.half, y, z)));
}

/** Loft a peaked hood from the nape up to the projecting lip, then return its lining into the
 *  shadow behind the jaw. The brow stands farther out than the chin, leaving the eyes visible below. */
function hoodAndFace(): { hood: Geometry[]; face: Geometry[]; dark: Geometry; eyes: Geometry } {
  const half = [[0, 28.15, 2.87], [0.56, 28.77, 2.53], [1.28, 29.32, 2.23], [1.99, 29.78, 1.96],
    [2.22, 29.98, 1.88], [1.79, 30.71, 2.11], [1.47, 31.64, 2.41], [1.24, 32.53, 2.6],
    [1.1, 32.79, 2.66], [0.48, 33.38, 2.79], [0, 33.98, 2.92]];
  const outline = [...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  const ring = (width: number, height: number, depth: number, shade: number): Point[] =>
    outline.map(([x, y, z]): Point => [x * width, 31 + (y - 31) * height, z + depth, shade]);
  const edge = ring(0.795, 0.809, -0.22, 0.15);
  const hood = panel([ring(0.05, 0.04, -4.9, 0.28), ring(0.76, 0.69, -4, 0.54),
    ring(1.14, 0.9, -2.57, 0.86), ring(1.1, 0.94, -1.53, 1.47), ring(1.07, 0.976, -0.7, 0.92), ring(1.025, 0.97, -0.43, 0.52),
    ring(1, 1, -0.19, 1.07), ring(0.98, 0.98, -0.03, 2.28), ring(0.94, 0.94, 0, 1.25),
    ring(0.923, 0.923, -0.02, 0.45), ring(0.91, 0.91, 0, 1.26),
    ring(0.84, 0.854, 0, 1.54), ring(0.805, 0.82, -0.04, 0.64), edge]);
  const dark = panel([edge, ring(0.84, 0.83, -1.22, 0.1), ring(0.67, 0.69, -2.08, 0.1),
    ring(0.01, 0.01, -2.4, 0)], false, true);
  const neck = panel([[28.26, 1.05, 2.32], [29.13, 1.47, 1.78], [29.9, 0.98, 1.53], [30.82, 0.78, 1.4]]
    .map(([y, w, z]) => [-1, -0.78, -0.48, 0, 0.48, 0.78, 1].map((u): Point =>
      [u * w, y, z - 0.41 * u ** 2, Math.abs(u) === 0.48 ? 0.39 : 0.15])));
  return { hood: [hood], face: [carvedFace(), neck], dark, eyes: sunkEyes() };
}

/** His sword: pommel, grip, guard, and its blade down to the plinth, or broken off at its middle; its broken piece
 *  lying on the plinth. */
function sword(broken: boolean, swordAt: (g: Geometry) => Geometry): Geometry[] {
  const parts = [
    shapes.sphere(0.645, 12, 8).translate(0, 23.41, 3.58),
    shapes.cylinder(0.42, 0.44, 3.18, 8).translate(0, 21.84, 3.58),
    diamond(0, 20.16, 4.04, 0.63),
  ];
  // Carry the brooch's facets through the centre of the carving down to the foot.
  const profile = [[-2.29, 0.06, -0.15], [-2.02, 0.51, 0], [-1.8, 0.36, 0],
    [-1.33, 0.31, 0], [-0.88, 0.36, 0], [-0.39, 0.55, 0], [0.39, 0.55, 0],
    [0.88, 0.36, 0], [1.33, 0.31, 0], [1.8, 0.36, 0], [2.02, 0.51, 0], [2.29, 0.06, -0.15]];
  const bevel = [[-1, -0.32, 0.4], [-1, 0.07, 0.43], [-0.8, 0.23, 0.67], [-0.1, 0.39, 0.87],
    [0.05, 0.4, 1.55], [0.84, 0.28, 1.42], [1, 0.1, 1.76], [1, -0.32, 0.44]];
  parts.push(panel(bevel.map(([t, dz, shade]) => profile.map(([x, h, step]): Point =>
    [x, 20.16 + t * h, 3.58 + dz + step, shade]))));
  const section = [[-1, -0.12, 0.32], [-1, 0, 1.54], [-0.74, 0.17, 1.89], [-0.68, 0.18, 0.63],
    [-0.12, 0.26, 0.87], [0, 0.28, 1.49], [0.12, 0.26, 1.24], [0.68, 0.18, 1.07],
    [0.74, 0.17, 0.42], [1, 0, 0.63], [1, -0.12, 0.32], [-1, -0.12, 0.32]];
  const rows = broken ? [[10.5, 0.62], [12.6, 0.62]] : [[4, 0.26], [6.2, 0.47], [12.6, 0.62]];
  rows.push([19.35, 0.71], [20.1, 0.87]);
  parts.push(panel(rows.map(([y, r], j) => section.map(([u, z, shade]): Point =>
    [u * r, y + (broken && !j ? 0.53 * u - 0.3 * Math.cos(6 * u) : 0), 3.58 + z, shade]))));
  const held = parts.map(swordAt);
  if (broken) held.push(shapes.box(1.1, 0.4, 5.5, 2, 1, 4).rotateY(0.5).rotateZ(0.08).translate(2.8, 4.2, 2.6));
  return held;
}

/** A Warden's parts, posed as `pose`, `broken` his blade snapped; `skip` leaves a part out (the lab's canary). The
 *  head's parts (hood, face, its dark, the eyes) are bowed and turned about his neck. */
export function wardenParts(seed: number, pose: WardenPose, broken: boolean, skip?: string):
  { parts: WardenParts; dark: Geometry; eyes: Geometry } {
  // (his sword and hands tilted about its point on the plinth)
  const tiltGeometry = (g: Geometry): Geometry => g.translate(0, -4, 0).rotateZ(pose.tilt).translate(0, 4, 0);
  const head = (g: Geometry): Geometry => g.translate(0, -29.1, 0).rotateX(pose.bow).rotateY(pose.turn).translate(0, 29.1, 0);
  const { hood, face, dark, eyes } = hoodAndFace();
  const { belt, clasp } = beltAndClasp(pose.clasp);
  const { arms, sleeves, hands } = wardenArms(pose.tilt, tiltGeometry);
  const parts: WardenParts = {
    plinth: plinth(),
    'plinth runes': plinthRunes(seed),
    robe: [robe(seed)],
    cloak: [cloak(pose.open)],
    mantle: mantle(),
    brooch: [diamond(0, 28.04, 2.89, 0.77)],
    // (his shoulders under the mantle)
    shoulders: [-1, 1].map((side) => shapes.sphere(1.7, 12, 8).scale(1, 1.08, 0.94).translate(side * 2.77, 27.29, 0)),
    belt, clasp, arms, sleeves,
    hands,
    hood: hood.map(head),
    face: face.map(head),
    sword: sword(broken, tiltGeometry),
  };
  if (skip) delete parts[skip];
  return { parts, dark: head(dark), eyes: head(eyes) };
}

/** The triangles of each part. */
export function trianglesOfParts(parts: WardenParts): Record<string, number> {
  const count = (g: Geometry): number => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return Object.fromEntries(Object.entries(parts).map(([name, list]) => [name, list.reduce((n, g) => n + count(g), 0)]));
}

// A Warden carved into the cavern's far wall (round 19, Kenneth: "much more detailed": a hood, a face, sleeves,
// clasped hands, a belt with a clasp, cloak folds, a carved plinth with runes and weathering, the two in poses of
// their own; round 18's was a lathed robe, a dome of a hood with a dark disc for a face, and boxes for hands). Built
// about his foot facing +z, 34 units tall with his plinth, the part's own geometry each, for `walls.ts` to paint as
// weathered stone and place. Round 18's statue was 2,484 and 2,540 triangles; `lab trialstatues` says each's now.
import { floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { TAU } from '../../util';
import { ease } from './shape';
import { carvedRune } from './runes';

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
export const HOOD_FRONT = 2.05;
/** his plinth's tiers, foot to top: each its width, height and depth */
const PLINTH = [[13, 1.2, 9.5], [12.2, 0.3, 8.9], [11, 2, 8], [11.8, 0.3, 8.6], [10.4, 0.2, 7.4]] as const;
/** the runes on his plinth's face: how many, how tall, how far apart */
const RUNES = { count: 5, size: 1.05, apart: 2.05 };
/** his robe's outline (radius, height), cinched at the belt */
const ROBE = [[0, 4], [4.3, 4], [4.4, 4.8], [3.9, 9], [3.4, 15], [3.05, 17.5], [3.05, 18.9], [3.4, 21], [3.6, 24],
  [3.9, 26.3], [3.2, 27.4], [1.5, 28.1], [0, 28.2]] as const;
/** the robe's and the cloak's depth (a share of their width: he stands in a niche, flatter than round) */
const DEEP = { robe: 0.62, cloak: 0.66 };
/** the cloak's outline (radius, height) from its hem to his shoulders, and its thickness */
const CLOAK = { outline: [[5.1, 4.2], [4.7, 8], [4.3, 14], [4.05, 20], [4.15, 24], [4.0, 26], [3.3, 27.3]] as const,
  thick: 0.24, rows: 30, round: 72 };
/** the belt: its band's foot and top, how far it stands out of the robe's cinch */
const BELT = { foot: 17.5, top: 18.8, out: 0.42 };

/** The parts a Warden is made of, each its own geometry (to be weathered as one). */
export type WardenParts = Record<string, Geometry[]>;

/** A lathe of `outline` (radius, height) `sides` round, `deep` of its width deep. */
function turned(outline: readonly (readonly [number, number])[], sides: number, deep: number): Geometry {
  return shapes.lathe(outline.map(([r, y]) => ({ x: r, y }) as never), sides).scale(1, 1, deep);
}

/** The body of a cylinder from `a` to `b`, `r` round at `a` and `r2` at `b`. */
function limb(a: Vec3, b: Vec3, r: number, r2 = r, sides = 10): Geometry {
  const long = a.distanceTo(b), g = shapes.cylinder(r2, r, long, sides, 3).translate(0, long / 2, 0);
  const way = b.clone().sub(a).normalize();
  const tilt = Math.acos(Math.max(-1, Math.min(1, way.y))), turn = Math.atan2(way.x, way.z);
  return g.rotateX(tilt).rotateY(turn).translate(a.x, a.y, a.z);
}

/** A sheet through a grid of points (`grid[row][column]`), each triangle wound to face `outward` at its middle. */
function sheet(grid: readonly (readonly Vec3[])[], outward: (at: Vec3) => Vec3): Geometry {
  const pos: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3): void => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    const middle = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const [p, q] = normal.dot(outward(middle)) >= 0 ? [b, c] : [c, b];
    pos.push(a.x, a.y, a.z, p.x, p.y, p.z, q.x, q.y, q.z);
  };
  for (let j = 0; j + 1 < grid.length; j++) {
    for (let i = 0; i + 1 < grid[j].length; i++) {
      tri(grid[j][i], grid[j][i + 1], grid[j + 1][i]);
      tri(grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** The value of a piecewise line `outline` (radius, height) at height `y`. */
function radiusAt(outline: readonly (readonly [number, number])[], y: number): number {
  for (let k = 0; k + 1 < outline.length; k++) {
    const [r0, y0] = outline[k], [r1, y1] = outline[k + 1];
    if (y <= y1 || k + 2 === outline.length) return r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  }
  return outline[outline.length - 1][0];
}

/** His plinth: a base, a moulding, a die with runes carved along its face, a cornice and a top step. */
function plinth(): Geometry[] {
  const parts: Geometry[] = [];
  let y = 0;
  for (const [wide, high, deep] of PLINTH) {
    parts.push(shapes.box(wide, high, deep, Math.ceil(wide / 1.5), Math.max(1, Math.ceil(high / 0.8)), Math.ceil(deep / 1.5))
      .translate(0, y + high / 2, 0.3));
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

/** The robe's fold at (way round, height): its push out of the robe (units). */
function robeFold(seed: number, a: number, y: number): number {
  const wave = valueNoise3(0, y * 0.12, 0, seed) * 2;
  return (0.3 * Math.sin(a * 9 + wave) + 0.12 * Math.sin(a * 21 + wave * 1.7)) * ease(26, 6, y);
}

/** The cloak's fold at (way round, height): its push out of the cloak (units). */
function cloakFold(seed: number, a: number, y: number): number {
  const wave = valueNoise3(a * 0.8, y * 0.07, 0.3, seed) * 3;
  return (0.5 * Math.sin(a * 10 + wave) + 0.18 * Math.sin(a * 23 + wave * 2)) * (0.25 + 0.75 * ease(25, 7, y));
}

/** How a part's paint is shaded at a point by its folds (round 19: lit only by the stone's faint spill, the folds' own
 *  facets read flat): the hollows between folds darker, their crests paler, by how far each stands in or out of the
 *  cloth; 1 for any other part. The cloak's seed is the statue's and 5, as `wardenParts` builds it. */
export function foldShade(part: string, seed: number, x: number, y: number, z: number): number {
  const a = Math.atan2(x, z);
  if (part === 'robe') return 1 + FOLD_SHADE * (robeFold(seed, a, y) / 0.42);
  if (part === 'cloak') return 1 + FOLD_SHADE * (cloakFold(seed + 5, a, y) / 0.68);
  if (part === 'mantle') {
    const down = Math.min(1, Math.max(0, (MANTLE.top - y) / (MANTLE.top - MANTLE.hem)));
    return 1 + FOLD_SHADE * (mantleFold(seed + 9, a, down) / 0.45);
  }
  return 1;
}
/** how much darker a fold's hollow is painted, and its crest paler (a share) */
const FOLD_SHADE = 0.5;

/** His robe, cinched at his belt, falling in folds of two sizes to its hem spread on the plinth. */
function robe(seed: number): Geometry {
  const g = turned(ROBE, 64, DEEP.robe), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const fold = robeFold(seed, a, y);
    const r = Math.hypot(x, z), k = r > 1e-4 ? (r + fold) / r : 1;
    p.setXYZ(i, x * k, y, z * k);
  }
  return g;
}

/** His cloak, from his shoulders round his back to its hem, open before him by `open` (rad, each way), hanging in
 *  deep folds that swell toward its hem, a sheet with its thickness and its edges. */
function cloak(seed: number, open: readonly [number, number]): Geometry[] {
  const from = open[0], to = TAU - open[1], foot = CLOAK.outline[0][1], top = CLOAK.outline[CLOAK.outline.length - 1][1];
  const at = (a: number, y: number, inset: number): Vec3 => {
    const fold = cloakFold(seed, a, y);
    // (its edges turned back a little, the cloth's weight drawing them in)
    const edge = Math.min(a - from, to - a), lip = 0.35 * (1 - ease(0, 0.35, edge));
    const r = radiusAt(CLOAK.outline, y) + fold - lip - inset;
    return new Vec3(Math.sin(a) * r, y, Math.cos(a) * r * DEEP.cloak);
  };
  const outer: Vec3[][] = [], inner: Vec3[][] = [];
  for (let j = 0; j <= CLOAK.rows; j++) {
    const y = foot + (top - foot) * (j / CLOAK.rows);
    outer.push([]);
    inner.push([]);
    for (let i = 0; i <= CLOAK.round; i++) {
      const a = from + (to - from) * (i / CLOAK.round);
      outer[j].push(at(a, y, 0));
      inner[j].push(at(a, y, CLOAK.thick));
    }
  }
  const away = (p: Vec3): Vec3 => new Vec3(p.x, 0, p.z / DEEP.cloak);
  const toward = (p: Vec3): Vec3 => new Vec3(-p.x, 0, -p.z / DEEP.cloak);
  const edgeOf = (i: number): Vec3[][] => [outer.map((row) => row[i]), inner.map((row) => row[i])];
  const sideWay = (a: number) => (): Vec3 => new Vec3(Math.cos(a), 0, -Math.sin(a));
  return [
    sheet(outer, away),
    sheet(inner, toward),
    sheet(edgeOf(0), () => sideWay(from)().multiplyScalar(-1)),
    sheet(edgeOf(CLOAK.round), sideWay(to)),
    sheet([outer[0], inner[0]], () => new Vec3(0, -1, 0)),
  ];
}

/** the mantle over his shoulders and chest, under his hood: its top and its radius there, its hem's height and
 *  radius, how far its hem's scallops rise and fall, its thickness, its rows and its sides round */
const MANTLE = { top: 27.7, topR: 2.7, hem: 22.4, hemR: 4.35, scallop: 0.7, thick: 0.2, rows: 10, round: 48 };

/** The mantle's fold at (way round, share of the way down it): its push out (units). */
function mantleFold(seed: number, a: number, down: number): number {
  return 0.45 * Math.sin(a * 12 + valueNoise3(a, down, 0.6, seed) * 3) * down ** 1.1;
}

/** His mantle: a short cape round his shoulders and over his chest, its hem scalloped where its folds hang lowest
 *  (round 19: under the cloak's top, his chest read as a flat slab); a sheet with its thickness and its hem. */
function mantle(seed: number): Geometry[] {
  const at = (a: number, down: number, inset: number): Vec3 => {
    const hem = MANTLE.hem - MANTLE.scallop * Math.sin(a * 6 + valueNoise3(a * 2, 0, 0, seed) * 2);
    const y = MANTLE.top + (hem - MANTLE.top) * down;
    const r = MANTLE.topR + (MANTLE.hemR - MANTLE.topR) * Math.sqrt(down) + mantleFold(seed, a, down) - inset;
    return new Vec3(Math.sin(a) * r, y, Math.cos(a) * r * DEEP.cloak);
  };
  const outer: Vec3[][] = [], inner: Vec3[][] = [];
  for (let j = 0; j <= MANTLE.rows; j++) {
    outer.push([]);
    inner.push([]);
    for (let i = 0; i <= MANTLE.round; i++) {
      const a = (i / MANTLE.round) * TAU;
      outer[j].push(at(a, j / MANTLE.rows, 0));
      inner[j].push(at(a, j / MANTLE.rows, MANTLE.thick));
    }
  }
  const away = (q: Vec3): Vec3 => new Vec3(q.x, 0.4, q.z / DEEP.cloak);
  const toward = (q: Vec3): Vec3 => new Vec3(-q.x, -0.4, -q.z / DEEP.cloak);
  return [sheet(outer, away), sheet(inner, toward), sheet([outer[MANTLE.rows], inner[MANTLE.rows]], () => new Vec3(0, -1, 0))];
}

/** His belt round the robe's cinch, and its clasp on `side` of his front: a buckle's frame, its tongue, a boss of a
 *  rivet either side, the belt's end hanging from it. */
function beltAndClasp(side: 1 | -1): { belt: Geometry[]; clasp: Geometry[] } {
  const r = 3.05 + BELT.out;
  const band = turned([[r - 0.1, BELT.foot], [r, BELT.foot + 0.1], [r, BELT.top - 0.1], [r - 0.1, BELT.top]], 36, DEEP.robe);
  // (where the clasp sits on the band's front, and the way it faces)
  const x = side * 1.5, z = r * DEEP.robe * Math.sqrt(1 - (x / r) ** 2) + 0.06;
  const face = Math.atan2((x / (r * r)) * 1.0, z / (r * DEEP.robe) ** 2), y = (BELT.foot + BELT.top) / 2;
  const onBelt = (g: Geometry): Geometry => g.rotateY(face).translate(x, y, z);
  const clasp = [
    onBelt(shapes.torus(0.62, 0.13, 6, 16).scale(1, 1.15, 1)),
    onBelt(shapes.box(0.2, 1.1, 0.16, 1, 2, 1).translate(0.18 * side, 0, 0.05)),
    ...[-1, 1].map((k) => onBelt(shapes.sphere(0.16, 8, 6).translate(k * 0.95, 0, -0.02))),
  ];
  const end = onBelt(shapes.box(0.62, 2.1, 0.14, 1, 4, 1).rotateZ(-0.12 * side).translate(-0.25 * side, -1.45, -0.02));
  return { belt: [band, end], clasp };
}

/** his face as carved in his hood's opening (round 23, Kenneth: "a carved hooded face: brow, nose, cheekbones, mouth
 *  and chin, recessed glowing eyes"; round 19's was a box for a brow and one for a nose, spheres for cheeks and a
 *  beard): its half width, its chin's and its crown's heights, how far its surface stands in from the hood's front,
 *  and its grid (columns, rows) */
const FACE = { half: 1.15, chin: 28.75, crown: 31.35, back: 0.2, columns: 36, rows: 40 } as const;
/** his eyes in their sockets: across from his middle (a share of the face's half width), up it (a share of its
 *  height), how far they stand out of the socket's floor (m) and their size */
const EYE = { across: 0.4, up: 0.65, out: 0.05, size: [0.16, 0.08, 0.08] } as const;

/** A bump of height `high` at (`u`, `v`) on the face, `wide` across and `tall` up (shares of the face). */
function bump(u: number, v: number, at: readonly [number, number], wide: number, tall: number, high: number): number {
  return high * Math.exp(-(((u - at[0]) / wide) ** 2) - (((v - at[1]) / tall) ** 2));
}

/** How far his face's plain mask stands out at (`u`, `v`) (m): `u` across it (-1 his right to 1 his left), `v`
 *  up it (0 his chin, 1 his crown). Rounded, narrowing to the jaw, its sides and crown falling back into the hood's
 *  dark. */
function faceMask(u: number, v: number): number {
  const jaw = 0.72 + 0.28 * ease(0.05, 0.5, v), across = u / jaw;
  const z = 0.42 * Math.sqrt(Math.max(0, 1 - Math.min(1, across * across))) - 0.16 * (v - 0.6) ** 2;
  // (falling back round an oval, its outline the face's own: square, its corners read as a mask's)
  const out = Math.hypot(across, (v - 0.5) / 0.56);
  return z - 0.8 * ease(0.78, 1.04, out);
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
  z += bump(Math.abs(u), v, [0.4, 0.75], 0.34, 0.05, 0.13) - bump(u, v, [0, 0.8], 0.1, 0.05, 0.03);
  // (the sockets, sunk under the brow)
  z -= bump(Math.abs(u), v, [EYE.across, EYE.up], 0.2, 0.075, 0.24);
  // (the nose: a ridge from the bridge down, broadening and standing further out to its tip, cut under it)
  const down = ease(0.36, 0.42, v) * (1 - ease(0.62, 0.72, v));
  z += down * (0.1 + 0.22 * (1 - ease(0.4, 0.66, v))) * Math.exp(-((u / (0.09 + 0.07 * (1 - ease(0.4, 0.62, v)))) ** 2));
  z += bump(Math.abs(u), v, [0.12, 0.38], 0.06, 0.03, 0.05) - bump(Math.abs(u), v, [0.1, 0.35], 0.05, 0.02, 0.04);
  // (the cheekbones, and the hollows under them)
  z += bump(Math.abs(u), v, [0.6, 0.54], 0.2, 0.08, 0.09) - bump(Math.abs(u), v, [0.52, 0.34], 0.16, 0.08, 0.07);
  // (the mouth: the upper lip, the line, the lower lip, and the furrow over the lip under the nose)
  const mouth = Math.exp(-((u / 0.3) ** 4));
  z += mouth * (bump(0, v, [0, 0.27], 1, 0.025, 0.05) - bump(0, v, [0, 0.24], 1, 0.012, 0.06)
    + bump(0, v, [0, 0.205], 1, 0.025, 0.055));
  z -= bump(u, v, [0, 0.31], 0.05, 0.02, 0.02);
  // (the chin, and the hollow over it)
  return z + bump(u, v, [0, 0.09], 0.26, 0.06, 0.1) - bump(u, v, [0, 0.16], 0.22, 0.03, 0.03);
}

/** how much darker his face's carving is painted where it's sunk, and paler where it stands out (a share a metre),
 *  and the least and most of it: lit by nothing but the stone's faint spill, its relief alone read flat */
const CARVED_SHADE = { by: 3.2, least: 0.3, most: 1.5 } as const;

/** The shade of a point of his face carved `depth` m out of its mask (`CARVED_SHADE`; the face's uv's u holds it). */
export function carvedShade(depth: number): number {
  return Math.min(CARVED_SHADE.most, Math.max(CARVED_SHADE.least, 1 + CARVED_SHADE.by * depth));
}

/** His face as carved: a sheet of `faceRelief` over the hood's opening, facing out (+z); each point's depth out of its
 *  mask in its uv's u, for its paint (`carvedShade`). */
function carvedFace(): Geometry {
  const grid = Array.from({ length: FACE.rows + 1 }, (_, j) => Array.from({ length: FACE.columns + 1 }, (_, i) => {
    const u = (i / FACE.columns) * 2 - 1, v = j / FACE.rows;
    return new Vec3(u * FACE.half, FACE.chin + v * (FACE.crown - FACE.chin), HOOD_FRONT - FACE.back + faceRelief(u, v));
  }));
  const g = sheet(grid, () => new Vec3(0, 0, 1)), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, faceCarving(p.getX(i) / FACE.half, (p.getY(i) - FACE.chin) / (FACE.crown - FACE.chin)), 0);
  }
  return g;
}

/** His eyes, each set in its socket a little out of its floor. */
function sunkEyes(): Geometry {
  const eye = shapes.sphere(1, 10, 6).scale(EYE.size[0], EYE.size[1], EYE.size[2]);
  const y = FACE.chin + EYE.up * (FACE.crown - FACE.chin);
  return mergeAll([-1, 1].map((side) => eye.clone().translate(side * EYE.across * FACE.half, y,
    HOOD_FRONT - FACE.back + faceRelief(side * EYE.across, EYE.up) + EYE.out)));
}

/** His hood, its lip rolled round its opening and its point falling at his back; his face carved in its shadow
 *  (`carvedFace`), the dark round it apart (it's painted dark); his eyes apart (they glow), sunk in their sockets. */
function hoodAndFace(): { hood: Geometry[]; face: Geometry[]; dark: Geometry; eyes: Geometry } {
  const hood = [
    turned([[0, 27.6], [1.9, 27.8], [2.35, 29.2], [2.25, 31], [1.6, 32.7], [0.5, 33.6], [0, 33.75]], 44, 0.95)
      .translate(0, 0, -0.15),
    // (the lip rolled round its opening)
    shapes.torus(1, 0.26, 10, 44).scale(1.42, 1.85, 1).translate(0, 30.35, HOOD_FRONT - 0.12),
    // (its point, fallen back over his shoulders)
    shapes.cone(0.75, 2.2, 14, 3).rotateX(-2.2).translate(0, 32.7, -1.6),
  ];
  // (the dark round his face, laid thin over the hood's own front across its opening, which the hood's lathe closes:
  // his face stands out of it, its mask's sides falling back into it; round 19's, 0.65 thick, stood before the carving)
  const dark = shapes.sphere(1.3, 14, 10).scale(1, 1.2, 0.08).translate(0, 30.1, HOOD_FRONT - 0.08);
  return { hood, face: [carvedFace()], dark, eyes: sunkEyes() };
}

/** His arms, from his shoulders under the cloak to his wrists, the forearms in wide sleeves belled at the wrist with a
 *  hanging fold of cloth under each; and his hands clasped on his sword's grip and pommel, fingers apart. */
function armsAndHands(tilted: (p: Vec3) => Vec3): { arms: Geometry[]; sleeves: Geometry[]; hands: Geometry[] } {
  const arms: Geometry[] = [], sleeves: Geometry[] = [], hands: Geometry[] = [];
  // (his right hand round the grip, his left laid over it on the pommel)
  const wrists = { 1: tilted(new Vec3(1.35, 19.35, 2.75)), [-1]: tilted(new Vec3(-1.25, 21.0, 2.9)) };
  for (const side of [-1, 1] as const) {
    const shoulder = new Vec3(side * 3.3, 25.6, 0.3), elbow = new Vec3(side * 3.45, side > 0 ? 21.1 : 21.9, 1.25);
    const wrist = wrists[side];
    arms.push(limb(shoulder, elbow, 1.2, 1.05, 16));
    sleeves.push(limb(elbow, wrist.clone().add(new Vec3(side * 0.15, 0, -0.1)), 1.15, 1.62, 22));
    // (the sleeve's cloth hanging under the wrist to a point)
    sleeves.push(shapes.cone(0.95, 2.1, 16, 3).scale(1, 1, 0.5).rotateX(Math.PI).rotateZ(-side * 0.2)
      .translate(wrist.x + side * 0.35, wrist.y - 1.55, wrist.z - 0.45));
  }
  const at = (x: number, y: number, z: number): Vec3 => tilted(new Vec3(x, y, z));
  // (the right hand: its palm at the grip's side, four fingers wrapped round its front, the thumb behind)
  hands.push(placed(shapes.sphere(1, 14, 10).scale(0.5, 0.66, 0.62), at(0.62, 19.3, 3.05)));
  for (const [k, y] of [18.88, 19.18, 19.48, 19.78].entries()) {
    hands.push(...finger(at(0.55, y, 3.6), at(-0.42 + k * 0.03, y - 0.04, 3.48), 0.17, 0.15));
  }
  hands.push(...finger(at(0.55, 19.95, 2.75), at(-0.2, 20.02, 2.72), 0.18, 0.15));
  // (the left hand laid over the pommel, its fingers draped down over the right's knuckles, its thumb before it)
  hands.push(placed(shapes.sphere(1, 14, 10).scale(0.74, 0.3, 0.78).rotateZ(0.15), at(-0.18, 21.0, 3.12)));
  for (const dz of [-0.45, -0.15, 0.15, 0.45]) hands.push(...finger(at(0.3, 21.0, 3.12 + dz), at(0.8, 20.25, 3.12 + dz * 0.9), 0.16, 0.14));
  hands.push(...finger(at(-0.5, 20.92, 3.72), at(0.1, 20.52, 3.9), 0.17, 0.14));
  return { arms, sleeves, hands };
}

/** A finger from `a` to `b`, `r` round at its root and `r2` at its tip, its tip rounded and a knuckle at its
 *  root (statues round 2: open cylinders read as sticks laid on the hilt). */
function finger(a: Vec3, b: Vec3, r: number, r2: number): Geometry[] {
  return [limb(a, b, r, r2, 10), placed(shapes.sphere(r2, 10, 6), b), placed(shapes.sphere(r * 1.08, 10, 6), a)];
}

/** `g` moved so its middle is at `to`. */
const placed = (g: Geometry, to: Vec3): Geometry => g.translate(to.x, to.y, to.z);

/** Geometries merged into one, each unindexed first. */
function mergeAll(parts: Geometry[]): Geometry {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = flat.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(count * 3);
  let offset = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, offset);
    offset += g.attributes.position.count * 3;
  }
  const out = new Geometry();
  out.setAttribute('position', floats(pos, 3));
  out.setAttribute('uv', floats(new Float32Array(count * 2), 2));
  out.computeVertexNormals();
  return out;
}

/** His sword: pommel, grip, guard, and its blade down to the plinth, or broken off at its middle; its broken piece
 *  lying on the plinth. */
function sword(broken: boolean, swordAt: (g: Geometry) => Geometry): Geometry[] {
  const parts = [
    shapes.sphere(0.55, 10, 8).translate(0, 20.4, 3.1),
    shapes.cylinder(0.32, 0.32, 2.2, 8).translate(0, 18.9, 3.1),
    shapes.box(5, 0.65, 0.8, 6, 1, 1).translate(0, 17.6, 3.1),
    // (the guard's ends curled down)
    ...[-1, 1].map((k) => shapes.sphere(0.42, 8, 6).translate(k * 2.55, 17.45, 3.1)),
  ];
  const low = broken ? 10.5 : 4;
  const blade = shapes.box(1.4, 17.3 - low, 0.38, 2, 10, 1).translate(0, (17.3 + low) / 2, 3.1);
  const b = blade.attributes.position;
  for (let i = 0; i < b.count; i++) {
    const t = (17.3 - b.getY(i)) / (17.3 - 4);
    b.setX(i, b.getX(i) * (broken ? 1 - 0.25 * t : 1 - 0.7 * t * t));
  }
  parts.push(blade);
  const held = parts.map(swordAt);
  if (broken) held.push(shapes.box(1.1, 0.4, 5.5, 2, 1, 4).rotateY(0.5).rotateZ(0.08).translate(2.8, 4.2, 2.6));
  return held;
}

/** A Warden's parts, posed as `pose`, `broken` his blade snapped; `skip` leaves a part out (the lab's canary). The
 *  head's parts (hood, face, its dark, the eyes) are bowed and turned about his neck. */
export function wardenParts(seed: number, pose: WardenPose, broken: boolean, skip?: string):
  { parts: WardenParts; dark: Geometry; eyes: Geometry } {
  // (his sword and hands tilted about its point on the plinth)
  const tiltAbout = (p: Vec3): Vec3 => {
    const dx = p.x, dy = p.y - 4, c = Math.cos(pose.tilt), s = Math.sin(pose.tilt);
    return new Vec3(dx * c - dy * s, 4 + dx * s + dy * c, p.z);
  };
  const tiltGeometry = (g: Geometry): Geometry => g.translate(0, -4, 0).rotateZ(pose.tilt).translate(0, 4, 0);
  const head = (g: Geometry): Geometry => g.translate(0, -27.5, 0).rotateX(pose.bow).rotateY(pose.turn).translate(0, 27.5, 0);
  const { hood, face, dark, eyes } = hoodAndFace();
  const { belt, clasp } = beltAndClasp(pose.clasp);
  const { arms, sleeves, hands } = armsAndHands(tiltAbout);
  const parts: WardenParts = {
    plinth: plinth(),
    'plinth runes': plinthRunes(seed),
    robe: [robe(seed)],
    cloak: cloak(seed + 5, pose.open),
    mantle: mantle(seed + 9),
    // (his shoulders under the mantle)
    shoulders: [-1, 1].map((side) => shapes.sphere(1.9, 20, 14).scale(1, 0.75, 0.8).translate(side * 3, 26.2, 0)),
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

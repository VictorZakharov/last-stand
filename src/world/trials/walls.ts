// What makes each of the cavern's walls its own (round 18, Kenneth's 367: "I think that the walls around the cave look
// quite boring, we can do better, impove"): the old builders' two Wardens carved in niches either side of the far wall,
// hooded, their hands on their swords, eyes faintly lit; a thin fall of water down a chute cut in the back west wall,
// its rock dark and wet round it; two great columns of flowstone standing from the water to the roof against the east
// wall; and a seam of glowing crystal running up the west wall, its clusters grown out of it (`cavern.ts`, by
// `SEAM`). The niches and the chute are cut into the walls' own rock (`carved`, read by `cavernAt`); what stands in
// them is built here, each into the slice of the walls it stands in, so it's cut away with them. No light of its own:
// the eyes, the water and the seam glow by themselves. Sized by the cavern's reach, so the Warden's Deep, built again
// larger, has them larger.
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, RepeatWrapping, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { TAU } from '../../util';
import type { Updater } from '../props';
import { cavernReach, DROP, ease, WALLS_TO, wrap } from './shape';

/** the chamber's reach to its far wall (m), which the walls' features are sized by: the Deep's is larger */
const BASE_REACH = 47;
/** the Wardens: their ways round (rad, either side of the far wall, between its towers of rock), how tall each stands
 *  with its plinth (m), its plinth's foot (m under the floor), and its niche: its half width past the Warden's, how far
 *  back into the rock it's cut past the wall's reach and how far over its head it rises (m) */
const WARDENS = { at: [Math.PI - 0.36, Math.PI + 0.36], tall: 34, foot: -12, niche: { half: 8.5, back: 4, over: 5 } };
/** the fall: its way round (rad, the back west wall), its width (m), its chute's half width and depth back into the
 *  rock (m), how far down from the walls' top it starts (m), and its water's scroll (its picture's lengths a second) */
const FALL = { at: -2.13, wide: 3.6, chute: 3.4, back: 3.5, from: 4, scroll: 0.35, layers: 3 } as const;
/** the columns: their ways round (rad, the east wall) and how far in from the wall's reach they stand (m), their
 *  girth at the foot, waist and head (m), and their division (sides round, rows) */
const COLUMNS = { at: [1.5, 2.13], off: 6, girth: [6.5, 3.1, 6], sides: 28, rows: 72 } as const;
/** the seam: its two ends (way round in rad, height in m) up the west wall, its width at the most (m), how many steps
 *  along it, and how many clusters `cavern.ts` grows along it */
export const SEAM = { from: [-1.3, -22] as const, to: [-1.7, 24] as const, wide: 4.4, ridge: 4, proud: 2, steps: 48, clusters: 7 };
/** how dark what's turned from the island is, and how much paler what faces it */
const SPILL = { dark: 0.4, lit: 1.1 };
/** the faint cold glow of the Wardens' stone and of the columns (no light of the room reaches them) */
const GLOW = { stone: 0x0c121a, column: 0x101c28 };
/** how far out of the rock's face the seam lies (m) */
const SEAM_OUT = 0.12;
/** the seam's look (round 19, "toned down": it was one flat 1.4 times its colour at 0.85, every pixel it covered
 *  0.62 of white over the rock, `lab trialglow`): its colour's strength, its core's width (a share of the ribbon), how
 *  bright its glow round the core */
const SEAM_LOOK = { strength: 0.75, opacity: 0.8, core: 0.13, halo: 0.22 };
/** the fall's look (round 19, "toned down"): its colour's strength and its first layer's opacity, each layer under it
 *  `fade` fainter (it was 1.5 at 0.55, 0.12 fainter a layer) */
const FALL_LOOK = { strength: 1.05, opacity: 0.42, fade: 0.11 };
/** the cavern's slices round the middle (`cavern.ts`' 16) */
const SLICES = 16;

/** The seam's way round at `t` of the way up it (0 to 1), wandering a little. */
function seamWay(t: number): number {
  return SEAM.from[0] + (SEAM.to[0] - SEAM.from[0]) * t + 0.05 * (valueNoise3(t * 6, 0.2, 0.7, 7501) - 0.5);
}

/** How far out from the middle the seam's ridge stands the way `a` (m). */
const seamRidge = (a: number): number => cavernReach(a) - SEAM.proud * scaleAt(a);

/** A point on the walls' face the way `a` at height `y`, as drawn (what `cavern.ts` gives). */
export type FaceAt = (a: number, y: number) => Vec3;

/** How much bigger than the chamber's the cavern is the way `a`. */
const scaleAt = (a: number): number => cavernReach(a) / BASE_REACH;

/** The slice of the walls the way `a` lies in. */
export const sliceOf = (a: number): number => ((Math.round(a / (TAU / SLICES)) % SLICES) + SLICES) % SLICES;

/** How far round from `at` the way `a` is, in metres along the wall. */
const along = (a: number, at: number): number => wrap(a - at) * cavernReach(at);

/**
 * How the walls' rock is cut the way `a` at height `y`, a share (0 to 1) and how far out from the middle it's cut to
 * (m), or null where it's its own: a Warden's niche, its round head over him and its shelf under his plinth standing
 * out to carry it, and the fall's chute.
 */
export function carved(a: number, y: number): { share: number; to: number } | null {
  for (const at of WARDENS.at) {
    const s = scaleAt(at), reach = cavernReach(at), half = WARDENS.niche.half * s, foot = WARDENS.foot * s;
    const head = foot + (WARDENS.tall + WARDENS.niche.over) * s, side = Math.abs(along(a, at));
    if (side > half + 3 * s) continue;
    const across = 1 - ease(half, half + 3 * s, side);
    // (its arch: round over the top, as wide as the niche)
    const arch = head - half + Math.sqrt(Math.max(0, half * half - side * side));
    if (y > foot && y < arch + 1.5 * s) {
      const up = 1 - ease(arch - 1.5 * s, arch + 1.5 * s, y);
      return { share: across * up, to: reach + WARDENS.niche.back * s };
    }
    // (under his plinth the rock stands out to carry it, a shelf wider than the plinth, eased into the wall below)
    if (y <= foot && y > foot - 14 * s) {
      const down = ease(foot - 14 * s, foot - 4 * s, y);
      return { share: across * down, to: reach + WARDENS.niche.back * s - 9.5 * s };
    }
  }
  // (the seam's ridge: harder rock left standing proud along it as the wall round it wore back)
  const t = (y - SEAM.from[1]) / (SEAM.to[1] - SEAM.from[1]);
  if (t > -0.08 && t < 1.08) {
    const way = seamWay(Math.max(0, Math.min(1, t))), sr = scaleAt(way), off = Math.abs(along(a, way));
    if (off < SEAM.ridge * sr) {
      const ends = ease(-0.08, 0.02, t) * (1 - ease(0.98, 1.08, t));
      return { share: (1 - ease(SEAM.ridge * sr * 0.5, SEAM.ridge * sr, off)) * ends, to: seamRidge(way) };
    }
  }
  const s = scaleAt(FALL.at), side = Math.abs(along(a, FALL.at)), top = WALLS_TO - FALL.from * s + 2;
  if (side < FALL.chute * s + 2 * s && y < top) {
    const across = 1 - ease(FALL.chute * s, FALL.chute * s + 2 * s, side);
    return { share: across * (1 - ease(top - 3, top, y)), to: cavernReach(FALL.at) + FALL.back * s };
  }
  return null;
}

/** How wet the walls are the way `a` at height `y` (0 to 1): round the fall's chute, darker and bluer. */
export function wetAt(a: number, y: number): number {
  const s = scaleAt(FALL.at), side = Math.abs(along(a, FALL.at));
  return (1 - ease(FALL.chute * s, FALL.chute * s + 7 * s, side)) * (1 - ease(WALLS_TO - 6, WALLS_TO, y));
}

/** `g` (unindexed) coloured as weathered carved stone: a pale grey, darker in its creases and streaked down where the
 *  water ran, paler on what faces up and toward the island (`toward`, in its own frame), as if the stone's spill lit
 *  it, darker turned away: glowing even, a Warden read as a flat pale cut-out. */
function weathered(g: Geometry, seed: number, grey: number, toward: Vec3): Geometry {
  const p = g.attributes.position, n = g.attributes.normal, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const blotch = 0.8 + 0.3 * valueNoise3(x * 0.35, y * 0.35, z * 0.35, seed);
    const streak = 1 - 0.35 * ease(0.55, 0.8, valueNoise3(x * 1.4, y * 0.08, z * 1.4, seed + 1));
    const up = n.getY(i), facing = up > 0 ? 1 + 0.35 * up : 1 + 0.4 * up;
    const lit = n.getX(i) * toward.x + n.getY(i) * toward.y + n.getZ(i) * toward.z;
    const k = grey * blotch * streak * facing * (SPILL.dark + SPILL.lit * Math.max(0, lit) ** 1.5);
    colour.set([k * 0.94, k * 0.96, k], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** `g`'s points pushed in and out along their normals by worn noise (m at the most): carving softened by age. */
function worn(g: Geometry, seed: number, by: number): Geometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeVertexNormals();
  const p = flat.attributes.position, n = flat.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const push = (valueNoise3(x * 0.6, y * 0.6, z * 0.6, seed) - 0.5) * by;
    p.setXYZ(i, x + n.getX(i) * push, y + n.getY(i) * push, z + n.getZ(i) * push);
  }
  flat.computeVertexNormals();
  return flat;
}

/** how far before a Warden's middle his hood's opening stands (m, at his own size) */
const HOOD_FRONT = 2.05;

/** A turned shape from its outline (radius, height pairs, from its foot up), `sides` round, its depth `deep` of its
 *  width. */
function turned(outline: readonly (readonly [number, number])[], sides: number, deep: number): Geometry {
  return shapes.lathe(outline.map(([r, y]) => ({ x: r, y }) as never), sides).scale(1, 1, deep);
}

/** The body of a cylinder from `a` to `b`, `r` round. */
function limb(a: Vec3, b: Vec3, r: number, r2 = r): Geometry {
  const long = a.distanceTo(b), g = shapes.cylinder(r2, r, long, 10, 3).translate(0, long / 2, 0);
  const way = b.clone().sub(a).normalize();
  const tilt = Math.acos(Math.max(-1, Math.min(1, way.y))), turn = Math.atan2(way.x, way.z);
  return g.rotateX(tilt).rotateY(turn).translate(a.x, a.y, a.z);
}

/**
 * A Warden: a hooded figure in a long robe carved out of the rock, standing on its plinth, his hands crossed on his
 * sword's pommel, its blade point down before him; `broken` his blade snapped off at its middle. Built about his foot
 * facing +z, `tall` m with his plinth; his eyes apart (they glow).
 */
function warden(seed: number, broken: boolean): { body: Geometry; eyes: Geometry } {
  const parts: Geometry[] = [];
  // (his plinth: two steps of cut stone)
  parts.push(shapes.box(12, 2.2, 8.5, 6, 2, 4).translate(0, 1.1, 0.3));
  parts.push(shapes.box(10, 1.8, 7, 5, 2, 4).translate(0, 3.1, 0.3));
  // (his robe: falling from his shoulders in folds, its hem spread on the plinth)
  const robe = turned([[0, 4], [4.3, 4], [4.4, 4.8], [3.9, 9], [3.4, 15], [3.1, 19.5], [3.5, 24], [3.9, 26.3],
    [3.2, 27.4], [1.5, 28.1], [0, 28.2]], 28, 0.62);
  const p = robe.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const fold = 0.28 * Math.sin(a * 9 + valueNoise3(0, y * 0.12, 0, seed) * 2) * ease(26, 6, y);
    const r = Math.hypot(x, z), k = r > 1e-4 ? (r + fold) / r : 1;
    p.setXYZ(i, x * k, y, z * k);
  }
  parts.push(robe);
  // (his shoulders under the robe's mantle)
  for (const side of [-1, 1]) parts.push(shapes.sphere(1.9, 12, 8).scale(1, 0.75, 0.8).translate(side * 3, 26.2, 0));
  // (his hood, deep over his face, and the face's dark under it: a darker hollow set in)
  parts.push(turned([[0, 27.6], [1.9, 27.8], [2.3, 29.2], [2.2, 31], [1.5, 32.7], [0.3, 33.6], [0, 33.7]], 20, 0.95)
    .translate(0, 0, -0.15));
  // (his arms down from his shoulders, his forearms forward to his hands on the pommel)
  for (const side of [-1, 1]) {
    const shoulder = new Vec3(side * 3.3, 25.6, 0.3), elbow = new Vec3(side * 3.4, 21.2, 1.3);
    const wrist = new Vec3(side * 0.9, 19.6, 2.9);
    parts.push(limb(shoulder, elbow, 1.2, 1.05));
    parts.push(limb(elbow, wrist, 1.05, 0.8));
    parts.push(shapes.box(1.5, 1.4, 1.5, 2, 2, 2).rotateZ(side * 0.4).translate(side * 0.7, 19.3, 3.1));
  }
  // (his sword: pommel, grip, guard, and its blade down to the plinth, or broken off at its middle)
  parts.push(shapes.sphere(0.55, 10, 8).translate(0, 20.4, 3.1));
  parts.push(shapes.cylinder(0.32, 0.32, 2.2, 8).translate(0, 18.9, 3.1));
  parts.push(shapes.box(5, 0.65, 0.8, 6, 1, 1).translate(0, 17.6, 3.1));
  const bladeLow = broken ? 10.5 : 4;
  const blade = shapes.box(1.4, 17.3 - bladeLow, 0.38, 2, 10, 1).translate(0, (17.3 + bladeLow) / 2, 3.1);
  const b = blade.attributes.position;
  for (let i = 0; i < b.count; i++) {
    // (tapering to its point, or ragged where it broke)
    const t = (17.3 - b.getY(i)) / (17.3 - 4);
    const narrow = broken ? 1 - 0.25 * t : 1 - 0.7 * t * t;
    b.setX(i, b.getX(i) * narrow);
  }
  parts.push(blade);
  if (broken) parts.push(shapes.box(1.1, 0.4, 5.5, 2, 1, 4).rotateY(0.5).rotateZ(0.08).translate(2.8, 4.2, 2.6));
  const stone = weathered(worn(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), seed, 0.22), seed,
    0.5, new Vec3(0, 0.35, 1).normalize());
  // (the dark under his hood where his face would be: without it the hood read as a helmet)
  const face = shapes.sphere(1.3, 14, 10).scale(1, 1.2, 0.5).translate(0, 30.1, HOOD_FRONT - 0.45).toNonIndexed();
  face.computeVertexNormals();
  face.setAttribute('color', floats(new Float32Array(face.attributes.position.count * 3).fill(0.012), 3));
  const body = mergeGeometries([stone, face]);
  // (his eyes, two points of cold light in that dark)
  const eyes = mergeGeometries([-1, 1].map((side) => shapes.octahedron(0.22, 0).scale(1.6, 0.7, 0.5)
    .translate(side * 0.5, 30.4, HOOD_FRONT + 0.2)));
  return { body, eyes };
}

/** The fall's water: streaks running down, soft at their sides, a little broken. */
function fallPicture(): ReturnType<typeof textureFromCanvas> {
  const w = 64, h = 256, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w, v = (j + 0.5) / h;
      // (tiling in both ways: noise read round a circle each way)
      const cu = Math.cos(u * TAU), su = Math.sin(u * TAU), cv = Math.cos(v * TAU), sv = Math.sin(v * TAU);
      const streak = valueNoise3(cu * 4 + 9, su * 4 + 9, 0.3, 611) * 0.7 + valueNoise3(cu * 9, su * 9, cv * 0.6, 612) * 0.3;
      const broken = 0.55 + 0.45 * valueNoise3(cu * 2, su * 2 + cv * 3, sv * 3, 613);
      const side = Math.sin(Math.PI * u) ** 0.6;
      const a = Math.min(1, Math.max(0, streak - 0.28) * 2.4 * broken * side), k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  const t = textureFromCanvas(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** The seam's picture (round 19, Kenneth: it read as a strip of neon, one flat colour edge to edge): a thin bright
 *  core of crystal wandering down its middle, a soft glow round it fading to nothing at its edges, and the core broken
 *  along its length into lit facets and dark gaps, tiling down it. */
function seamPicture(): ReturnType<typeof textureFromCanvas> {
  const w = 64, h = 256, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w, v = (j + 0.5) / h;
      const cv = Math.cos(v * TAU), sv = Math.sin(v * TAU);
      // (its core wandering a little across the ribbon, and lit in facets along it)
      const middle = 0.5 + 0.12 * (valueNoise3(cv * 2, sv * 2, 0.5, 621) - 0.5);
      const core = Math.exp(-(((u - middle) / SEAM_LOOK.core) ** 2));
      const facets = 0.35 + Math.max(0, valueNoise3(cv * 3 + 2, sv * 3, u * 2, 622) - 0.35) * 1.6;
      const halo = SEAM_LOOK.halo * Math.sin(Math.PI * u) ** 2 * (0.6 + 0.4 * valueNoise3(cv * 3, sv * 3, u, 623));
      const a = Math.min(1, core * facets + halo), k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  const t = textureFromCanvas(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** A ribbon down `path` (its points, top first), `wide(t)` m across at each, lying on the plane facing the middle:
 *  its v the metres down it (`perMetre` of its picture a metre). */
function ribbon(path: readonly Vec3[], wide: (t: number) => number, perMetre: number): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  let down = 0;
  for (const [k, p] of path.entries()) {
    if (k) down += p.distanceTo(path[k - 1]);
    const t = k / (path.length - 1), half = wide(t) / 2;
    const across = new Vec3(p.z, 0, -p.x).normalize();
    pos.push(p.x - across.x * half, p.y, p.z - across.z * half, p.x + across.x * half, p.y, p.z + across.z * half);
    uv.push(0, down * perMetre, 1, down * perMetre);
    if (k) {
      const b = (k - 1) * 2;
      index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A column of flowstone from the water to the roof, `long` m from its foot at 0: girthed at its foot, waist and head,
 *  fluted where the water ran down it, its flutes wandering, coloured as wet pale mineral. */
function column(seed: number, long: number, s: number, toward: Vec3): Geometry {
  const [foot, waist, head] = COLUMNS.girth.map((r) => r * s);
  const pos: number[] = [], index: number[] = [], row = COLUMNS.sides + 1;
  for (let j = 0; j <= COLUMNS.rows; j++) {
    const t = j / COLUMNS.rows, y = t * long;
    // (narrowing to its waist two thirds up, flaring into the roof)
    const girth = t < 0.62 ? foot + (waist - foot) * ease(0, 0.62, t) : waist + (head - waist) * ease(0.62, 1, t) ** 2;
    for (let i = 0; i <= COLUMNS.sides; i++) {
      const a = (i / COLUMNS.sides) * TAU;
      const flute = 0.09 * Math.sin(a * 11 + valueNoise3(0, y * 0.05, seed, seed) * 5);
      const lump = 0.16 * (valueNoise3(Math.cos(a) * 1.5, y * 0.08, Math.sin(a) * 1.5, seed + 1) - 0.5);
      const step = 0.05 * Math.round(valueNoise3(0.3, y * 0.15, 0.3, seed + 2) * 3);
      const r = girth * (1 + flute + lump - step);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }
  for (let j = 0; j < COLUMNS.rows; j++) {
    for (let i = 0; i < COLUMNS.sides; i++) {
      const k = j * row + i;
      index.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return weathered(flat, seed, 0.42, toward);
}

/** What `buildWalls` needs of the room's: its materials (the cut stone, the rock) and its per-frame work. */
export interface WallsKit { stones: LitMaterial; rock: LitMaterial; updaters: Updater[] }

/** Each of the walls' features, built into the slice it stands in (`slices`, `cavern.ts`' by its way round). */
export function buildWalls(slices: readonly Node[], faceAt: FaceAt, kit: WallsKit): void {
  const glow = nearGlow(new UnlitMaterial({
    color: new Color(0x9fe8ff).multiplyScalar(1.6), transparent: true, opacity: 0.9, blending: AdditiveBlending,
    depthWrite: false, side: DoubleSide,
  }));
  // (the carved stone and the columns in their own materials with a faint cold glow, as the towers have: no light of
  // the room reaches the far walls, and in the stone's own they stood black against the rock)
  const carvedStone = kit.stones.clone();
  carvedStone.emissive = new Color(GLOW.stone);
  const flowstone = kit.rock.clone();
  flowstone.emissive = new Color(GLOW.column);
  // --- the Wardens, either side of the far wall, facing the middle ---
  for (const [k, at] of WARDENS.at.entries()) {
    const s = scaleAt(at), r = cavernReach(at) + WARDENS.niche.back * s - 4.6 * s;
    const { body, eyes } = warden(7301 + k * 11, k === 1);
    const place = (g: Geometry): Geometry => g.scale(s, s, s).rotateY(at + Math.PI)
      .translate(Math.sin(at) * r, WARDENS.foot * s, Math.cos(at) * r);
    const statue = new Mesh(place(body), carvedStone);
    statue.name = `warden ${k}`;
    statue.receiveShadow = true;
    const lit = new Mesh(place(eyes), glow);
    lit.name = `warden ${k} eyes`;
    lit.userData.noBake = true;
    slices[sliceOf(at)].add(statue, lit);
  }
  // --- the fall, down its chute from the walls' top to the water ---
  const s = scaleAt(FALL.at), top = WALLS_TO - FALL.from * s, r = cavernReach(FALL.at) + FALL.back * s - 1.4 * s;
  const lip = faceAt(FALL.at, top);
  const path: Vec3[] = [];
  for (let k = 0; k <= 40; k++) {
    const y = top - (top + DROP) * (k / 40);
    // (over its lip, then falling clear of the chute's back)
    const out = k ? r : Math.min(r, Math.hypot(lip.x, lip.z));
    path.push(new Vec3(Math.sin(FALL.at) * out, y, Math.cos(FALL.at) * out));
  }
  const water = fallPicture();
  const layers: UnlitMaterial[] = [];
  for (let n = 0; n < FALL.layers; n++) {
    const look = nearGlow(new UnlitMaterial({
      map: water, color: new Color(0xb4e2ff).multiplyScalar(FALL_LOOK.strength), transparent: true,
      opacity: FALL_LOOK.opacity - n * FALL_LOOK.fade, blending: AdditiveBlending,
      depthWrite: false, side: DoubleSide,
    }));
    layers.push(look);
    const sheet = new Mesh(ribbon(path.map((p) => p.clone().multiplyScalar(1 - n * 0.004)),
      (t) => FALL.wide * s * (0.8 + 0.5 * t + n * 0.25), 0.05 + n * 0.02), look);
    sheet.name = `fall ${n}`;
    sheet.userData.noBake = true;
    slices[sliceOf(FALL.at)].add(sheet);
  }
  // (its water running down, each layer at its own pace by its picture's length on it: a flow, never a flicker; the
  // picture's placement is read as its materials are sent, so they're sent again)
  let flow = 0;
  kit.updaters.push((dt) => {
    flow = (flow + dt * FALL.scroll) % 1;
    water.offset.y = flow;
    for (const look of layers) look.needsUpdate = true;
  });
  // --- the columns against the east wall, from the water into the roof ---
  for (const [k, at] of COLUMNS.at.entries()) {
    const sc = scaleAt(at), r = cavernReach(at) - COLUMNS.off * sc, foot = -DROP - 6;
    const long = WALLS_TO + 10 * sc - foot;
    const g = column(7401 + k * 13, long, sc, new Vec3(-Math.sin(at), 0.3, -Math.cos(at)).normalize()).translate(Math.sin(at) * r, foot, Math.cos(at) * r);
    const mesh = new Mesh(g, flowstone);
    mesh.name = `column ${k}`;
    mesh.receiveShadow = true;
    slices[sliceOf(at)].add(mesh);
  }
  // --- the seam up the west wall: a jagged ribbon of crystal glowing in the rock, over its clusters ---
  const seam: Vec3[] = [];
  for (let k = 0; k <= SEAM.steps; k++) {
    const t = k / SEAM.steps, a = seamWay(t), y = SEAM.from[1] + (SEAM.to[1] - SEAM.from[1]) * t;
    // (on the ridge it stands proud on, a hand out: laid on the wall's face as drawn, its caves and fissures buried it)
    const out = seamRidge(a) - SEAM_OUT;
    seam.push(new Vec3(Math.sin(a) * out, y, Math.cos(a) * out));
  }
  const vein = ribbon(seam, (t) => SEAM.wide * scaleAt(SEAM.from[0]) * (0.35 + 0.65 * valueNoise3(t * 14, 0.4, 0, 7502))
    * Math.sin(Math.PI * Math.min(1, t * 1.2 + 0.05)), 0.12);
  const seamLook = nearGlow(new UnlitMaterial({
    map: seamPicture(), color: new Color(0x7fe6d6).multiplyScalar(SEAM_LOOK.strength), transparent: true,
    opacity: SEAM_LOOK.opacity, blending: AdditiveBlending,
    depthWrite: false, side: DoubleSide,
  }));
  const veinMesh = new Mesh(vein, seamLook);
  veinMesh.name = 'crystal seam';
  veinMesh.userData.noBake = true;
  slices[sliceOf((SEAM.from[0] + SEAM.to[0]) / 2)].add(veinMesh);
}

/** Where along the seam (0 to 1) its `n`th of `SEAM.clusters` clusters grows: its way round and height. */
export function seamCluster(n: number): [number, number] {
  const t = (n + 0.5) / SEAM.clusters;
  return [SEAM.from[0] + (SEAM.to[0] - SEAM.from[0]) * t, SEAM.from[1] + (SEAM.to[1] - SEAM.from[1]) * t];
}

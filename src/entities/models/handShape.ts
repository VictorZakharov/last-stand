// The hand's shape, sculpted as a distance field on its own joints (models/sdf.ts) and meshed by surface nets: a palm
// narrowing to the wrist, its back domed and its middle cupped, with the thumb's mound (the thenar) and the little
// finger's along its edge, a knuckle over each finger's root and a ridge of pads under them, the webs between the
// fingers, each finger a flattened, tapering tube with a pad at its tip, and the thumb rising out of its mound. One
// surface, skinned to the joints: each vertex follows the joints whose parts it lies on, blended across each joint,
// so a finger bends as skin does. (Built of a rounded box and a tube for each segment of each digit, a hand was a
// pillow with rows of sausages on it, the segments parted at every bent joint; with a ball at each joint, the fingers
// were strings of beads.) The glove is the same surface a little further out, cut off over each finger's first
// segment and round the thumb's, and the nails are plates laid on the backs of the fingertips.
import { Attribute, Box3, floats, Geometry, Mat4, mergeGeometries, Node, Vec3, Vec4 } from '../../engine/api/index.ts';
import { surfaceNets, type Field, type Net } from './surfaceNets';
import { above, beyond, capsule, distanceOf, ellipsoid, fieldOf, frameIn, IDENTITY, slab, smax, tube } from './sdf';
import type { Part, Shape } from './sdf';
import { PLAIN, type HandBuild } from './build';
import { clamp } from '../../util';
import { tunable } from '../../core/tuning';

/** A digit as the sculpt reads it: its joints from its root (each segment hangs down its joint's -y, the palm's side
 *  -z), each segment's length, and its half-width at its root. */
export interface DigitShape {
  j: Node[];
  len: number[];
  width: number;
}

export interface HandGeometries {
  /** the skin whole, as the hand is bare */
  skin: Geometry;
  /** the skin a glove leaves bare, on `skin`'s own vertices: the fingertips, the thumb's and the wrist's rim */
  tips: Geometry;
  glove: Geometry;
  nails: Geometry;
}

/** A geometry's arrays, as a worker hands them over (models/hands.worker.ts). */
interface PackedGeometry {
  attributes: Record<string, { array: Float32Array | Uint16Array; itemSize: number }>;
  index: Uint32Array | Uint16Array;
}
export interface PackedHand {
  skin: PackedGeometry;
  glove: PackedGeometry;
  nails: PackedGeometry;
  /** the bare skin's triangles alone: its vertices are the skin's */
  tips: Uint32Array | Uint16Array;
}

/** `made` as arrays a worker can hand over, and the buffers to transfer with them. */
export function packHand(made: HandGeometries): { packed: PackedHand; buffers: ArrayBuffer[] } {
  const buffers: ArrayBuffer[] = [];
  const pack = (geometry: Geometry): PackedGeometry => {
    const attributes: PackedGeometry['attributes'] = {};
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      const array = (attribute as Attribute).array as Float32Array | Uint16Array;
      attributes[name] = { array, itemSize: attribute.itemSize };
      buffers.push(array.buffer as ArrayBuffer);
    }
    const index = geometry.index!.array as Uint32Array | Uint16Array;
    buffers.push(index.buffer as ArrayBuffer);
    return { attributes, index };
  };
  const tips = made.tips.index!.array as Uint32Array | Uint16Array;
  buffers.push(tips.buffer as ArrayBuffer);
  return { packed: { skin: pack(made.skin), glove: pack(made.glove), nails: pack(made.nails), tips }, buffers };
}

/** The geometries a worker handed over. */
export function unpackHand(packed: PackedHand): HandGeometries {
  const unpack = (from: PackedGeometry) => {
    const geometry = new Geometry();
    for (const [name, { array, itemSize }] of Object.entries(from.attributes)) {
      geometry.setAttribute(name, new Attribute(array, itemSize));
    }
    geometry.setIndex(new Attribute(from.index, 1));
    return geometry;
  };
  const skin = unpack(packed.skin);
  const tips = onVerticesOf(skin, packed.tips);
  return { skin, tips, glove: unpack(packed.glove), nails: unpack(packed.nails) };
}

/** A geometry of `index`'s triangles on `of`'s vertices. */
function onVerticesOf(of: Geometry, index: Uint32Array | Uint16Array): Geometry {
  const geometry = new Geometry();
  for (const [name, attribute] of Object.entries(of.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(new Attribute(index, 1));
  return geometry;
}

/** the grid the surface is meshed on (m, the hand's own units: at 2.6 mm a hand was 19,000 triangles) */
const CELL = 0.0032;
/** the grid of a coarse hand (`setHandsCoarse`): a third of the triangles, 12,500 a hand to about 4,000 */
const COARSE_CELL = 0.0056;
let cell = CELL;
/**
 * What a coarse hand's meshes are simplified to, as shares of their triangles on the coarse grid (the skin's 4,100 to
 * about 500, the glove's 2,100 to about 350), and the most a simplified surface may stray from the sculpt (m): from
 * the game's cameras a hand is a few dozen pixels, and its 4,000 triangles a side were still a seventh of a hero at
 * Very low (from play: "wayy too much detail, especially for the hands"). The edge-collapse keeps the vertices it
 * leaves where the sculpt put them (on the surface, with its normals), so the hand keeps its shape, its fingers and
 * its shading, and its rim at the wrist is kept whole (`LockBorder`), where the cuff and the sleeve meet it.
 */
const COARSE_SHARE = { skin: 0.12, glove: 0.17 };
const COARSE_ERROR = 0.0025;
/** the simplifier (meshoptimizer's own build), loaded only for a coarse hand: null until it's ready */
let simplifier: typeof import('meshoptimizer/simplifier').MeshoptSimplifier | null = null;
let coarseHand = false;
/**
 * The hands sculpted from now on meshed coarse, or not (Very low's: a hand was 12,500 triangles at any level, the
 * two a quarter of the hero's and an eighth of the crypt's lobby there, `lab draws --boot verylow`). A side's hand
 * is sculpted once and kept, so it's set before the first is (`preloadHands`), as the hero's detail is. A coarse
 * hand is simplified too once the simplifier has loaded (what it returns waits for it; a hand sculpted before that
 * is on the coarse grid alone).
 */
export async function setHandsCoarse(coarse: boolean): Promise<void> {
  cell = coarse ? COARSE_CELL : CELL;
  coarseHand = coarse;
  if (!coarse || simplifier) return;
  const { MeshoptSimplifier } = await import('meshoptimizer/simplifier');
  await MeshoptSimplifier.ready;
  simplifier = MeshoptSimplifier;
}

/** `net` simplified to `share` of its triangles (`COARSE_SHARE`), its vertices those it keeps (none moved). */
function simplified(net: Net, share: number): Net {
  if (!simplifier || !coarseHand) return net;
  const target = Math.max(3, Math.floor((net.index.length / 3) * share) * 3);
  const [index] = simplifier.simplify(net.index, net.positions, 3, target, COARSE_ERROR, ['LockBorder', 'ErrorAbsolute']);
  const remap = new Int32Array(net.positions.length / 3).fill(-1);
  let count = 0;
  for (const v of index) if (remap[v] < 0) remap[v] = count++;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  remap.forEach((to, from) => {
    if (to < 0) return;
    for (let k = 0; k < 3; k++) {
      positions[to * 3 + k] = net.positions[from * 3 + k];
      normals[to * 3 + k] = net.normals[from * 3 + k];
    }
  });
  return { positions, normals, index: index.map((v) => remap[v]) };
}
/** how far a vertex's joints' say in it falls off with its distance from their parts (m), and how far a part may be
 *  and still have any */
const FALLOFF = 0.0022;
const SAY_REACH = FALLOFF * 9;
/** how far the glove stands off the skin, and its hem's extra thickness at each cut (m): a rolled edge that shows
 *  (at 0.7 mm, thinning in 2, the thumb read as pushed through a hole in the glove: from play, "glove / thumb
 *  connection is lame"; the hem at 1 mm, an adversarial review read the glove as paint on the skin) */
const GLOVE_OUT = 0.0014;
const HEM = 0.0018;
/** how far the hem thins to nothing behind each cut, and how far under the glove the skin it leaves bare goes on
 *  (m): past the hem, so no gap opens between them as the joints bend (the hem thinning over two cells of the
 *  sculpt's grid: over one, 3.5 mm, a thicker hem meshed as a ragged black line) */
const HEM_TAPER = 0.006;
const TUCK = 0.004;
/** and the thumb's own skin under its sleeve (m): nearly to its knuckle. The sleeve's side by the palm is one with the
 *  palm's glove where the thumb lies by it at rest, and stays with the palm as the thumb is brought away, so the
 *  sleeve's mouth opens on that side: with the skin ending 4 mm in, one looked into a dark hollow there (the map held
 *  by its edge, through the ranger's eyes); the thumb's skin going on in, it is a loose sleeve's mouth round a thumb */
const THUMB_TUCK = 0.012;
/** how far the nails stand off the skin (m), and their grid: across and along */
const NAIL_OUT = 0.00055;
const NAIL_DEPTH = 0.0009;
/** where a nail's root and its free edge lie along its digit's last segment (shares of it), and its half-width (a
 *  share of the digit's): on the flat of the segment's back, ending short of the tip, longer than it is wide. The
 *  digit's rounded end takes the last 40% of the segment: from 0.47 to 0.93 the nail lay on that, a lid over the
 *  tip wider than it was long (from play, of the thumb's: "should be positioned differently") */
const NAIL_FROM = 0.26;
const NAIL_TO = 0.86;
/** an open hand's nail's outline and shade, shares of its length: its root's arc and its free edge's rounding, the
 *  fold of skin over its root, where its moon is palest, and its pale free edge (`nailOutline`, `nailShade`). Ending
 *  at 0.8 of the segment, a bulb of skin stood past the nail */
const NAIL_ARC = 0.3;
const NAIL_TIP_ARC = 0.25;
const NAIL_FOLD = 0.16;
const NAIL_MOON = 0.24;
const NAIL_FREE = 0.16;
const NAIL_HALF = 0.5;
const NAIL_GRID = { across: 6, along: 7 };
/** a coarse hand's nails (`setHandsCoarse`): a plate of four quads, 24 triangles a nail where 136 */
const COARSE_NAIL_GRID = { across: 2, along: 2 };
/** where the hand's surface ends up the wrist, inside the cuff, and the glove's (m over the wrist joint) */
export const WRIST_TOP = 0.008;
const GLOVE_TOP = 0.006;
/** how far round a digit its cuff cuts the glove (a share of its half-width at its root: past its pad and the glove
 *  over it; at 1.9 the thumb's cut a hole in the glove by the index's root), the thumb's less (kept at the fingers'
 *  1.45 as it was made stouter, its cut swept across the glove by the index's root as it wrapped a handle, a hole
 *  there: an adversarial review), and how softly (m: a rolled hem, wider than a cell of the grid) */
const CUFF_REACH = 1.45;
const THUMB_CUFF_REACH = 1.2;
const CUFF_ROLL = 0.004;
/** how far down a finger's first segment its cuff ends: a short sleeve over its near half, as reference photographs
 *  of a fingerless glove show it (#425) */
const CUFF_ALONG = 0.62;
/** the slit between two fingers' sleeves: where it opens down each finger's first segment (a share of it: at the
 *  web) and half its width (m). Cut straight across above the web, the glove ended in one lumpy edge over the
 *  knuckles, the little finger's a step below it (from play: "wth is this shape ?"); a fingerless glove has a short
 *  sleeve on each finger, a notch between each two (2.6 mm across, under the grid's cell, its corners meshed as ragged
 *  teeth: an adversarial review) */
const SLIT_FROM = 0.3;
const SLIT_HALF = 0.003;
/** the thumb's, down its second segment: a sleeve over the near half of it, as the reference photograph's glove (cut
 *  just past its root, after generated pictures that failed a review for realism, the thumb read as pushed through a
 *  hole in the glove: from play, "glove / thumb connection is lame"; at 0.7 only its tip was out, a stub) */
const THUMB_CUFF_ALONG = 0.45;
/** how softly a digit's segments join (m: a soft join swells by a quarter of it where two surfaces meet) */
const SEGMENT_BLEND = 0.0006;
/** how much narrower a segment is at its middle than at its ends (the bone's shaft between its heads), eased in from
 *  each joint so no ring stands at either (as two straight halves pinched at the middle, a waist past 0.03 creased
 *  into bamboo rings; at 0.03 the fingers read as even tubes: from play, "fingers are not same width at different
 *  points"; at 0.08, "fingers same thickness is lame"; at 0.15 under knuckles as wide as the finger, the joints a
 *  quarter broader than the shafts, "a hand of 90 year old, with bones problems": `lab hands` holds the joints to a
 *  tenth broader; at 0.1 a flat finger still read as a string of beads, an adversarial review) */
const WAIST = 0.05;
/** the knuckle on the back of each joint of a digit, the head of the bone before it, as shares of the digit's
 *  half-width: how far out from the bone's line its middle is, and its half-width, length and height */
// (half as wide as the digit, the fingers read as even tubes: from play, "fingers same thickness is lame"; short
// and as wide as the digit, each a ball on the joint: long and low now, a swell the finger eases into, narrower
// than the finger so it rises on its back alone and the finger's sides run straight)
const KNUCKLE = { out: 0.44, across: 0.72, along: 0.6, high: 0.28 };
/** the fingers' segments' width against their half-width at their roots (the palm's knuckles kept at it): a man's
 *  fingers against his hand, from reference photographs (#425: at their full width they read as sausages). The
 *  thumb keeps its full width: slimmed with them, it read as thin as a finger, where a thumb is the stoutest digit;
 *  at 0.96 and tapering to 0.6 at the tip, under a pad wider than it, a review read the fingers as stalks with bulbs
 *  at their ends, gaps between their roots: at their full width now) */
export const DIGIT_SLIM = 1;
/** A digit's segments' share of its width (`DIGIT_SLIM`, the thumb's whole). */
export const slimOf = (thumb: boolean): number => (thumb ? 1 : DIGIT_SLIM);
/** how far along a digit each joint's blend of the two segments' bones reaches either way, a share of its half-width:
 *  at 0.82 it spread over most of a segment, and a curled finger bent as one even arc, a hose, its bones never
 *  straight between its joints (#425's adversarial review); at 0.25 it bent as a pipe's elbow, a sharp corner on
 *  the outside of each joint (the next review) */
const HINGE = 0.4;
/** how softly a knuckle joins the finger (m) */
const KNUCKLE_BLEND = 0.003;
/** the tendons on the back of the hand, one from each finger's knuckle towards the wrist: how high each stands at
 *  its knuckle (m; a third of that at its other end), its half-width, where it ends up the back (y) and how far in
 *  towards the hand's middle it has run by there (a share of its knuckle's place across). With none, three adversarial
 *  reviews read the back as "a featureless pillow", and the glove over it as paint (#425). */
const TENDON = { high: 0.0011, half: 0.0026, to: -0.03, lean: 0.45 };
/** from where on the back of the hand a ridge stands (z, m), and over how far it rises to its height */
const BACK_FROM = 0.002;
const BACK_OVER = 0.005;
/** the glove's seams, each a welt: how high and half how wide (m); how far up the back from between each two knuckles
 *  its three points run, the stitched lines on the back of a glove; its band round the wrist, how high and how far
 *  down from the glove's top; and where round the thumb's bone in the palm its sleeve is sewn in (a share of it) */
const SEAM = { high: 0.0009, half: 0.0022, points: 0.03, band: 0.0012, bandDown: 0.011, thumbAt: 0.6 };

/** how far a surface is raised at a point (m) */
type Lift = (x: number, y: number, z: number) => number;

/** `field` with its surface raised by `lift`. */
function lifted(field: Field, lift: Lift): Field {
  const raised: Field = (x, y, z) => field(x, y, z) - lift(x, y, z);
  raised.within = (x, y, z, radius) => lifted(field.within?.(x, y, z, radius) ?? field, lift);
  return raised;
}

/** How high a ridge along the line from `a` to `b` across the hand's back ([x, y]) stands at a point: `high[0]` at
 *  `a` to `high[1]` at `b`, `half` wide either side, and none on the palm's side. */
function ridge(a: number[], b: number[], half: number, high: number[], x: number, y: number, z: number): number {
  const back = clamp((z - BACK_FROM) / BACK_OVER, 0, 1);
  if (back === 0) return 0;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  const off = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) / half;
  return back * (high[0] + (high[1] - high[0]) * t) * Math.exp(-off * off);
}

/** Low veins between the extensor tendons. Work in millimetres from the wrist,
 * positive across toward the thumb. Only touch the bare back in its bind pose. */
export function handVeins(skin: Geometry, toward: number, fingers: Pick<DigitShape, 'j'>[]): void {
  const { position, normal, color } = skin.attributes;
  const heads = fingers.map(({ j }) => ({ x: toward * j[0].position.x * 1000, y: -j[0].position.y * 1000 - 5 }));
  const n = new Vec3();
  for (let i = 0; i < position.count; i++) {
    const y = -1000 * position.getY(i);
    if (y <= 12 || y >= 120 || normal.getZ(i) <= 0.3) continue;
    const x = 1000 * toward * position.getX(i);
    // Round the light over each knuckle separately, leaving a shallow valley
    // between the heads. The position and skin weights stay fixed in a grip.
    if (y > 48) {
      n.fromBufferAttribute(normal, i);
      const back = clamp((n.z - 0.3) / 0.7, 0, 1);
      let flush = 0;
      for (const head of heads) {
        const dx = (x - head.x) / 8, dy = (y - head.y) / 12;
        const bump = Math.exp(-dx * dx - dy * dy) * back;
        n.x += toward * 0.16 * dx * bump;
        n.y -= 0.11 * dy * bump;
        flush += bump;
      }
      n.normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
      color.setXYZ(i, color.getX(i) * (1 + 0.025 * flush), color.getY(i) * (1 - 0.085 * flush),
        color.getZ(i) * (1 - 0.07 * flush));
    }
    if (y >= 93 || Math.abs(x) >= 31) continue;
    // A fork coming off the thumb side and a shorter branch on the little finger side.
    const fork = 14 + 3 * Math.sin(y * 0.105);
    const a = (x - fork - 0.28 * Math.max(0, y - 47)) / 2.4;
    const b = (x - fork + 0.48 * (y - 44)) / 2.1;
    const c = (x + 13 + 0.12 * y + 2.5 * Math.sin(y * 0.14)) / 2.3;
    const fade = Math.min(1, (y - 12) / 22, (93 - y) / 20, (31 - Math.abs(x)) / 6) * normal.getZ(i);
    const main = Math.exp(-a * a), branch = Math.exp(-b * b) * clamp((y - 44) / 16, 0, 1) * 0.8;
    const outer = Math.exp(-c * c) * 0.75;
    const vein = fade * (main + branch + outer);
    // Tilt the existing smooth normal over the two slopes of the raised skin.
    const slope = 0.46 * fade;
    const bend = 0.315 * Math.cos(y * 0.105);
    n.fromBufferAttribute(normal, i);
    n.x += toward * slope * (main * a + branch * b + outer * c);
    n.y += slope * (main * a * (bend + (y > 47 ? 0.28 : 0)) + branch * b * (bend - 0.48)
      - outer * c * (0.12 + 0.35 * Math.cos(y * 0.14)));
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    color.setXYZ(i, color.getX(i) * (1 - 0.15 * vein), color.getY(i) * (1 - 0.035 * vein), color.getZ(i));
  }
}

/** The tendons' ridges on the back of the hand. */
function tendons(fingers: DigitShape[]): Lift {
  const lines = fingers.map((finger) => {
    const k = finger.j[0].position;
    return [[k.x * TENDON.lean, TENDON.to], [k.x, k.y + 0.004]];
  });
  const high = [TENDON.high / 3, TENDON.high];
  return (x, y, z) => {
    let most = 0;
    for (const [from, to] of lines) most = Math.max(most, ridge(from, to, TENDON.half, high, x, y, z));
    return most;
  };
}

/** The glove's seams: a point up its back from between each two fingers, a band round the wrist and a welt round the
 *  thumb's root, where its sleeve is sewn in (`digits`: the fingers, then the thumb). */
function gloveSeams(digits: DigitShape[], frames: Float64Array[][]): Lift {
  const thumb = digits[digits.length - 1];
  const e = frames[digits.length - 1][0];
  const points: number[][][] = [];
  for (let i = 0; i + 2 < digits.length; i++) {
    const a = digits[i].j[0].position;
    const b = digits[i + 1].j[0].position;
    const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.006];
    points.push([[mx * 0.75, my + SEAM.points], [mx, my]]);
  }
  const high = [SEAM.high, SEAM.high];
  return (x, y, z) => {
    let most = SEAM.band * clamp((y - GLOVE_TOP + SEAM.bandDown) / 0.003, 0, 1);
    for (const [from, to] of points) most = Math.max(most, ridge(from, to, SEAM.half, high, x, y, z));
    const lx = e[0] * x + e[4] * y + e[8] * z + e[12];
    const ly = e[1] * x + e[5] * y + e[9] * z + e[13];
    const lz = e[2] * x + e[6] * y + e[10] * z + e[14];
    const near = clamp((1.9 - Math.hypot(lx, lz) / thumb.width) / 0.4, 0, 1);
    const along = (-ly - thumb.len[0] * SEAM.thumbAt) / SEAM.half;
    return Math.max(most, near * SEAM.high * Math.exp(-along * along));
  };
}

/** the thumb's root joint among the bones (the hand's own, then each finger's three) */
const THUMB_ROOT = 13;

/** a hand sculpted closed's own shape (`tools/handref` fits it to a real fist): `square` how flat a finger's first
 *  segment is pressed against its neighbours (0 round, 1 a square's sides), `fat` how much of the pressed fingers'
 *  extra width they take (0 the open hand's), `head` the size of the knuckles' heads standing on the back and `headOut`
 *  how far out of the back they stand (m) */
const SHUT_SHAPE = tunable('shutShape', {
  square: 0.5, fat: 1, head: 1.05, headOut: 0.004,
  // the skin between each two knuckles of a fist, `web` its thickness (a share of the fingers' half-width, 0 none),
  // `webOut` how far out of the back it lies (m) and `webDown` how far down the fingers from the knuckles (m)
  web: 0.55, webOut: 0.001, webDown: -0.002,
  // each finger's knuckle's size against `head`, index first: the middle finger's stands highest and the row falls
  // away to the little finger's
  heads: [1, 1.1, 0.94, 0.8],
  // the pad down the little finger's side of a fist, from the palm's edge onto its curled finger: how thick, a share
  // of the finger's half-width (0 none)
  pad: 1.5,
  // the heel of a fist on the little finger's side, the palm's edge thickened towards the palm (m, 0 the open hand's):
  // a fist's palm is as thick there as its wrist, where the open hand's slab left the wrist a bar over a thin blade
  heel: 0.002,
  // how softly the knuckles' heads join the back (m)
  headBlend: 0.011,
  // a fist's fingers each one piece swept along its curled bones (`sweptFinger`; 0 the open hand's parts bent shut):
  // `sweptWide` how far past half the way to its neighbour each reaches across (they overlap, and meet in a cleft),
  // `sweptDeep` its depth back to front as a share of its width at its root, `cleft` how hard they join each other (m)
  swept: 1, sweptWide: 1.14, sweptDeep: 0.9, cleft: 0.0005,
  // how far under its knuckle a swept finger's root lies inside the palm (m)
  rootUnder: 0.004,
  // a fighter's open hand's fingers swept too, each a skin of its own (0 the open hand's one skin): one hand for every
  // pose, any finger bent alone. A fist sculpted shut has no skin inside its fingers' curls, so one opened from it
  // was a shell torn open (the hand demo)
  universal: 1,
});

/** Keep the knuckle ridge long and low on a relaxed hand. The closed fist gets
 *  its own relief in fistBones.ts. Scaling every dimension by 1.5 made four domes. */
const PLAIN_KNUCKLE = { rise: 0.82, across: 0.62, along: 0.94, height: 0.31, blend: 0.005 };
const FIST_KNUCKLE = { rise: 0.94, across: 0.71, along: 1.26, height: 0.4, blend: 0.006 };

/** A fist's knuckle's head, standing proud on the back as the skin pulls taut over the bone's end (the hand's frame). */
function knuckleHead(finger: DigitShape, i: number, build: HandBuild): Shape {
  const k = finger.j[0].position;
  const size = finger.width * build.knuckles * SHUT_SHAPE.head * SHUT_SHAPE.heads[i];
  return ellipsoid(k.x, k.y + 0.004, k.z + SHUT_SHAPE.headOut * build.deep, size * 0.74, size * 0.96, size * 0.54);
}

/** The palm's parts, in the hand's own frame (`toward`: the way across to the thumb, +1 or -1 along x). */
function palmParts(fingers: DigitShape[], thumb: DigitShape, toward: number, build: HandBuild,
  closed: boolean): Part[] {
  const { wide, deep, wrist, knuckles } = build;
  const at = (u: number, y: number, z: number) => [u * toward, y, z] as const;
  const parts: Part[] = [];
  const palm = (shape: Shape, blend: number, bones: [number, number][] = [[0, 1]]) => {
    parts.push({ shape, frame: IDENTITY, blend, bones });
  };
  // (domed across its back and rounded off at its sides: domed a third, it was a box with hard sides)
  // (as wide at the knuckles as the fingers' roots across and no deeper there than a finger, a flat fan from the
  // wrist whose back runs on into the fingers' backs: 7 mm narrower than the outer knuckles and 6 mm deeper than a
  // finger at its end, the hand swelled into a lump at the knuckle row, a shelf the fingers hung under; from play,
  // "this hand shape is not natural", "there should be no swelling")
  // (a build's breadth and depth scale it, and its wrist the wrist: `build.ts`' `wristOf` reads the wrist's)
  palm(slab(-0.004, -0.097, 0.0285 * wide, 0.044 * wide, 0.0135 * deep, 0.0102 * deep, 0.42, 0.008), 0.006);
  // the wrist, into the cuff
  palm(tube(0.0275 * wrist, 0.029 * wrist, -0.006, 0.014, 0.66), 0.012);
  // (a fist's swept fingers are skins of their own from inside the palm on: the palm ends at its knuckles' line, and
  // nothing of it lies over a finger. Its pads and heads on them, the two skins lay within a millimetre of each other
  // and crossed in a ragged line along the knuckles)
  const sweeps = closed && SHUT_SHAPE.swept > 0;
  for (const [i, finger] of sweeps ? [] : fingers.entries()) {
    const k = finger.j[0].position;
    const w = finger.width;
    // its knuckle, the head of its bone in the palm, low and broad; and its pad on the palm's side, broad and flat,
    // joining its neighbours' under the fingers' roots (each a ball, they stood in a row of beads; fuller, in a
    // sausage across the palm)
    // (low under the skin: as tall as they were broad, they stood in a row of balls along the back's edge)
    // (within the finger's own width, long up the palm's back and as high as it: the head of the finger's bone in
    // the palm, carrying the back on into the finger with a valley between each two; broader than the finger and
    // joined over 12 mm, the row swelled, and short and low, a groove ran across the back above the fingers)
    palm(ellipsoid(k.x, k.y + 0.004, k.z + 0.003 * deep, w * 0.8, 0.012, w * 0.66), 0.008);
    const head = w * knuckles;
    // The knuckles stand proud as the skin pulls taut over the heads of the metacarpals.
    if (closed) {
      palm(knuckleHead(finger, i, build), SHUT_SHAPE.headBlend);
    } else {
      // (a fighter's one hand's stand prouder, the middle finger's highest: bent into its fist they are its knuckles'
      // row, and at the open hand's size the back ran into one soft bulge with a scalloped hem, an adversarial review)
      // (and long up the back, joined softly, each a rise in the skin from the back of the hand into its finger:
      // round and joined hard they were beads stuck across the fingers' roots, the next review)
      const one = build.fist && SHUT_SHAPE.universal > 0;
      const { rise, across, along, height, blend } = one ? FIST_KNUCKLE : PLAIN_KNUCKLE;
      const arch = one ? SHUT_SHAPE.heads[i] : 1;
      const size = head * arch;
      palm(ellipsoid(k.x, k.y + (one ? 0.005 : 0.003), k.z + 0.0062 * deep * rise * arch,
        size * across, size * along, size * height), blend);
    }
    palm(ellipsoid(k.x, k.y - 0.0075, k.z - 0.0055 * deep, w * 0.98, 0.0082, 0.0046 * deep), 0.006);
  }
  // (a fist's skin drawn taut from knuckle to knuckle: with none, each knuckle stood alone, a ball on the end of its
  // finger with a valley to the back's edge between each two, where a real fist's back runs on to a low row of heads)
  if (closed && !sweeps && SHUT_SHAPE.web > 0) {
    for (let i = 0; i + 1 < fingers.length; i++) {
      const [a, b] = [fingers[i], fingers[i + 1]].map((finger) => {
        const k = finger.j[0].position;
        return new Vec3(k.x, k.y - SHUT_SHAPE.webDown, k.z + SHUT_SHAPE.webOut * deep);
      });
      const r = (fingers[i].width + fingers[i + 1].width) / 2 * SHUT_SHAPE.web;
      palm(capsule(a, b, r), 0.006);
    }
  }
  // the little finger's mound along the palm's edge
  palm(ellipsoid(...at(-0.0275 * wide, -0.05, -0.0055 * deep), 0.0105 * wide, 0.03, 0.0085 * deep), 0.009);
  if (closed && SHUT_SHAPE.heel > 0) {
    const thick = SHUT_SHAPE.heel;
    palm(ellipsoid(...at(-0.019 * wide, -0.052, -0.006 * deep - thick * 0.6), 0.012 * wide, 0.04, thick), 0.012);
  }
  // the thumb's mound, between the palm and its root, moving half with the thumb
  const root = thumb.j[0].position;
  palm(ellipsoid(root.x * 0.62, -0.045, root.z - 0.0035 * deep, 0.021 * wide, 0.03, 0.015 * deep), 0.011,
    [[0, 0.5], [THUMB_ROOT, 0.5]]);
  // the web between the thumb and the index finger, a sheet of skin moving with both (with none, the thumb stood
  // off the palm's side as a stick: three adversarial reviews)
  palm(ellipsoid(...at(0.043 * wide, -0.078, -0.003), 0.008, 0.02, 0.006 * deep), 0.01, [[0, 0.6], [THUMB_ROOT, 0.4]]);
  // (cut off flat inside the cuff: the wrist's rounded end rose 3 cm up the forearm)
  parts.push({ shape: above(WRIST_TOP), frame: IDENTITY, blend: 0.002, cut: true, bones: [] });
  // the palm's hollow (none in a hand sculpted closed: the fist presses it full, and it showed over the fingers)
  // (off the thumb's mound towards the little finger's: over against it, the mound read as a crater)
  // (shallower on a fighter's hand: under its thumb's pad it was a deep dimple with a hard edge, a review)
  const hollow = build.fist ? 0.006 : 0.0095;
  if (!closed) parts.push({ shape: ellipsoid(...at(-0.004, -0.06, -0.0248 * deep), 0.02 * wide, 0.024, hollow * deep), frame: IDENTITY,
    blend: 0.006, cut: true, bones: [] });
  return parts;
}

/**
 * A segment of a digit, from `from` to `to` down its joint's -y, `r0` wide at its root and `r1` at its end: its bone's
 * shaft narrower than its heads (`WAIST`), its width easing in from each joint and out again (a sine's square along
 * it: level at the joints, narrowest at its middle). From play, the fingers as even tapering tubes: "fingers need
 * bones to look more natural" (#425). Rounded at both ends, as `tube` is.
 */
function waisted(r0: number, r1: number, from: number, to: number, depth: number, pressed = false): Shape[] {
  const length = to - from;
  const shaft: Shape = {
    distance: (x, y, z) => {
      const t = clamp((-y - from) / length, 0, 1);
      const along = -y - (from + t * length);
      const zs = z / depth;
      const pinch = Math.sin(Math.PI * t);
      const radius = (r0 + (r1 - r0) * t) * (1 - WAIST * (pressed ? 0.25 : 1) * pinch * pinch);
      // Side by side, the pads flatten where they touch, leaving a shallow seam across the striking face.
      if (pressed) {
        const side = x * x, corner = zs * zs + along * along;
        const squared = Math.sqrt(Math.sqrt(side * side + corner * corner));
        const round = Math.sqrt(side + corner);
        return (round + (squared - round) * SHUT_SHAPE.square - radius) * depth;
      }
      return (Math.sqrt(x * x + zs * zs + along * along) - radius) * depth;
    },
    centre: [0, -(from + to) / 2, 0],
    radius: length / 2 + Math.max(r0, r1) * (pressed ? 1.19 : 1),
  };
  return [shaft];
}

/**
 * A segment's say in the skin: its tube cut flat at its joints (`cutFrom`, `cutTo`), so a vertex past a joint has its
 * say fall off with how far past it lies. Said by the tube whole, its rounded end reached about a half-width past the
 * joint over the next segment's skin, every vertex there followed both bones alike, and a curled finger bent as one
 * even arc, a hose (#425: "fingers need work", three adversarial reviews).
 */
function boneSay(r0: number, r1: number, from: number, to: number, depth: number, cutFrom: boolean,
  cutTo: boolean): Shape {
  const whole = tube(r0, r1, from, to, depth);
  return {
    ...whole,
    distance: (x, y, z) => {
      let distance = whole.distance(x, y, z);
      if (cutFrom) distance = Math.max(distance, from + y);
      if (cutTo) distance = Math.max(distance, -y - to);
      return distance;
    },
  };
}

/** The knuckle at the end of a segment `length` long: the head of its bone, low on the back of the joint (+z). */
function knuckle(width: number, length: number, scale: number): Shape {
  const k = KNUCKLE;
  return ellipsoid(0, -length + 0.1 * width, k.out * width,
    k.across * width * scale, k.along * width * scale, k.high * width * scale);
}

/** a finger's segments' half-widths at each one's two ends, shares of its width: the open hand's, and a hand sculpted
 *  closed's, its fingers pressed broader against each other */
const OPEN_RADII = [1, 0.895, 0.895, 0.825, 0.825, 0.76];
const PRESSED_RADII = [1.07, 1.11, 1.11, 1.04, 1.04, 0.78];

/** A digit's parts, each in its joint's frame: two halves for each segment, narrower at its middle than at its ends,
 *  a knuckle on the back of each joint, and a pad at its tip. `first` is the index of its root joint among the bones.
 */
function digitParts(digit: DigitShape, first: number, space: Node, thumb: boolean, pressed = false,
  stout = 1): Part[] {
  const w = digit.width * slimOf(thumb);
  const [l0, l1, l2] = digit.len;
  const frames = digit.j.map((joint) => frameIn(joint, space));
  const parts: Part[] = [];
  const on = (n: number, shape: Shape, blend: number, bones: [number, number][]) => {
    parts.push({ shape, frame: frames[n], blend, bones });
  };
  // (each segment starting at the width the one before it ends: a step between them, joined softly, swelled in a ring)
  // (a thumb's breadth by its build, `stout`, its depth kept)
  const radii = thumb ? [0.98, 0.92, 0.92, 0.86, 0.86, 0.8].map((radius) => radius * stout)
    : pressed ? PRESSED_RADII.map((radius, i) => OPEN_RADII[i] + (radius - OPEN_RADII[i]) * SHUT_SHAPE.fat) : OPEN_RADII;
  // (the last segment nearly as deep as the middle one, a full rounded tip: at 0.66 and narrowed to 0.66 it thinned
  // to a flat bill that seemed to turn up at its end, beside reference pictures from the little finger's side)
  // (the thumb nearly round, as a thumb is: at 0.86 it was a stick seen from its side)
  const depths = thumb ? [0.92, 0.9, 0.74].map((depth) => depth / stout) : [0.84, 0.8, 0.76];
  // (the thumb's root segment is its bone in the palm, rising out of its mound)
  const rootFrom = thumb ? 0.006 : 0.002;
  // (each segment shapes alone: its say is its bone's, cut at its joints, `boneSay`)
  const shaped = (n: number, shape: Shape, blend: number, bone: number) => {
    on(n, shape, blend, [[bone, 1]]);
    parts[parts.length - 1].shapeOnly = true;
  };
  const says = (n: number, shape: Shape, bone: number) => {
    parts.push({ shape, frame: frames[n], blend: 0, sayOnly: true, bones: [[bone, 1]] });
  };
  for (const half of waisted(w * radii[0], w * radii[1], rootFrom, l0, depths[0], pressed && !thumb)) {
    shaped(0, half, thumb ? 0.009 : 0.004, first);
  }
  // (its say in the skin from a little past the knuckle: from the joint itself, the back of the hand behind the
  // knuckle bent with the finger)
  says(0, boneSay(w * radii[0], w * radii[1], w * 0.45, l0, depths[0], false, true), first);
  // the joints, where the skin follows both segments half and half; they shape nothing (each a ball, the fingers
  // were strings of beads), and the segments join almost hard (joined softly, their rounded ends overlapping at each
  // joint swelled there in a ring)
  const joint = (n: number, shape: Shape, bones: [number, number][]) => {
    parts.push({ shape, frame: frames[n], blend: 0, sayOnly: true, bones });
  };
  joint(1, ellipsoid(0, 0, 0, w * radii[1], w * HINGE, w * 0.76), [[first, 0.5], [first + 1, 0.5]]);
  for (const half of waisted(w * radii[2], w * radii[3], 0, l1, depths[1])) {
    shaped(1, half, SEGMENT_BLEND, first + 1);
  }
  says(1, boneSay(w * radii[2], w * radii[3], 0, l1, depths[1], true, true), first + 1);
  joint(2, ellipsoid(0, 0, 0, w * radii[3], w * HINGE * 0.92, w * 0.68), [[first + 1, 0.5], [first + 2, 0.5]]);
  // (the last segment's rounded end at the digit's tip)
  const tipTo = l2 - w * radii[5] * 0.85;
  for (const half of waisted(w * radii[4], w * radii[5], 0, tipTo, depths[2])) shaped(2, half, SEGMENT_BLEND, first + 2);
  says(2, boneSay(w * radii[4], w * radii[5], 0, tipTo, depths[2], true, false), first + 2);
  // (blended in wide: joined in 4 mm, each stood on the fingertip's underside as a button)
  on(2, ellipsoid(0, -0.6 * l2, -0.14 * w, w * 0.62, 0.4 * l2, w * 0.48), 0.005, [[first + 2, 1]]);
  // the knuckles over the middle and last joints, each on the bone whose head it is, shaping alone (the skin over
  // them follows the joints as it did)
  on(0, knuckle(w, l0, 1), KNUCKLE_BLEND, [[first, 1]]);
  on(1, knuckle(w, l1, 0.85), KNUCKLE_BLEND, [[first + 1, 1]]);
  parts[parts.length - 1].shapeOnly = true;
  parts[parts.length - 2].shapeOnly = true;
  return parts;
}

/** `points` with their corners cut, their ends kept: each pass rounds a bent line's elbows (Chaikin's). */
function rounded(points: Vec4[], passes: number): Vec4[] {
  let line = points;
  for (let pass = 0; pass < passes; pass++) {
    const next = [line[0]];
    for (let i = 0; i + 1 < line.length; i++) {
      next.push(line[i].clone().lerp(line[i + 1], 0.25), line[i].clone().lerp(line[i + 1], 0.75));
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/**
 * An oval tube swept along a bent line: `line` its middle (x, y, z) with its half-depth at each point (w), `across`
 * the way its section is broader, `wide` times its depth. A point's distance is read with the way across squeezed by
 * `wide`, so it is never more than the true one.
 */
function sweptTube(line: Vec4[], across: Vec3, wide: number): Shape {
  const squeeze = 1 - 1 / wide;
  const flat = line.map((point) => {
    const at = new Vec3(point.x, point.y, point.z);
    return at.addScaledVector(across, -squeeze * at.dot(across));
  });
  const centre = new Vec3();
  for (const point of line) centre.add(new Vec3(point.x, point.y, point.z));
  centre.divideScalar(line.length);
  let radius = 0;
  for (const point of line) {
    radius = Math.max(radius, centre.distanceTo(new Vec3(point.x, point.y, point.z)) + point.w * wide);
  }
  return {
    distance: (x, y, z) => {
      const side = x * across.x + y * across.y + z * across.z;
      const px = x - squeeze * side * across.x;
      const py = y - squeeze * side * across.y;
      const pz = z - squeeze * side * across.z;
      let least = Infinity;
      for (let i = 0; i + 1 < flat.length; i++) {
        const a = flat[i];
        const b = flat[i + 1];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const abz = b.z - a.z;
        const along = ((px - a.x) * abx + (py - a.y) * aby + (pz - a.z) * abz) / (abx * abx + aby * aby + abz * abz);
        const t = clamp(along, 0, 1);
        const off = Math.hypot(px - a.x - t * abx, py - a.y - t * aby, pz - a.z - t * abz);
        least = Math.min(least, off - (line[i].w + (line[i + 1].w - line[i].w) * t));
      }
      return least;
    },
    centre: centre.toArray(),
    radius,
  };
}

/** an open hand's swept finger: its breadth and depth, shares of its width at its root, and how far under its
 *  knuckle its root lies inside the palm (m) */
// (`pad` how much deeper it is on its palm's side, m: a finger's pads fill its curl, and with none a fist's fingers
// curled round a hole seen from its side, an adversarial review)
const OPEN_SWEPT = { wide: 1.04, deep: 0.84, rootUnder: 0.002, pad: 0.0006 };

/**
 * A fist's finger as one piece: an oval tube swept along its curled bones from inside the palm behind its knuckle to
 * its tip, broad enough across to overlap its neighbours (`reach`: half the way to the nearer one), so they meet in
 * a cleft, as fingers pressed side by side do. The open hand's parts bent shut (three rounded segments, a knuckle on
 * each joint, a pad) showed each segment's ends and each knuckle as a bead, and joined softly melted into the next
 * finger's: from play, "this looks terrible", the fists a quarter of the view each.
 */
/** the pad of the finger being swept (m), read by its points as they're placed */
const OPEN_PAD = { now: 0 };

function sweptFinger(finger: DigitShape, first: number, space: Node, reach: number, closed: boolean): Part {
  OPEN_PAD.now = closed ? 0 : OPEN_SWEPT.pad;
  const toSculpt = (n: number) => new Mat4().fromArray(frameIn(finger.j[n], space)).invert();
  // (its middle moved towards the palm by its pad, so its back stays where it was)
  const at = (n: number, y = 0) => new Vec3(0, y, n === 0 && y === 0 ? 0 : -OPEN_PAD.now)
    .applyMatrix4(toSculpt(n));
  const across = new Vec3(1, 0, 0).transformDirection(toSculpt(0));
  const w = finger.width;
  const pad = closed ? 0 : OPEN_SWEPT.pad;
  const deep = w * (closed ? SHUT_SHAPE.sweptDeep : OPEN_SWEPT.deep) + pad;
  const [knuckle, middle, last] = [0, 1, 2].map((n) => at(n));
  const tip = at(2, -(finger.len[2] - deep * (closed ? 0.84 : 0.76)));
  // (its root well under the palm's back, so it comes out from under it at its knuckle and not along it)
  const under = closed ? SHUT_SHAPE.rootUnder : OPEN_SWEPT.rootUnder;
  const inPalm = knuckle.clone().add(new Vec3(0, 0.018, -under));
  const point = (at: Vec3, share: number) => new Vec4(at.x, at.y, at.z, deep * share);
  const between = (a: Vec3, b: Vec3) => a.clone().lerp(b, 0.5);
  // (shut, an even cushion; open, a finger's own shape along it: broadest at its joints, a waist between each two
  // and thinner to its tip. An even tube from knuckle to tip was a sausage: from the hand demo, "improve fingers")
  const line = closed ? rounded([
    point(inPalm, 0.8), point(knuckle, 1), point(middle, 1), point(last, 0.92), point(tip, 0.84),
  ], 2) : [
    point(inPalm, 0.85), point(knuckle, 1), point(between(knuckle, middle), 0.93), point(middle, 0.97),
    point(between(middle, last), 0.86), point(last, 0.88), point(between(last, tip), 0.8), point(tip, 0.76),
  ];
  // (shut, pressed broad against its neighbours; open, just clear of them)
  const broad = closed ? Math.max(w * 1.05, reach * SHUT_SHAPE.sweptWide) : Math.min(w * OPEN_SWEPT.wide, reach * 1.0);
  const wide = broad / deep;
  return {
    // (shut, hard against its neighbours; open, joined softly into the palm and its neighbours' roots, one skin)
    shape: sweptTube(line, across, wide), frame: IDENTITY, blend: closed ? SHUT_SHAPE.cleft : 0.004,
    bones: [[first, 1]], shapeOnly: true,
  };
}

/**
 * Each finger of a fist as a skin of its own: its swept piece (`sweptFinger`), reaching half the way to its nearer
 * neighbour, with its knuckle's head on it. Sculpted into one skin with the palm and each other, the fingers were
 * fused: one bent open on its own dragged its neighbours' skin and the palm's with it as a web (from the hand demo:
 * "shut fist is fused, why ?"). Apart, they touch, and the clefts between them are real.
 */
function sweptFingers(fingers: DigitShape[], space: Node, build: HandBuild, closed: boolean): Part[][] {
  const knuckles = fingers.map((finger) => new Vec3()
    .applyMatrix4(new Mat4().fromArray(frameIn(finger.j[0], space)).invert()));
  return fingers.map((finger, i) => {
    const gaps = [i - 1, i + 1].filter((n) => n >= 0 && n < fingers.length)
      .map((n) => knuckles[i].distanceTo(knuckles[n]));
    const head: Part = {
      shape: knuckleHead(finger, i, build), frame: IDENTITY, blend: SHUT_SHAPE.headBlend, bones: [[0, 1]],
      shapeOnly: true,
    };
    const tube = sweptFinger(finger, 1 + i * 3, space, Math.min(...gaps) / 2, closed);
    // (open, its knuckle's head is the palm's own)
    return closed ? [tube, head] : [tube];
  });
}

/** A box round a piece's parts, with room for their blends. */
function boxAround(parts: Part[]): Box3 {
  const box = new Box3();
  for (const part of parts) {
    const reach = part.shape.radius + part.blend + 0.004;
    const centre = new Vec3(...part.shape.centre);
    box.expandByPoint(centre.clone().addScalar(reach));
    box.expandByPoint(centre.clone().addScalar(-reach));
  }
  return box;
}

/** a hand sculpted closed's fills (`tools/handref` fits them): `curl` how wide the flesh filling a finger's curl is, a
 *  share of the finger's width; `mound`, `web` the thumb's mound and its web (`thenarFill`) */
const SHUT_FILL = tunable('shutFill', { curl: 0.8, mound: 0.78, web: 0.75 });

/**
 * The flesh inside a closed finger's curl, between its bones and the palm: capsules across the curl from its knuckle
 * to its last joint and its tip, and from its middle joint to its tip, shaping alone. A finger's bones bent shut left a
 * pocket inside its curl, seen from the side as a triangle open between them (from play: "this is not a natural fist
 * shape").
 */
function curlFill(finger: DigitShape, first: number, space: Node, outer = 0): Part[] {
  const toSculpt = (n: number, y = 0) => new Vec3(0, y, 0)
    .applyMatrix4(new Mat4().fromArray(frameIn(finger.j[n], space)).invert());
  const [knuckle, middle, last] = [0, 1, 2].map((n) => toSculpt(n));
  const tip = toSculpt(2, -finger.len[2]);
  const r = finger.width * SHUT_FILL.curl;
  const bones: [number, number][] = [[first, 0.5], [first + 1, 0.5]];
  const fills = [[knuckle, last], [knuckle, tip], [middle, tip]].map(([a, b]): Part => (
    { shape: capsule(a, b, r), frame: IDENTITY, blend: 0.004, bones, shapeOnly: true }
  ));
  // (the little finger's side of a fist is one soft pad, the palm's edge running on over its folded finger: with none,
  // its three bones lay as shelves one on another under the bar of the palm's edge, an adversarial review's "pancakes")
  if (outer !== 0 && SHUT_SHAPE.pad > 0) {
    const out = new Vec3(outer * finger.width * 0.35, 0, 0);
    const middleOfCurl = knuckle.clone().add(middle).add(last).add(tip).multiplyScalar(0.25).add(out);
    const edge = new Vec3(knuckle.x + out.x, knuckle.y + 0.03, knuckle.z - finger.width * 0.6);
    const pad: Part = {
      shape: capsule(edge, middleOfCurl, finger.width * SHUT_SHAPE.pad), frame: IDENTITY, blend: 0.008,
      bones: [[0, 0.6], [first, 0.4]], shapeOnly: true,
    };
    fills.push(pad);
  }
  return fills;
}

/**
 * The thumb's mound and its web in a hand sculpted closed: thick round the thumb's bone in the palm, and a sheet from
 * its knuckle and its root to the index's knuckle, moving with the thumb's root. Bent across the fingers from the open
 * hand's, the thumb stood off the palm as a stick with a notch under it, where a fist's thumb rises out of a full
 * mound (beside the reference photographs of a boxer's fist).
 */
function thenarFill(thumb: DigitShape, index: DigitShape, space: Node): Part[] {
  const toSculpt = (joint: Node) => new Vec3()
    .applyMatrix4(new Mat4().fromArray(frameIn(joint, space)).invert());
  const [root, knuckle] = [thumb.j[0], thumb.j[1]].map(toSculpt);
  const indexKnuckle = toSculpt(index.j[0]);
  const heel = root.clone();
  heel.x *= 0.36;
  heel.z -= 0.006;
  const w = thumb.width * slimOf(true);
  const bones: [number, number][] = [[0, 0.3], [THUMB_ROOT, 0.7]];
  const fill = (a: Vec3, b: Vec3, r: number): Part => (
    { shape: capsule(a, b, r), frame: IDENTITY, blend: 0.008, bones, shapeOnly: true }
  );
  return [
    fill(root, knuckle, w * SHUT_FILL.mound),
    fill(heel, knuckle, w * SHUT_FILL.mound),
    fill(knuckle, indexKnuckle, w * SHUT_FILL.web),
    fill(root, indexKnuckle, w * SHUT_FILL.web),
    fill(root.clone().lerp(knuckle, 0.5), indexKnuckle, w * SHUT_FILL.web),
  ];
}

/** how thick a fighter's open hand's thumb's pad is round its bone in the palm, a share of the thumb's width */
const OPEN_PAD_THENAR = 1.0;

/** The thumb's pad on a fighter's one hand: full round its bone in the palm and in towards the palm's middle, moving
 *  mostly with the thumb's root. */
function thenarPad(thumb: DigitShape, space: Node): Part[] {
  const toSculpt = (joint: Node) => new Vec3()
    .applyMatrix4(new Mat4().fromArray(frameIn(joint, space)).invert());
  const [root, knuckle] = [thumb.j[0], thumb.j[1]].map(toSculpt);
  const heel = root.clone();
  heel.x *= 0.4;
  heel.z -= 0.004;
  const r = thumb.width * slimOf(true) * OPEN_PAD_THENAR;
  const bones: [number, number][] = [[0, 0.4], [THUMB_ROOT, 0.6]];
  return [[root, knuckle], [heel, root.clone().lerp(knuckle, 0.7)]].map(([a, b]) => (
    { shape: capsule(a, b, r), frame: IDENTITY, blend: 0.009, bones, shapeOnly: true }
  ));
}

/** how far out from the skin its closing in is read (m), and how much darker it is where it closes in wholly */
const SHUT_STEPS = [0.0025, 0.005, 0.008];
const SHUT_DARK = 0.7;
/** the fingertips' last segments' bones, and how much warmer (redder) the skin is over them (a little: at 1.06,
 *  0.84 and 0.8 the ranger's fingertips, on his ruddier skin, read as sunburnt) */
const TIP_BONES = new Set([3, 6, 9, 12, 15]);
const TIP_WARM: [number, number, number] = [1.04, 0.9, 0.87];

/** the wrinkled skin over the back of each finger joint: how far along the finger it reaches either side of the
 *  joint and up its side (shares of the digit's width), and its colour, a little darker and redder (multiplying the
 *  skin's: much darker, the joints read as bruised, part of "a hand of 90 year old") */
const KNUCKLE_SKIN = { along: 0.75, side: 0.35 };
const KNUCKLE_TINT: [number, number, number] = [0.97, 0.87, 0.84];

/** How much of the wrinkled skin over a finger joint's back the point is in (0 to 1): over each finger's two outer
 *  joints and the thumb's, the knuckles the glove leaves bare. Skin even all along the fingers read as plastic (#425:
 *  reference photographs show each knuckle's skin darker and creased). */
function knuckleSkinAt(digits: DigitShape[], frames: Float64Array[][], x: number, y: number, z: number): number {
  let most = 0;
  digits.forEach((digit, i) => {
    for (let n = 1; n <= 2; n++) {
      const e = frames[i][n];
      // A joint's crease ends at the sides of its own finger. Without the
      // transverse falloff the little finger painted a stripe across all four.
      const across = (e[0] * x + e[4] * y + e[8] * z + e[12]) / digit.width;
      if (Math.abs(across) >= 1.1) continue;
      const ly = e[1] * x + e[5] * y + e[9] * z + e[13];
      const lz = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (lz < 0 || lz > 1.3 * digit.width) continue;
      const along = ly / (digit.width * KNUCKLE_SKIN.along) + 0.24 * across * across;
      const back = clamp(lz / (digit.width * KNUCKLE_SKIN.side), 0, 1);
      most = Math.max(most, Math.exp(-along * along) * back * (1 - (across / 1.1) ** 2));
    }
  });
  return most;
}

/** The skin's colour at each vertex (`color`, multiplying its material's): darker where the skin round it closes in,
 *  read from `field` a few millimetres out along its normal (a point outside the hand nearer to another part of it than
 *  it is out), darker and redder over the finger joints' backs (`knuckleSkinAt`), and warmer over the fingertips. */
function shadeSkin(geometry: Geometry, field: Field, digits: DigitShape[], frames: Float64Array[][],
  closed: boolean): void {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const bones = geometry.attributes.skinIndex;
  const shares = geometry.attributes.skinWeight;
  const colour = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    let shut = 0;
    for (const step of SHUT_STEPS) {
      const x = position.getX(i) + normal.getX(i) * step;
      const y = position.getY(i) + normal.getY(i) * step;
      const z = position.getZ(i) + normal.getZ(i) * step;
      shut += clamp((step - field(x, y, z)) / step, 0, 1);
    }
    const light = 1 - (closed ? 0.22 : SHUT_DARK) * shut / SHUT_STEPS.length;
    let tip = 0;
    for (let k = 0; k < 4; k++) if (TIP_BONES.has(bones.getComponent(i, k))) tip += shares.getComponent(i, k);
    const knuckle = knuckleSkinAt(digits, frames, position.getX(i), position.getY(i), position.getZ(i));
    for (let c = 0; c < 3; c++) {
      colour[i * 3 + c] = light * (1 + (TIP_WARM[c] - 1) * tip) * (1 + (KNUCKLE_TINT[c] - 1) * knuckle);
    }
  }
  geometry.setAttribute('color', new Attribute(colour, 3));
}

/** the hand's bones: its own, each finger's three and the thumb's three */
const BONES = 16;
const _say = new Float64Array(BONES);

/** The thumb's two free segments' surface and the rest of the hand's (its palm, its fingers, the thumb's own root
 *  in the palm), and the thumb's first bone: which of the two a point is nearer says whose skin and glove it is. */
interface ThumbApart {
  thumb: Field;
  rest: Field;
  root: number;
}

/** `parts` as the thumb's free segments (bones past `root`, the thumb's first) and the rest. */
function thumbApart(parts: Part[], root: number): ThumbApart {
  const shapes = parts.filter((part) => !part.sayOnly);
  const free = (part: Part): boolean => part.bones.every(([bone]) => bone > root);
  return { thumb: fieldOf(shapes.filter(free)), rest: fieldOf(shapes.filter((part) => !free(part))), root };
}

/** how much nearer the thumb's free segments than the rest of the hand a point is where the rest has no say in it
 *  any more (m): none where the two meet, at the thumb's web */
const THUMB_FREE = 0.002;

/** The palm's and the fingers' say in a point of the thumb's free segments (`_say`) taken out, eased in from where
 *  the thumb meets the rest of the hand. (A joint's say falls off with the straight distance to its parts, and at
 *  rest the thumb lies a few millimetres off the palm's edge by the index: the skin on that side of it followed the
 *  palm by a fifth or more, and with the thumb brought far across the palm it was left behind, the thumb's skin flared
 *  open at its root into a ragged collar one looked into: the map held by its edge, through the ranger's eyes.) */
function thumbsOwnSay(apart: ThumbApart, x: number, y: number, z: number): void {
  const free = clamp((apart.rest(x, y, z) - apart.thumb(x, y, z)) / THUMB_FREE, 0, 1);
  if (free <= 0) return;
  let own = 0;
  for (let bone = apart.root; bone < BONES; bone++) own += _say[bone];
  if (own <= 0) return;
  for (let bone = 0; bone < apart.root; bone++) _say[bone] *= 1 - free;
}

/** The joints whose parts `point` lies on, the four with most say, and each one's share; with `apart`, the thumb's
 *  free segments following the thumb's bones alone (`thumbsOwnSay`). */
function weightsAt(parts: Part[], x: number, y: number, z: number, out: { bones: number[]; shares: number[] },
  apart?: ThumbApart): void {
  _say.fill(0);
  for (const part of parts) {
    if (part.shapeOnly || part.cut || beyond(part, x, y, z, SAY_REACH)) continue;
    const weight = Math.exp(-Math.max(0, distanceOf(part, x, y, z)) / FALLOFF);
    for (const [bone, share] of part.bones) _say[bone] += share * weight;
  }
  if (apart) thumbsOwnSay(apart, x, y, z);
  const most = [..._say.keys()].filter((bone) => _say[bone] > 0).sort((a, b) => _say[b] - _say[a]).slice(0, 4);
  const total = most.reduce((sum, bone) => sum + _say[bone], 0) || 1;
  out.bones = most;
  out.shares = most.map((bone) => _say[bone] / total);
}

/** how far apart a field is read for its slope (m), and how many steps take a point down onto its surface */
const SLOPE_STEP = 0.0004;
const ONTO_STEPS = 2;
const _onto = { x: 0, y: 0, z: 0 };

/** The point of `field`'s surface under (x, y, z), into `_onto`: stepped down the field's slope by its reading. */
function ontoSurface(field: Field, x: number, y: number, z: number): void {
  for (let step = 0; step < ONTO_STEPS; step++) {
    const off = field(x, y, z);
    const dx = field(x + SLOPE_STEP, y, z) - field(x - SLOPE_STEP, y, z);
    const dy = field(x, y + SLOPE_STEP, z) - field(x, y - SLOPE_STEP, z);
    const dz = field(x, y, z + SLOPE_STEP) - field(x, y, z - SLOPE_STEP);
    const slope = Math.hypot(dx, dy, dz) || 1;
    x -= off * dx / slope;
    y -= off * dy / slope;
    z -= off * dz / slope;
  }
  _onto.x = x;
  _onto.y = y;
  _onto.z = z;
}

/** A mesh of `field` within `box` as a geometry, its vertices skinned to the joints `parts` say: each by where it
 *  is, or with `under` by the point of that surface under it. (The glove is skinned as the skin under it: by its
 *  own points, which stand 1.4 to 3.2 mm off the skin, its hem in the thumb's web was as near the palm's parts as the
 *  thumb's and stayed half with the palm while the thumb's skin went with the thumb, and with the thumb brought
 *  across the palm the sleeve tore open round it, a dark hollow with a jagged flap: the map held, through his eyes.) */
function skinnedNet(field: Field, box: Box3, parts: Part[], share: number, apart?: ThumbApart, under?: Field):
  Geometry {
  const net = simplified(surfaceNets(field, box, cell), share);
  const count = net.positions.length / 3;
  // (the bones' indices as floats, as models/shapes.ts's: Uint16 ones made ANGLE compile a vertex shader at the
  // first draw, on the GPU process's main thread)
  const bones = new Float32Array(count * 4);
  const shares = new Float32Array(count * 4);
  const found = { bones: [] as number[], shares: [] as number[] };
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [net.positions[i * 3], net.positions[i * 3 + 1], net.positions[i * 3 + 2]];
    if (under) {
      ontoSurface(under, x, y, z);
      weightsAt(parts, _onto.x, _onto.y, _onto.z, found, apart);
    } else weightsAt(parts, x, y, z, found, apart);
    found.bones.forEach((bone, k) => {
      bones[i * 4 + k] = bone;
      shares[i * 4 + k] = found.shares[k];
    });
  }
  // (no texture places: its maps are read triplanar, models/triplanar.ts)
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(net.positions, 3));
  geometry.setAttribute('normal', new Attribute(net.normals, 3));
  geometry.setAttribute('skinIndex', new Attribute(bones, 4));
  geometry.setAttribute('skinWeight', new Attribute(shares, 4));
  geometry.setIndex(new Attribute(net.index, 1));
  return geometry;
}

/** Where a glove's cuff ends over `digit` (a share of its first segment for a finger, of its second for the thumb):
 *  how far past it `point` is, or null when `point` isn't by that digit. */
function pastCuff(digit: DigitShape, frames: Float64Array[], thumb: boolean, x: number, y: number, z: number):
  number | null {
  const n = thumb ? 1 : 0;
  const e = frames[n];
  const lx = e[0] * x + e[4] * y + e[8] * z + e[12];
  const ly = e[1] * x + e[5] * y + e[9] * z + e[13];
  const lz = e[2] * x + e[6] * y + e[10] * z + e[14];
  const past = -ly - digit.len[n] * (thumb ? THUMB_CUFF_ALONG : CUFF_ALONG);
  // The Warrior's thumb is sculpted partly curled. A straight cut misses the
  // far pad, removing skin and leaving a scrap of glove on the tip. Flare
  // only past the hem. gloveCut still limits the cut to the thumb's own side.
  const reach = thumb ? digit.width * THUMB_CUFF_REACH + Math.max(0, past) : digit.width * CUFF_REACH;
  return ly > digit.width || Math.hypot(lx, lz) > reach ? null : past;
}

/** The glove: the hand's surface a little further out, cut off at each digit's cuff and at the wrist. */
function gloveField(hand: Field, digits: DigitShape[], frames: Float64Array[][], apart: ThumbApart): Field {
  const seams = gloveSeams(digits, frames);
  const glove = gloveOver(hand, digits, frames, seams, apart);
  glove.within = (x, y, z, radius) => gloveOver(hand.within?.(x, y, z, radius) ?? hand, digits, frames, seams, apart);
  return glove;
}

function gloveOver(hand: Field, digits: DigitShape[], frames: Float64Array[][], seams: Lift, apart: ThumbApart):
  Field {
  const cut = { past: 0, hem: 0, thumb: 0, others: 0 };
  return (x, y, z) => {
    gloveCut(digits, frames, x, y, z, cut, apart);
    return smax(hand(x, y, z) - GLOVE_OUT - Math.max(cut.hem, seams(x, y, z)), cut.past, CUFF_ROLL);
  };
}

/** Where the glove is cut off by a point: how far past its cuffs and its top the point is (the most of them: under
 *  the glove where below 0), the hem's thickness there, and for the skin left bare (`bareOf`) how far past the thumb's
 *  cuff a point of the thumb's own free segments is (`thumb`) and how far past every other cut (`others`). The
 *  thumb's cuff cuts the glove over the thumb alone,
 *  where the point is nearer the thumb's free segments than the rest of the hand: its cut is a round of the thumb's
 *  reach past its cuff, which at rest takes in the palm by the index's root too, and cut whole it left a notch in
 *  the palm's glove there, hidden only while the thumb lay in it (the thumb brought across the palm to hold the map,
 *  a dark hollow with a ragged edge beside it, through his eyes; `THUMB_CUFF_REACH` was brought down twice for
 *  the same hole). */
function gloveCut(digits: DigitShape[], frames: Float64Array[][], x: number, y: number, z: number,
  out: { past: number; hem: number; thumb: number; others: number }, apart: ThumbApart): void {
  out.past = y - GLOVE_TOP;
  out.hem = 0;
  out.thumb = -Infinity;
  out.others = out.past;
  digits.forEach((digit, i) => {
    const thumb = i === digits.length - 1;
    let past = pastCuff(digit, frames[i], thumb, x, y, z);
    if (past === null) return;
    if (thumb) {
      const nearer = apart.rest(x, y, z) - apart.thumb(x, y, z);
      if (nearer > 0) out.thumb = past;
      past = Math.min(past, nearer);
    } else out.others = Math.max(out.others, past);
    out.past = Math.max(out.past, past);
    out.hem = Math.max(out.hem, HEM * clamp(1 + past / HEM_TAPER, 0, 1));
  });
  for (let i = 0; i + 2 < digits.length; i++) {
    const slit = Math.min(inSlit(digits[i], digits[i + 1], frames[i][0], frames[i + 1][0], x, y, z), SLIT_HALF);
    out.past = Math.max(out.past, slit);
    out.others = Math.max(out.others, slit);
  }
}

const _sleeve = { off: 0, down: 0 };

/** How far off `digit`'s first bone a point is (in the digit's half-widths) and how far down past where the slits
 *  by it open (m), into `_sleeve`. */
function sleeveAt(digit: DigitShape, e: Float64Array, x: number, y: number, z: number): void {
  const lx = e[0] * x + e[4] * y + e[8] * z + e[12];
  const ly = e[1] * x + e[5] * y + e[9] * z + e[13];
  const lz = e[2] * x + e[6] * y + e[10] * z + e[14];
  _sleeve.off = Math.hypot(lx, lz) / digit.width;
  _sleeve.down = -ly - digit.len[0] * SLIT_FROM;
}

/** How far inside the slit between two neighbouring fingers' sleeves a point is (m, above 0 inside it): within
 *  `SLIT_HALF` of midway between the two, below the web. */
function inSlit(a: DigitShape, b: DigitShape, ea: Float64Array, eb: Float64Array, x: number, y: number, z: number):
  number {
  sleeveAt(a, ea, x, y, z);
  const offA = _sleeve.off;
  const downA = _sleeve.down;
  sleeveAt(b, eb, x, y, z);
  if (Math.max(offA, _sleeve.off) > CUFF_REACH * 1.6) return -1;
  const between = SLIT_HALF - Math.abs(offA - _sleeve.off) * 0.5 * (a.width + b.width) * 0.5;
  return Math.min(between, downA, _sleeve.down);
}

/** `skin`'s triangles the glove leaves bare, `TUCK` under its edge (the thumb's own `THUMB_TUCK`), on the skin's own
 *  vertices. (The skin whole under the glove showed through it where a bent thumb pressed the two together.) Round
 *  the thumb's base require three corners inside the tuck: a triangle kept for one corner had its
 *  others on the palm's skin beside the thumb, which stays with the palm, and with the thumb brought away each was
 *  drawn out into a spike through the glove, a ragged flap over a gash. */
function bareOf(skin: Geometry, digits: DigitShape[], frames: Float64Array[][], apart: ThumbApart): Geometry {
  const position = skin.getAttribute('position');
  const cut = { past: 0, hem: 0, thumb: 0, others: 0 };
  const shown = new Uint8Array(position.count);
  const thumbs = new Uint8Array(position.count);
  const { skinIndex, skinWeight } = skin.attributes;
  for (let i = 0; i < position.count; i++) {
    gloveCut(digits, frames, position.getX(i), position.getY(i), position.getZ(i), cut, apart);
    // Preserve the complete ring of faces around vertices carried by the free
    // thumb. At the web one corner can lie just outside the cuff even though
    // the other two move entirely with the thumb when it opens for a pinch.
    const free = skinIndex.getX(i) > apart.root && skinWeight.getX(i) > 0.5;
    shown[i] = cut.others > -TUCK || free ? 1 : 0;
    thumbs[i] = cut.thumb > -THUMB_TUCK ? 1 : 0;
  }
  const index = skin.index!.array;
  const kept: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    const bare = corners.some((corner) => shown[corner]) || corners.every((corner) => thumbs[corner]);
    if (bare) kept.push(...corners);
  }
  return onVerticesOf(skin, new Uint32Array(kept));
}

/** where a search for a surface steps in (m): finer than the thinnest part it may cross */
const SEARCH_STEP = 0.0004;

/** The first place `field`'s surface is met going from `from` along `down` (a unit way, the hand's frame), within
 *  `reach` (m), or null. (Bisected between the search's ends, a nail missed every fingertip: the far end lay out
 *  past the finger, on its palm's side.) */
function surfaceAlong(field: Field, from: Vec3, down: Vec3, reach: number): Vec3 | null {
  const at = (distance: number) => from.clone().addScaledVector(down, distance);
  const inside = (distance: number) => {
    const p = at(distance);
    return field(p.x, p.y, p.z) <= 0;
  };
  if (inside(0)) return null;
  let near = 0;
  while (near < reach && !inside(near + SEARCH_STEP)) near += SEARCH_STEP;
  if (near >= reach) return null;
  let far = near + SEARCH_STEP;
  for (let i = 0; i < 16; i++) {
    const mid = (near + far) / 2;
    if (inside(mid)) far = mid;
    else near = mid;
  }
  return at((near + far) / 2);
}

/** The field's normal at `point`. */
function normalAt(field: Field, point: Vec3): Vec3 {
  const h = 0.0002;
  const { x, y, z } = point;
  return new Vec3(
    field(x + h, y, z) - field(x - h, y, z),
    field(x, y + h, z) - field(x, y - h, z),
    field(x, y, z + h) - field(x, y, z - h),
  ).normalize();
}

/** A nail on the back of `digit`'s tip: a plate laid on the skin, rounded at its root, its edge a rim into the skin,
 *  moving with the tip's joint (`bone`). Its vertices, normals and triangles are added to `into`. */
function nail(field: Field, own: Field, digit: DigitShape, bone: number, space: Node, into: NailMesh,
  thumb: boolean, shutThumb = false): void {
  const tip = digit.j[2];
  const toHand = new Mat4().fromArray(frameIn(tip, space)).invert();
  const l2 = digit.len[2];
  const half = digit.width * slimOf(thumb) * (shutThumb ? 0.67 : NAIL_HALF);
  const lift = shutThumb ? 0.00085 : NAIL_OUT;
  const down = new Vec3(0, 0, -1).transformDirection(toHand);
  const { across: NAIL_ACROSS, along: NAIL_ALONG } = coarseHand ? COARSE_NAIL_GRID : NAIL_GRID;
  const rows: number[][] = [];
  for (let a = 0; a <= NAIL_ALONG; a++) {
    const t = NAIL_FROM + (NAIL_TO - NAIL_FROM) * (a / NAIL_ALONG);
    // (rounded at its root, as a nail's moon is; an open hand's in an arc at its root, the cuticle's, and a little
    // at its free edge)
    const bed = shutThumb ? Math.sqrt(1 - 0.75 * Math.pow(2 * a / NAIL_ALONG - 1, 2)) : nailOutline(a / NAIL_ALONG);
    const across = half * bed * (shutThumb ? Math.sqrt(clamp((t - NAIL_FROM) / 0.1, 0.15, 1)) : 1);
    const row: number[] = [];
    for (let c = 0; c <= NAIL_ACROSS; c++) {
      const local = new Vec3(across * (2 * c / NAIL_ACROSS - 1), -t * l2, digit.width * 2);
      const from = local.applyMatrix4(toHand);
      // (a hand sculpted closed has its fingers' nails pressed into the curl, under other flesh: each is laid on its
      // own finger's surface there, hidden until the hand opens)
      const hand = surfaceAlong(field, from, down, digit.width * 3);
      const on = hand ?? surfaceAlong(own, from, down, digit.width * 3);
      if (!on) throw new Error(`handShape: a nail found no fingertip under it (bone ${bone}, hand ${!!hand}, own at start ${own(from.x, from.y, from.z).toFixed(4)})`);
      const normal = normalAt(hand ? field : own, on);
      row.push(into.add(on.addScaledVector(normal, lift), normal, bone));
      if (shutThumb) {
        // The bed shows through the plate up to the pale free edge.
        const edge = Math.max(0, (a / NAIL_ALONG - 0.84) / 0.16);
        into.colours.push(0.87 + 0.13 * edge, 0.76 + 0.21 * edge, 0.74 + 0.21 * edge);
      } else {
        into.colours.push(...nailShade(a / NAIL_ALONG, Math.abs(2 * c / NAIL_ACROSS - 1)));
      }
    }
    rows.push(row);
  }
  for (let a = 0; a < NAIL_ALONG; a++) for (let c = 0; c < NAIL_ACROSS; c++) {
    into.quad(rows[a][c], rows[a + 1][c], rows[a + 1][c + 1], rows[a][c + 1]);
  }
  // its rim, from the plate's edge down into the skin
  const edge = [
    ...rows[0],
    ...rows.slice(1).map((row) => row[NAIL_ACROSS]),
    ...[...rows[NAIL_ALONG]].reverse().slice(1),
    ...rows.slice(1, -1).reverse().map((row) => row[0]),
  ];
  const sunk = edge.map((vertex) => into.sunk(vertex, lift + NAIL_DEPTH, bone));
  for (let i = 0; i < edge.length; i++) {
    const next = (i + 1) % edge.length;
    into.quad(edge[i], edge[next], sunk[next], sunk[i]);
  }
}

/** An open hand's nail's half-width at `along` its length (0 its root, 1 its free edge), a share of its most: an arc
 *  at its root as the cuticle's, its sides straight, a little rounded at its free edge. Straight from root to edge it
 *  was a square plate, and turned to his eyes on the map it read as a sticker (an adversarial review: "a decal"). */
function nailOutline(along: number): number {
  const root = clamp(along / NAIL_ARC, 0, 1);
  const tip = clamp((along - (1 - NAIL_TIP_ARC)) / NAIL_TIP_ARC, 0, 1);
  return Math.sqrt(1 - (1 - root) * (1 - root) * 0.85) * Math.sqrt(1 - tip * tip * 0.35);
}

/** An open hand's nail's shade (red, green, blue: times its material's colour) at `along` its length and `out` from
 *  its middle (0 to 1 at its sides): the fold of skin over its root dark, the moon after it pale, the bed's pink, the
 *  free edge pale and the side folds darker. One colour all over, it read as paint on the thumb. */
function nailShade(along: number, out: number): [number, number, number] {
  const fold = 1 - clamp(along / NAIL_FOLD, 0, 1);
  const moon = Math.max(0, 1 - Math.abs(along - NAIL_MOON) / NAIL_FOLD) * (1 - out * out);
  const free = clamp((along - (1 - NAIL_FREE)) / NAIL_FREE, 0, 1);
  const side = Math.max(0, out - 0.7) / 0.3;
  const dark = 1 - 0.34 * fold - 0.24 * side;
  return [
    dark * (1 + 0.06 * moon + 0.18 * free),
    dark * (0.93 + 0.16 * moon + 0.32 * free),
    dark * (0.91 + 0.15 * moon + 0.3 * free),
  ];
}

/** The nails' mesh as it's made. */
class NailMesh {
  colours: number[] = [];
  positions: number[] = [];
  normals: number[] = [];
  bones: number[] = [];
  index: number[] = [];

  add(at: Vec3, normal: Vec3, bone: number): number {
    this.positions.push(at.x, at.y, at.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.bones.push(bone);
    return this.positions.length / 3 - 1;
  }

  /** a copy of `vertex` moved `depth` in along its normal */
  sunk(vertex: number, depth: number, bone: number): number {
    const at = new Vec3().fromArray(this.positions, vertex * 3);
    const normal = new Vec3().fromArray(this.normals, vertex * 3);
    if (this.colours.length) this.colours.push(...this.colours.slice(3 * vertex, 3 * vertex + 3));
    return this.add(at.addScaledVector(normal, -depth), normal, bone);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.index.push(a, b, c, a, c, d);
  }

  geometry(): Geometry {
    const count = this.positions.length / 3;
    // (the bones' indices as floats, as `skinnedNet`'s)
    const bones = new Float32Array(count * 4);
    const shares = new Float32Array(count * 4);
    this.bones.forEach((bone, i) => {
      bones[i * 4] = bone;
      shares[i * 4] = 1;
    });
    const geometry = new Geometry();
    geometry.setAttribute('position', floats(this.positions, 3));
    geometry.setAttribute('normal', floats(this.normals, 3));
    if (this.colours.length) geometry.setAttribute('color', floats(this.colours, 3));
    geometry.setAttribute('uv', floats(new Float32Array(count * 2), 2));
    geometry.setAttribute('skinIndex', new Attribute(bones, 4));
    geometry.setAttribute('skinWeight', new Attribute(shares, 4));
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** The box the hand's field is meshed within: every joint's place, with room round it. */
function boxOf(digits: DigitShape[], space: Node, margin: number): Box3 {
  const box = palmBox();
  for (const digit of digits) {
    box.expandByPoint(pointOn(digit, 2, -digit.len[2], space));
    for (let n = 0; n < digit.j.length; n++) box.expandByPoint(pointOn(digit, n, 0, space));
  }
  return box.expandByScalar(margin);
}

/** The box the glove is meshed within: the palm and each digit up to its cuff (half the hand's box: meshed in the
 *  hand's, the glove took a third of the sculpt's time). */
function gloveBox(digits: DigitShape[], space: Node): Box3 {
  const box = palmBox();
  digits.forEach((digit, i) => {
    const n = i === digits.length - 1 ? 1 : 0;
    box.expandByPoint(pointOn(digit, n, -digit.len[n] * 0.6, space));
    for (let m = 0; m <= n; m++) box.expandByPoint(pointOn(digit, m, 0, space));
  });
  return box.expandByScalar(0.016);
}

/** the palm's box, the hand's own frame (m) */
const palmBox = () => new Box3(new Vec3(-0.05, -0.12, -0.03), new Vec3(0.05, 0.02, 0.03));

/** The point `along` its joint's y on `digit`'s joint `n` (0 its root), in the hand's frame. */
function pointOn(digit: DigitShape, n: number, along: number, space: Node): Vec3 {
  const toHand = new Mat4().fromArray(frameIn(digit.j[n], space)).invert();
  return new Vec3(0, along, 0).applyMatrix4(toHand);
}

/**
 * A fist's skin in pieces, one geometry: the palm with its thumb, and each finger's own (`pieces`, a finger each).
 * Each finger's skin follows its own bones and the palm's alone, never a neighbour's.
 */
function skinInPieces(parts: Part[], pieces: Part[][], fingers: DigitShape[], box: Box3): Geometry {
  const own = new Set(pieces.flat());
  const rest = parts.filter((part) => !own.has(part));
  const palmSays = rest.filter((part) => part.bones.length > 0 && part.bones.every(([bone]) => bone === 0));
  const skins = [skinnedNet(lifted(fieldOf(rest), tendons(fingers)), box, rest, COARSE_SHARE.skin)];
  pieces.forEach((piece, i) => {
    const first = 1 + i * 3;
    const says = rest.filter((part) => part.sayOnly && part.bones.some(([bone]) => bone >= first && bone < first + 3));
    skins.push(skinnedNet(fieldOf(piece), boxAround(piece), [...palmSays, ...says], COARSE_SHARE.skin));
  });
  return mergeGeometries(skins);
}

/**
 * The hand's skin, its glove and its nails, sculpted on its joints as they stand now (in the frame of `space`, the
 * hand's own): `fingers` index to little, then `thumb`; their joints are bones 1 on, in that order (0 is the hand's).
 * `toward` is the way across the hand to its thumb (+1 or -1 along x).
 */
export function sculptHand(space: Node, fingers: DigitShape[], thumb: DigitShape, toward: number,
  build: HandBuild = PLAIN, closed = false): HandGeometries {
  const digits = [...fingers, thumb];
  // (a fist's fingers swept whole, first, so they meet each other hard and the palm joins them softly; of the open
  // hand's parts they keep only each bone's say in the skin)
  const sweeps = closed ? SHUT_SHAPE.swept > 0 : build.fist && SHUT_SHAPE.universal > 0;
  const pieces = sweeps ? sweptFingers(fingers, space, build, closed) : [];
  const parts = [
    ...pieces.flat(),
    ...palmParts(fingers, thumb, toward, build, closed),
    ...digits.flatMap((digit, i) => {
      const thumbs = i === fingers.length;
      const made = digitParts(digit, 1 + i * 3, space, thumbs, closed, build.thumb);
      if (!sweeps || thumbs) return made;
      // (an open swept finger keeps the open hand's pad at its tip and the knuckles over its two joints, its last
      // three parts; shut they're under its cushion)
      const kept = closed ? [] : made.slice(-3);
      return made.filter((part) => part.sayOnly || kept.includes(part));
    }),
    // (a swept finger is whole: the fill inside its curl would join it to the palm's skin again)
    ...(closed && !sweeps ? fingers.flatMap((finger, i) => curlFill(finger, 1 + i * 3, space,
      i === fingers.length - 1 ? -toward : 0)) : []),
    // (and on a fighter's one hand, lighter: bent into its fist its thumb's root was a tube down the palm's edge
    // where a hand has a full pad, an adversarial review)
    ...(closed ? thenarFill(thumb, fingers[0], space) : sweeps ? thenarPad(thumb, space) : []),
  ];
  const hand = lifted(fieldOf(parts), tendons(fingers));
  // (a closed hand's thumb's mound stands further off its bones: within 16 mm, its side was cut open)
  const box = boxOf(digits, space, closed ? 0.026 : 0.016);
  const frames = digits.map((digit) => digit.j.map((joint) => frameIn(joint, space)));
  const nails = new NailMesh();
  digits.forEach((digit, i) => {
    const thumb = i === fingers.length;
    if (closed && !thumb) return; // The four nail beds rest against the palm.
    // (its tip's segment alone: in a fist the finger's own first segment lies over its nail)
    const tipBone = 3 + i * 3;
    const own = fieldOf(digitParts(digit, 1 + i * 3, space, thumb)
      .filter((part) => !part.sayOnly && part.bones.every(([bone]) => bone === tipBone)));
    nail(hand, own, digit, tipBone, space, nails, thumb, closed && thumb);
  });
  // (a fist's fingers skins of their own; an open hand one skin, its fingers apart as it's sculpted)
  // (an open hand's thumb alone: a shut fist's lies on its fingers, and its skin is taken back through its blend)
  const apart = thumbApart(parts, 1 + fingers.length * 3);
  const skin = sweeps && closed ? skinInPieces(parts, pieces, fingers, box)
    : skinnedNet(hand, box, parts, COARSE_SHARE.skin, closed ? undefined : apart);
  shadeSkin(skin, hand, digits, frames, closed);
  if (build.fist && !closed) handVeins(skin, toward, fingers);
  const glove = gloveField(hand, digits, frames, apart);
  return {
    skin,
    tips: bareOf(skin, digits, frames, apart),
    glove: skinnedNet(glove, gloveBox(digits, space), parts, COARSE_SHARE.glove, closed ? undefined : apart, hand),
    nails: nails.geometry(),
  };
}

// The Rootmother's head: an old, stern, motherly face carved whole out of pale wood. The heroes' head field
// (models/face.ts, sculpted from people's measures) at a giant's size: a broad jaw, a long nose, a wide closed mouth, a
// heavy brow over deep eyes that are her sap's light. What makes it wood is its grain: it runs up her chin and her
// brow and flows round her eyes and over her cheeks, as grain flows round a knot, in her bark's relief and in her map
// both. (Her face was small once, in the trunk's own bark: a mask nailed on a tree.)
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { EYE, FACES, headSDF, mouthY, type FaceShape } from '../../../face';
import type { Brush } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { emberParts, eyeball, litAt } from '../../../form/eyes';
import { joined } from '../../barkhulk/growth';
import { tinted } from '../../../form/pieces';
import { lid, type EyeSeat, type Lid } from '../../../form/sockets';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid, smin, type Shape } from '../../../sdf';
import { noise3, taperTube } from '../../../shapes';
import { SAP, WOOD, WOOD_DARK, WOOD_PALE } from './tones';

/** a millimetre of a person's head on hers (m), and where its chin's underside is in her head's space: she turns it
 *  about her ears, as a head turns */
export const MM = 0.0043;
/** and how much broader hers is */
export const WIDE = 1.13;
export const CHIN: Vec3Tuple = [0, -0.2, -0.02];

const { mask } = FACES.mage;
const FACE: FaceShape = {
  ...FACES.mage, mageFeatures: false, beardDepth: 0,
  jaw: 33, chin: 13, chinFwd: 5, brow: 2.2, browFwd: 4, browFrown: 0.8, browDrop: 1.5, cheek: 1.15, mouthUp: 0,
  maskCheekbones: true, noseLen: 53, noseW: 22, nosePro: 1.42, hump: 0, tip: 1.5, bridgeW: 6.6, lips: 0.6,
  lipFwd: 6, mouthW: 1.3,
  // (no tucks at the mouth's corners: her net tore them into pits)
  cornerIn: 80, long: 0.95,
  // (its lids all but shut: her eyes are opened in them and lidded by the kit, whose lids her head's net can hold)
  eyeOpen: 0.1, eyeW: 15, eyeTilt: 0, lidUp: 1, lidLow: 1, lidFold: 0.8, lidSoft: 1.5,
  neckCol: [42, 43], neckBlend: 12, neckCords: 0,
  mask: { ...mask!, hollow: 0 },
};

/** What is fuller on her than on the field's face (mm, melted into it by so many): her mouth and her chin, one round
 *  swell, the root of her jaw, her cheeks. (The field's own lower face, cut for a beard to hang from, was a box.) */
const FULLER: [Shape, number][] = [
  [ellipsoid(0, 45, 74, 33, 30, 32), 14], [ellipsoid(0, 17, 74, 28, 21, 26), 14], [ellipsoid(0, 32, 32, 45, 34, 54), 14],
  [ellipsoid(39, 93, 61, 25, 16, 28), 16], [ellipsoid(36, 64, 58, 27, 34, 33), 20],
  // (and her nose's tip and its wings, broad as an old root's burl)
  [ellipsoid(0, 79, 113, 11, 10, 13.5), 6], [ellipsoid(14, 76, 107, 9, 9, 12.5), 5],
];
/** How far (x, y, z) mm is off her skin. */
const skin = (x: number, y: number, z: number): number => FULLER.reduce(
  (off, [{ distance }, by]) => smin(off, distance(Math.abs(x), y, z), by), headSDF(x, y, z, FACE));

/** Her head as a shape (m, its chin at the origin), cut off under her chin: her neck's roots carry it. */
export const HEAD: Shape = {
  distance: (x, y, z) => Math.max(skin(x / (MM * WIDE), y / MM, z / MM) * MM * 0.88, -0.02 - y),
  centre: [0, 0.4, 0.0], radius: 0.72,
};

/** The skin's point straight ahead at (x, y) mm on her face, `off` mm out from it, in the face's space (m). */
function onFace(x: number, y: number, off = 0): Vec3Tuple {
  let z = 130;
  while (z > 0 && skin(x, y, z) > 0) z -= 0.4;
  return [x * MM * WIDE, y * MM, (z + off) * MM];
}
/** The same on her head's joint, for what grows out of her brow. */
export const onBrow = (x: number, y: number, off: number): Vec3Tuple => inHead(onFace(x, y, off));
const inHead = ([x, y, z]: Vec3Tuple): Vec3Tuple => [x + CHIN[0], y + CHIN[1], z + CHIN[2]];
/** The height on her face (mm) of what the head's field has at `y` below its eyes: her lower face is shorter. */
const lower = (y: number): number => EYE.y - (EYE.y - y) * FACE.long;

const WANDER = noise3(83);
const TAKEN = noise3(84);

/** The ring of grain round her mouth a point lies on (mm out from it), and how far it is that ring's (0 to 1). */
function roundMouth(across: number, up: number): [ring: number, held: number] {
  const ring = Math.hypot(across / 1.9, up - MOUTH_UP);
  return [ring, smooth(26, 13, ring) * smooth(72, 64, up)];
}
/** how high on her face her mouth is (mm) */
const MOUTH_UP = 47;

/** Which line of her grain a point of her face lies on (mm across the grain, less than 0 on her right; the head's joint's space, m): straight up
 *  her chin, fanning out over her brow, and in rings round each eye, out over her cheeks. */
export function grainAt(x: number, y: number, z: number): number {
  const across = Math.abs(x) / (MM * WIDE);
  const up = (y - CHIN[1]) / MM;
  const back = Math.max(0, 70 - (z - CHIN[2]) / MM);
  const wander = 7 * (WANDER(x * 6 + 4, y * 5, z * 6) - 0.5);
  const fanned = (across + back * 0.8) / (1 + Math.max(0, up - 118) / 95) * (1 + 0.16 * smooth(40, 0, up));
  const ringed = Math.hypot((across - EYE.x - 1) / 1.42, (up - EYE.y) * (up > EYE.y ? 1.15 : 0.92)) + back * 0.5;
  // (to nothing at her middle, so the grain runs whole through it: mirrored there, it met itself in a seam)
  const line = fanned + (ringed + 9 - fanned) * smooth(47, 24, ringed) * smooth(3, 13, across) + wander * smooth(0, 14, across);
  const [ring, held] = roundMouth(across, up);
  return (x < 0 ? -line : line) * (1 - held) + (ring + wander * 0.5) * held;
}

/** the folds along her grain: one every so many mm, and how deep (m); between them the grain is her map's (`grainMap`) */
const FURROW = { every: 9.5, deep: 0.0056 };
/** How deep in a furrow of her grain a point lies (0 to 1): deepest under her eyes, on her cheeks and over her brow,
 *  shallow on her nose and her lips. */
export function furrowAt(x: number, y: number, z: number): number {
  const [across, up] = [Math.abs(x) / (MM * WIDE), (y - CHIN[1]) / MM];
  const line = Math.abs(Math.cos((grainAt(x, y, z) / FURROW.every + 0.55 * WANDER(x * 11 + 1, y * 6, z * 11)) * Math.PI));
  const nose = smooth(17, 10, across) * smooth(66, 74, up) * smooth(134, 122, up);
  const lips = smooth(32, 24, across) * smooth(34, 39, up) * smooth(58, 52, up);
  // (each fold comes and goes along its way: whole from chin to crown they were a corduroy)
  const taken = smooth(0.36, 0.66, TAKEN(x * 10 + 2, y * 8, z * 10) + 0.12 * smooth(60, 30, Math.hypot(across - EYE.x, up - EYE.y)));
  const chin = smooth(66, 48, up) * smooth(52, 40, across);
  // (none between her nose and her mouth: folds there were a moustache)
  const upper = smooth(34, 24, across) * smooth(50, 55, up) * smooth(82, 74, up);
  return line ** 6 * taken * (1 - 0.85 * nose) * (1 - 0.6 * lips) * (1 - 0.7 * chin) * (1 - 0.95 * upper);
}
/** Where a point of her face lies on her wood's map: across its grain and along it, as it flows (tiles). */
export function grainMap(x: number, y: number, z: number): [number, number] {
  const [across, up] = [Math.abs(x) / (MM * WIDE), (y - CHIN[1]) / MM];
  const round = Math.atan2(up - EYE.y, across - EYE.x);
  const ringed = Math.hypot((across - EYE.x - 1) / 1.42, up - EYE.y);
  const along = up + (round * 34 + EYE.y - up) * smooth(47, 24, ringed) * smooth(3, 13, across);
  const [, held] = roundMouth(across, up);
  const mouth = 30 * Math.atan2(up - MOUTH_UP, across / 1.9);
  return [grainAt(x, y, z) / GRAIN.across, (along * (1 - held) + mouth * held) / GRAIN.along];
}
/** the mm of her face a tile of the map covers, across the grain and along it */
const GRAIN = { across: 46, along: 76 };
/** Her face's own lumps (m): the furrows, and the slow swells of old wood between them. */
export const wrinkled = (x: number, y: number, z: number): number =>
  FURROW.deep * furrowAt(x, y, z) + 0.004 * (0.5 - WANDER(x * 9, y * 9, z * 9));

/** her brow from its inner end to its outer (mm): heavy, low by the nose, arched down past the eye */
const BROW_LINE: [number, number][] = [[7, 129], [15, 132], [26, 136.5], [38, 138], [49, 133], [58, 123], [61, 112]];
const BROW_THICK = [4.4, 7, 8.6, 8.8, 7.4, 5, 2.6];

/** Her left eye, turned out a little, on her head's joint, and its lids: the upper heavy, low over its outer corner. */
const SEAT: EyeSeat = {
  at: inHead([(EYE.x + 1) * MM * WIDE, (EYE.y + 0.5) * MM, (EYE.z - 1.4) * MM]), r: 19.4 * MM, turn: [0, 0.16, 0],
};
const LIDS: { upper: Lid; lower: Lid } = {
  upper: { edge: (round) => 0.6 + 0.04 * round - 0.38 * round * round, over: 1, tone: WOOD_PALE, thick: 0.026, rows: 3, reach: 1.1 },
  lower: { edge: (round) => -0.54 + 0.05 * round + 0.36 * round * round, over: -1, tone: WOOD_PALE, thick: 0.021, rows: 3, reach: 1.1 },
};

/** The line of a lid's edge on her eye, `up` rad past it, `off` of the lid's thickness out. */
function lashes({ edge, over, thick, reach = 1 }: Lid, up: number, off: number): Vec3[] {
  const [away, turned] = [SEAT.r + thick * off, SEAT.turn![1]];
  return Array.from({ length: 11 }, (_, k) => {
    const round = (k / 5 - 1) * reach;
    const high = edge(round) - over * up;
    return new Vec3(Math.sin(round) * Math.cos(high), Math.sin(high), Math.cos(round) * Math.cos(high))
      .multiplyScalar(away).applyAxisAngle(new Vec3(0, 1, 0), turned).add(new Vec3(...SEAT.at));
  });
}

/** Her lids' dark edges and the line her mouth shuts in, on the head's joint: finer than her head's net can hold. */
export function lines(): Geometry {
  const lash = (own: Lid, r: number): Geometry => (
    tinted(taperTube(lashes(own, 0.03, 0.6), (t) => r * MM * (0.4 + 0.8 * Math.sin(Math.PI * (0.08 + 0.8 * t))), 14, 5), WOOD_DARK)
  );
  const between = smoothed([0, 6, 13, 20, 26].map((x): Vec3Tuple => (
    inHead(onFace(x * FACE.mouthW!, lower(mouthY(x * FACE.mouthW!)) - 0.9 * (x / 26) ** 2, -0.5)))), 2)
    .map((at) => new Vec3(...at));
  const mouth = tinted(taperTube(between, (t) => 1.25 * MM * (1 - 0.6 * t), between.length, 5), WOOD_DARK);
  return joined([lash(LIDS.upper, 2.1), lash(LIDS.lower, 1.3), mouth]);
}

/** Her head laid on its joint; `side` 1 or -1 lays what each side has of its own. */
export function headOf(b: Brush, side: 1 | -1): void {
  const own = b.placed(CHIN);
  if (side > 0) own.in(WOOD).hide(HEAD, 0.03);
  const line = (points: [number, number][], off: number): Vec3Tuple[] => points.map(([x, y]) => onFace(x, y, off));
  // her brow, a heavy roll of the wood, and the shade under it
  own.in(WOOD_PALE).hide(strand(smoothed(line(BROW_LINE, -2.2), 2), smoothed(BROW_THICK.map((r): Vec3Tuple => [r * MM, 0, 0]), 2)
    .map(([r]) => r)), 0.02);
  // her cheek, full under the eye, and the fold from her nose's wing down past her mouth
  own.in(WOOD_PALE).hide(strand(line([[24, 88], [38, 86], [52, 92], [61, 101]], -5), [6 * MM, 8 * MM, 7.5 * MM, 5 * MM]), 0.045);
  own.in(WOOD).cut(strand(smoothed(line([[18, 74], [25, 64], [32, 52], [38, 40], [39, 27]], 0.8), 2), [0.9 * MM, 1.7 * MM]), 0.022);
  // her eye opened in the closed lids of the field, and its own laid on it
  const seat = b.placed(SEAT.at, SEAT.turn);
  seat.cut(ellipsoid(0, 0, SEAT.r, SEAT.r * 1.08, SEAT.r * 0.66, SEAT.r * 0.75), SEAT.r * 0.12);
  seat.stain(ellipsoid(0, 0, SEAT.r * 0.7, SEAT.r * 1.07, SEAT.r * 0.6, SEAT.r * 0.5), WOOD_DARK, SEAT.r * 0.08);
  lid(b, SEAT, LIDS.upper);
  lid(b, SEAT, LIDS.lower);
  if (side < 0) return;
  // her nostrils
  for (const x of [-10.5, 10.5]) {
    const [across, up, ahead] = onFace(x, 71, -2);
    own.cut(ellipsoid(across, up, ahead, 4.6 * MM, 3 * MM, 5 * MM), 0.012);
    own.stain(ellipsoid(across, up, ahead, 4.8 * MM, 3.2 * MM, 6 * MM), WOOD_DARK, 0.006);
  }
}

/** what glows in her eye, and how strongly: hot in its middle, dying out to a dark rim (alight all over, it was a hole
 *  cut in her face with a lamp behind) */
const LIGHT: ReturnType<typeof emberParts> = {
  pupil: { tone: [0.5, 0.48, 0.01], glow: 0.95 }, heart: { tone: [0.5, 0.5, 0.01], glow: 0.95 }, iris: { tone: [0.14, 0.23, 0.003], glow: 0.3 },
  ring: { tone: [0.012, 0.03, 0.001], glow: 0.015 }, white: { tone: [0.008, 0.014, 0.001], glow: 0 },
};
/** The light in her left eye, on the head's joint: her sap's, hottest in its middle, no pupil in it. */
export const eye = (): Geometry =>
  eyeball({ r: SEAT.r, iris: 0.98, pupil: 0, glint: 0, parts: LIGHT }).rotateY(0.1).translate(...SEAT.at);

/** her sap in the grain of her face (mm on it): two forks from under her cheek down to her jaw, and up between her
 *  brows. (None over her cheek: its roll lies on the skin a line is laid on, and showed it in dashes.) */
const SAP_LINES: { points: [number, number][]; r: number }[] = [
  { points: [[28, 14], [38, 26], [45, 40], [48, 54], [47, 65], [43, 74], [37, 79]], r: 1.5 },
  { points: [[48, 54], [53, 63], [58, 72], [60, 79]], r: 1.2 },
  { points: [[1, 128], [2.5, 140], [8, 152], [17, 162], [27, 168]], r: 0.95 },
  { points: [[8, 152], [7, 163], [11, 174]], r: 0.7 },
];
/** The sap on her left side, a thread of light along a furrow, on the head's joint. */
export function sap(): Geometry {
  const threads = SAP_LINES.map(({ points, r }) => {
    const line = smoothed(points.map(([x, y]) => inHead(onFace(x, y, 0.35))), 3).map((at) => new Vec3(...at));
    return taperTube(line, (t) => r * MM * Math.min(1, 0.15 + t / 0.2) * (1.2 - 1.05 * t), Math.ceil(line.length / 2), 4);
  });
  const all = tinted(mergeGeometries(threads)!, SAP);
  const { uv } = all.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, litAt(0.62));
  return all;
}

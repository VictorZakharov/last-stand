// Brother Hollis, the library's scholar (world/houses/library.ts seats him at his reading table; data/houses.ts `scholar` is
// where he's talked to). An elderly librarian in a long ink-blue coat, a pleated stock and a watch chain,
// with swept-back silver hair, a white moustache, bushy brows and round brass spectacles. Built on the heroes'
// rig, head and hands. He reads in a loop that never snaps (`SCHOLAR_LOOP` long: every
// motion in it is a whole number of turns of it, or a pulse that is still at both its ends): his eyes and head run along
// each line and down the page, now and then he turns a page, strokes his beard, pushes his spectacles up or leans in to
// look closer; he breathes all the while. A hero coming near is glanced up at, and while he's talked to he looks up and
// holds the hero's eye, his reading slowed nearly to a stop.
import {
  Attribute, BackSide, CanvasTexture, CatmullRom3, DoubleSide, floats, FrontSide, Geometry, LitMaterial, Mat4, Material,
  Maths, Mesh, Node, Quat, RepeatWrapping, SRGBColorSpace, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { cloth as clothMaps, leather as leatherMaps, wool as woolMaps, pbrMaterialMaps } from '../../core/textures';
import { buildHumanoid, reachArm, resetPose, type Joints } from './rig';
import type { Seat } from './calmLegs';
import { coatCloth } from './coatCloth';
import type { CoatShape, TrimLies } from './coatDrawn';
import { FolkGait } from './folkGait';
import { stripRig } from './shapes';
import { buildNeck, hairCard, handSkin, headSteps, toGroup, HEAD_MM, HERO_HEADS, type Head } from './head';
import { beginSpeech } from './medallionSpeech';
import { scholarSkin } from './scholarDetail';
import { vestment } from './scholarVestments';
import { faceSurface, speakingMouth } from './speakingMouth';
import { buildHand, bare, layOn, pinch, poseHand, type Board, type Hand } from './hands';
import { turnedPage, type BookShape } from './book';
import { built } from './steps';
import { clamp, damp, lerp, mulberry, smooth } from '../../util';
import { tunable } from '../../core/tuning';
import type { SpeechPose } from '../../audio/hollis/poses';

/** how long his reading loop is (s): the page turns, the beard, the spectacles and the lean all come round in it */
export const SCHOLAR_LOOP = 64;
/** how long a line takes him to read (s): a whole number of lines in the loop, so it comes round on a line's start */
const LINE = SCHOLAR_LOOP / 20;
/** what happens when in the loop (s): a page turned (twice: the book looks the same after two), a pause looking up
 *  from the page, the beard stroked, the spectacles pushed up, a lean in to look closer */
const BEATS = {
  turnA: [20, 24.2], muse: [10, 14.5], beard: [30, 37.5], specs: [43, 47], lean: [47.5, 56], turnB: [57, 61.2],
} as const satisfies Record<string, readonly [number, number]>;
/** how near a hero comes (m) before he glances, how long he looks (s), and how long before he glances again; how near
 *  is close (m): a hero coming that close is looked up at, whenever he last was (from play: "If you come close to him,
 *  he will look up at you. If you stand close to him and dont interact he will continue with his task"); how far a
 *  glance from afar turns him to the hero (a share of a look up: small), and how fast he walks (m/s) before he glances
 *  at nothing but where he's going (from play: "looking sideways when walking forwards") */
const GLANCE = { near: 3.6, hold: 2.6, rest: 30, close: 1.8, small: 0.4, walking: 0.25 };
/** his nod as he says a line while talked to: how long it takes (s), how far down his head goes at its deepest (rad),
 *  and the neck's share of it */
const NOD = { time: 0.55, pitch: 0.14, neck: 0.35 };
/** his walk, on the heroes' gait as every folk figure's (folkGait.ts: its steps as long as his speed asks, his feet
 *  planted by the leg IK): his pace (m/s, from play: "walks a bit too slow"), and how far each hand swings forward and
 *  back at a full walk (m: he poses his arms himself; at his pace, about 10 cm as before). On a cycle of his own, his
 *  legs swung by its clock alone, his feet slid under him (#933) */
export const WALK = { speed: 0.68, arm: 0.16 };
/** where in his rise his legs become the heroes' gait's (`act.sit`: his sat pose's wholly while it's over `from`, the
 *  gait's wholly once it's under `to`), so he rises with his feet planted and sets off on them as he rises. (From
 *  0.7, once a leg part the pose's was really part of each, his knee swung wide under his hand as he sat and turned it
 *  9 degrees in a frame; from 0.55 his coat's hem was thrown past 3 m/s; ended below 0.1 his hands were jerked) */
const LEGS_UP = tunable('scholarLegsUp', { from: 0.6, to: 0.1 });
/** how quickly his feet and his body follow where his gait has them (1/s): an old man's, not a fighter's */
const CALM = tunable('scholarCalm', { feet: 26, body: 12, soft: 0.03, shoe: 0.08 });
/** how far down he is (`act.sit`) as his feet go from under him to where they stand sat, and back as he rises */
const FEET_TO_SEAT = tunable('scholarFeet', { from: 0.25, to: 0.55 });
/** his legs sat (rad): his thighs level, so his shoes stand flat on the floor (his knees 2.5 cm lower, their soles were
 *  2.8 cm in it), his shins near upright */
const SAT_LEGS = { thigh: -Math.PI / 2, knee: Math.PI / 2 - 0.02, ankle: 0.02 };
/** Where each hand lies as he pushes himself up off his thighs, or lets himself down: how far down the thigh its palm
 *  is while he's low (`low`, a share of it) and once he's nearly up (`high`: it slides up as he straightens), how far
 *  to its side (`out`), and how far its fingers turn in. It lies `over` his coat as it stands off the bone there (m; `off`
 *  from the bone with no coat read; eased, `eases` 1/s: at 60 a fold passing under it jerked his
 *  hand). It's let go of between `until` and `gone` (`act.sit`).
 *  `round`: how far out it goes round his lap to his seat, `wide` and `long`: half the cloth it lies on, `near`: how
 *  near its heel's and its fingers' ends a point of the cloth is read (m).
 *  Set 30 cm over the knee, to clear a coat that stood out there, his hands hung in the air as he rose. */
const ON_THIGHS = tunable('scholarOnThighs', {
  low: 0.8, high: 0.45, off: 0.09, over: 0.026, eases: 30, out: 0.01, in: 0.12, palm: 0.085, until: 0.3, gone: 0.06,
  round: 0.08, wide: 0.05, long: 0.05, near: 0.02,
});
/** how much of the rise his sat pose still has a share in (`act.sit` from 1 down to this) */
const SEAT_BLEND = 0.62;
/** a harness's planted faults (`lab scholar --canary`): his pose jumped from sat to standing, and not followed; his
 *  cowl's top opened out off his neck, as the old ring stood */
export const scholarPlant = { noSeatBlend: false, cowlLoose: false };
/** how fast his pose follows what it's set to each frame (1/s): on his feet, and sat (his fingers on the page he turns
 *  kept close); how long after he sits it's let go of (s); and the fastest a joint of him turns on his feet (rad/s:
 *  where one hold handed on to another, a hand turned 12 to 37 degrees in a frame). Set straight to it, each new beat
 *  of his rounds began with a jump: from play, "lagged, not smooth continuation" */
/** how far his forearms' sleeves bunch back toward his elbows at most (m) and tip down from them (rad: hanging a little
 *  off the wrist, not round it), from how raised a forearm (its way's rise, 0 level) and over how much more, and how
 *  quickly they go (per s). Fitted, they only bunch: fallen back 6 cm and tipped 17 degrees as the wide bells did, a
 *  raised forearm came out of the side of its sleeve, from play: "the arm/hand is outside of sleeve" */
const SLEEVE_FALL = { most: 0.02, tip: 0.09, from: 0, over: 0.25, ease: 6 };
export const FOLLOW = { up: 14, settle: 0.8, most: Maths.degToRad(450), speeds: Maths.degToRad(15000) };
/** how long a hand is drawn into a hold begun or changed, from where his pose's follow has it (s: from a pinch to flat fingers his thumb turns near half round, and over half a second it turned 10 degrees a frame) */
export const HOLD_IN = 0.9;
/** how far up and back toward him a sat hand arcs on its way from the table to his chair's seat and back (m) */
/** a sat hand's way between his book and his chair's seat (`sitWay`): how far through it (a share) it's come across
 *  to the seat's place, and from where it goes down to the seat's height; how far it lifts off on the way (m) */
const SIT_WAY = { across: 0.6, down: 0.55, lift: 0.05 };
/** how far a held finger's joint may turn in a frame of 60 a second (rad: within a man's joint's 450 degrees a second,
 *  and its turning changed no faster than his can change) */
export const HOLD_TURN = Maths.degToRad(5);
/** how far forward he bends on his feet (rad: his spine, his chest): bent 15 degrees, he slouched, from play */
export const STOOP = { spine: 0.05, chest: 0.03 };
/** how low a hand's aim is (m over his feet) before he bends to it, and how much lower he's bent all the way */
export const BEND = { from: 1.08, over: 0.7 };

/** The open book he reads, in his frame (x across him, +z ahead, up from the floor): the spine's foot in the gutter at
 *  its middle, its shape (models/book.ts), and the page he turns's material. */
export interface ScholarBook {
  spine: Vec3; shape: BookShape;
  /** the table's top in his frame: across (x), from his side of it to its far side (z), and its height */
  table: { x0: number; x1: number; z0: number; z1: number; top: number };
  /** the book's two halves' blocks of pages (each in its own frame: x from the spine to its outer edge, `blockGeometry`),
   *  his right's first, and their printed pages: the page he turns is the right's top page, laid over them (the lab
   *  reads it against them) */
  blocks: Mesh[];
  prints: Mesh[];
  /** the height of its printed pages at their outer edges (m, his frame): his hands rest on them */
  printTop: number;
}

/** A hand's aim while he stands: where it goes (world), the way its palm faces and its fingers point (world); and how
 *  much of it is his own thigh instead, his palm resting there (`lap`, 0 to 1), as he gets up and sits down. */
export interface HandAim { at: Vec3; palm: Vec3; fingers: Vec3; lap?: number }

/**
 * What he's doing, set each frame by his rounds (world/scholarRounds.ts): how far he's sat at his table (1: reading
 * there, his loop; 0: on his feet), how fast he walks (m/s: his legs step it, his root moved by his rounds), where he
 * looks (world, or ahead), each hand's aim and how far each goes to it (0: hanging at his side), how tight his
 * fingers close (a book held), and how far his head bows to what he looks at in his hands.
 */
export interface ScholarAct {
  /** Suspend the book, beard and spectacles gestures away from the reading desk. */
  atChess?: boolean;
  sit: number;
  /** where he sits down or gets up from, as `sit` goes between (his root there): his feet stand where they do sat */
  seat?: Omit<Seat, 'there'> | null;
  /** the chair he sits on, or stands by: his coat lies on its seat */
  chair?: Node | null;
  /** Let the elbows hang under the shoulders while presenting a gift over the desk. */
  presenting?: boolean;
  walk: number;
  look: Vec3 | null;
  handL: HandAim | null;
  handR: HandAim | null;
  reachL: number;
  reachR: number;
  grip: number;
  /** a shut book pinched at its end by his left or right hand (`hands.ts` `pinch`): how far before his palm its far
   *  board is (m), how thick it is (m), and how far down his hand from the wrist its end is (m) */
  /** how far he leans over to reach out (0 to 1, as his bend to a low aim: the larger of the two) */
  lean?: number;
  pinchL?: Pinch | null;
  pinchR?: Pinch | null;
  /** a board his left or right hand's fingers are laid on wherever the hand is (world: `hands.ts` `layOn`), as the open
   *  book's cover under his hands as he opens and reads it */
  flatL?: Board | null;
  flatR?: Board | null;
}
export interface Pinch { board: number; thick: number; end: number; open?: number }
/** An elbow swung about the line from his shoulder to his hand, so that his forearm comes in line with his hand at its
 *  aim: how strongly it's drawn away from the way his fingers point, how high it may be drawn (his frame: under his
 *  shoulder still) and how far across his body, and how quickly (1/s). Straight down whatever his hand did, his hand was
 *  folded 70 to 115 degrees off his forearm as he carried, turned over and shelved a book, from the PR's review */
const ELBOW = { follow: 1.4, high: -0.3, inward: 0.1, rate: 7 };
const elbowTo = new Vec3();
/** `pole`, his elbow's on his `side` (1 his left), swung so for a hand `k` of the way to its aim, its fingers along
 *  `fingers` there (his frame); `drawn` how far it's drawn now, moved `ease` of the way on (a hero's too, actPose.ts). */
export function drawElbow(pole: Vec3, drawn: Vec3, fingers: Vec3 | null, k: number, side: number, ease: number): void {
  if (fingers) elbowTo.copy(fingers).multiplyScalar(-ELBOW.follow * k);
  else elbowTo.set(0, 0, 0);
  pole.add(drawn.lerp(elbowTo, ease));
  pole.set(side * Math.max(side * pole.x, -ELBOW.inward), Math.min(pole.y, ELBOW.high), pole.z);
}
/** how much of the way an elbow is drawn on in `dt` (s) */
export const elbowEase = (dt: number): number => 1 - Math.exp(-ELBOW.rate * dt);

export interface Scholar {
  /** The current syllable and expression, in the head's frame. */
  say(pose: SpeechPose): void;
  /** his root: stand it on the chair's seat, facing the table (+z) */
  root: Node;
  /** Only his own head. The library portrait and the mage share his resting skin. */
  readonly head: Head;
  /** what he's doing (his rounds set it; sat at his table by default) */
  readonly act: ScholarAct;
  beginSpeech(): ReturnType<typeof beginSpeech>;
  /** his pose for the frame: `hero` where the local hero is (world space) or null, `talking` while he's talked to,
   *  `said` how many lines he's said (each new one a nod, as he's looking up) */
  update(dt: number, hero: Vec3 | null, talking: boolean, said?: number): void;
  /** how far into his loop he is (s), for the lab's pictures at set points of it */
  loopAt: number;
  /** his walk's legs, and how many times his feet were set afresh (the lab reads both, as Bertram's) */
  readonly gait: FolkGait;
  /** his meshes (the lab reads them: his sleeves against the table, his triangles) */
  readonly parts: Mesh[];
  /** the table he reads at, in his frame (`ScholarBook.table`) */
  readonly table: ScholarBook['table'];
  /** the book he reads (its page blocks), the page he turns (shown only while it's turned) and his hands (the lab
   *  reads the page against the blocks and his fingertips against what they rest on) */
  readonly book: ScholarBook;
  readonly page: Mesh;
  readonly hands: Hand[];
  /** how far his right hand has the page he turns in hand now (0 to 1) */
  readonly holding: number;
  /** whether his loop is between its beats (no page being turned, no hand at his face): he gets up only then (from
   *  play: "he is in the middle of slipping a page at a desk, then suddenly he stands up") */
  readonly calm: boolean;
}

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

/** how far over the print the page he turns lies at rest (m): it's the top page, so where it lies it hides the print */
const PAGE_LIFT = 0.0012;
/** how far into its turn he lets go of the page (0 to 1): it falls over by itself from there. Let go of later, his hand
 *  turned 65 degrees with it, from play: "he flicks his wrist way too much for when turning a page" */
const LET_GO = 0.24;
/** 0 outside [a, b], 1 inside it, eased in and out over `rise` at each end */
const span = (t: number, a: number, b: number, rise: number): number =>
  smooth(clamp((t - a) / rise, 0, 1)) * (1 - smooth(clamp((t - (b - rise)) / rise, 0, 1)));
/** where `t` is between a and b (0 to 1) */
const along = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);

/** A surface of rows of points (each row the same count, its first and last points the same for a closed one): its
 *  faces wound out when each row runs the way the right hand's fingers curl round the rows' direction (bottom to
 *  top). uv: across each row by its length and down the rows by theirs (m), times `rep`. */
function rowsSurface(rows: Vec3[][], rep = 1, include?: (column: number, row: number) => boolean): Geometry {
  const n = rows[0].length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const down = new Array<number>(n).fill(0);
  rows.forEach((row, j) => {
    let across = 0;
    row.forEach((p, i) => {
      if (i > 0) across += p.distanceTo(row[i - 1]);
      if (j > 0) down[i] += p.distanceTo(rows[j - 1][i]);
      pos.push(p.x, p.y, p.z);
      uv.push(across * rep, down[i] * rep);
    });
  });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    if (include && !include(i, j)) continue;
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a superellipse's point at angle `a` (0 ahead, +x at a quarter turn), `w` across and `d` deep, its sides squared by `p` */
function oval(a: number, w: number, d: number, p = 2.4): [number, number] {
  const s = Math.sin(a), c = Math.cos(a);
  return [w * Math.sign(s) * Math.abs(s) ** (2 / p), d * Math.sign(c) * Math.abs(c) ** (2 / p)];
}

/** A tube round a curve through `pts` (a cord, a rope), `r` thick. */
const cord = (pts: Vec3[], r: number, closed = false, segs = 48) =>
  shapes.tube(new CatmullRom3(pts, closed), segs, r, 6, closed);

/** how a sleeve hangs: the way down from its arm as he rests (in its joint's frame, across the arm), how far it drops
 *  that way along the arm (m), and how far below the arm its cloth may come before it lies flat (m: on the table) */
interface Hang { down: Vec3; droop: (y: number) => number; floor: (y: number) => number }
/** a sleeve that hangs round its arm as it's cut, dropped nowhere */
const HANG_FREE: Hang = { down: V(0, 0, -1), droop: () => 0, floor: () => Infinity };
/** the sides of a lathe's segments, round */
const SLEEVE_SIDES = 28;
/** a sleeve's radius as a share of its round lathe's, at `y` down its joint and round it (`x` across the joint's frame,
 *  `z` ahead: each a share of the way round) */
type ArmShape = (y: number, x: number, z: number) => number;
const gauss = (x: number, at: number, wide: number): number => Math.exp(-(((x - at) / wide) ** 2));
/** how deep the creases at the bend of the elbow are (a share of the radius), how many down it, and where along the
 *  upper sleeve they start (its share from the shoulder) */
const CREASE = { deep: 0.07, rows: 4, from: 0.72 };
/**
 * His upper sleeve shaped as the arm in it, the warrior's way (`warrior.ts` `armShape`): `t` down it from the shoulder
 * joint (0) to the elbow (1), `out` toward the outside of the arm and `fore` ahead (cosines): the deltoid's cap over
 * the outside, the biceps ahead and the triceps behind, narrowing above the elbow, the elbow's point behind, and the
 * cloth creased across the inside of the bend. A round tube with even folds read as a sausage, from play: "why his arms
 * are sausages, we fixed that for the warrior".
 */
function upperArm(t: number, out: number, fore: number): number {
  const delt = 0.09 * gauss(t, 0.18, 0.16) * Math.max(0, out);
  const biceps = 0.1 * gauss(t, 0.48, 0.18) * Math.max(0, fore) ** 1.5, triceps = 0.08 * gauss(t, 0.4, 0.2) * Math.max(0, -fore) ** 1.5;
  const above = -0.1 * gauss(t, 0.82, 0.1) * (0.6 + 0.4 * Math.abs(out)), point = 0.08 * gauss(t, 1, 0.06) * Math.max(0, -fore) ** 2;
  const crease = -CREASE.deep * Math.max(0, fore) * Math.max(0, Math.sin((t - CREASE.from) / (1 - CREASE.from) * Math.PI * CREASE.rows)) * (t > CREASE.from ? 1 : 0);
  return 1 + delt + biceps + triceps + above + point + crease;
}
/** his upper sleeve's lathe from the elbow (its foot, `y` down its shoulder joint) to over the shoulder (m) */
const UPPER_SLEEVE = { foot: -0.33, top: 0.02 };
/** His forearm's sleeve shaped as the arm in it: `t` from the elbow (0) to its cuff (1), `out` and `fore` as
 *  `upperArm`'s: the elbow's point behind, the forearm's muscle swelling over its outside and top below the elbow and
 *  narrowing to the wrist. (A wide bell from the elbow, a cone to 25 cm across, was the rest of the sausage.) */
function foreArm(t: number, out: number, fore: number): number {
  const point = 0.1 * gauss(t, 0.05, 0.08) * Math.max(0, -fore) ** 2;
  const muscle = 0.08 * gauss(t, 0.3, 0.16) * (0.5 + 0.5 * Math.max(0, out));
  return 1 + point + muscle;
}
/** his forearm's sleeve from its cuff to over the elbow ([radius, y down the elbow joint], m): the forearm's swell,
 *  narrowing to the wrist, and turned out a little into a cuff over the undersleeve's */
/** how far under the arm a forearm's sleeve laid on his table may lie at least (m): its undersleeve's round at the wrist
 *  and its cloth's thickness */
const UNDER_CLEAR = 0.033;
const FORE_SLEEVE: [number, number][] = [[0.045, -0.25], [0.05, -0.247], [0.052, -0.208], [0.05, -0.2],
  [0.058, -0.192], [0.061, -0.164], [0.055, -0.14], [0.058, -0.125], [0.061, -0.08], [0.064, -0.02],
  [0.062, 0.03], [0.04, 0.06], [0, 0.068]];

/** A sleeve's piece on a joint (hanging along -y): a lathe through `profile` ([radius, y], bottom to top), folds round
 *  it, dropped by `hang` and laid flat where it would go further down than its floor (a wide bell on a forearm laid on
 *  the table lies along it, spread out at its sides: hung free, it went through the table). Its opening's ring too. */
function sleeve(profile: [number, number][], hang: Hang, folds: number, seed: number, shape?: ArmShape): { geo: Geometry; rim: Vec3[] } {
  const rng = mulberry(seed), ph = rng() * 6;
  const g = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), SLEEVE_SIDES);
  const p = g.attributes.position, side = new Vec3().crossVectors(V(0, 1, 0), hang.down);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), r = Math.hypot(x, z);
    const fold = (1 + folds * Math.sin(a * 5 + ph + y * 9) * clamp(-y / 0.25, 0.25, 1)) * (shape ? shape(y, r > 1e-6 ? x / r : 0, r > 1e-6 ? z / r : 0) : 1);
    const fx = Math.sin(a) * r * fold, fz = Math.cos(a) * r * fold;
    // (its depth below the arm and its reach to the side, the way it hangs)
    let d = fx * hang.down.x + fz * hang.down.z + hang.droop(y), w = fx * side.x + fz * side.z;
    const floor = hang.floor(y);
    if (d > floor) { const past = d - floor; d = floor + past * 0.12; w *= 1 + past * 4; }
    p.setXYZ(i, hang.down.x * d + side.x * w, y, hang.down.z * d + side.z * w);
  }
  g.computeVertexNormals();
  // (the profile's first point is its opening's, a lathe's columns a segment each)
  const rim: Vec3[] = [];
  for (let k = 0; k < SLEEVE_SIDES; k++) rim.push(new Vec3().fromBufferAttribute(p, k * profile.length));
  return { geo: g, rim };
}

/**
 * Brother Hollis, built on `book`'s table. His head and hands are the heroes': build him once their workers have made
 * them (`preloadHeads`, `preloadHands`), or they're sculpted here on the page.
 */
/** the book he was first built at (null till he is): his talk's portrait builds another of him on it
 *  (ui/guide/portraits.ts), his look the same as the library's */
let firstBook: ScholarBook | null = null;
export const scholarBook = (): ScholarBook | null => firstBook;

export function buildScholar(book: ScholarBook): Scholar {
  return built(scholarSteps(book));
}

/** `buildScholar` a piece at a time (models/steps.ts), so the boot paints between them: built whole he was one task,
 *  0.9 s with the CPU 4 times slower and 2.7 s on a player's laptop, its loading screen still (#838). */
export function* scholarSteps(book: ScholarBook): Generator<void, Scholar, undefined> {
  firstBook ??= book;
  const kit = createKit(0xffc27a);
  const tex = (maps: ReturnType<typeof woolMaps>, ns = 1) => {
    const m = pbrMaterialMaps(maps, 1, ns);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  const cloth = (name: Parameters<typeof vestment>[0]) => kit.rim({
    ...tex(woolMaps(), 0.8), map: vestment(name), roughness: 0.92, side: DoubleSide,
  }, 0x8695ab, 0.22);
  const habit = cloth('wool'), cuff = cloth('cuff'), cowl = cloth('collar');
  const lining = kit.std({ color: 0x1c1f2d, roughness: 1, ...tex(clothMaps(), 0.8), side: DoubleSide });
  yield;
  const coat = cloth('coat');
  const shoe = kit.std({ color: 0x422829, roughness: 0.65, ...tex(leatherMaps(), 1) });
  const brass = kit.std({ color: 0xd5b677, metalness: 0.62, roughness: 0.39 });
  const trim = kit.rim({ color: 0x1d2339, roughness: 0.88, ...tex(clothMaps(), 0.85), side: DoubleSide }, 0x71809f, 0.28);
  yield;
  // (his undershirt's linen, its sleeves to his wrists inside the habit's bells)
  const linen = kit.rim({ color: 0xeadfce, roughness: 1, ...tex(clothMaps(), 0.6) }, 0xd8c8a8, 0.25);
  yield;
  const stock = kit.std({ map: vestment('stock'), roughness: 0.82, side: DoubleSide });
  const lapel = cloth('lapel');
  const garnet = kit.std({ color: 0x982037, roughness: 0.24, metalness: 0.23, side: DoubleSide });
  const pages = kit.std({ map: vestment('pages'), roughness: 0.43, side: DoubleSide });
  yield;
  const glass = kit.std({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.075, depthWrite: false });

  // --- the rig, sat: hips on the seat, thighs ahead, shins down to the floor ---
  const j: Joints = buildHumanoid({ skin: habit });
  stripRig(j.root);
  // (each joint named, as a measure names what moved: `lab scholar`)
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `scholar ${name}`;
  const P = j.P;
  /** the hips' height over the floor, sat (the seat's top 0.46 and the seat bones under the joint) */
  const HIPS = 0.54;
  j.body.position.y = HIPS - P.hipY;
  const legs = () => {
    for (const [thigh, knee, ankle, s] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
      thigh.rotation.set(SAT_LEGS.thigh, s * 0.1, 0);
      knee.rotation.set(SAT_LEGS.knee, 0, 0);
      ankle.rotation.set(SAT_LEGS.ankle, 0, 0);
    }
  };
  legs();
  yield;

  // The librarian shares the base face rig, with his own skin and hair.
  const head: Head = yield* headSteps(j.head, kit, HERO_HEADS.mage.who, HERO_HEADS.mage);
  // Fade the painted brow into the skin under his moving white brows. This uniform is his alone.
  head.setHair([0.68, 0.46, 0.37]);
  yield;
  buildNeck(j.neck, kit, 'mage', P.neckL, j.head);
  // Only the hair cap is shared. His silver locks are fitted below.
  head.setHair([0.69, 0.66, 0.61]);
  if (head.hair[1]) head.hair[1].visible = false;
  (head.hair[0]?.material as LitMaterial | undefined)?.color.setRGB(0.3, 0.29, 0.28);
  const cards = (head.crop?.material ?? (head.hair[1]?.material)) as LitMaterial;
  cards.color.setRGB(1.25, 1.22, 1.18);
  // (his face paler and greyer than the mage's ruddy one)
  const complexion = head.face.material as LitMaterial;
  complexion.color.setRGB(0.96, 0.94, 0.92);
  complexion.map = scholarSkin() ?? complexion.map;
  yield;
  const white = cards.clone();
  white.color.setRGB(1.3, 1.27, 1.22);
  white.roughness = 0.85;
  // (a clone loses the kit's looks: the white keeps its card's, so it's drawn as they are)
  (white as unknown as { litBothSides: boolean }).litBothSides = true;
  Object.defineProperty(white, 'kitLooks', { value: (cards as unknown as { kitLooks: unknown }).kitLooks, configurable: true });
  const say = yield* dressHead(head, white, brass, glass);
  // The room bakes rigid meshes into the chandelier's shadow on entry. The
  // head moves with the neck, so the reading pose can't stay on his cheek
  // as he looks up. Keep the desk, chair and room casting as usual.
  head.group.traverse(part => { part.castShadow = false; });
  yield;

  // --- the hands: the heroes' own, bare and old ---
  const skin = handSkin(kit, 'mage');
  skin.color.multiplyScalar(0.95);
  const handL = buildHand(j.handL, 1, skin, skin, 1, skin), handR = buildHand(j.handR, -1, skin, skin, 1, skin);
  bare(handL, true); bare(handR, true);
  yield;

  // --- the habit ---
  const parts: Mesh[] = [];
  const add = (geo: Geometry, mat: Material, on: Node, name: string, cast = true) => {
    const m = new Mesh(geo, mat);
    m.name = `scholar ${name}`;
    m.castShadow = cast; m.receiveShadow = true;
    on.add(m);
    parts.push(m);
    return m;
  };
  const M = { habit, cuff, cowl, lining, shoe, coat, trim, brass, linen, stock, lapel, garnet, pages };
  yield* dressBody(j, add, M);
  yield;
  const coatMoves = coatTails(j, add, M);
  /** what of his habit is drawn blended between how it's cut sat and hanging (his sleeves, once dressed) */
  const morphed: ((up: number) => void)[] = [];
  const cowlFollow = followNeck(j, parts.find((m) => m.name === 'scholar cowl')!);

  // --- the page he turns: the top page of the half on his right (-x), from the spine to its edge and along the whole
  // depth, shaped as the book is (models/book.ts); hidden but while it's turned, the print under it the same page ---
  const shape = book.shape, D = shape.depth, SEG = 28;
  const pageGeo = shapes.plane(1, D, SEG, 1).rotateX(-Math.PI / 2);
  // (its front the right half's print, laid as it is on the right half; its back the left half's, as it is laid on the
  // left: so it lifts off the right page as that page, and lands on the left as the page there, nothing changing as it
  // shows and hides. Its own writing, laid the other way up, changed the page as it lifted and as it landed)
  const backUV = new Float32Array(pageGeo.attributes.uv.count * 2);
  for (let i = 0; i < pageGeo.attributes.position.count; i++) {
    const t = pageGeo.attributes.position.getX(i) + 0.5, v = (D / 2 + pageGeo.attributes.position.getZ(i)) / D;
    pageGeo.attributes.uv.setXY(i, t, v);
    backUV[i * 2] = 1 - t; backUV[i * 2 + 1] = v;
  }
  const backGeo = pageGeo.clone();
  backGeo.setAttribute('uv', new Attribute(backUV, 2));
  // (the back shares the front's positions and normals, which are laid each frame)
  backGeo.setAttribute('position', pageGeo.attributes.position);
  backGeo.setAttribute('normal', pageGeo.attributes.normal);
  // (each column's place across, 0 at the spine to 1 at the edge; its uv as the right print's)
  const across = Float32Array.from({ length: pageGeo.attributes.position.count }, (_, i) => pageGeo.attributes.position.getX(i) + 0.5);
  const depthAt = Float32Array.from({ length: pageGeo.attributes.position.count }, (_, i) => pageGeo.attributes.position.getZ(i));
  const pivot = new Node();
  pivot.position.copy(book.spine);
  j.root.add(pivot);
  const front = (book.prints[0].material as LitMaterial).clone();
  front.side = FrontSide;
  const backMat = (book.prints[1].material as LitMaterial).clone();
  backMat.side = BackSide;
  const page = add(pageGeo, front, pivot, 'page', false);
  const pageBack = add(backGeo, backMat, page, 'page back', false);
  void pageBack;
  page.visible = false;
  const at2 = new Vec2();
  /** the page laid at `k` of its turn (0 lying on his right half, 1 on his left), each point turned round the spine
   *  from its place on the right to its place on the left (`turnedPage`: never through either half) */
  const layPage = (k: number) => {
    const p = pageGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      turnedPage(shape, k, across[i], PAGE_LIFT, at2);
      // (across towards his right, -x)
      p.setXYZ(i, -at2.x, at2.y, depthAt[i]);
    }
    p.needsUpdate = true;
    pageGeo.computeVertexNormals();
  };
  /** the page's outer edge at `k` of its turn, `z` along it (his frame), and the way along the page from it towards the
   *  spine and the way its face looks (up at rest), for the hand that holds it */
  const edgeAt = (k: number, z: number, out: Vec3, inward: Vec3, face: Vec3) => {
    turnedPage(shape, k, 1, PAGE_LIFT, at2);
    out.set(-at2.x, at2.y, z).add(pivot.position);
    const ex = -at2.x, ey = at2.y;
    turnedPage(shape, k, 0.85, PAGE_LIFT, at2);
    inward.set(-at2.x - ex, at2.y - ey, 0).normalize();
    // (the face: the inward way turned a quarter round the spine's axis, up at rest; as the page stands up it faces
    // his left, over the left half it comes down on)
    face.set(-inward.y, inward.x, 0);
    return out;
  };

  // --- his pose, a frame at a time ---
  const eyes = head.eyes;
  let loop = 7, gaze = 0, gazeWant = 0, gazeUntil = -1, nextGlance = 0, clock = 0, holding = 0;
  /** the lines he'd said at the last frame, and how far into his nod to the last he is (s; past `NOD.time`: none) */
  let saidBefore = 0, nodding = Infinity;
  const lookYaw = { v: 0 }, lookPitch = { v: 0 };
  const hero = new Vec3(), headAt = new Vec3(), tmp = new Vec3();
  const tL = new Vec3(), tR = new Vec3(), poleL = new Vec3(), poleR = new Vec3();
  /** how each elbow is drawn off its place at his side now (left, right; his frame) */
  const drawn = [new Vec3(), new Vec3()];
  /** the page's edge he holds, the way along the page from it to the spine, and the way its face looks */
  const edge = new Vec3(), inward = new Vec3(), face = new Vec3();
  /** where each elbow rests on the table (his frame) */
  const restL = new Vec3(), restR = new Vec3();
  const qa = new Quat(), qb = new Quat(), qp = new Quat(), basis = new Mat4();
  const fx = new Vec3(), fy = new Vec3(), fz = new Vec3();
  /** a hand's turn in his frame: its fingers along `fingers`, its palm facing `palm` */
  const handTurn = (fingers: Vec3, palm: Vec3, out: Quat) => {
    fy.copy(fingers).normalize().negate();
    fz.copy(palm).negate().addScaledVector(fy, -palm.clone().negate().dot(fy)).normalize();
    fx.crossVectors(fy, fz);
    return out.setFromRotationMatrix(basis.makeBasis(fx, fy, fz));
  };
  /** a point on his head (mm in its face's frame) in his frame */
  const onHead = (x: number, y: number, z: number, out: Vec3) =>
    j.root.worldToLocal(head.group.localToWorld(toGroup(x, y, z, out)));
  /** a hand set to `turn` (his frame) at the end of its posed arm */
  const setHand = (hand: Node, turn: Quat) => {
    hand.parent!.getWorldQuaternion(qp);
    j.root.getWorldQuaternion(qa);
    hand.quaternion.copy(qp.invert().multiply(qa).multiply(turn));
  };
  const chestLocal = (v: Vec3) => j.chest.worldToLocal(j.root.localToWorld(v));

  const act: ScholarAct = { sit: 1, walk: 0, look: null, handL: null, handR: null, reachL: 0, reachR: 0, grip: 0 };
  /** his habit (its sleeves too, once dressed) as it sits at `sit` 1 and hangs at 0, between them the one morphed
   *  into the other: what's drawn is the seated pieces, the standing ones their shapes alone (followed by his legs) */
  const dressAs = (sit: number) => {
    const up = 1 - smooth(clamp(sit, 0, 1));
    for (const m of morphed) m(up);
  };

  function update(dt: number, heroAt: Vec3 | null, talking: boolean, said = 0): void {
    if (act.sit < 1) {
      if (act.sit > 0) feelCoat(dt);
      standing(dt, heroAt, talking, said);
      follow(dt, scholarPlant.noSeatBlend ? 0 : FOLLOW.up, 0, scholarPlant.noSeatBlend ? Infinity : FOLLOW.most, true);
      plantHands();
      holdAsDrawn(dt);
      coatMoves(act.sit, dt, act.chair ?? null);
      cowlFollow();
      sleevesFall(dt, true);
      satFor = 0;
      return;
    }
    dressAs(1);
    legs();
    j.body.position.set(0, HIPS - P.hipY, 0);
    for (const o of [j.hips, j.spine, j.chest, j.body]) o.rotation.set(0, 0, 0);
    seated(dt, heroAt, talking, said);
    // (followed as he settles into his chair; then as his loop has him, which runs smooth of itself and keeps his
    // fingers on the page he turns: followed, the page went 5 mm into his hand)
    // (and followed while his hands hold anything as he sits, his chair's seat, and let go of it: not, they turned with
    // their aims as fast as those moved)
    satFor = act.sit >= 1 && !act.handL && !act.handR ? satFor + dt : 0;
    // (no faster than a man turns while his hands hold anything sat, as on his feet: unbounded there, his arm's elbow
    // turning over as his hand went from his book to his chair's seat came through as a joint 22 degrees in a frame)
    follow(dt, FOLLOW.up, smooth(clamp(satFor / FOLLOW.settle, 0, 1)), act.handL || act.handR ? FOLLOW.most : Infinity);
    gait.sat(dt);
    coatMoves(act.sit, dt, act.chair ?? null);
    // After the neck settles, each eye converges on the same point in the shot.
    if (act.presenting && act.look) {
      head.group.updateWorldMatrix(true, false);
      for (const eye of eyes) {
        const aim = head.group.worldToLocal(tmp.copy(act.look)).sub(eye.position);
        eye.rotation.set(clamp(-Math.atan2(aim.y, aim.z), -0.32, 0.25),
          clamp(Math.atan2(aim.x, Math.hypot(aim.y, aim.z)), -0.46, 0.46), 0);
      }
    }
    cowlFollow();
    sleevesFall(dt, false);
  }
  let satFor = 0;
  /** his bells (each with its lining and its cuff's cord) on each forearm, and how far each has fallen back: found
   *  as he's first posed dressed (his sleeves are made after his pose is) */
  let bellsOn: { elbow: Node; meshes: Mesh[]; fallen: number }[] | null = null;
  const forearm = new Vec3(), down = new Vec3(), wristWay = new Vec3(), tipped = new Vec3();
  const sleeveInv = new Mat4(), hangs = new Quat();
  /** His wide sleeves fallen back down his forearms as he raises them (toward his elbows, eased): rigid round his
   *  wrists, a bell's rim and its gold cord stood through the open book he held up to read, a tube across its pages,
   *  from play ("fingers go through the book"). */
  function sleevesFall(dt: number, up: boolean): void {
    if (!bellsOn || bellsOn.some((b) => !b.meshes.length)) {
      bellsOn = [j.elbowL, j.elbowR].map((elbow) => ({
        elbow, meshes: parts.filter((m) => m.parent === elbow && /^scholar (bell|lining|trim cuff)( standing)?$/.test(m.name)), fallen: 0,
      }));
    }
    j.root.updateMatrixWorld(true);
    for (const b of bellsOn) {
      // (how far his hand is above his elbow: its forearm's way, up)
      const raised = forearm.set(0, -1, 0).transformDirection(b.elbow.matrixWorld).y;
      // (only while he's up: sat, they lie on his table, and his hand to his beard tipped them down through it)
      const want = up ? SLEEVE_FALL.most * smooth(clamp((raised - SLEEVE_FALL.from) / SLEEVE_FALL.over, 0, 1)) : 0;
      b.fallen = dt > 0 ? damp(b.fallen, want, SLEEVE_FALL.ease, dt) : want;
      // (its wrist's end tipped toward the floor, in the forearm's frame)
      const share = b.fallen / SLEEVE_FALL.most, tip = SLEEVE_FALL.tip * share;
      down.set(0, -1, 0).transformDirection(sleeveInv.copy(b.elbow.matrixWorld).invert());
      down.y = 0;
      if (down.lengthSq() > 1e-6) down.normalize();
      hangs.setFromUnitVectors(wristWay.set(0, -1, 0), tipped.set(0, -Math.cos(tip), 0).addScaledVector(down, Math.sin(tip)));
      for (const m of b.meshes) { m.position.y = b.fallen; m.quaternion.copy(hangs); }
    }
  }

  // --- his pose followed: each joint (his fingers' too) turned a share of the way to where this frame set it ---
  const followed: Node[] = [];
  for (const o of Object.values(j)) if (o instanceof Node && o !== j.root && !followed.includes(o)) followed.push(o);
  for (const hand of [j.handL, j.handR]) hand.traverse((o) => { if (!(o as Mesh).isMesh && !followed.includes(o)) followed.push(o); });
  for (const e of eyes) if (!followed.includes(e)) followed.push(e);
  const was = new Map<Node, Quat>(), bodyWas = new Vec3(), followTo = new Quat();
  /** what the leg IK poses on his feet (`gait`): his body's place, his hips and his legs, drawn as it leaves them (eased
   *  after it, his planted feet were carried off their places) */
  const gaitOwns = new Set<Node>([j.body, j.hips, j.thighL, j.thighR, j.kneeL, j.kneeR, j.ankleL, j.ankleR]);
  let following = false;
  /** the pose this frame set, reached a share of the way from the last frame's (`rate` 1/s), and `then` of the rest
   *  (1: at once; let go of over a while, as stopped at once his hand caught up 24 degrees in a frame): no jump where
   *  one beat of his rounds hands on to the next */
  /** each followed joint's turning (rad/s, about an axis in its parent's frame), and what reads it */
  const spins = new Map<Node, Vec3>(), turnBy = new Quat(), wantSpin = new Vec3(), axis = new Vec3();
  function follow(dt: number, rate: number, then = 0, most = Infinity, onFeet = false): void {
    // (`rate` 0: at once, as a harness's planted jump has it)
    const k = following && dt > 0 && rate > 0 ? 1 - Math.exp(-rate * dt) * (1 - then) : 1;
    const held = following && dt > 0 && rate > 0 && most < Infinity;
    for (const o of followed) {
      let q = was.get(o), spin = spins.get(o);
      if (!q) was.set(o, q = o.quaternion.clone());
      if (!spin) spins.set(o, spin = new Vec3());
      if (onFeet && gaitOwns.has(o)) { q.copy(o.quaternion); spin.set(0, 0, 0); continue; }
      // (a share of the way there)
      followTo.copy(q).slerp(o.quaternion, k);
      if (!held) { q.copy(followTo); spin.set(0, 0, 0); o.quaternion.copy(q); continue; }
      // (no faster than a joint of a man turns, and its turning changed no faster than he can change it: at its
      // fastest, his hand turned one way and the next frame the other, as he laid a book on a stack)
      turnBy.copy(q).invert().multiply(followTo);
      if (turnBy.w < 0) turnBy.set(-turnBy.x, -turnBy.y, -turnBy.z, -turnBy.w);
      const angle = 2 * Math.acos(Math.min(1, turnBy.w)), sin = Math.sqrt(Math.max(0, 1 - turnBy.w * turnBy.w));
      wantSpin.set(turnBy.x, turnBy.y, turnBy.z).multiplyScalar(sin > 1e-6 ? angle / sin / dt : 0);
      if (wantSpin.length() > most) wantSpin.setLength(most);
      const change = wantSpin.sub(spin), most2 = FOLLOW.speeds * dt;
      if (change.length() > most2) change.setLength(most2);
      spin.add(change);
      const by = spin.length() * dt;
      if (by > 1e-9) q.multiply(turnBy.setFromAxisAngle(axis.copy(spin).divideScalar(spin.length()), by));
      o.quaternion.copy(q);
    }
    if (onFeet) bodyWas.copy(j.body.position);
    else j.body.position.copy(bodyWas.lerp(j.body.position, k));
    following = dt > 0;
  }

  /** each hand's joints below the wrist (its fingers' and thumb's), and how far into its hold each hand is drawn (0 to
   *  1 over `HOLD_IN`, from where it's begun or changed: a pinch, a board) */
  const fingersOf = [j.handL, j.handR].map((hand) => {
    const joints: Node[] = [];
    hand.traverse((o) => { if (o !== hand && followed.includes(o)) joints.push(o); });
    return joints;
  });
  const holdIn = [{ kind: '', w: 0 }, { kind: '', w: 0 }];
  /** each held joint as last drawn (its hold's turn a frame is capped from it) */
  const heldWas = new Map<Node, Quat>(), heldSpin = new Map<Node, Vec3>();
  const heldTurn = new Quat();
  /**
   * His fingers and thumb on what they hold solved again on his arms as drawn, after his pose is followed (his arm a few
   * frames behind its pose as the open book rose, fingers laid on the board from the pose went 11 to 16 mm into its
   * cover), drawn into that from where the follow has them over `HOLD_IN` as a hold begins or changes (taken whole, they
   * turned 120 degrees in a frame; turned toward it a few degrees a frame on top of the follow, they still turned 10).
   */
  function holdAsDrawn(dt: number): void {
    const kinds = [act.pinchL ? 'pinch' : act.flatL ? 'flat' : '', act.pinchR ? 'pinch' : act.flatR ? 'flat' : ''];
    const followedNow = fingersOf.map((joints) => joints.map((o) => o.quaternion.clone()));
    if (!holdWhatTheyHold()) { for (const h of holdIn) { h.kind = ''; h.w = 0; } heldWas.clear(); heldSpin.clear(); return; }
    fingersOf.forEach((joints, side) => {
      const h = holdIn[side];
      if (kinds[side] !== h.kind) { h.kind = kinds[side]; h.w = 0; }
      // (its fingers as last held forgotten: kept while his other hand held on, its next hold began from them, 24 degrees
      // in a frame)
      if (!h.kind) { joints.forEach((o, i) => { o.quaternion.copy(followedNow[side][i]); heldWas.delete(o); heldSpin.delete(o); }); return; }
      h.w = Math.min(1, h.w + dt / HOLD_IN);
      const e = smooth(h.w);
      // (and no faster than `HOLD_TURN` a frame from as last drawn: as the open book rose, his hand behind it, the
      // board's place in his hand moved quickly and his thumb, kept off it, turned 11 degrees a frame)
      joints.forEach((o, i) => {
        o.quaternion.copy(followedNow[side][i].slerp(o.quaternion, e));
        const last = heldWas.get(o);
        if (last) {
          o.quaternion.copy(heldTurn.copy(last).rotateTowards(o.quaternion, HOLD_TURN * dt * 60));
          // (its turning as drawn kept for the follow, as the follow's own is: left as the follow had it, the follow
          // took the finger back from its hold at a turning it never had, a cut)
          const spin = spins.get(o);
          if (spin && dt > 0) {
            heldTurn.copy(last).invert().multiply(o.quaternion);
            if (heldTurn.w < 0) heldTurn.set(-heldTurn.x, -heldTurn.y, -heldTurn.z, -heldTurn.w);
            const angle = 2 * Math.acos(Math.min(1, heldTurn.w)), sin = Math.sqrt(Math.max(0, 1 - heldTurn.w * heldTurn.w));
            // (nor its turning changed faster than the follow's: his thumb opening off a book's board turned one way at
            // its fastest and the next frame the other. From its turning as last drawn: the follow has changed its own
            // since)
            spin.copy(heldSpin.get(o) ?? spin);
            const change = wantSpin.set(heldTurn.x, heldTurn.y, heldTurn.z).multiplyScalar(sin > 1e-6 ? angle / sin / dt : 0).sub(spin);
            if (change.length() > FOLLOW.speeds * dt) {
              spin.add(change.setLength(FOLLOW.speeds * dt));
              const by = spin.length() * dt;
              o.quaternion.copy(last);
              if (by > 1e-9) o.quaternion.multiply(heldTurn.setFromAxisAngle(axis.copy(spin).divideScalar(spin.length()), by));
            } else spin.add(change);
          }
        }
        heldWas.set(o, o.quaternion.clone());
        heldSpin.set(o, spins.get(o)!.clone());
        was.get(o)?.copy(o.quaternion);
      });
    });
  }
  /** each hand's fingers and thumb on what it holds (`act.pinchL`/`R`: a shut book's end; `act.flatL`/`R`: a board),
   *  once it's most of the way there; whether either holds anything */
  function holdWhatTheyHold(): boolean {
    let any = false;
    for (const [hand, aimed, reach, held, board] of [
      [handL, act.handL, act.reachL, act.pinchL, act.flatL], [handR, act.handR, act.reachR, act.pinchR, act.flatR],
    ] as const) {
      if (!aimed || reach <= 0.5) continue;
      if (held) pinch(hand, held.board, held.thick, held.end, held.open);
      else if (board) layOn(hand, board);
      else continue;
      any = true;
    }
    return any;
  }

  /** where his look and his glances at the hero are: the hero's place in his frame, and whether he's near */
  let wasClose = false;
  const glanceAt = (dt: number, heroAt: Vec3 | null, talking: boolean): void => {
    let heroNear = false, heroClose = false;
    if (heroAt) {
      j.root.updateWorldMatrix(true, false);
      hero.copy(heroAt);
      j.root.worldToLocal(hero);
      heroNear = Math.hypot(hero.x, hero.z) < GLANCE.near;
      heroClose = Math.hypot(hero.x, hero.z) < GLANCE.close;
      hero.y += 1.55;
    }
    // (a hero come close is glanced up at whenever he was last: his glance from afar rested 13 s, and a hero walking up
    // to him meanwhile wasn't looked at)
    const cameClose = heroClose && !wasClose && clock > gazeUntil;
    wasClose = heroClose;
    const walking = act.walk > GLANCE.walking;
    if (talking) gazeWant = 1;
    else if (walking) { gazeWant = 0; gazeUntil = clock; }
    else if (cameClose) { gazeWant = 1; gazeUntil = clock + GLANCE.hold; nextGlance = clock + GLANCE.hold + GLANCE.rest; }
    else if (heroNear && clock > nextGlance) { gazeWant = GLANCE.small; gazeUntil = clock + GLANCE.hold; nextGlance = clock + GLANCE.hold + GLANCE.rest; }
    else if (clock > gazeUntil) gazeWant = 0;
    if (!heroAt) gazeWant = 0;
    // (and back to his way at once as he sets off: looked back slowly, he walked on still turned to the hero who'd stood
    // in his way)
    gaze = damp(gaze, gazeWant, gazeWant > gaze ? 3.2 : walking ? 14 : 2.2, dt);
  };

  let grip = 0;
  /** his legs: the heroes' walk, as every folk figure's (folkGait.ts) */
  const gait = new FolkGait(j, CALM);
  const handAt = new Vec3(), lookAt = new Vec3(), hang = new Vec3();
  const aimFingers = new Vec3(), aimPalm = new Vec3();
  /**
   * On his feet: getting up from his table or sitting down at it (`act.sit` between), standing, or walking (`act.walk`);
   * an old man's stoop, his head to what he looks at (or up to the hero, as at his table), each hand hanging at his side
   * or gone to its aim, his fingers closing on what he holds.
   */
  function standing(dt: number, heroAt: Vec3 | null, talking: boolean, said: number): void {
    clock += dt;
    // A zero-time dialogue cut places him in a new pose. Carrying the desk
    // gaze through it turns his chest and drags both shoulders into shot.
    const cut = dt === 0 && talking && !!heroAt;
    if (cut) {
      gaze = 1;
      heldWas.clear();
      gait.speed = 0;
      gait.place();
    }
    if (said !== saidBefore && talking) nodding = 0;
    saidBefore = said;
    nodding += dt;
    glanceAt(dt, heroAt, talking);
    const sit = clamp(act.sit, 0, 1);
    dressAs(sit);
    resetPose(j);
    // --- the legs, from sat to straight; the body rising over them, leant forward as a man gets up ---
    for (const [thigh, knee, ankle, sd] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
      thigh.rotation.set(lerp(0, SAT_LEGS.thigh, sit), sd * 0.1 * sit, 0);
      knee.rotation.set(lerp(0.04, SAT_LEGS.knee, sit), 0, 0);
      ankle.rotation.set(lerp(-0.04, SAT_LEGS.ankle, sit), 0, 0);
    }
    j.body.position.y = lerp(0, HIPS - P.hipY, sit);
    // (leant forward most as his weight comes off the seat, his nose over his knees, and upright once up)
    const rising = Math.sin(Math.PI * Math.pow(sit, 0.8));
    j.spine.rotation.x = STOOP.spine + 0.42 * rising;
    j.chest.rotation.x = STOOP.chest + 0.18 * rising;
    j.body.position.z += 0.05 * rising;
    // (bent at his knees and back to what a hand goes to low: a book on a stack on the floor)
    j.root.updateMatrixWorld(true);
    let low = Infinity;
    for (const [aim, reach] of [[act.handL, act.reachL], [act.handR, act.reachR]] as const) {
      // (not to his chair's seat: he's over it already)
      if (!aim || aim.lap !== undefined || reach <= 0) continue;
      low = Math.min(low, lerp(1.2, j.root.worldToLocal(tmp.copy(aim.at)).y, smooth(clamp(reach, 0, 1))));
    }
    const bend = Math.max(smooth(clamp((BEND.from - low) / BEND.over, 0, 1)), act.lean ?? 0) * (1 - sit);
    // (bent over at the waist, as an old man is, his knees bent a little: bent at the waist alone, his hands stopped
    // 30 cm short of a book on a stack; crouched, his knees came out through his robe, which hangs stiff from his hips)
    for (const [thigh, knee, ankle] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]] as const) {
      thigh.rotation.x -= 0.5 * bend;
      knee.rotation.x += 0.95 * bend;
      ankle.rotation.x -= 0.45 * bend;
    }
    j.body.position.y -= 0.17 * bend;
    j.body.position.z -= 0.12 * bend;
    j.spine.rotation.x += 0.95 * bend;
    j.chest.rotation.x += 0.35 * bend;
    j.neck.rotation.x = 0.08;
    // (the walk: the heroes', as every folk figure's, his hips turning with each step and his chest against them, his
    // weight going from foot to foot; his feet planted by the leg IK from as he rises, and stood a hip's width apart
    // when he stands or turns on the spot, stepped round as he turns. On a cycle of his own, his legs swung by its
    // clock and his feet slid under him, #933)
    const asked = sit < 0.05 ? act.walk : 0;
    gait.advance(dt, asked);
    gait.cycle();
    const swing = gait.armSwing();
    gait.standOrWalk(gait.stands(asked));
    const there = smooth(clamp((sit - FEET_TO_SEAT.from) / (FEET_TO_SEAT.to - FEET_TO_SEAT.from), 0, 1));
    const seat = act.seat && there > 0 ? { ...act.seat, there } : null;
    gait.plant(dt, null, 1 - smooth(clamp((sit - LEGS_UP.to) / (LEGS_UP.from - LEGS_UP.to), 0, 1)), seat);
    j.root.updateMatrixWorld(true);
    // --- the head: to what he looks at, or up to the hero ---
    j.neck.getWorldPosition(headAt);
    j.root.worldToLocal(headAt);
    if (act.look) lookAt.copy(act.look); else lookAt.set(0, 1.2, 1.5).applyMatrix4(j.root.matrixWorld);
    j.root.worldToLocal(lookAt);
    lookAt.lerp(hero, gaze);
    tmp.subVectors(lookAt, headAt);
    // (on his feet he looks over his shoulder, his back and chest turning with his neck: a hero come up behind him as
    // he faced a case was 114 degrees round, past a seated man's head's turn)
    const yaw = clamp(Math.atan2(tmp.x, tmp.z), -1.75, 1.75), pitch = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.9, 0.6);
    // (his head quicker to where he looks as he goes: as slow as a man's turn to a book, it trailed his body by 20
    // degrees as he set off from a turn, from play: "looking sideways when walking forwards")
    const headRate = act.walk > 0.1 ? 14 : 5;
    lookYaw.v = cut ? yaw : damp(lookYaw.v, yaw, headRate, dt);
    lookPitch.v = cut ? pitch : damp(lookPitch.v, pitch, headRate, dt);
    const bodyPitch = j.spine.rotation.x + j.chest.rotation.x;
    j.spine.rotation.y += lookYaw.v * 0.1;
    j.chest.rotation.y += lookYaw.v * 0.2;
    j.neck.rotation.y = lookYaw.v * 0.25;
    j.neck.rotation.x = -(lookPitch.v + bodyPitch) * 0.4;
    const nod = nodding < NOD.time ? NOD.pitch * Math.sin(Math.PI * nodding / NOD.time) * gaze : 0;
    j.head.rotation.set(-(lookPitch.v + bodyPitch) * 0.6 + nod, lookYaw.v * 0.45, 0);
    for (const e of eyes) e.rotation.set(-lookPitch.v * 0.15 + 0.05, lookYaw.v * 0.1, 0);
    j.root.updateMatrixWorld(true);
    const fromSeat = scholarPlant.noSeatBlend ? 0 : smooth(clamp((sit - SEAT_BLEND) / (1 - SEAT_BLEND), 0, 1));
    // --- the arms: each hand hanging at his side (swinging a little as he walks), or gone to its aim ---
    for (const [shoulder, elbow, hand, aim, reach, sd, pole] of [
      [j.shoulderL, j.elbowL, j.handL, aimOf(act.handL, 1), act.reachL, 1, poleL],
      [j.shoulderR, j.elbowR, j.handR, aimOf(act.handR, -1), act.reachR, -1, poleR],
    ] as const) {
      shoulder.getWorldPosition(hang);
      j.root.worldToLocal(hang);
      hang.add(tmp.set(sd * 0.04, -0.6, 0.06 - sd * swing * WALK.arm));
      handAt.copy(hang);
      // (getting up and sitting down: his hands on his thighs, pushing off them)
      const push = onThighs(sit);
      if (push > 0) handAt.lerp(onThigh(sd, sit), push);
      const k = aim ? smooth(clamp(reach, 0, 1)) : 0;
      if (aim) {
        handAt.lerp(j.root.worldToLocal(tmp.copy(aim.at)), k);
        // (out to his side and ahead in an arc on its way: straight between his side and his chest it passed by his
        // shoulder, where his arm's bend turned over, his elbow 13 degrees in a frame)
        handAt.add(tmp.set(sd * (0.1 + ON_THIGHS.round * rising), 0, 0.08)
          .multiplyScalar(Math.sin(Math.PI * k) * (1 - (aim.lap ?? 0))));
      }
      // (his elbows down at his sides, a little out: out at 0.7 they stood out as wings)
      pole.set(sd * 0.25, -1, -0.35);
      if (aim) tmp.copy(aim.fingers).applyQuaternion(qp.copy(j.root.getWorldQuaternion(qb)).invert());
      drawElbow(pole, drawn[sd > 0 ? 0 : 1], aim && tmp, k, sd, cut ? 1 : elbowEase(dt));
      reachArm(shoulder, elbow, P.upperL, P.foreL, chestLocal(handAt.clone()), pole, 1, 0.08);
      j.root.updateMatrixWorld(true);
      // (hanging: fingers down, the palm in to the thigh; at its aim, as the aim has it, in his frame)
      handTurn(V(0, -1, 0.15), V(-sd, 0, 0), qa);
      if (push > 0) qa.slerp(handTurn(thighFingers.clone(), thighPalm.clone(), qp), push);
      if (aim) {
        // (its own vectors: `handTurn` works in fx, fy and fz, and given two of them it wrote over the palm as it read
        // it, a sheared turn that pulled his fingers out into strands)
        const inv = new Quat().copy(j.root.getWorldQuaternion(qb)).invert();
        handTurn(aimFingers.copy(aim.fingers).applyQuaternion(inv), aimPalm.copy(aim.palm).applyQuaternion(inv), qb);
        // (by way of a hand held out, palm down and fingers ahead: from hanging at his side straight to a grip on a shelf
        // is near a half turn, and the shortest way round it changed from frame to frame, 30 degrees at once)
        handTurn(V(0, -0.35, 1), V(-sd * 0.6, -1, 0), qp);
        if (aim.lap) qa.slerp(qb, k);
        else if (k < 0.5) qa.slerp(qp, k * 2);
        else qa.copy(qp).slerp(qb, k * 2 - 1);
      }
      setHand(hand, qa.clone());
    }
    grip = cut ? act.grip : damp(grip, act.grip, 8, dt);
    poseHand(handL, lerp(0.25, 0.75, grip * smooth(clamp(act.reachL, 0, 1))), 0.15, 0, clock, 0);
    poseHand(handR, lerp(0.25, 0.75, grip * smooth(clamp(act.reachR, 0, 1))), 0.15, 0, clock, 0);
    holdWhatTheyHold();
    page.visible = false;
    // (as he begins to get up, and as he settles, his sat pose the one this rises from and sinks to: his arms on the
    // table, his loop's pose, given way over the first third of the rise. From play, "like he teleports a bit into
    // these different poses": his arms went from the table to his knees in a frame)
    if (fromSeat > 0) {
      for (const o of followed) (standPose.get(o) ?? standPose.set(o, new Quat()).get(o)!).copy(o.quaternion);
      const stoodBody = j.body.position.clone();
      // (his hands at its aims whole: on their way there from his book, they went through the table's edge)
      const reached = [act.reachL, act.reachR];
      if (act.handL) act.reachL = 1;
      if (act.handR) act.reachR = 1;
      seatedPose(heroAt, talking, said);
      [act.reachL, act.reachR] = reached;
      for (const o of followed) o.quaternion.slerp(standPose.get(o)!, 1 - fromSeat);
      j.body.position.lerp(stoodBody, 1 - fromSeat);
      gait.stand();
      page.visible = false;
    }
  }
  /** Each hand put on his chair's seat or his thigh again once his pose is followed, its elbow left where that has it:
   *  his arms a moment behind his body, a palm hung up to 6 cm over his thigh as he rose and sank 3 into it as he
   *  sat. */
  const plantHands = (): void => {
    j.root.updateMatrixWorld(true);
    const turn = new Quat();
    for (const [shoulder, elbow, hand, held, sd] of [
      [j.shoulderL, j.elbowL, j.handL, act.handL, 1], [j.shoulderR, j.elbowR, j.handR, act.handR, -1],
    ] as const) {
      const bears = held ? (held.lap === undefined ? 0 : 1) : onThighs(act.sit);
      if (bears <= 0) continue;
      const aim = held ? aimOf(held, sd)! : null;
      const at = aim ? aim.at : j.root.localToWorld(onThigh(sd, act.sit));
      if (aim) sitTurn(aim, turn); else handTurn(thighFingers.clone(), thighPalm.clone(), turn);
      const pole = j.chest.worldToLocal(elbow.getWorldPosition(new Vec3())).sub(shoulder.position);
      const joints = [shoulder, elbow, hand], followedTo = joints.map((o) => o.quaternion.clone());
      reachArm(shoulder, elbow, P.upperL, P.foreL, j.chest.worldToLocal(at), pole, 1, 0.08);
      j.root.updateMatrixWorld(true);
      setHand(hand, turn);
      joints.forEach((o, i) => o.quaternion.copy(followedTo[i].slerp(o.quaternion, bears)));
    }
  };
  /** how much of his hands' hold on his thighs they have, `sit` down, with no aim of their own */
  const onThighs = (sit: number): number => {
    const { until, gone } = ON_THIGHS;
    return smooth(clamp((sit - gone) / (until - gone), 0, 1));
  };
  /** the way his fingers lie on his thigh, and his palm (his root's frame), as `onThigh` last had them */
  const thighFingers = new Vec3(), thighPalm = new Vec3();
  /** his thigh on side `sd` (his root's frame): its hip, the way `down` it to his knee and how `long` it is, the way
   *  `out` of its top, and where a hand's palm lies on it `sit` down (`at`, m down it) */
  const thighLine = (sd: number, sit: number) => {
    const [thigh, knee] = sd > 0 ? [j.thighL, j.kneeL] : [j.thighR, j.kneeR];
    const hip = j.root.worldToLocal(thigh.getWorldPosition(new Vec3()));
    const down = j.root.worldToLocal(knee.getWorldPosition(new Vec3())).sub(hip), long = down.length();
    down.multiplyScalar(1 / long);
    const out = V(1, 0, 0).cross(down).normalize().multiplyScalar(-1);
    const low = smooth(clamp((sit - ON_THIGHS.gone) / 0.6, 0, 1));
    return { hip, down, out, at: long * lerp(ON_THIGHS.high, ON_THIGHS.low, low) };
  };
  /** where the wrist of the hand on side `sd` is with its palm on his thigh, `sit` down (his root's frame) */
  const onThigh = (sd: number, sit: number): Vec3 => {
    j.root.updateMatrixWorld(true);
    const { hip, down, out, at } = thighLine(sd, sit), side = V(sd, 0, 0);
    // (laid on the cloth as it slopes there: along the bone, his palm stood off a lap that falls away to the knee)
    const [heel, tips] = clothUnder[sd], slope = (tips - heel) / (2 * ON_THIGHS.long);
    thighFingers.copy(down).addScaledVector(side, -ON_THIGHS.in).normalize().addScaledVector(out, slope).normalize();
    thighPalm.copy(out).multiplyScalar(-1).addScaledVector(down, slope).normalize();
    return hip.addScaledVector(down, at).addScaledVector(out, (heel + tips) / 2 + ON_THIGHS.over)
      .addScaledVector(side, ON_THIGHS.out).addScaledVector(thighFingers, -ON_THIGHS.palm);
  };
  /** how far off each thigh's bone his coat lies under its hand's heel and its fingers (m, by its side) */
  const clothUnder: Record<number, number[]> = {
    1: [ON_THIGHS.off, ON_THIGHS.off], [-1]: [ON_THIGHS.off, ON_THIGHS.off],
  };
  const coatMesh = parts.find((m) => m.name === 'scholar skirt')!;
  /** Where his coat lies under each hand on his thighs, read as he and it were last drawn, and eased. */
  const feelCoat = (dt: number): void => {
    const toHips = new Mat4().copy(j.hips.matrixWorld).invert().multiply(j.root.matrixWorld);
    const points = coatMesh.geometry.attributes.position.array as Float32Array;
    for (const sd of [1, -1]) {
      const { hip, down, out, at } = thighLine(sd, act.sit);
      const from = hip.addScaledVector(V(sd, 0, 0), ON_THIGHS.out).applyMatrix4(toHips);
      const along = down.clone().transformDirection(toHips), off = out.clone().transformDirection(toHips);
      const across = new Vec3().crossVectors(along, off), farthest = [0, 0];
      for (let i = 0; i < points.length; i += 3) {
        tmp.set(points[i], points[i + 1], points[i + 2]).sub(from);
        const past = tmp.dot(along) - at, end = past < 0 ? 0 : 1;
        if (Math.abs(Math.abs(past) - ON_THIGHS.long) > ON_THIGHS.near) continue;
        if (Math.abs(tmp.dot(across)) > ON_THIGHS.wide) continue;
        farthest[end] = Math.max(farthest[end], tmp.dot(off));
      }
      clothUnder[sd] = farthest.map((far, end) => damp(clothUnder[sd][end], far || ON_THIGHS.off, ON_THIGHS.eases, dt));
    }
  };
  /** `aim` of the hand on side `sd` as it is now: on his thigh its `lap`'s share, out round his lap on its way */
  const aimOf = (aim: HandAim | null, sd: number): HandAim | null => {
    if (!aim?.lap) return aim;
    const lap = smooth(aim.lap), at = j.root.localToWorld(onThigh(sd, act.sit));
    const inWorld = (way: Vec3): Vec3 => way.clone().transformDirection(j.root.matrixWorld);
    const round = inWorld(V(sd, 0.6, 0)).multiplyScalar(ON_THIGHS.round * Math.sin(Math.PI * lap));
    return {
      at: aim.at.clone().lerp(at, lap).add(round), lap,
      palm: aim.palm.clone().lerp(inWorld(thighPalm), lap).normalize(),
      fingers: aim.fingers.clone().lerp(inWorld(thighFingers), lap).normalize(),
    };
  };
  /** each joint's turn as `standing` posed it, while it's blended with his sat pose */
  const standPose = new Map<Node, Quat>();
  /** his pose sat at his table at his loop's point now (its clock not moved on) */
  const seatedPose = (heroAt: Vec3 | null, talking: boolean, said: number): void => {
    legs();
    j.body.position.set(0, HIPS - P.hipY, 0);
    for (const o of [j.hips, j.spine, j.chest, j.body]) o.rotation.set(0, 0, 0);
    seated(0, heroAt, talking, said);
  };

  function seated(dt: number, heroAt: Vec3 | null, talking: boolean, said = 0): void {
    clock += dt;
    // (a line said, a nod: only as he's looking up, never mid-glance away)
    if (said !== saidBefore && talking) nodding = 0;
    saidBefore = said;
    nodding += dt;
    // (talked to, his reading all but stops: it picks up where it was as he goes back to it)
    loop = (loop + dt * (1 - 0.9 * gaze)) % SCHOLAR_LOOP;
    const t = act.atChess ? 0 : loop;
    // --- whether he's looking up at the hero: a glance as one comes near, held while he's talked to ---
    glanceAt(dt, heroAt, talking);

    // --- the beats of the loop ---
    const turnA = span(t, ...BEATS.turnA, 0.6), turnB = span(t, ...BEATS.turnB, 0.6);
    const turning = Math.max(turnA, turnB);
    const turnK = turnA > 0 ? along(t, ...BEATS.turnA) : along(t, ...BEATS.turnB);
    const muse = span(t, ...BEATS.muse, 1.2), beard = span(t, ...BEATS.beard, 1.4), specs = span(t, ...BEATS.specs, 1.5);
    const lean = span(t, ...BEATS.lean, 1.6);
    const breath = Math.sin((loop / SCHOLAR_LOOP) * Math.PI * 2 * 16);
    // the spread he's reading: from the last turn's middle to the next's, its left page then its right
    const midA = (BEATS.turnA[0] + BEATS.turnA[1]) / 2, midB = (BEATS.turnB[0] + BEATS.turnB[1]) / 2;
    const spread = t >= midA && t < midB ? (t - midA) / (midB - midA) : ((t - midB + SCHOLAR_LOOP) % SCHOLAR_LOOP) / (SCHOLAR_LOOP - midB + midA);
    const toRight = smooth(clamp((spread - 0.47) / 0.06, 0, 1));
    const downA = Math.min(1, spread * 2.1), downB = Math.max(0, (spread - 0.5) * 2.1);
    // (while a page turns he follows it, not his place on the page: the spread he reads changes at the turn's middle,
    // which those two would jump with; his head turned a 6.4 degree step in a frame there)
    const down = lerp(lerp(downA, downB, toRight), 0.3, turning);
    // along a line: slowly across, back quickly at its end
    const u = (t / LINE) % 1, across = u < 0.84 ? lerp(-1, 1, smooth(u / 0.84) * 0.3 + (u / 0.84) * 0.7) : lerp(1, -1, smooth((u - 0.84) / 0.16));
    const reading = (1 - turning * 0.7) * (1 - muse) * (1 - specs * 0.6) * (1 - gaze);
    // (page side: his left page is +x, his left)
    const pageYaw = lerp(lerp(0.1, -0.1, toRight), -0.04, turning);

    // --- body, neck, head ---
    for (const o of [j.hips, j.spine, j.chest, j.neck, j.head]) o.rotation.set(0, 0, 0);
    // Carry the shoulders forward with the offer, leaving a bend in both elbows.
    const offer = act.presenting ? act.lean ?? 0 : 0;
    // At the board the reach adds its own bend. Start upright instead of
    // adding it to the posture he holds over a page at his reading desk.
    j.spine.rotation.x = (act.atChess ? STOOP.spine : 0.22 + lean * 0.1 + 0.15 * offer) + breath * 0.006;
    j.chest.rotation.x = (act.atChess ? STOOP.chest : 0.16 + lean * 0.05) - breath * 0.012;
    // (a turn of the shoulders to the page he reads, and as he reaches across to turn one)
    j.chest.rotation.y = pageYaw * 0.15 * (1 - gaze) - turning * 0.06;
    let neckX = 0.1 - lean * 0.04, headX = 0.2 + down * 0.1 - muse * 0.32 - specs * 0.08, headY = (pageYaw * 0.6 + across * 0.05) * reading;
    headY += muse * 0.12;
    headX -= turning * 0.05;
    // the look up at the hero: where he is from the head, shared between chest, neck and head
    if (gaze > 0.001) {
      j.root.updateMatrixWorld(true);
      j.neck.getWorldPosition(headAt);
      j.root.worldToLocal(headAt);
      tmp.subVectors(hero, headAt);
      const yaw = clamp(Math.atan2(tmp.x, tmp.z), -1.3, 1.3), pitch = clamp(Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.5, 0.6);
      lookYaw.v = damp(lookYaw.v, yaw, 6, dt);
      lookPitch.v = damp(lookPitch.v, pitch, 6, dt);
      // (the body's lean takes its share of the pitch: a sat man looks up mostly with his neck)
      const bodyPitch = j.spine.rotation.x + j.chest.rotation.x;
      j.chest.rotation.y = lerp(j.chest.rotation.y, lookYaw.v * 0.2, gaze);
      neckX = lerp(neckX, -(lookPitch.v + bodyPitch) * 0.45, gaze);
      headX = lerp(headX, -(lookPitch.v + bodyPitch) * 0.55, gaze);
      headY = lerp(headY, lookYaw.v * 0.65, gaze);
      j.neck.rotation.y = lookYaw.v * 0.18 * gaze;
    }
    // (the nod: down and back up again, once, as a man nods to his own point)
    const nod = nodding < NOD.time ? NOD.pitch * Math.sin(Math.PI * nodding / NOD.time) * gaze * (act.presenting ? 0.42 : 1) : 0;
    j.neck.rotation.x = neckX + nod * NOD.neck;
    j.head.rotation.set(headX + nod * (1 - NOD.neck), headY, -headY * 0.08 + muse * 0.04);
    // the eyes: along the line and down the page; up to the hero
    const eyeY = (across * 0.2 + pageYaw * 0.5) * reading + muse * 0.18 * (1 - gaze);
    const eyeX = (0.3 + down * 0.08) * (1 - gaze) * (1 - muse * 0.8) + 0.04 * gaze;
    for (const e of eyes) e.rotation.set(eyeX, eyeY, 0);
    j.root.updateMatrixWorld(true);

    // --- the arms: each hand at rest on the table, and where a beat takes it ---
    // (leant on the table as a reader leans: each elbow resting on it a hand in from its edge, the forearm laid along it
    // to the book, the left's hand on its left page's margin holding it open, the right's on the right's. Held off it,
    // the elbows hung below its top short of its edge, and the forearms rose through its edge to the hands)
    const { top, z0 } = book.table;
    // (each wrist on its page's near half, its fingers lying on the page and short of its far edge: with the wrist
    // half way up the page, the fingers hung 7 cm past the book's edge, down onto the table, and looked sunk in it)
    tL.set(book.spine.x + 0.16, book.printTop + 0.035, book.spine.z - D * 0.4);
    tR.set(book.spine.x - 0.18, book.printTop + 0.035, book.spine.z - D * 0.38);
    // (leaning in, his hands slide a little further on, so his arms keep their reach and his elbows their rest)
    tL.z += lean * 0.06; tR.z += lean * 0.06;
    restL.set(0.33, top + 0.085, z0 + 0.05);
    restR.set(-0.33, top + 0.085, z0 + 0.05);
    // (a breath lifts them a hair, as it does the shoulders)
    tL.y += breath * 0.002; tR.y += breath * 0.002;
    // the left: to stroke his beard, or push his spectacles up
    const stroke = 0.5 - 0.5 * Math.cos(along(t, BEATS.beard[0] + 1.2, BEATS.beard[1] - 1.2) * Math.PI * 4);
    const chin = onHead(4, lerp(-8, -52, stroke), lerp(106, 112, stroke), new Vec3());
    chin.x += 0.03; chin.z += 0.02; chin.y -= 0.05;
    // (going up and coming down it arcs clear of the page, and turns back flat before it lands: brought straight
    // down still turned to the face, its fingertips dug 3 cm into the book)
    const lift = 0.06 * Math.sin(Math.PI * Math.max(beard, specs));
    tL.lerp(chin, beard);
    const nudge = Math.sin(along(t, BEATS.specs[0] + 0.9, BEATS.specs[1] - 0.9) * Math.PI);
    const bridge = onHead(10, 96 + nudge * 8, 150, new Vec3());
    bridge.y -= 0.12; bridge.x += 0.02; bridge.z += 0.03;
    tL.lerp(bridge, specs);
    tL.y += lift;
    // (slid off his left page onto the table beside the book as the turned page comes over, and back onto the new page
    // once it lies there, hidden: the falling page sweeps all the space over the left page round the spine, and lifting
    // his fingers left the rest of his hand in its way, the page through it, from play)
    const turnAt = turnA > 0 ? along(t, ...BEATS.turnA) : along(t, ...BEATS.turnB), clear = span(turnAt, 0.38, 1, 0.18);
    // (nearer him on the table than on the page, his elbow bent and kept up on the table: reached straight out to the
    // side, his arm straightened and his elbow dropped below the table's top, its bell through it)
    tL.x += clear * (book.spine.x + shape.half + 0.11 - tL.x); tL.y += 0.05 * Math.sin(Math.PI * clear); tL.z -= clear * 0.08;
    restL.x += clear * 0.06;
    // (on the table a hair higher than on the page, as its sleeve's cuff and his thumb hang lower there)
    tL.y -= clear * (book.printTop - book.table.top - 0.012);
    // the right: to the page's outer edge, near its corner nearest him, lifting it by the edge and carrying it up past
    // upright, then letting it fall over and going back to rest (he took it from thin air, by the spine, from play:
    // "there is nothing on the edges")
    // (the page lifts once his hand has it: it lifted before he was there, and his fingers came down on its print)
    const pageK = smooth(clamp((turnK - 0.3) / 0.5, 0, 1));
    // (let go of eased out: let go of at once, his hand turned 6.8 degrees in a frame back to the table)
    // (lifted by his hand a third of the way, then let go of to fall over by itself, as a page is turned: held up past
    // upright, his hand turned round 180 degrees letting it go, 7.8 degrees a frame)
    // (and kept beyond its edge, where he let it go, till it's over upright, then back to his page: going back at once, his
    // hand went in under the page still lifted over his right page, through it)
    // (there and back over a quarter of the turn and a little: over 0.24 of it, his hand turned 5.2 degrees in a frame
    // on its way back)
    const reach = smooth(span(turnK, 0.02, 0.84, 0.26)) * turning;
    // (in his hand till he lets it go)
    holding = pageK <= LET_GO ? reach : 0;
    // (his hand follows the edge only as far as he lifts it, then goes back from there: following it as it fell over, his
    // hand turned with it 6.8 degrees a frame as it let go)
    edgeAt(Math.min(pageK, LET_GO), -D * 0.3, edge, inward, face);
    // (the wrist out past the edge by a hand's length, so only his fingertips are on the page, pinching its edge, and
    // his hand is beyond it: the falling page sweeps only within its width of the spine. With the hand over the page,
    // its fingers on the face that leads as it falls, the page ran into them as he let go, from play)
    // (on top of the edge as he takes it, under it by the time he lets go: the page falls away from his fingers, not
    // into them)
    const under = clamp(Math.min(pageK, LET_GO) / LET_GO, 0, 1);
    tmp.copy(edge).addScaledVector(inward, -0.17).addScaledVector(face, lerp(0.02, -0.022, smooth(under)));
    tR.lerp(tmp, reach);
    // (and over the book in an arc, there and back: brought straight back down, his fingers dug 3 cm into the page)
    tR.y += 0.05 * Math.sin(Math.PI * reach) * (pageK > 0 ? 1 : 0.4);
    // (a hand on what his rounds have it hold as he sits, its reach of the way from his reading: his chair's seat as he
    // pushes it back from the table and draws it in)
    const holdL = aimOf(act.handL, 1), holdR = aimOf(act.handR, -1);
    const sitHoldL = holdL ? smooth(clamp(act.reachL, 0, 1)) : 0;
    const sitHoldR = holdR ? smooth(clamp(act.reachR, 0, 1)) : 0;
    // (back toward him over the table at its height first, lifted a little off the book, and down only once past its
    // edge; the other way, up first and then over the table: straight from the book to the seat, his forearms and
    // sleeves went down through the table's top, and lerped and lifted together, his hand came down short of its edge,
    // his fingers into it)
    if (sitHoldL > 0) sitWay(tL, j.root.worldToLocal(tmp.copy(holdL!.at)), sitHoldL);
    if (sitHoldR > 0) sitWay(tR, j.root.worldToLocal(tmp.copy(holdR!.at)), sitHoldR);
    // (each elbow bent towards its rest on the table; out and down as a hand goes to the face, the right's out as it
    // reaches across)
    poleL.copy(chestLocal(restL.clone())).sub(j.shoulderL.position);
    poleR.copy(chestLocal(restR.clone())).sub(j.shoulderR.position);
    const gesture = Math.max(beard, specs);
    // (his elbow kept on the table as his hand goes to his beard or his spectacles, as a man leaning on a table does: drawn
    // out and down, it went through the table)
    poleL.normalize().lerp(tmp.set(1.2, -0.6, 0.5).normalize(), gesture * 0.4);
    poleR.normalize().lerp(tmp.set(-1.3, -0.4, 0.3).normalize(), reach * 0.5);
    // (out and back, as a hand down at the seat's side has it)
    const drop = act.presenting ? -1.6 : -0.2;
    poleL.lerp(tmp.set(1, drop, -0.8).normalize(), sitHoldL);
    poleR.lerp(tmp.set(-1, drop, -0.8).normalize(), sitHoldR);
    reachArm(j.shoulderL, j.elbowL, P.upperL, P.foreL, chestLocal(tL.clone()), poleL, 1, 0.08);
    reachArm(j.shoulderR, j.elbowR, P.upperL, P.foreL, chestLocal(tR.clone()), poleR, 1, 0.08);
    j.root.updateMatrixWorld(true);
    // the hands' turns: flat on the table, fingers ahead and in; cupping the beard; a finger to the bridge; on the page
    // (its fingers lifted off the page, the wrist kept on it, as the turned page comes down)
    handTurn(V(-0.35, 0.06, 1), V(0, -1, -0.06), qa);
    handTurn(V(-0.5, 0.75, -0.2), V(0.1, 0, -1), qb); qa.slerp(qb, smooth(beard));
    handTurn(V(-0.2, 0.9, -0.3), V(0.1, 0.2, -1), qb); qa.slerp(qb, smooth(specs));
    if (sitHoldL > 0) { sitTurn(holdL!, qb); qa.slerp(qb, sitHoldL); }
    setHand(j.handL, qa.clone());
    handTurn(V(0.45, 0.06, 1), V(0, -1, -0.06), qa);
    // (holding the page: the fingers along it towards the spine, the palm on its face)
    // (the palm half way between the page's face and down: he pinches it from above, and his hand turns half as fast as it
    // lifts)
    handTurn(tmp.copy(inward).addScaledVector(face, 0.12).add(V(0, 0, 0.2)), face.clone().negate().add(V(0, -1, 0)), qb); qa.slerp(qb, reach);
    if (sitHoldR > 0) { sitTurn(holdR!, qb); qa.slerp(qb, sitHoldR); }
    setHand(j.handR, qa.clone());
    // (resting, his fingers lie nearly flat on the page: curled as a hand is at rest in the air, their tips dug in)
    // The ledger's wheel turns in his seated left hand. The other palm supports the lid.
    poseHand(handL, act.presenting ? act.grip : lerp(lerp(0.14, 1.0, beard), 0.6, specs), 0.15, specs, clock, 0);
    poseHand(handR, lerp(0.12 + 0.04 * Math.sin(clock * 0.7), 0.25, reach), 0.15, 0, clock, 0);

    // --- the page ---
    // (shown from the moment it moves to when it lies flat on the left page again: hidden a hair short of that, its
    // edge was still 7 mm over the left page and dropped there at once)
    page.visible = turning > 0.5 && pageK > 0 && pageK < 1;
    if (page.visible) layPage(pageK);
    calm = turning === 0 && beard === 0 && specs === 0 && muse < 0.02 && lean < 0.02 && holding === 0;
  }
  /** a sat hand's way `h` of the way from where it reads (`at`, moved) to `to` (his root's frame): across first, its
   *  height after (`SIT_WAY`), lifted a little off what it leaves */
  const sitWay = (at: Vec3, to: Vec3, h: number) => {
    const across = smooth(clamp(h / SIT_WAY.across, 0, 1)), down = smooth(clamp((h - SIT_WAY.down) / (1 - SIT_WAY.down), 0, 1));
    at.set(lerp(at.x, to.x, across), lerp(at.y, to.y, down) + SIT_WAY.lift * Math.sin(Math.PI * h), lerp(at.z, to.z, across));
  };
  /** a hand's turn for its aim (world) as he sits: its fingers' and palm's ways in his root's frame */
  const sitTurn = (aim: HandAim, out: Quat) => {
    const toRoot = j.root.matrixWorld.clone().invert();
    handTurn(aim.fingers.clone().transformDirection(toRoot), aim.palm.clone().transformDirection(toRoot), out);
  };
  /** whether his loop is between its beats now (a page not being turned, his hand not at his face): he gets up, or
   *  does anything else, only then */
  let calm = true;

  // (the sleeves' bells shaped as his forearms lie at rest, on the table: down from each, in its own frame)
  loop = 5;
  update(0, null, false);
  yield;
  const downFrom = (elbow: Node) => {
    const d = V(0, -1, 0).applyQuaternion(elbow.getWorldQuaternion(new Quat()).invert());
    d.y = 0;
    return d.lengthSq() > 1e-4 ? d.normalize() : V(0, 0, -1);
  };
  let dressed = parts.length;
  dressBells(j, add, M, { L: downFrom(j.shoulderL), R: downFrom(j.shoulderR) }, { L: downFrom(j.elbowL), R: downFrom(j.elbowR) });
  // (the sleeves as they lie on the table, shown while he's sat; his undershirt's sleeves, free of the pose, always)
  const satSleeves = parts.slice(dressed).filter((m) => m.name !== 'scholar undersleeve');
  // (and as they hang from his arms at his sides, shown while he's up: named apart, as `lab scholar` reads his sat
  // sleeves against his table)
  act.sit = 0;
  standing(0, null, false, 0);
  dressed = parts.length;
  dressBells(j, add, M, { L: downFrom(j.shoulderL), R: downFrom(j.shoulderR) }, { L: downFrom(j.elbowL), R: downFrom(j.elbowR) }, false);
  const upSleeves: Mesh[] = [];
  for (const m of parts.slice(dressed)) {
    if (m.name === 'scholar undersleeve') {
      m.removeFromParent();
      m.geometry.dispose();
      parts.splice(parts.indexOf(m), 1);
      continue;
    }
    m.name += ' standing';
    upSleeves.push(m);
  }
  // (each sat sleeve's piece morphed into its hanging one: made by the same rings, in the same order)
  morphed.push(...satSleeves.map((m, i) => morphInto(m, upSleeves[i])));
  act.sit = 1;
  gait.place();
  dressAs(1);
  yield;
  loop = 7;
  update(0, null, false);

  return {
    root: j.root,
    gait,
    head,
    beginSpeech: () => beginSpeech(head),
    say,
    act,
    table: book.table,
    book,
    page,
    hands: [handL, handR],
    get holding() { return holding; },
    get calm() { return calm; },
    update,
    get loopAt() { return loop; },
    set loopAt(v: number) { loop = ((v % SCHOLAR_LOOP) + SCHOLAR_LOOP) % SCHOLAR_LOOP; },
    parts,
  };
}

interface BodyMats {
  habit: Material; cuff: Material; cowl: Material; lining: Material;
  shoe: Material; coat: Material; trim: Material; brass: Material; linen: Material;
  stock: Material; lapel: Material; garnet: Material; pages: Material;
}
type Add = (g: Geometry, m: Material, on: Node, name: string, cast?: boolean) => Mesh;

/** A strip's surface (`rowsSurface`'s winding) with uvs of its own: across each row 0 to repeats, down the rows `v0` to `v1`
 *  (a share of one texture several strips take their parts of). */
function strip(rows: Vec3[][], v0: number, v1: number, repeats = 1): Geometry {
  const g = rowsSurface(rows), uv = g.attributes.uv, n = rows[0].length;
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < n; i++) uv.setXY(j * n + i, repeats * i / (n - 1), lerp(v0, v1, j / (rows.length - 1)));
  return g;
}

/** his cowl (his chest's frame): its rows up it and points round, how much lower its front falls, how far its top is set
 *  back with his neck, and from where up it follows his neck (a share of the way up it) */
const COWL = { rows: 14, round: 36, dip: 0.018, back: -0.012, follows: 0.3 };
/** the hood's bag down his back: where up the cowl its top is (below where the cowl follows his neck: it stays on its
 *  foot), how far down his chest its point comes (m), how far round his back it reaches at its top and at its point
 *  (rad either side), how far it swells out at its fullest, how far off what it lies on its edges are (m), its rows and
 *  columns */
export const HOOD = { from: 0.2, to: 0.02, wide: 1.25, point: 0.12, deep: 0.05, off: 0.004, rows: 14, round: 16 };
/** His chest's surface at height `y` (its rows: y, across, deep, folds), as a back the hood lies on: across and deep,
 *  blended into the cowl's foot (`foot`: across, deep, height) above the chest's shoulders. */
function backAt(rows: readonly [number, number, number, number][], y: number, foot: [number, number, number]): [number, number] {
  let k = 0;
  while (k < rows.length - 2 && rows[k + 1][0] < y) k++;
  const [y0, w0, d0] = rows[k], [y1, w1, d1] = rows[k + 1], u = clamp((y - y0) / (y1 - y0), 0, 1);
  // (the chest's back pushed out by the cowl's foot over it, where the cowl sits on his shoulders)
  const up = smooth(clamp((y - (foot[2] - 0.05)) / 0.05, 0, 1));
  return [lerp(lerp(w0, w1, u), foot[0], up), lerp(lerp(d0, d1, u), foot[1], up)];
}
/** The cowl at `t` of the way up it: across, deep, its height (his chest's frame). On his shoulders a hair inside the
 *  habit's own (its edge hidden in it), up and out in a rolled fold, and in over the fold to close round his neck 1.2 cm
 *  off it (his neck 6.6 cm round at its foot, 5.4 at its top, its joint 25 cm up his chest). */
/** A point of the cowl `t` of the way up it, `a` round it (0 its front): lower in front, where it falls open over the
 *  chest; set back as his neck is; a fold's ripple round it. */
function cowlPoint(t: number, a: number): Vec3 {
  const [w, d, y] = cowlAt(t), [x, z] = oval(a, w, d, lerp(2.4, 2, t));
  const front = Math.max(0, Math.cos(a)) ** 2, ripple = 1 + 0.03 * Math.sin(a * 6 + 0.8) * Math.sin(Math.PI * t);
  // The collar rolls at the sides and back, but lies flat under the shirt front.
  const inset = 0.036 * front * smooth(clamp((0.68 - t) / 0.24, 0, 1)) * smooth(clamp(t / 0.38, 0, 1));
  return V(x * ripple, y - COWL.dip * front * smooth(t), z * ripple - inset + lerp(0, COWL.back, smooth(t)));
}

function cowlAt(t: number): [number, number, number] {
  const keys: [number, number, number, number][] = [
    // t, across, deep, height
    [0, 0.205, 0.112, 0.2], [0.22, 0.19, 0.13, 0.225], [0.45, 0.152, 0.138, 0.262], [0.66, 0.112, 0.114, 0.292],
    [0.84, 0.089, 0.089, 0.312], [1, 0.076, 0.073, 0.33],
  ];
  let k = 0;
  while (k < keys.length - 2 && keys[k + 1][0] < t) k++;
  const [t0, w0, d0, y0] = keys[k], [t1, w1, d1, y1] = keys[k + 1], u = smooth(clamp((t - t0) / (t1 - t0), 0, 1));
  return [lerp(w0, w1, u), lerp(d0, d1, u), lerp(y0, y1, u)];
}

/** His cowl's top following his neck: each point from where it hangs on his chest towards where his neck carries it,
 *  by how far up the cowl it is (`COWL.follows` and up), as his neck bows and turns. Rigid on his chest, his neck came out
 *  of it as he bowed over his book. Returns what does it, a frame. */
function followNeck(j: Joints, cowl: Mesh): () => void {
  const p = cowl.geometry.attributes.position as Attribute, base = Float32Array.from(p.array as ArrayLike<number>);
  const top = Math.max(...Array.from({ length: p.count }, (_, v) => base[v * 3 + 1])), foot = Math.min(...Array.from({ length: p.count }, (_, v) => base[v * 3 + 1]));
  const share = Float32Array.from({ length: p.count }, (_, v) => smooth(clamp(((base[v * 3 + 1] - foot) / (top - foot) - COWL.follows) / (1 - COWL.follows), 0, 1)));
  j.neck.updateMatrix();
  const rest = j.neck.matrix.clone().invert(), move = new Mat4(), at = new Vec3(), carried = new Vec3();
  cowl.frustumCulled = false;
  return () => {
    j.neck.updateMatrix();
    move.multiplyMatrices(j.neck.matrix, rest);
    const arr = p.array as Float32Array;
    for (let v = 0; v < p.count; v++) {
      at.set(base[v * 3], base[v * 3 + 1], base[v * 3 + 2]);
      if (scholarPlant.cowlLoose) { at.x *= 1 + 0.7 * share[v]; at.z *= 1 + 0.7 * share[v]; }
      if (share[v] > 0) at.lerp(carried.copy(at).applyMatrix4(move), share[v]);
      arr[v * 3] = at.x; arr[v * 3 + 1] = at.y; arr[v * 3 + 2] = at.z;
    }
    p.needsUpdate = true;
    cowl.geometry.computeVertexNormals();
  };
}

/** The open book on his left lapel. Shape both leaves about the gutter
 * in millimetres, then lay the whole brooch on the slope of the facing. */
function bookPin(j: Joints, add: Add, M: BodyMats, gold: Geometry[], red: Geometry[]): void {
  const at = (x: number, y: number, z: number) =>
    V(0.102 + x * 0.001, 0.144 + y * 0.001, 0.143 + (z - 0.23 * x - 0.19 * y) * 0.001);
  const leaf = (u: number, v: number, w: number, h: number, lift: number) => {
    const d = Math.abs(u);
    return at(w * u, v * h + 4 * Math.sin(d * 2.3) - 3, lift + 3.6 * Math.sin(d * 2.85));
  };
  const sheet = (w: number, h: number, lift: number) => [-1, 1].map(v =>
    Array.from({ length: 21 }, (_, i) => leaf(i / 10 - 1, v, w, h, lift)));
  const cover = sheet(32, 21, 0), paper = sheet(28, 17, 3.6);
  // The covers and the edges of the page block have thickness in profile.
  const base = sheet(28, 17, 0.3);
  const boards = [rowsSurface(cover)];
  const beneath = sheet(32, 21, -2);
  for (const k of [0, 1]) {
    boards.push(rowsSurface([beneath[k], cover[k]]));
    gold.push(cord(cover[k], 0.00135, false, 28));
    gold.push(rowsSurface(k === 0 ? [base[k], paper[k]] : [paper[k], base[k]]));
  }
  for (const i of [0, 20]) {
    boards.push(rowsSurface([[beneath[0][i], beneath[1][i]], [cover[0][i], cover[1][i]]]));
    gold.push(cord([cover[0][i], cover[1][i]], 0.00135, false, 4));
    const side = i === 0 ? -1 : 1;
    const foreEdge = [[base[0][i], base[1][i]], [paper[0][i], paper[1][i]]];
    gold.push(rowsSurface(side > 0 ? foreEdge : foreEdge.reverse()));
    for (const v of [-1, 1]) {
      const corner = cover[v < 0 ? 0 : 1][i];
      gold.push(shapes.sphere(0.0022, 8, 5).translate(corner.x, corner.y, corner.z));
    }
    for (const z of [1, 2.9]) {
      const line = [-1, 1].map(v => leaf(side, v, 28, 17, z));
      gold.push(cord(line, 0.0008, false, 4));
    }
  }
  red.push(...boards);
  const bookmark = [[at(5, -33, 3), at(8, -29, 3), at(12, -32, 3)],
    [at(4, -21, 6), at(7, -21, 6), at(11, -21, 6)],
    [at(2, -12, 4), at(5, -12, 4), at(9, -12, 4)]];
  red.push(rowsSurface(bookmark));
  add(strip(paper, 0, 1), M.pages, j.chest, 'illuminated book pin', false);
}

/** His coat on the rig. Fit the sleeves after he rests his elbows on the table. */
function* dressBody(j: Joints, add: Add, M: BodyMats): Generator<void, void, undefined> {
  const N = 40;
  /** the body's section at a height: across, deep, how deep its folds */
  const ring = (y: number, w: number, d: number, fold: number, seed: number, p = 2.4) => {
    const row: Vec3[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const [x, z] = oval(a, w, d, p);
      // (folds falling down the front and sides from the chest, fewer behind where it's pulled over the back)
      const f = 1 + fold * (Math.sin(a * 7 + seed) * 0.6 + Math.sin(a * 13 + seed * 2) * 0.4) * (0.6 + 0.4 * Math.cos(a));
      row.push(V(x * f, y, z * f));
    }
    return row;
  };
  // --- the chest: from under the ribs up over the shoulders to the neck ---
  const chestRows: [number, number, number, number][] = [
    // y, across, deep, folds
    [-0.1, 0.17, 0.13, 0.012], [0.0, 0.178, 0.133, 0.016], [0.08, 0.19, 0.136, 0.016], [0.14, 0.205, 0.132, 0.01],
    [0.185, 0.238, 0.122, 0.006], [0.219, 0.232, 0.11, 0.003], [0.249, 0.172, 0.094, 0], [0.265, 0.105, 0.08, 0],
    [0.276, 0.078, 0.074, 0], [0.29, 0.066, 0.066, 0], [0.31, 0.062, 0.062, 0],
  ];
  const chest = chestRows.map(([y, w, d, f]) => ring(y, w, d, f, 1.3));
  // (its foot in under the waist's top behind: as wide, it stood out over it as a ledge as his back bent)
  for (const p of chest[0]) if (p.z < 0) p.z *= 0.84;
  add(strip(chest, 0, 1, 7), M.habit, j.chest, 'chest');
  yield;
  // --- the waist: from under the coat's top (`coatRows`, sewn on it) up into the chest's; no lower, or its foot came
  // out through the coat's seat as he bent over ---
  const waistRows: [number, number, number, number][] = [
    [-0.055, 0.158, 0.11, 0.01], [-0.025, 0.179, 0.13, 0.012], [0.02, 0.187, 0.14, 0.016],
    [0.1, 0.172, 0.13, 0.019], [0.2, 0.17, 0.128, 0.02],
  ];
  add(strip(waistRows.map(([y, w, d, f]) => ring(y, w, d, f, 2.1)), 0, 1, 7), M.habit, j.spine, 'waist');
  yield;
  // A narrow velvet facing runs down each side of a pleated linen stock.
  // The book pin sits on the left lapel, where it shows above his desk.
  {
    const buttons: Geometry[] = [], red: Geometry[] = [], pleats: Geometry[] = [];
    const cuts = [
      // height, inside edge, depth, width
      [-0.109, 0.005, 0.139, 0.012], [-0.015, 0.027, 0.14, 0.033], [0.074, 0.044, 0.139, 0.044],
      [0.14, 0.057, 0.133, 0.072], [0.19, 0.07, 0.122, 0.079], [0.199, 0.071, 0.12, 0.044],
      [0.237, 0.067, 0.112, 0.047], [0.274, 0.048, 0.086, 0.016],
    ];
    const stock = cuts.filter((_, i) => i !== 5).map(([y, x, z]) => {
      const row: Vec3[] = [];
      for (let k = -8; k <= 8; k++) {
        // Curve the shirt around the breast and tuck its edges under the facings.
        const u = k / 8, crown = y < 0 ? 0.003 : 0.006;
        row.push(V((x + 0.004) * u, y - 0.005 * (1 - u * u), z - 0.001
          + (crown + 0.0015 * Math.cos(k * Math.PI)) * (1 - u * u)));
      }
      return row;
    });
    add(rowsSurface(stock.slice(0, 3), 3), M.cowl, j.chest, 'coat inset');
    add(strip(stock.slice(2, -1), 0.16, 1), M.stock, j.chest, 'pleated stock');
    // The knot gathers two panels of linen. Fan out the
    // pleats lower down and carry the woven border over the relief.
    const tails: Geometry[] = [];
    for (const side of [-1, 1]) {
      const rows: Vec3[][] = [];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12, row: Vec3[] = [];
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const x = side * lerp(0.043 * u, 0.017 * u, t);
          const crease = Math.cos(u * 6 * Math.PI + 0.5 * t);
          const y = lerp(0.06 + 0.019 * u + 0.002 * crease, 0.162, t);
          const z = 0.147 + 0.002 * (1 - u) - 0.004 * t + 0.002 * crease + 0.001 * Math.sin(Math.PI * t);
          row.push(V(x, y, z));
        }
        rows.push(side < 0 ? row.reverse() : row);
      }
      tails.push(strip(rows, 0, 1));
    }
    // Turn the band back into the neckline. Its sides disappear under the lapels.
    const band: Vec3[][] = [];
    for (let k = 0; k <= 14; k++) {
      const row: Vec3[] = [], t = k / 14;
      for (let i = -18; i <= 18; i++) {
        const u = i / 18;
        const y = 0.192 + 0.083 * t + 0.008 * u * u;
        const depth = 0.137 - 0.025 * t - 0.016 * t * t;
        row.push(V(u * (0.076 - 0.022 * t * t), y,
          depth - 0.017 * u * u + 0.0015 * Math.sin(5 * Math.PI * t + u)));
      }
      band.push(row);
    }
    tails.push(strip(band, 0, 1));
    add(mergeAll(tails), M.stock, j.chest, 'embroidered linen', false);
    const knot = add(shapes.sphere(1, 18, 10).scale(0.026, 0.022, 0.011), M.linen, j.chest, 'cravat');
    knot.position.set(0, 0.161, 0.144);
    red.push(shapes.sphere(0.011, 12, 8).scale(0.82, 1, 0.6).translate(0, 0.16, 0.155));
    for (const [r, z] of [[0.012, 0.155], [0.016, 0.153]]) {
      buttons.push(shapes.torus(r, 0.0016, 6, 24).scale(0.82, 1, 1).translate(0, 0.16, z));
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      buttons.push(shapes.sphere(0.0021, 7, 4).translate(0.0115 * Math.cos(a), 0.16 + 0.014 * Math.sin(a), 0.155));
    }
    yield;
    for (let i = 0; i < 3; i++) {
      buttons.push(shapes.sphere(0.0048, 10, 6).translate(0, 0.04 - 0.041 * i, 0.148 - i * 0.002));
    }
    for (const side of [-1, 1]) {
      const fold = cuts.map(([y, x, z, w]) => {
        const row: Vec3[] = [];
        for (let i = 0; i <= 5; i++) {
          const u = i / 5;
          row.push(V(side * (x + w * u), y - 0.007 * u, z + 0.005 + 0.007 * Math.sin(Math.PI * u) - 0.28 * w * u * u));
        }
        return row;
      });
      if (side < 0) for (const row of fold) row.reverse();
      const facing = strip(fold, 0, 1), uv = facing.attributes.uv;
      // Space stitches by distance down the edge, including the lapel notch.
      const length = [0], edge = side < 0 ? 5 : 0;
      for (let i = 1; i < fold.length; i++) length.push(length[i - 1] + fold[i][edge].distanceTo(fold[i - 1][edge]));
      for (let i = 0; i < uv.count; i++) uv.setXY(i, side < 0 ? 1 - uv.getX(i) : uv.getX(i),
        length[Math.floor(i / fold[0].length)] / length[length.length - 1]);
      add(facing, M.lapel, j.chest, 'lapel');
      for (let i = 0; i < 4; i++) {
        const x = side * (0.064 + 0.013 * i), y = -0.078 + i * 0.053, z = 0.13 - i * 0.001;
        buttons.push(shapes.sphere(0.0092, 14, 7).scale(1, 1, 0.52).translate(x, y, z),
          shapes.torus(0.0087, 0.0015, 5, 16).translate(x, y, z + 0.002),
          shapes.torus(0.005, 0.0008, 4, 12).translate(x, y, z + 0.004));
        red.push(shapes.sphere(0.0034, 8, 5).scale(1, 1, 0.6).translate(x, y, z + 0.0047));
      }
      for (const y of [0.174, 0.185, 0.196]) {
        const z = 0.146 - 0.28 * (y - 0.174);
        pleats.push(cord([V(0, y - 0.011, z), V(side * 0.034, y + 0.002, z - 0.006),
          V(side * 0.06, y + 0.012, z - 0.017), V(side * 0.076, y + 0.016, z - 0.035)], 0.0055, false, 14));
      }
    }
    add(mergeAll(pleats), M.linen, j.chest, 'linen folds', false);
    yield;
    bookPin(j, add, M, buttons, red);
    add(mergeAll(buttons), M.brass, j.chest, 'book pin and buttons', false);
    add(mergeAll(red), M.garnet, j.chest, 'garnet enamel', false);
  }
  yield;
  // An old watch on a fine chain, from the last button to the welt pocket.
  {
    // (each pocket's edging lies on his waist, `a` round from its front: set by eye, it stood 5 cm off his side)
    const onWaist = (a: number, y: number, off: number): Vec3 => {
      const [x, z] = oval(a, 0.178, 0.135);
      return V(x + off * Math.sin(a), y, z + off * Math.cos(a));
    };
    const path = new CatmullRom3([V(-0.064, 0.147, 0.13), V(-0.083, 0.063, 0.15),
      onWaist(-0.72, 0.045, 0.012), onWaist(-0.95, 0.07, 0.008)]);
    const links: Geometry[] = [];
    for (let i = 0; i <= 40; i++) {
      const p = path.getPointAt(i / 40);
      links.push(shapes.torus(0.0034, 0.0009, 4, 8).rotateY(i % 2 ? 0.9 : -0.45).translate(p.x, p.y, p.z));
    }
    const seams = [cord([V(0, 0.17, 0.134), V(0, 0.065, 0.142), V(0, -0.012, 0.151)], 0.003, false, 14)];
    for (const side of [-1, 1]) {
      const along = [[0.5, 0.048], [0.68, 0.057], [0.9, 0.067], [1.15, 0.082]];
      const welt = along.map(([a, y]) => onWaist(side * a, y, 0.003));
      seams.push(cord(welt, 0.007, false, 20));
    }
    add(mergeAll(seams), M.trim, j.spine, 'pocket welts');
    add(mergeAll(links), M.brass, j.spine, 'watch chain', false);
  }
  yield;
  // --- the cowl: his hood down, one cloth from his shoulders up round his neck, rolled over in a soft fold, closing
  // on his neck (its top follows it: `followNeck`), its bag lying on his back. A ring of cord standing off his neck with a
  // trim ring round it, his neck and back showed down inside it, from play: "the Librarian's hoodie is broken" ---
  {
    const collar: Vec3[][] = [];
    for (let k = 0; k <= COWL.rows; k++) {
      const t = k / COWL.rows;
      const row: Vec3[] = [];
      for (let i = 0; i <= COWL.round; i++) row.push(cowlPoint(t, (i / COWL.round) * Math.PI * 2));
      collar.push(row);
    }
    add(strip(collar, 0, 1, 11), M.cowl, j.chest, 'cowl');
    // (the hood's bag: the cloth swelling out of the cowl's back over his back, its point between his shoulder blades;
    // its edges on him all round, on the cowl at its top and on his back at its sides and point. A half tube hung off
    // his back, it stood off his neck and shoulders and showed into it from the side, from play: "Hoodie still does
    // not connect. Connect it properly")
    const rows: Vec3[][] = [];
    const top = cowlAt(HOOD.from);
    for (let k = 0; k <= HOOD.rows; k++) {
      const s = k / HOOD.rows, y = lerp(top[2], HOOD.to, s);
      // (the surface it lies on at this height: the cowl's at its foot, the chest's below it)
      const [w, d] = y >= top[2] - 1e-6 ? [top[0], top[1]] : backAt(chestRows, y, top);
      const half = lerp(HOOD.wide, HOOD.point, s ** 0.7), deep = HOOD.deep * Math.sin(Math.PI * s) ** 0.8;
      const row: Vec3[] = [];
      for (let i = 0; i <= HOOD.round; i++) {
        const u = i / HOOD.round, a = Math.PI + lerp(-half, half, u), [x, z] = oval(a, w, d);
        // (out from the surface, most down its middle, none at its edges; a hair off it, the cloth's own thickness)
        const out = HOOD.off + deep * Math.sin(Math.PI * u) ** 0.8 * (1 + 0.06 * Math.sin(i * 1.3 + k)), r = Math.hypot(x, z);
        // (its top on the cowl's own surface there, its ripple and all)
        row.push(k === 0 ? cowlPoint(HOOD.from, a) : V(x * (1 + out / r), y, z * (1 + out / r)));
      }
      rows.push(row);
    }
    add(strip(rows, 1, 0, 4), M.cowl, j.chest, 'hood');
  }
  yield;
  for (const [knee, ankle, s] of [[j.kneeL, j.ankleL, 1], [j.kneeR, j.ankleR, -1]] as const) {
    const shin = (profile: number[][]) => shapes.lathe(profile.map(([r, y]) => new Vec2(r, y - j.P.shinL)), 22);
    add(shin([[0.041, -0.032], [0.05, 0.021], [0.056, 0.045], [0.049, 0.067], [0.055, 0.091],
      [0.058, 0.152], [0.071, 0.228], [0.07, 0.316], [0.067, 0.346]]), M.shoe, knee, 'boot');
    add(shin([[0.069, 0.283], [0.08, 0.28], [0.08, 0.29], [0.077, 0.34], [0.07, 0.347], [0.059, 0.344]]),
      M.shoe, knee, 'turned boot top');
    const foot = add(shoeGeometry(), M.shoe, ankle, 'shoe');
    foot.position.set(0, -0.069, 0.055);
    const strap = shapes.cylinder(0.058, 0.057, 0.028, 18).translate(0, 0.032 - j.P.shinL, 0);
    add(strap, M.shoe, knee, 'ankle strap');
    const clasp = shapes.torus(0.012, 0.0026, 5, 8).rotateY(s * 0.65).translate(0.036 * s, 0.032 - j.P.shinL, 0.046);
    add(clasp, M.brass, knee, 'boot buckle', false);
  }
}

/** His sleeves: over the upper arms, and the bells from his elbows, wide, lined dark, a gold cord round each opening: each dropped the way down is
 *  from its forearm as he rests (`downL`, `downR`, in each elbow's frame), and laid flat 3.5 cm under it at the wrist,
 *  more towards the elbow: on the table, where they hung free through it. */
function dressBells(j: Joints, add: Add, M: BodyMats, upper: { L: Vec3; R: Vec3 }, fore: { L: Vec3; R: Vec3 },
  onTable = true): void {
  const bell = FORE_SLEEVE;
  // (the upper sleeves too: laid flat 6 cm under the arm at the elbow, where it rests on the table, free above it)
  for (const [shoulder, down, s] of [[j.shoulderL, upper.L, 1], [j.shoulderR, upper.R, -1]] as const) {
    // (standing, hung free: flattened as on the table, the upper sleeves stood out from his shoulders as square pads)
    const hang: Hang = onTable ? { down, droop: () => 0, floor: (y) => (y > -0.2 ? Infinity : lerp(0.08, 0.044, smooth(clamp((-y - 0.2) / 0.11, 0, 1)))) } : { ...HANG_FREE };
    // (tapered from the shoulder's cap to over the elbow, shaped round as the arm in it, `upperArm`; its even folds
    // lessened, as the creases at the bend are its own)
    const shape: ArmShape = (y, x, z) => upperArm(clamp((UPPER_SLEEVE.top - y) / (UPPER_SLEEVE.top - UPPER_SLEEVE.foot), 0, 1), x * s, z);
    const profile: [number, number][] = [
      [0.05, -0.33], [0.054, -0.27], [0.058, -0.21], [0.057, -0.185], [0.061, -0.17],
      [0.062, -0.08], [0.065, -0.028], [0.065, 0.014], [0.056, 0.036], [0.035, 0.049], [0, 0.054],
    ];
    const arm = sleeve(profile, hang, 0.038, 5 + s, shape).geo;
    const uv = arm.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 3 * uv.getX(k), uv.getY(k));
    add(arm, M.habit, shoulder, 'sleeve');
  }
  for (const [elbow, down, s] of [[j.elbowL, fore.L, 1], [j.elbowR, fore.R, -1]] as const) {
    // (laid on the table, its underside kept outside the undersleeve's (`UNDER_CLEAR`): flattened 2 cm under the arm at
    // the cuff, as the wide bell lay, the linen inside came out through it as a white patch)
    const hang: Hang = onTable ? { down, droop: (y) => 0.01 * smooth(clamp(-y / 0.25, 0, 1)), floor: (y) => lerp(0.055, UNDER_CLEAR, smooth(clamp(-y / 0.24, 0, 1))) }
      // (hung free, fitted, it barely drops off the arm: dropped 2 cm at its cuff, as the bell did, the linen inside came
      // out through its top side)
      : { down: V(0, 0, -1), droop: (y) => 0.005 * smooth(clamp(-y / 0.25, 0, 1)), floor: () => Infinity };
    const outer = sleeve(bell, hang, 0.056, 9 + s, (y, x, z) => foreArm(clamp((0.04 - y) / 0.29, 0, 1), x * s, z));
    const uv = outer.geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, 3 * uv.getX(k), (bell[k % bell.length][1] + 0.25) / 0.318);
    add(outer.geo, M.cuff, elbow, 'bell');
    const inner = bell.map(([r, y]) => [r - 0.008, y + 0.004] as [number, number]).filter(([, y]) => y < -0.06);
    add(sleeve(inner, { ...hang, floor: (y) => hang.floor(y) - 0.006 }, 0.05, 9 + s).geo, M.lining, elbow, 'lining', false);
    add(cord(outer.rim, 0.005, true, 56), M.trim, elbow, 'trim cuff', false);
    // (his undershirt's sleeve down his forearm inside the bell to the wrist, its cuff gathered round it a little over
    // the hand: the hand alone at the end of an empty bell looked cut off at the wrist, from play: "the wrists are
    // floating, add arms continuing after wrists")
    const fore = -j.P.foreL;
    // (narrow under the bell: as wide as it but for a few millimetres, it came out through it in white patches as the bell
    // fell back on a raised arm)
    // (gathered at the wrist to a wrist's round, inside the sleeve's cuff even laid on the table)
    add(sleeve([[0.028, fore - 0.016], [0.031, fore - 0.008], [0.032, fore + 0.004], [0.03, fore + 0.016], [0.03, fore + 0.06],
      [0.034, -0.12], [0.038, -0.03], [0.038, 0.03]], { ...HANG_FREE }, 0.04, 13 + s).geo, M.linen, elbow, 'undersleeve');
  }
}

/** A soft leather shoe (its own frame, toe +z, its sole at -0.011): sections from heel to toe, each round over the top
 *  and flat underneath where it stands on its sole, the sole's edge (its welt) a little wider than the upper; its heel
 *  rounded and high at the back, the instep high, falling to a low rounded toe box. A ball flattened underneath, it
 *  showed under his hem as a black pebble, from play: "his little pebble black toes are like spheres". */
function shoeGeometry(): Geometry {
  const K = 22, R = 18, rows: Vec3[][] = [], SOLE = -0.011, WELT = -0.005;
  for (let k = 0; k <= K; k++) {
    const t = k / K, z = lerp(-0.105, 0.12, t);
    // (its width: the heel's, widening to the ball of the foot, rounded off at the toe and at the heel)
    const toe = t > 0.78 ? Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2)) : 1;
    const heel = Math.sqrt(Math.max(0, 1 - Math.max(0, (0.1 - t) / 0.1) ** 2));
    const w = 0.044 * (0.74 + 0.26 * Math.sin(Math.PI * 0.5 * Math.min(1, t / 0.66))) * toe * heel;
    // (its top: high at the heel's back and the instep, down to the toe box)
    const h = (t < 0.34 ? lerp(0.05, 0.062, smooth(t / 0.34)) : lerp(0.062, 0.026, smooth(clamp((t - 0.34) / 0.5, 0, 1)))) * toe * heel;
    const row: Vec3[] = [];
    for (let i = 0; i <= R; i++) {
      const a = (i / R) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // (round over its top; under it flat, the welt's edge out past the upper)
      const y = s >= 0 ? WELT + (h - WELT) * s ** 0.85 : WELT + (WELT - SOLE) * s;
      row.push(V(c * w * (s < 0.15 ? 1.08 : 1), (w > 1e-4 ? y : SOLE * 0.5 + h * 0.3), z));
    }
    rows.push(row);
  }
  return rowsSurface(rows, 4);
}

/** a line through points, its places as far along as the points are and not by its length: the coat's sat hem and its
 *  hanging one differ in length, and the hem's cord, spaced by it, hung off the cloth as a loop halfway between them */
class ByPoints extends CatmullRom3 {
  override getUtoTmapping(along: number): number { return along; }
}

/** the coat's rings from the waist to the hem, and the points round each */
const COAT_RINGS = 30, COAT_AROUND = 40;
/** the coat's trim: the point round it its front's seam runs down, the sides of its cords, and how many places of a cord
 *  lie to a point along the hem and to a ring down the seam */
const COAT_TRIM = { seam: 10, sides: 6, hem: 3, down: 2 };
/** where each place along the coat's trim lies on it (`coatTails`'s cords, in their order) */
function coatTrimLies(): TrimLies {
  const on: number[] = [];
  for (let k = 0; k <= COAT_AROUND * COAT_TRIM.hem; k++) on.push(COAT_RINGS, (k / COAT_TRIM.hem) % COAT_AROUND);
  for (let k = 0; k <= COAT_RINGS * COAT_TRIM.down; k++) on.push(k / COAT_TRIM.down, COAT_TRIM.seam);
  return { on: Float32Array.from(on), round: COAT_TRIM.sides + 1 };
}

/** how far down the coat (a share) its rings are bent from his waist over his lap and round his seat, as it's cut
 *  sat */
const COAT_HINGE = 0.35;
/** The long coat's points as it hangs from his waist, or lies over his lap: its opening over the shins, its folds and
 *  its hem's cut in it unless it's `plain`. The same panels both ways, so each seam stays with the cloth. */
function coatRows(sitting: boolean, plain: boolean): Vec3[][] {
  const rows: Vec3[][] = [], K = COAT_RINGS, N = COAT_AROUND;
  const lap = new CatmullRom3([V(0, 0.02, -0.08), V(0, 0.04, 0.12), V(0, 0.03, 0.36),
    V(0, -0.02, 0.5), V(0, -0.14, 0.55), V(0, -0.32, 0.565)]);
  const across = V(1, 0, 0), normal = new Vec3(), centre = new Vec3(), tangent = new Vec3();
  const overLap = (t: number): void => {
    lap.getPointAt(t, centre); lap.getTangentAt(t, tangent);
    normal.crossVectors(tangent, across).normalize();
  };
  // (from his waist to his lap: over his belly's fold ahead, down round his seat and under him behind. A tube laid
  // along his lap from behind him, its open end stood out under his jacket as a pouch)
  overLap(COAT_HINGE);
  const ahead = new CatmullRom3([V(0, 0.053, 0.139), V(0, 0.092, 0.163), V(0, 0.112, 0.195),
    centre.clone().addScaledVector(normal, 0.084)]);
  const behind = new CatmullRom3([V(0, 0.053, -0.133), V(0, -0.008, -0.165), V(0, -0.064, -0.122), V(0, -0.075, -0.02),
    centre.clone().addScaledVector(normal, -0.113).setY(-0.075)]);
  const front = new Vec3(), back = new Vec3();
  for (let k = 0; k <= K; k++) {
    const t = k / K, row: Vec3[] = [];
    const hinge = clamp(t / COAT_HINGE, 0, 1);
    if (sitting) {
      overLap(t);
      ahead.getPointAt(hinge, front);
      behind.getPointAt(hinge, back);
    }
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (0.5 - 2 * i / N), c = Math.cos(a), s = Math.sin(a);
      const wave = 0.66 * Math.sin(11 * a + t) + 0.34 * Math.sin(6 * a - t);
      const fold = plain ? 0 : (0.005 + 0.015 * t) * smooth(clamp(t * 12, 0, 1)) * wave;
      const cut = plain ? 0 : 0.105 * t ** 6 * Math.max(0, c) ** 52;
      if (sitting) {
        const hang = smooth(clamp((t - 0.5) / 0.5, 0, 1));
        const sag = 0.029 * Math.exp(-((s / 0.2) ** 2)) * Math.max(0, c) * (1 - hang);
        const p = centre.clone().addScaledVector(across, (0.223 + 0.035 * hang + fold) * s)
          .addScaledVector(normal, (0.113 + 0.055 * hang + fold) * c - sag);
        if (t < 0.46) p.y = Math.max(p.y, -0.075);
        if (hinge < 1) {
          const [x, z] = oval(a, 1, 1), round = smooth(hinge), way = lerp(z, c, round);
          const bent = back.clone().lerp(front, (1 + way) / 2);
          bent.x = lerp(0.184, 0.223, round) * lerp(x, s, round) + fold * s;
          p.lerp(bent, 1 - smooth(clamp(hinge * 2 - 1, 0, 1)));
        }
        p.y += cut;
        row.push(p);
      } else {
        const flare = smooth(t);
        const tuck = 0.02 * (1 - smooth(clamp(t * 20, 0, 1)));
        const [x, z] = oval(a, 0.204 + 0.055 * flare + fold - tuck, 0.159 + 0.04 * flare + fold - tuck);
        row.push(V(x, 0.053 - 0.761 * t + cut, z + 0.004));
      }
    }
    rows.push(row);
  }
  return rows;
}

/** His long coat from the waist down and the cords it's trimmed with, made as they lie sat; what moves them as
 *  cloth. */
function coatTails(j: Joints, add: Add, M: BodyMats): ReturnType<typeof coatCloth> {
  const K = COAT_RINGS, N = COAT_AROUND, rows = coatRows(true, false);
  const flat = (points: Vec3[][]): Float32Array => Float32Array.from(points.flat().flatMap((p) => [p.x, p.y, p.z]));
  const shape = (sitting: boolean): CoatShape =>
    ({ cut: flat(coatRows(sitting, false)), plain: flat(coatRows(sitting, true)) });
  const skirt = add(strip(rows, 1, 0, 11), M.coat, j.hips, 'skirt');
  const edges = [shapes.tube(new ByPoints(rows[K].slice(0, N), true), N * COAT_TRIM.hem, 0.004, COAT_TRIM.sides, true),
    shapes.tube(new ByPoints(rows.map(row => row[COAT_TRIM.seam])), K * COAT_TRIM.down, 0.004, COAT_TRIM.sides)];
  const hem = add(mergeAll(edges), M.trim, j.hips, 'trim hem', false);
  // (its bounds are those it was made with: hanging, it was culled where it showed)
  skirt.frustumCulled = hem.frustumCulled = false;
  return coatCloth(j, skirt, hem, coatTrimLies(), shape(true), shape(false), K + 1, N + 1);
}

/** `seated` drawn blended into `standing`'s shape (made with the same points in the same order), `standing` never
 *  drawn: its points and normals are the blend's other end. Returns what blends it, `up` of the way (0 as it sits, 1 as
 *  it hangs), its points and normals set again only where `up` or the standing shape changed. Blended on the CPU, as
 *  the renderer's morphs aren't: they're packed once, as first drawn, and a mesh drawn before its morph kept being drawn
 *  without it. */
function morphInto(seated: Mesh, standing: Mesh): (up: number) => void {
  const from = seated.geometry, to = standing.geometry;
  if (from.attributes.position.count !== to.attributes.position.count || from.index?.count !== to.index?.count) {
    throw new Error(`scholar: ${seated.name} and ${standing.name} aren't made alike, so neither blends into the other`);
  }
  const pos = from.attributes.position as Attribute, nor = from.attributes.normal as Attribute;
  const toPos = to.attributes.position as Attribute, toNor = to.attributes.normal as Attribute;
  const sat = Float32Array.from(pos.array as ArrayLike<number>), satN = Float32Array.from(nor.array as ArrayLike<number>);
  // (its bounds those of the one shape: drawn as the other, it was culled where it showed)
  seated.frustumCulled = false;
  standing.visible = false;
  let was = 0, version = toPos.version;
  return (up) => {
    if (up === was && (up === 0 || toPos.version === version)) return;
    was = up;
    version = toPos.version;
    const p = pos.array as Float32Array, n = nor.array as Float32Array, tp = toPos.array as Float32Array, tn = toNor.array as Float32Array;
    for (let i = 0; i < p.length; i++) p[i] = sat[i] + (tp[i] - sat[i]) * up;
    for (let i = 0; i < n.length; i += 3) {
      const x = satN[i] + (tn[i] - satN[i]) * up, y = satN[i + 1] + (tn[i + 1] - satN[i + 1]) * up, z = satN[i + 2] + (tn[i + 2] - satN[i + 2]) * up;
      const l = Math.hypot(x, y, z) || 1;
      n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  };
}

/** Hair, brows, beard and spectacles in the head's own frame (mm). */
function* dressHead(head: Head, white: Material, brass: Material, glass: Material): Generator<void, Scholar['say'], undefined> {
  const G = head.group, rng = mulberry(41);
  const { skin, elAt, skinXY, toG } = faceSurface(head);
  /** his beard hangs as his head is when he reads (bent down to the page): below the chin it leans forward, so as he
   *  reads it falls straight, and as he looks up it juts a little, as a beard does */
  const bend = (p: Vec3) => {
    const a = -0.42 * smooth(clamp(-p.y / 45, 0, 1)), py = p.y, pz = p.z - 40;
    return V(p.x, py * Math.cos(a) - pz * Math.sin(a), py * Math.sin(a) + pz * Math.cos(a) + 40);
  };

  // --- his beard, grown as a beard grows: rooted over the cheeks, jaw, chin and under the lip, lying close on the face,
  // then falling from the chin as a mass that rests against his throat and comes to a soft point, layered locks all
  // over it. (From play: "thats not how beards grow": it was a sheet folded off the jaw like a bib, creased, a gap
  // between it and the chin and neck, and the moustache's ends showing through as a dark tuft.) ---
  const AZ = 1.75;
  /** where the beard stops up the face (mm) at azimuth `az`: under the lower lip in front, up to the sideburns, and
   *  behind the jaw's angle down along the jaw under the ear */
  const topAt = (az: number) => {
    const a = Math.abs(az);
    const chin = 39 + 6 * smooth(clamp(1 - a / 0.28, 0, 1));
    return a < 1.45 ? lerp(chin, 98, smooth(clamp((a - 0.24) / 0.9, 0, 1))) : lerp(98, 40, smooth((a - 1.45) / 0.3));
  };
  /** how far its close layer stands off the skin (mm): sunk under it at its edges (its top, and behind the jaw), so it
   *  grows out of the face with no rim, thickening down to the chin (its volume below is the mass's). Stopped at a
   *  line of its own behind the cheek, it ran down from the ear as a straight cut. */
  const faceLift = (az: number, y: number) => -1.5 + smooth(clamp((topAt(az) - y) / 14, 0, 1)) * smooth(clamp((AZ - Math.abs(az)) / 0.28, 0, 1))
    * (4.5 + 3.5 * smooth(clamp((40 - y) / 45, 0, 1)));
  const faceAt = (az: number, y: number, lift: number) => skin(az, elAt(az, y), faceLift(az, y) + lift);
  const TIP = -83, CHIN = -6;
  /** the mass's section at height y (mm): half its width, half its depth, its middle's depth; wide under the jaw (its
   *  top inside the head, so nothing parts it from the chin and throat), narrowing down to the point, drawn forward
   *  as it falls (a beard's weight swings it out from the throat) */
  const section = (y: number) => {
    const t = clamp((CHIN - y) / (CHIN - TIP), 0, 1);
    const up = smooth(clamp((y - CHIN) / 14, 0, 1));
    return { a: (54 * (1 - t) ** 0.58 + 13 * t) * (1 - 0.25 * up), b: (40 * (1 - t) ** 0.79 + 7 * t) * (1 - 0.25 * up), z: 48 + 34 * smooth(t) };
  };
  /** the mass's outside at angle `th` round it (0 ahead, + to his left) and height y, `lift` out from it (mm), its
   *  front fuller than its back, and lobed a little where its locks clump */
  const massAt = (th: number, y: number, lift: number) => {
    const s = section(y), lobe = 1 + 0.05 * Math.sin(th * 5 + y * 0.06);
    const front = Math.cos(th) > 0 ? 1.1 : 0.8;
    return V(Math.sin(th) * (s.a * lobe + lift), y, s.z + Math.cos(th) * (s.b * lobe * front + lift));
  };
  // Keep level rows for the grain of the cheeks, but omit faces above the beard line.
  // Even buried 1.5 mm, those triangles cut through the creases beside the nostrils.
  const faceRows: Vec3[][] = [];
  const columns = Array.from({ length: 45 }, (_, i) => lerp(-AZ, AZ, i / 44));
  const tops = columns.map(topAt), spacing = 5;
  for (let y = CHIN; y <= 104; y += spacing) {
    faceRows.push(columns.map(az => toG(faceAt(az, y, 0))));
    yield;
  }
  const backing = rowsSurface(faceRows, 40, (i, j) => CHIN + j * spacing <= Math.max(tops[i], tops[i + 1]));
  // (the mass, ring by ring from inside the jaw down to its point: each ring closed, round from behind)
  const rings: Vec3[][] = [];
  for (let y = 8; y >= TIP; y -= 4) {
    const ring: Vec3[] = [];
    for (let i = 0; i <= 40; i++) ring.push(toG(bend(massAt(-Math.PI + (i / 40) * Math.PI * 2, y, 0))));
    rings.push(ring);
    yield;
  }
  const strands = beardMap();
  const jaw = new Node();
  jaw.name = 'scholar jaw';
  G.add(jaw);
  const bodyMat = new LitMaterial({ color: 0xc8c4bc, map: strands, roughness: 0.9, side: DoubleSide });
  for (const [geo, name] of [[backing, 'scholar beard'], [rowsSurface(rings, 40), 'scholar beard mass']] as const) {
    const m = new Mesh(geo, bodyMat);
    m.name = name;
    m.castShadow = true;
    jaw.add(m);
    yield;
  }

  const out: Geometry[] = [];
  /** a point of the beard (mm) at u (his right -1 to his left 1) and height y, `lift` out from it: on the face's
   *  layer above the chin, on the mass below, the one eased into the other across the jaw's line */
  const beardAt = (u: number, y: number, lift: number) => {
    const onFace = y > CHIN - 4 ? faceAt(u * AZ, Math.max(y, CHIN - 4), lift) : null;
    const onMass = y < 12 ? bend(massAt(clamp(u, -1, 1) * 1.45, y, lift)) : null;
    if (!onMass) return onFace!;
    if (!onFace) return onMass;
    // (eased from the one to the other, and kept as far out as the further of them: eased alone, a lock dipped under
    // the face's layer across the jaw and showed as a dark slit round the chin)
    const axisZ = section(y).z - 12, out = (p: Vec3) => Math.hypot(p.x, p.z - axisZ);
    const p = onFace.clone().lerp(onMass, smooth(clamp((12 - y) / 20, 0, 1))), r = Math.max(out(onFace), out(onMass));
    const now = out(p);
    if (now > 1e-6) { p.x *= r / now; p.z = axisZ + (p.z - axisZ) * (r / now); }
    return p;
  };
  /** A lock's card turned out from the beard all along it: each point's face away from the beard's axis at its height
   *  (the head's middle on the face, the mass's middle below it). Turned away from one point behind the lock's middle,
   *  a long lock's top faced up and showed its back, the cool rim light on it a blue-grey fleck round the chin. */
  const outFromBeard = (ys: number[]) => {
    const axis = ys.map((y) => toG(bend(V(0, y, y > CHIN ? 10 : section(y).z - 12))));
    return (t: number, O: Vec3, p: Vec3) => {
      const f = t * (axis.length - 1), k = Math.min(axis.length - 2, Math.floor(f));
      O.subVectors(p, axis[k].clone().lerp(axis[k + 1], f - k)).normalize();
    };
  };
  // (the locks, in three layers, the outer longest: each rooted over the face's beard, lying down it, off the chin and
  // down the mass, drawn in towards the lock it's part of as it goes, its tip lifting a little off the rest)
  const CLUMPS = 11;
  for (let layer = 0; layer < 3; layer++) {
    const n = [150, 130, 110][layer];
    for (let c = 0; c < n; c++) {
      const u0 = (rng() * 2 - 1) * 0.95, az0 = u0 * AZ, top = topAt(az0) - 4 - rng() * 10 * clamp((Math.abs(u0) - 0.75) / 0.2, 0, 1);
      const y0 = lerp(top, CHIN - 20, rng() ** (1.2 + layer * 0.3));
      const side = clamp((Math.abs(u0) - 0.55) / 0.4, 0, 1);
      const yEnd = lerp(TIP * (0.45 + 0.15 * layer), TIP - 2, rng() ** 0.7) + side * 31;
      if (yEnd > y0 - 18) continue;
      const clump = (Math.round(((u0 + 1) / 2) * (CLUMPS - 1)) / (CLUMPS - 1)) * 2 - 1;
      const rim = clamp((Math.abs(u0) - 0.78) / 0.17, 0, 1);
      if (layer > 0 && rng() < rim * 1.4) continue;
      const lift = (1.2 + layer * 2.2 + rng() * 1.6) * (1 - 0.6 * rim), pts: Vec3[] = [], ys: number[] = [];
      for (let k = 0; k <= 6; k++) {
        const s = k / 6, y = lerp(y0, yEnd, s);
        ys.push(y);
        const pull = smooth(clamp((26 - y) / 89, 0, 1));
        const u = lerp(u0, clump * 0.76, pull * 0.69) * (1 - 0.29 * pull * s) + (rng() - 0.5) * 0.02 + 0.054 * Math.sin(u0 * 16 + s * 7) * s;
        // (rooted inside the close layer and growing out of it: rooted on it, the roots under the lip stood out as dark
        // flakes, a card's root seen nearly edge on)
        const out = smooth(Math.min(1, s / 0.3));
        pts.push(toG(beardAt(u, y, lerp(-1.5, lift + 1.2 * Math.sin(Math.PI * s) + 0.6 * s * s, out))));
      }
      const w = (8 + rng() * 6) * HEAD_MM * (1 - 0.45 * rim), shade = (0.74 + rng() * 0.26) * (0.86 + 0.07 * layer);
      // (barely twisted: a card's back turned to the light took the cool rim light as a blue-grey fleck)
      out.push(hairCard(pts, (s) => w * (1 - 0.8 * s * s), toG(bend(V(0, (y0 + yEnd) / 2, 20))), 7, (rng() - 0.5) * 0.12,
        (s) => shade * (0.92 + 0.08 * s), outFromBeard(ys)));
      yield;
    }
    yield;
  }
  // (its underside and the sides of its back, as seen from below: locks from under the jaw down its back to the point)
  for (let c = 0; c < 90; c++) {
    const side = rng() < 0.5 ? -1 : 1, th = side * lerp(1.35, 2.9, rng()), y0 = lerp(CHIN, CHIN - 30, rng());
    const yEnd = lerp(-60, TIP + 4, rng()), pts: Vec3[] = [], ys: number[] = [], lift = 1 + rng() * 2;
    for (let k = 0; k <= 5; k++) {
      const s = k / 5, y = lerp(y0, yEnd, s);
      ys.push(y);
      pts.push(toG(bend(massAt(th * (1 - 0.3 * s), y, lift + 1.5 * s))));
      yield;
    }
    const w = (7 + rng() * 5) * HEAD_MM, shade = 0.62 + rng() * 0.22;
    out.push(hairCard(pts, (s) => w * (1 - 0.75 * s * s), toG(bend(V(0, (y0 + yEnd) / 2, 40))), 5, 0, (s) => shade * (0.85 + 0.15 * s), outFromBeard(ys)));
    yield;
  }
  // The chin carries the beard, but his moustache and brows stay on the upper face.
  const beard = new Mesh(mergeAll(out), white);
  beard.name = 'scholar beard locks';
  beard.castShadow = true;
  jaw.add(beard);
  out.length = 0;
  yield;
  // --- the moustache: from under the nose out over the corners of the mouth, its ends down into the beard (under its
  // close layer: they ran past it and showed below it as a dark tuft) ---
  for (let c = 0; c < 70; c++) {
    const side = c % 2 ? 1 : -1, root = rng(), x0 = side * (0.6 + root * 19), y0 = 56 + rng() * 7, pts: Vec3[] = [];
    const xEnd = side * (27 + root * 12 + rng() * 4), yEnd = 24 + rng() * 15;
    for (let k = 0; k <= 4; k++) {
      const s = k / 4, x = lerp(x0, xEnd, smooth(s * 0.8 + 0.2 * s));
      // Sweep the moustache above the lip until it reaches the corners.
      const y = Math.max(lerp(y0, yEnd, s * s), 57 - 36 * smooth(clamp((Math.abs(x) - 12) / 16, 0, 1)));
      const lift = 1 + 8.5 * Math.sin(Math.PI * s) * (1 - 0.35 * root) + rng() * 0.6 - 1.5 * s * s;
      pts.push(toG(skinXY(x, y, lift)));
      yield;
    }
    const w = (4 + rng() * 4) * HEAD_MM, shade = 0.68 + rng() * 0.38;
    out.push(hairCard(pts, (s) => w * (1 - 0.8 * s * s), toGroup(0, 60, 20), 4, 0, s => shade * (0.85 + 0.15 * s)));
    yield;
  }

  const moustache = new Mesh(mergeAll(out), white);
  moustache.name = 'scholar moustache';
  moustache.castShadow = true;
  G.add(moustache);
  out.length = 0;

  // Short, fine silver hairs break up the edge of the undercoat along
  // the jaw. Keep their roots below the lip even at the centre.
  const whiskers = mulberry(83);
  for (let i = 0; i < 100; i++) {
    const az = (i / 99 - 0.5) * 2.15, y = topAt(az) - whiskers() * 7;
    const length = 14 + whiskers() * 20, shade = 0.65 + whiskers() * 0.39;
    const pts = [0, 0.25, 0.6, 1].map(t => toG(faceAt(az * (1 - 0.1 * t), y - length * t, 1 + 3 * Math.sin(t * Math.PI) - 3 * t ** 3)));
    const w = (2 + whiskers() * 2.5) * HEAD_MM;
    out.push(hairCard(pts, t => w * (0.3 + 0.7 * Math.sin(Math.PI * t)), toGroup(0, y, 10), 4, 0, t => shade * (0.65 + 0.35 * t)));
    yield;
  }

  // Comb each lock from its own spot on the hairline to the back of
  // the head, over the crown. Interpolating the directions keeps the
  // locks continuous across the pole of the head's surface.
  head.hair[0].name = 'scholar cap';
  const crown = toGroup(0, 140, -10), comb = mulberry(195);
  // Stagger the sweep and leave a few fine flyaways above the ears.
  for (let i = 0; i < 400; i++) {
    const a = (comb() - 0.5) * 2.92;
    const temple = smooth(clamp((Math.abs(a) - 0.37) / 0.77, 0, 1));
    const root = elAt(a, 179 + 6 * Math.sin(5 * a) ** 2 - 56 * temple + 5 * comb());
    const pts: Vec3[] = [], start = comb() ** 3 * 0.61;
    const lift = 4 + comb() * 10 + 3 * Math.cos(a * 15), shade = 0.59 + 0.41 * comb();
    const curl = 0.05 + 0.045 * Math.sin(18 * a) + 0.04 * comb();
    for (let j = 0; j <= 10; j++) {
      const u = lerp(start, 1, j / 10), arch = Math.sin(Math.PI * u);
      const x = Math.sin(a) * Math.cos(root) * (1 - 0.5 * u) + arch * (0.16 + curl * Math.sin(5 * u));
      const y = lerp(Math.sin(root), 0.15, u) + arch * (0.62 - 0.42 * temple);
      const z = lerp(Math.cos(a) * Math.cos(root), -1, u);
      const az = Math.atan2(x, z), el = Math.atan2(y, Math.hypot(x, z));
      const h = -1 + smooth(clamp(u / 0.19, 0, 1)) * (7 + lift * arch + 2.5 * Math.sin(6 * u));
      pts.push(toG(skin(az, el, h)));
    }
    const width = (8 + 7 * comb()) * HEAD_MM;
    out.push(hairCard(pts, t => width * (1 - 0.73 * t * t), crown, 10, (comb() - 0.5) * 0.24, t => shade * (0.86 + 0.14 * t)));
    yield;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const a = side * (1.14 + comb() * 0.64), pts: Vec3[] = [];
      const top = 147 + comb() * 47, drop = 33 + 26 * comb(), lift = 8 + 10 * comb();
      for (let k = 0; k <= 6; k++) {
        const u = k / 6, az = a + side * 0.55 * u;
        const el = elAt(az, top - drop * u);
        pts.push(toG(skin(az, el, 2 + lift * Math.sin(2.4 * u))));
      }
      out.push(hairCard(pts, t => (6 - 5.5 * t) * HEAD_MM, crown, 6, 0, () => 0.88));
      yield;
    }
  }
  // Fine white wisps crossing the right temple.
  for (let i = 0; i < 28; i++) {
    const pts: Vec3[] = [], root = -0.49 + 0.22 * comb(), drop = 10 + comb() * 17;
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, a = root - 0.65 * t;
      const y = 193 - drop * t - 9 * Math.sin(1.1 * Math.PI * t);
      pts.push(toG(skin(a, elAt(a, y), 3 + 7 * Math.sin(Math.PI * t))));
    }
    out.push(hairCard(pts, t => (4 - 3.6 * t) * HEAD_MM, crown, 6, 0, () => 0.9));
    yield;
  }
  // Layered locks frame each ear and trail into the beard.
  if (head.crop) head.crop.visible = false;
  const fringeTop = (az: number) => 185 + 7 * Math.sin(az) ** 2;
  /** the fringe's lower edge (mm) at azimuth `az`: down the temples into the sideburns, up over the ears, down
   *  behind them to the nape */
  const hairLow = (az: number) => {
    const a = Math.abs(az);
    if (a < 1.32) return lerp(150, 96, smooth(clamp((a - 1.02) / 0.3, 0, 1)));
    if (a < 1.95) return lerp(124, 118, smooth((a - 1.32) / 0.63));
    return lerp(118, 42, smooth(clamp((a - 1.95) / 0.9, 0, 1)));
  };
  const skull = toGroup(0, 150, -10);
  // (under it all, short flat locks over the grey at his temples)
  for (let a = 1.0; a <= Math.PI + 0.01; a += 0.085) {
    for (const side of [-1, 1]) {
      const az0 = side * a, low = hairLow(az0) - 2;
      for (let y0 = fringeTop(az0) + 4; y0 > low + 6; y0 -= 13) {
        const yEnd = Math.max(y0 - 24, low - 4), pts: Vec3[] = [];
        for (let k = 0; k <= 3; k++) {
          const t = k / 3, y = lerp(y0, yEnd, t), az = az0 + side * 0.03 * t + (rng() - 0.5) * 0.02;
          pts.push(toG(skin(az, elAt(az, y), 0.7 + 0.4 * Math.sin(Math.PI * t))));
        }
        const w = (15 + rng() * 5) * HEAD_MM, shade = 0.62 + rng() * 0.14;
        out.push(hairCard(pts, (t) => w * (1 - 0.5 * t * t), skull, 3, 0, () => shade));
      }
      yield;
    }
    yield;
  }
  for (let layer = 0; layer < 3; layer++) {
    const n = [170, 150, 120][layer];
    for (let c = 0; c < n; c++) {
      const side = rng() < 0.5 ? -1 : 1, a = lerp(1.06, Math.PI, rng() ** 0.85), az0 = side * a;
      const low = hairLow(az0), top = fringeTop(az0) + 6;
      const r = rng(), y0 = lerp(top, low + 6, r ** (0.9 + layer * 0.25));
      const near = clamp((y0 - low) / 30, 0, 1);
      const len = (16 + rng() * 22) * (0.55 + 0.45 * near) * (1 + 0.15 * layer);
      const yEnd = Math.max(y0 - len, low - 10 * rng());
      if (y0 - yEnd < 8) continue;
      const lift = 1.2 + layer * 1.7 + rng() * 1.2, pts: Vec3[] = [];
      for (let k = 0; k <= 4; k++) {
        const s = k / 4, y = lerp(y0, yEnd, s), az = az0 + side * 0.06 * s;
        pts.push(toG(skin(az, elAt(az, y), lift + 1.4 * Math.sin(Math.PI * s) + 1.2 * s)));
      }
      const w = (6 + rng() * 6) * HEAD_MM * (0.6 + 0.4 * near), shade = (0.7 + rng() * 0.3) * (0.84 + 0.08 * layer);
      out.push(hairCard(pts, (s) => w * (1 - 0.7 * s * s), skull, 4, (rng() - 0.5) * 0.5, (s) => shade * (0.8 + 0.2 * s)));
      yield;
    }
    yield;
  }
  // (the sideburns: before each ear, down from the temple into the beard's top)
  for (let c = 0; c < 70; c++) {
    const side = c % 2 ? 1 : -1, az0 = side * lerp(1.08, 1.3, rng()), y0 = lerp(170, 120, rng()), yEnd = lerp(98, 84, rng());
    const lift = 1.2 + rng() * 2.2, pts: Vec3[] = [];
    for (let k = 0; k <= 4; k++) {
      const s = k / 4, y = lerp(y0, yEnd, s), az = az0 - side * 0.05 * s;
      pts.push(toG(skin(az, elAt(az, y), lift + 1.2 * Math.sin(Math.PI * s))));
      yield;
    }
    const w = (6 + rng() * 4) * HEAD_MM, shade = 0.74 + rng() * 0.24;
    out.push(hairCard(pts, (s) => w * (1 - 0.6 * s * s), skull, 4, 0, (s) => shade * (0.85 + 0.15 * s)));
    yield;
  }
  const locks = new Mesh(mergeAll(out), white);
  locks.name = 'scholar hair';
  locks.castShadow = true;
  G.add(locks);
  out.length = 0;
  // --- the brows: bushy, white, a few long hairs curling out ---
  // Sit the white locks over the painted brow. A higher, level root left a second
  // dark arch underneath when his eyebrows rose in the close-up.
  for (let c = 0; c < 56; c++) {
    const side = c % 2 ? 1 : -1, x0 = side * (13 + rng() * 37);
    const y0 = 124.6 + rng() * 5.8 + 5.2 * smooth(clamp((Math.abs(x0) - 13) / 23, 0, 1)), pts: Vec3[] = [];
    const len = 9 + rng() * (rng() < 0.15 ? 16 : 7);
    for (let k = 0; k <= 3; k++) {
      const s = k / 3;
      pts.push(toG(skinXY(x0 + side * len * s, y0 + 5 * s - 4 * s * s, 1 + 3 * s)));
      yield;
    }
    const w = (3 + rng() * 2) * HEAD_MM, shade = 0.85 + rng() * 0.2;
    out.push(hairCard(pts, (s) => w * (1 - 0.6 * s), toGroup(0, 120, 0), 3, 0, () => shade));
    yield;
  }
  const brows = new Mesh(mergeAll(out), white);
  brows.name = 'scholar brows';
  brows.castShadow = true;
  G.add(brows);

  // --- the spectacles: round brass rims low on his nose, a bridge, the arms back to his ears ---
  {
    const R = 16, y = 105, z = 98, rimGeo = shapes.torus(R * HEAD_MM, 1.05 * HEAD_MM, 8, 32);
    for (const s of [1, -1]) {
      const at = toGroup(s * 31, y, z);
      const rimMesh = new Mesh(rimGeo, brass);
      rimMesh.position.copy(at);
      rimMesh.rotation.y = s * 0.1;
      rimMesh.name = 'scholar spectacles';
      G.add(rimMesh);
      const lens = new Mesh(shapes.circle(R * HEAD_MM, 24), glass);
      lens.position.copy(at); lens.rotation.y = s * 0.1;
      lens.castShadow = false;
      lens.name = 'scholar lens';
      G.add(lens);
      // (the arm from the rim's outer edge back over the ear)
      const arm = [V(s * 48, y + 1, z - 2), V(s * 60, y + 4, 60), V(s * 66, y + 4, 20), V(s * 64, y - 8, 2)].map(toG);
      const pin = shapes.cylinder(1.6 * HEAD_MM, 1.6 * HEAD_MM, 5 * HEAD_MM, 10).translate(arm[0].x, arm[0].y, arm[0].z);
      const hinge = cord([V(s * 44, y + 1, z - 1), V(s * 48, y + 1, z - 2)].map(toG), 1.4 * HEAD_MM, false, 3);
      G.add(Object.assign(new Mesh(mergeAll([hinge, pin, cord(arm, 0.9 * HEAD_MM, false, 16)]), brass), { name: 'scholar spectacles arm' }));
      yield;
    }
    const bridge = [V(-17, y + 2, z), V(-6, y + 7, z + 6), V(6, y + 7, z + 6), V(17, y + 2, z)].map(toG);
    G.add(Object.assign(new Mesh(cord(bridge, 0.9 * HEAD_MM, false, 12), brass), { name: 'scholar spectacles bridge' }));
  }
  yield;
  const say = speakingMouth(head, 'scholar', rowsSurface);
  return (pose) => {
    const { open, round, smile, brow } = pose;
    say(pose);
    brows.position.y = brow * 4 * HEAD_MM;
    brows.rotation.z = brow * 0.022;
    brows.position.x = 132 * HEAD_MM * brows.rotation.z;
    moustache.position.y = (smile * 1.7 + open * 0.8) * HEAD_MM;
    moustache.position.z = (round * 1.6 + open * 0.4) * HEAD_MM;
    // Rotate about ear height. Turning about the base of the head pushed the roots through his cheeks.
    jaw.rotation.x = open * 0.021;
    jaw.position.y = -open * 4.2 * HEAD_MM;
    jaw.position.z = -open * 2.4 * HEAD_MM;
  };
}

/** Geometries merged into one (their positions, normals, uvs and colours). */
export function mergeAll(geos: Geometry[]): Geometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u.getX(i), u.getY(i)); col.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
    g.dispose();
  }
  const out = new Geometry();
  out.setAttribute('position', floats(pos, 3));
  out.setAttribute('normal', floats(nor, 3));
  out.setAttribute('uv', floats(uv, 2));
  out.setAttribute('color', floats(col, 3));
  out.setIndex(idx);
  return out;
}

let beardTex: CanvasTexture | null = null;
/** The beard's body: white hair running down it, streaked grey (its uvs run down it, about 40 to a metre). */
function beardMap(): CanvasTexture {
  if (beardTex) return beardTex;
  const W = 128, H = 256, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, rng = mulberry(17);
  c.fillStyle = '#b8b4ac';
  c.fillRect(0, 0, W, H);
  for (let k = 0; k < 900; k++) {
    const x = rng() * W, l = 150 + rng() * 105, w = 0.6 + rng() * 1.4, wave = (rng() - 0.5) * 6;
    c.strokeStyle = `rgb(${l},${l - 3},${l - 8})`;
    c.lineWidth = w;
    c.beginPath();
    const y0 = rng() * H, len = 30 + rng() * 120;
    for (let y = 0; y <= len; y += 6) {
      const xx = x + Math.sin((y0 + y) / 30 + k) * wave, yy = (y0 + y) % H;
      if (y === 0 || yy < 6) c.moveTo(xx, yy); else c.lineTo(xx, yy);
    }
    c.stroke();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  beardTex = t;
  return t;
}

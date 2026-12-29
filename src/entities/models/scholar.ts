// Brother Hollis, the library's scholar (world/houses/library.ts seats him at his reading table; data/houses.ts `scholar` is
// where he's talked to). An elderly librarian in a long ink-blue coat, with swept-back silver hair, a white moustache,
// bushy brows and round brass spectacles: his head and his body in its clothes are grown for him off the page (person/),
// and he isn't shown till he has them. His rig and his hands' joints are the heroes' own, which that body follows; the
// page he turns alone is made here. He reads in a loop that never snaps (`SCHOLAR_LOOP` long: every
// motion in it is a whole number of turns of it, or a pulse that is still at both its ends): his eyes and head run along
// each line and down the page, now and then he turns a page, strokes his beard, pushes his spectacles up or leans in to
// look closer; he breathes all the while. A hero coming near is glanced up at, and while he's talked to he looks up and
// holds the hero's eye, his reading slowed nearly to a stop.
import {
  Attribute, BackSide, FrontSide, Geometry, LitMaterial, Mat4, Material, Maths, Mesh, Node, Quat, Vec2, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { buildHumanoid, reachArm, resetPose, type Joints } from './rig';
import type { Seat } from './calmLegs';
import { seatOf } from './chairSeat';
import { FolkGait } from './folkGait';
import type { FootShape } from './ik';
import { stripRig } from './shapes';
import { toGroup } from './head';
import type { GrownHead } from './person/growing';
import { headSpot } from './person/headSpot';
import { Worn, type Staged } from './person/worn';
import { jointsOf, layOn, pinch, poseHand, type Board, type RoundEnd, type HandJoints } from './hands';
import { turnedPage, type BookShape } from './book';
import { built } from './steps';
import { clamp, damp, lerp, smooth } from '../../util';
import { tunable } from '../../core/tuning';
import type { SpeechPose } from '../../audio/hollis/poses';

/** how long his reading loop is (s): the page turns, the beard, the spectacles and the lean all come round in it */
export const SCHOLAR_LOOP = 64;
/** where the front of his spectacles is on his head's joint (m), which his head is set by */
const SPECTACLES = new Vec3(0, 0.10937, 0.11149);
/** how far his feet reach from the rig's ankles (m): the shoes his walk and his rounds were made on */
const FEET: FootShape = { sole: 0.079909, toe: 0.175, heel: 0.05 };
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
/** how long his hand takes down from his beard or his spectacles as he looks up at the hero (s) */
const HAND_DOWN = 1.2;
/** his nod as he says a line while talked to: how long it takes (s), how far down his head goes at its deepest (rad),
 *  and the neck's share of it */
const NOD = { time: 0.55, pitch: 0.14, neck: 0.35 };
/** how far down his head goes on his neck, sat (rad): over the page he reads, his eyes going down the rest of the way;
 *  over the chess board; and looking up from the page to muse. Bowed over the page as over the board, his brows sloped
 *  to his nose and he glowered: he reads 14 degrees less bowed (from the owner, by pictures, #1724) */
const HEAD_DOWN = { page: 0.2 - 14 * Math.PI / 180, board: 0.2, muse: -0.12 };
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
 *  hand, and at 30, 2.6 cm over it, the coat came up through his palm as he dropped onto his chair, 1.7 cm deep). It's let go of between `until` and `gone` (`act.sit`).
 *  Its slope from heel to fingers turns his hand, so that's no steeper than `steep` and comes slower (`turns`, 1/s): a
 *  fold of the coat he wears come under his fingers turned his wrist 20 degrees in a frame.
 *  `round`: how far out it goes round his lap to his seat (at 0.08 his fingers came out through his coat's side as he
 *  dropped onto his chair, a few frames), `wide` and `long`: half the cloth it lies on, `near`: how
 *  near its heel's and its fingers' ends a point of the cloth is read (m).
 *  Set 30 cm over the knee, to clear a coat that stood out there, his hands hung in the air as he rose. */
const ON_THIGHS = tunable('scholarOnThighs', {
  low: 0.8, high: 0.45, off: 0.09, over: 0.028, eases: 45, out: 0.01, in: 0.12, palm: 0.085, until: 0.3, gone: 0.06,
  round: 0.18, wide: 0.05, long: 0.05, near: 0.02, steep: 0.5, turns: 18,
});
/** how much of the rise his sat pose still has a share in (`act.sit` from 1 down to this) */
const SEAT_BLEND = 0.62;
/** a harness's planted faults (`lab scholar --canary`): his pose jumped from sat to standing, and not followed; his
 *  hands laid on his thighs a set way off the bone, his coat unread */
export const scholarPlant = { noSeatBlend: false, coatUnfelt: false };
/** how fast his pose follows what it's set to each frame (1/s): on his feet, and sat (his fingers on the page he turns
 *  kept close); how long after he sits it's let go of (s); and the fastest a joint of him turns on his feet (rad/s:
 *  where one hold handed on to another, a hand turned 12 to 37 degrees in a frame). Set straight to it, each new beat
 *  of his rounds began with a jump: from play, "lagged, not smooth continuation" */
export const FOLLOW = { up: 14, settle: 0.8, most: Maths.degToRad(450), speeds: Maths.degToRad(15000) };
/** how long a hand is drawn into a hold begun or changed, from where his pose's follow has it (s: from a pinch to flat fingers his thumb turns near half round, and over half a second it turned 10 degrees a frame) */
export const HOLD_IN = 0.9;
/** how far up and back toward him a sat hand arcs on its way from the table to his chair's seat and back (m) */
/** a sat hand's way between his book and his chair's seat (`sitWay`): how far through it (a share) it's come across
 *  to the seat's place, and from where it goes down to the seat's height; how far it lifts off on the way (m), and how
 *  much higher (`elbow`) and how far out from his side (`out`; less than 0: in behind his ribs) his elbow points midway
 *  (slopes: out by 0.4 or more, both elbows stood out at his shoulders, found by reviewers of the clips), and how far he
 *  leans with them (rad; less than 0: he sits up as they come up past the table's edge). */
const SIT_WAY = tunable('scholarSitWay', { across: 0.6, down: 0.55, lift: 0.05, elbow: -0.3, out: -0.3, lean: -0.12 });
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
  /** what he does has his eyes: he glances up at no hero meanwhile */
  minds?: boolean;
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
export interface Pinch extends RoundEnd { board: number; thick: number; end: number; open?: number }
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
  /** The current syllable and expression. */
  say(pose: SpeechPose): void;
  /** his root: stand it on the chair's seat, facing the table (+z) */
  root: Node;
  /** the joint his head is on */
  readonly head: Node;
  /** what he's doing (his rounds set it; sat at his table by default) */
  readonly act: ScholarAct;
  beginSpeech(): Staged;
  /** The head grown for him put on once it's compiled (person/worn.ts); `closeUp`: he's pictured. */
  wear(grown: GrownHead, closeUp?: boolean): Promise<void>;
  /** his head once it has come, and his face now */
  readonly worn: Worn;
  /** his pose for the frame: `hero` where the local hero is (world space) or null, `talking` while he's talked to,
   *  `said` how many lines he's said (each new one a nod, as he's looking up) */
  update(dt: number, hero: Vec3 | null, talking: boolean, said?: number): void;
  /** how far into his loop he is (s), for the lab's pictures at set points of it */
  loopAt: number;
  /** his walk's legs, and how many times his feet were set afresh (the lab reads both, as Bertram's) */
  readonly gait: FolkGait;
  /** what is made for him here: the page he turns, front and back (the lab reads it) */
  readonly parts: Mesh[];
  /** the table he reads at, in his frame (`ScholarBook.table`) */
  readonly table: ScholarBook['table'];
  /** the book he reads (its page blocks), the page he turns (shown only while it's turned) and his hands (the lab
   *  reads the page against the blocks and his fingertips against what they rest on) */
  readonly book: ScholarBook;
  readonly page: Mesh;
  readonly hands: HandJoints[];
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

/**
 * Brother Hollis, built on `book`'s table, without his head and his body: they're grown for him off the page (person/),
 * and he isn't shown till he has them.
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
  // --- the rig, sat: hips on the seat, thighs ahead, shins down to the floor ---
  // (an old scholar's shoulders, where his own were measured: a hero's stood his sleeves 6 cm off his coat's sides)
  // (its stand-in capsules stripped at once, in any material there is)
  const j: Joints = buildHumanoid({ skin: book.prints[0].material as Material }, { shoulderW: 0.178, shoulderY: 0.31 });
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

  const spot = headSpot(j.head, { front: SPECTACLES });

  // --- his hands: their joints alone, his body's own bent as they are ---
  const handL = jointsOf(j.handL, 1), handR = jointsOf(j.handR, -1);
  const worn = new Worn({
    who: 'hollis', root: j.root, head: j.head, spot, body: { joints: j, hands: [handL, handR], sole: FEET.sole },
  });
  yield;

  const parts: Mesh[] = [];
  const add = (geo: Geometry, mat: Material, on: Node, name: string, cast = true) => {
    const m = new Mesh(geo, mat);
    m.name = `scholar ${name}`;
    m.castShadow = cast; m.receiveShadow = true;
    on.add(m);
    parts.push(m);
    return m;
  };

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
  const { eyes } = spot;
  let loop = 7, gaze = 0, gazeWant = 0, minding = 0, gazeUntil = -1, nextGlance = 0, clock = 0, holding = 0;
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
    j.root.worldToLocal(spot.place.localToWorld(toGroup(x, y, z, out)));
  /** a hand set to `turn` (his frame) at the end of its posed arm */
  const setHand = (hand: Node, turn: Quat) => {
    hand.parent!.getWorldQuaternion(qp);
    j.root.getWorldQuaternion(qa);
    hand.quaternion.copy(qp.invert().multiply(qa).multiply(turn));
  };
  const chestLocal = (v: Vec3) => j.chest.worldToLocal(j.root.localToWorld(v));

  const act: ScholarAct = { sit: 1, walk: 0, look: null, handL: null, handR: null, reachL: 0, reachR: 0, grip: 0 };
  function update(dt: number, heroAt: Vec3 | null, talking: boolean, said = 0): void {
    if (act.sit < 1) {
      if (act.sit > 0) feelCoat(dt);
      standing(dt, heroAt, talking, said);
      follow(dt, scholarPlant.noSeatBlend ? 0 : FOLLOW.up, 0, scholarPlant.noSeatBlend ? Infinity : FOLLOW.most, true);
      plantHands();
      holdAsDrawn(dt);
      satFor = 0;
      return;
    }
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
    // After the neck settles, each eye converges on the same point in the shot.
    if (act.presenting && act.look) {
      spot.place.updateWorldMatrix(true, false);
      for (const eye of eyes) {
        const aim = spot.place.worldToLocal(tmp.copy(act.look)).sub(eye.position);
        eye.rotation.set(clamp(-Math.atan2(aim.y, aim.z), -0.32, 0.25),
          clamp(Math.atan2(aim.x, Math.hypot(aim.y, aim.z)), -0.46, 0.46), 0);
      }
    }
  }
  let satFor = 0;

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
      if (held) pinch(hand, held.board, held.thick, held.end, held.open, held);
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
    // (one who came close while he minded his hands is looked up at once they're done)
    const cameClose = heroClose && !wasClose && clock > gazeUntil && !act.minds;
    if (!act.minds || !heroClose) wasClose = heroClose;
    const walking = act.walk > GLANCE.walking;
    if (talking) gazeWant = 1;
    else if (walking || act.minds) { gazeWant = 0; gazeUntil = clock; }
    else if (cameClose) { gazeWant = 1; gazeUntil = clock + GLANCE.hold; nextGlance = clock + GLANCE.hold + GLANCE.rest; }
    else if (heroNear && clock > nextGlance) { gazeWant = GLANCE.small; gazeUntil = clock + GLANCE.hold; nextGlance = clock + GLANCE.hold + GLANCE.rest; }
    else if (clock > gazeUntil) gazeWant = 0;
    if (!heroAt) gazeWant = 0;
    // (and back to his way at once as he sets off: looked back slowly, he walked on still turned to the hero who'd stood
    // in his way)
    gaze = damp(gaze, gazeWant, gazeWant > gaze ? 3.2 : walking ? 14 : act.minds ? 5 : 2.2, dt);
    minding = clamp(minding + (gazeWant === 1 ? dt : -dt) / HAND_DOWN, 0, 1);
  };

  let grip = 0;
  /** his legs: the heroes' walk, as every folk figure's (folkGait.ts) */
  const gait = new FolkGait(j, FEET, CALM);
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
    const { off, slope } = clothUnder[sd];
    thighFingers.copy(down).addScaledVector(side, -ON_THIGHS.in).normalize().addScaledVector(out, slope).normalize();
    thighPalm.copy(out).multiplyScalar(-1).addScaledVector(down, slope).normalize();
    return hip.addScaledVector(down, at).addScaledVector(out, off + ON_THIGHS.over)
      .addScaledVector(side, ON_THIGHS.out).addScaledVector(thighFingers, -ON_THIGHS.palm);
  };
  /** how far off each thigh's bone his coat lies under his palm (m, by its side), and its slope from heel to fingers */
  const clothUnder: Record<number, { off: number; slope: number }> = {
    1: { off: ON_THIGHS.off, slope: 0 }, [-1]: { off: ON_THIGHS.off, slope: 0 },
  };
  /** the same as last felt, which that follows: eased once, a fold come under his palm turned his wrist 700°/s at once */
  const clothFelt = { 1: { ...clothUnder[1] }, [-1]: { ...clothUnder[-1] } } as typeof clothUnder;
  /** Where his coat lies under each hand on his thighs, read as he and it were last drawn, and eased (with none read, his
   *  left was in his coat to the cuff as he pushed himself up). */
  const feelCoat = (dt: number): void => {
    const coat = worn.real?.body;
    if (!coat || scholarPlant.coatUnfelt) {
      for (const under of [clothUnder[1], clothUnder[-1]]) Object.assign(under, { off: ON_THIGHS.off, slope: 0 });
      return;
    }
    const points = coat.overLap();
    for (const sd of [1, -1]) {
      const { hip, down, out, at } = thighLine(sd, act.sit);
      const from = hip.addScaledVector(V(sd, 0, 0), ON_THIGHS.out), along = down, off = out;
      const across = new Vec3().crossVectors(along, off), farthest = [0, 0, 0];
      for (let i = 0; i < points.length; i += 3) {
        tmp.set(points[i], points[i + 1], points[i + 2]).sub(from);
        // (under its heel, its fingers, and their tips: read under the first two alone, the tips were in the coat)
        const past = tmp.dot(along) - at, end = past < 0 ? 0 : past < 1.5 * ON_THIGHS.long ? 1 : 2;
        if (Math.abs(past - ON_THIGHS.long * (end ? end : -1)) > ON_THIGHS.near) continue;
        if (Math.abs(tmp.dot(across)) > ON_THIGHS.wide) continue;
        farthest[end] = Math.max(farthest[end], tmp.dot(off));
      }
      const [heel, tips] = farthest.map((far) => far || ON_THIGHS.off), { eases, long, steep, turns } = ON_THIGHS;
      const ends = farthest[2];
      const slope = clamp((tips - heel) / (2 * long), -steep, steep), felt = clothFelt[sd], under = clothUnder[sd];
      felt.slope = damp(felt.slope, slope, turns, dt);
      under.slope = damp(under.slope, felt.slope, turns, dt);
      // (as high as clears the cloth at both its ends, turned as it is by now: at their middle, his fingertips were in
      // the coat as it tipped faster than his hand)
      felt.off = damp(felt.off, Math.max(heel + under.slope * long, tips - under.slope * long, ends - 2 * under.slope * long), eases, dt);
      under.off = damp(under.off, felt.off, eases, dt);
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
    // (his hand let down from his beard or his spectacles as he looks up at the hero: held there it went up with his
    // face, its fingers in his mouth as he talked)
    const up = 1 - smooth(minding);
    const muse = span(t, ...BEATS.muse, 1.2), beard = up * span(t, ...BEATS.beard, 1.4), specs = up * span(t, ...BEATS.specs, 1.5);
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
    // (sat up a little as his hands go between his book and his chair's seat)
    const onWay = (aim: HandAim | null, reach: number) => (aim ? Math.sin(Math.PI * smooth(clamp(reach, 0, 1))) : 0);
    if (!act.atChess && !act.presenting) j.spine.rotation.x += SIT_WAY.lean * (onWay(act.handL, act.reachL) + onWay(act.handR, act.reachR)) / 2;
    // (a turn of the shoulders to the page he reads, and as he reaches across to turn one)
    j.chest.rotation.y = pageYaw * 0.15 * (1 - gaze) - turning * 0.06;
    const bowed = lerp(act.atChess ? HEAD_DOWN.board : HEAD_DOWN.page, HEAD_DOWN.muse, muse);
    let neckX = 0.1 - lean * 0.04, headX = bowed + down * 0.1 - specs * 0.08, headY = (pageYaw * 0.6 + across * 0.05) * reading;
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
    // (and up midway, his forearm clear of the table's top)
    const midL = Math.sin(Math.PI * sitHoldL), midR = Math.sin(Math.PI * sitHoldR);
    poleL.lerp(tmp.set(lerp(1, SIT_WAY.out, midL), drop + SIT_WAY.elbow * midL, -0.8).normalize(), sitHoldL);
    poleR.lerp(tmp.set(-lerp(1, SIT_WAY.out, midR), drop + SIT_WAY.elbow * midR, -0.8).normalize(), sitHoldR);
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

  // (posed at his table once, on his feet, and at his table again, his feet set under him)
  loop = 5;
  update(0, null, false);
  yield;
  act.sit = 0;
  standing(0, null, false, 0);
  act.sit = 1;
  gait.place();
  yield;
  loop = 7;
  update(0, null, false);

  return {
    root: j.root,
    gait,
    head: j.head,
    beginSpeech: () => worn.scene(),
    say: (pose) => worn.say(pose),
    wear: (grown, closeUp) => worn.wear(grown, closeUp),
    worn,
    act,
    table: book.table,
    book,
    page,
    hands: [handL, handR],
    get holding() { return holding; },
    get calm() { return calm; },
    update(dt, heroAt, talking, said) {
      update(dt, heroAt, talking, said);
      // (the chair itself, as he comes down onto it: guessed under him, it was 30 cm ahead of the real one as he backed
      // into it, came up in his coat's tails and threw them past his hip in spikes)
      worn.satOn = seatOf(act.chair ?? null, j.root.getWorldPosition(tmp));
      worn.frame(dt);
    },
    get loopAt() { return loop; },
    set loopAt(v: number) { loop = ((v % SCHOLAR_LOOP) + SCHOLAR_LOOP) % SCHOLAR_LOOP; },
    parts,
  };
}

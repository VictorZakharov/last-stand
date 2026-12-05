// A hero reading a book held open before him (the library's study, #964: game/study.ts), laid over the pose his model
// has taken: Brother Hollis's standing read (world/scholarRounds.ts `readPose`, `readHands`) on a hero's rig, in his
// time. The open book before his chest, tipped toward him; each hand under a board by its outer edge, its palm on the
// back of the cover and its fingers up it (Hollis's left palm under the spine, solved within a hero's ranges, turned
// his forearm past them); his back bent a little and his head bowed to it, running along each line in Hollis's time
// (a line every `LINE` s) and down the page, a page turned now and then by his right hand. Taken up from a table: his
// hands go to the book where it lies, and it's brought up to read. Its arms are solved within the body's ranges
// (`solveArm`): dev builds report none past them as he reads (`lab insights --pose`).
import { Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { solveArm } from './armIK';
import { OPEN_SIZE, OPEN_UNDER, PALM_UNDER, newBookHand, openBookHands } from './bookHold';
import { layOn, poseHand, type Hand } from './hands';
import type { Joints } from './rig';
import { smooth } from '../../util';
import { tunable } from '../../core/tuning';

/** Hollis's reading loop and a line of it (models/scholar.ts `SCHOLAR_LOOP` 64 s, 20 lines) */
const LOOP = 64, LINE = LOOP / 20;
/** Where he holds the open book (`--tune readPose.<field>=...` in the lab): from the middle of his shoulders (m, his
 *  frame: ahead and down: up at his chest and near him, as Hollis lifts his to his eyes; at 0.17 down and 0.3 ahead his
 *  head was bowed 50 degrees to it, his chin on his chest, from Kenneth's play: "he is looking down too much"), how far
 *  its pages tip toward him from lying flat (rad: Hollis's `READ_TILT` from upright, 0.96, as a tip from flat), and how
 *  far his head bows from his chest at most (rad: his eyes look the rest of the way down). His hands on it are Hollis's
 *  (`bookHold.ts`). */
export const READ_HOLD = tunable('readPose', { ahead: 0.27, down: 0.08, tip: Math.PI / 2 - 0.96, bow: 0.42 });
/** a harness's planted faults (`lab insights --canary`): the open book held flat, its pages to the ceiling; each hand
 *  turned half round on its forearm, as the old hold's were; the book held low and far with his head bowed to it as far
 *  as it takes, as it was; him held still as he reads, no breath and his eyes on nothing */
export const readPlant = { flat: false, handsTurned: false, headDown: false, still: false };
/** the old hold the `headDown` plant puts back: the book from his shoulders (m, ahead and down) */
const OLD_HOLD = { ahead: 0.3, down: 0.17 };
/** how far he bends to the book: at his spine and his chest while he reads (rad), more as he reaches down to a table
 *  for it, by how far under his shoulders it lies (rad a metre: at 0.55 he stood near upright over a table and his arm
 *  fell short of its book, at 1.5 he folded double over it), and leant in toward a book further from him along the
 *  floor than `near` (m, rad a metre), all of it `most` at most (rad): a shelf's book 0.69 m off, his hand fell 6 cm
 *  short as he pushed it home */
const BEND = tunable('readBend', { spine: 0.06, chest: 0.05, reach: 0.9, near: 0.35, far: 2, most: 0.9 });
/** a page turned: every so many s, taking so long, his right hand lifted and across (Hollis's every 21 s of his
 *  64 s loop; a hero reads a book 6 to 13 s, and turned none: he stood "frozen", from Kenneth's clip) */
const TURN = { every: 7, takes: 1.6, lift: 0.06, across: 0.15 };
/** his breath while he reads: its time (s), and how far his chest and his spine rise and fall with it (rad) */
const BREATH = { every: 4.2, chest: 0.018, spine: 0.01 };
/** his eyes on the page: how far down they turn at most for what his head doesn't bow (rad), and how far along a line
 *  they run from its middle (rad), more than his head does */
const EYES = { down: 0.5, along: 0.16 };

/** What the reading overlay is given each frame. */
export interface Reading {
  /** the open book's place and turn (world): where it's read, or on its way up from the table */
  at: Vec3;
  turn: Quat;
  /** how far his arms have gone from his model's pose to the book (0 to 1) */
  reach: number;
  /** how far into reading he is: his head bowed and running the lines (0 to 1) */
  read: number;
  /** the time he's read (s), for his lines and page turns */
  t: number;
  /** the open book's size (m: `OPEN_SIZE` by its scale), and his hand's length (m: its wrist to its middle finger's
   *  tip, read off his hands as they're posed), for its hold */
  size: Vec3;
  hand: number;
  /** each hand's own aim in place of the open book's hold (a hand to a shelf's book, both on a shut one's boards): a
   *  hand absent is left as his model posed it; none at all, both hold the open book */
  hands?: { L?: HandGoal | null; R?: HandGoal | null };
}

/** A hand's aim (world): where its wrist goes, the way its fingers point and its palm faces, how far it's gone to it
 *  (0 to 1), and the board its fingers lie on there (none: open and easy) */
export interface HandGoal {
  wrist: Vec3; fingers: Vec3; palm: Vec3; reach: number;
  board?: { at: Vec3; normal: Vec3 } | null;
}

const _mid = new Vec3(), _a = new Vec3(), _b = new Vec3(), _f = new Vec3(), _l = new Vec3();
const _x = new Vec3(), _y = new Vec3(), _z = new Vec3(), _up = new Vec3(), _w = new Vec3();
const _w2 = new Vec3(), _q = new Quat(), _m = new Mat4(), _pole = new Vec3(), _head = new Vec3();
const UP = new Vec3(0, 1, 0);
const _qTurned = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI);

/** His frame's ahead and left (world), and the middle of his shoulders (world). */
function frame(j: Joints): void {
  j.root.updateMatrixWorld(true);
  _f.set(0, 0, 1).transformDirection(j.root.matrixWorld).setY(0).normalize();
  _l.set(1, 0, 0).transformDirection(j.root.matrixWorld).setY(0).normalize();
  j.shoulderL.getWorldPosition(_a);
  j.shoulderR.getWorldPosition(_b);
  _mid.addVectors(_a, _b).multiplyScalar(0.5);
}

/** Where `j`'s hero holds an open book to read it (world), into `at` and `turn`. */
export function readHold(j: Joints, at: Vec3, turn: Quat): void {
  frame(j);
  const ahead = readPlant.headDown ? OLD_HOLD.ahead : READ_HOLD.ahead;
  const down = readPlant.headDown ? OLD_HOLD.down : READ_HOLD.down;
  at.copy(_mid).addScaledVector(_f, ahead).addScaledVector(UP, -down);
  // (its x across to his right, its y its pages' face tipped toward him, its z up the page away from him)
  _x.copy(_l).negate();
  const tip = readPlant.flat ? 0 : READ_HOLD.tip;
  _y.copy(UP).multiplyScalar(Math.cos(tip)).addScaledVector(_f, -Math.sin(tip)).normalize();
  _z.crossVectors(_x, _y);
  turn.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** the hand joint's turn (world) for a hand whose palm faces `palm` with its fingers along `fingers` (the rig's hand:
 *  its fingers down its -y, its palm its -z) */
function handTurn(fingers: Vec3, palm: Vec3, out: Quat): Quat {
  const fy = _a.copy(fingers).normalize().negate();
  const fz = _b.copy(palm).negate().addScaledVector(fy, -_b.copy(palm).negate().dot(fy)).normalize();
  const fx = _w.crossVectors(fy, fz);
  return out.setFromRotationMatrix(_m.makeBasis(fx, fy, fz));
}

/** each joint the overlay turns, and its turn as his model left it (to ease from) */
const JOINTS = ['spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR'] as const;
const posed = new Map<string, Quat>(JOINTS.map((k) => [k, new Quat()]));

/** `joint` eased from its turn as posed (`from`) to the one it has now, by `k` (a quaternion slerped into itself as
 *  `slerpQuaternions`' end is overwritten first, and gives back its start) */
function ease(joint: Node, from: Quat, k: number): void {
  if (k >= 1) return;
  _q.copy(joint.quaternion);
  joint.quaternion.copy(from).slerp(_q, k);
}

/** a goal's vectors, made once each (a pose's goals are written into these, never made a frame) */
export const newGoal = (): HandGoal => ({ wrist: new Vec3(), fingers: new Vec3(), palm: new Vec3(), reach: 0, board: { at: new Vec3(), normal: new Vec3() } });

/** each hand's aim on the open book as Hollis holds it, made once */
const onBook = { L: newBookHand(), R: newBookHand() };

/**
 * Each hand's aim holding the open book at `at`, turned `turn` (world), its size `size`, as he reads it, into `out`:
 * Hollis's hold (`openBookHands`), each palm behind the cover and its fingers up it, laid on it; `t` and `read` turn a
 * page now and then with his right hand, lifted off the cover and across toward the spine and back.
 */
export function openHold(at: Vec3, turn: Quat, size: Vec3, hand: number, t: number, read: number,
  out: { L: HandGoal; R: HandGoal }): void {
  openBookHands(at, turn, size, OPEN_UNDER + PALM_UNDER, onBook, hand);
  _x.set(1, 0, 0).applyQuaternion(turn);
  _y.set(0, 1, 0).applyQuaternion(turn);
  // (the first turn half a round in: a reader reads the page he opened to first)
  const into = (t + TURN.every / 2) % TURN.every, turning = into < TURN.takes ? Math.sin((Math.PI * into) / TURN.takes) * smooth(read) : 0;
  for (const side of ['L', 'R'] as const) {
    const goal = out[side], hand = onBook[side];
    goal.wrist.copy(hand.wrist);
    goal.fingers.copy(hand.fingers).normalize();
    goal.palm.copy(hand.palm);
    goal.reach = 1;
    goal.board ??= { at: new Vec3(), normal: new Vec3() };
    goal.board.at.copy(at).addScaledVector(_y, -OPEN_UNDER);
    goal.board.normal.copy(_y).negate();
    if (side === 'R' && turning > 0) {
      goal.wrist.addScaledVector(_y, TURN.lift * turning).addScaledVector(_x, -TURN.across * turning);
      goal.fingers.addScaledVector(_x, -0.5 * turning).normalize();
      if (turning > 0.3) goal.board = null;
    }
  }
}

const _scale = new Vec3();
/** each head's eyeballs (models/head.ts names them), found once */
const EYEBALLS = new WeakMap<Node, Node[]>();

/** `head`'s eyeballs, found the first time it's asked for them */
export function eyesOf(head: Node): Node[] {
  let eyes = EYEBALLS.get(head);
  if (!eyes) {
    eyes = [];
    head.traverse((o) => { if (o.name === 'eye') eyes!.push(o); });
    EYEBALLS.set(head, eyes);
  }
  return eyes;
}

/** `h`'s length from its wrist to its middle finger's tip (m, as built: its joint to the finger's root, and the
 *  finger's bones) */
export function handLength(h: Hand): number {
  const finger = h.f[2];
  h.vis.updateWorldMatrix(true, true);
  const k = h.vis.getWorldScale(_scale).x;
  const root = finger.j[0].getWorldPosition(_w).distanceTo(h.vis.getWorldPosition(_w2));
  return root + finger.len.reduce((sum, bone) => sum + bone, 0) * k;
}

/** goal `a` taken `k` of the way to `b`, into `out` (its board `b`'s once past half way) */
export function mixGoal(a: HandGoal, b: HandGoal, k: number, out: HandGoal): HandGoal {
  out.wrist.lerpVectors(a.wrist, b.wrist, k);
  out.fingers.lerpVectors(a.fingers, b.fingers, k).normalize();
  out.palm.lerpVectors(a.palm, b.palm, k).normalize();
  out.reach = a.reach + (b.reach - a.reach) * k;
  out.board = k < 0.5 ? a.board : b.board;
  return out;
}

const holding = { L: newGoal(), R: newGoal() };

/** `r` laid over `j`'s pose (his model has just posed him), his hands `hands` (laid on what they hold once there). */
export function readingPose(j: Joints, hands: { L: Hand; R: Hand } | undefined, r: Reading): void {
  if (r.reach <= 0) return;
  for (const k of JOINTS) posed.get(k)!.copy(j[k].quaternion);
  frame(j);
  // --- his back: a little bent over the book, more while it's low (on its table) ---
  const low = Math.max(0, _mid.y - READ_HOLD.down - r.at.y);
  const far = Math.max(0, Math.hypot(r.at.x - _mid.x, r.at.z - _mid.z) - BEND.near);
  const lean = Math.min(BEND.most, low * BEND.reach + far * BEND.far);
  const reach = smooth(Math.min(1, r.reach));
  // (and his breath, as he reads: a man still as a statue reads as frozen)
  const breath = readPlant.still ? 0 : Math.sin((Math.PI * 2 * r.t) / BREATH.every) * smooth(Math.min(1, r.read));
  j.spine.rotation.set(BEND.spine + lean * 0.6 + breath * BREATH.spine, 0, 0);
  j.chest.rotation.set(BEND.chest + lean * 0.4 - breath * BREATH.chest, 0, 0);
  for (const k of ['spine', 'chest'] as const) ease(j[k], posed.get(k)!, reach);
  j.root.updateMatrixWorld(true);
  // --- his hands: on the open book as he reads it, or each its own aim (a shelf's book, a shut one's boards) ---
  if (hands) r.hand = handLength(hands.R);
  if (!r.hands) openHold(r.at, r.turn, r.size, r.hand, r.t, r.read, holding);
  const goals = r.hands ?? holding;
  for (const side of ['L', 'R'] as const) {
    const goal = goals[side], left = side === 'L';
    if (!goal || goal.reach <= 0) continue;
    handTurn(goal.fingers, goal.palm, _q);
    // (the canary's: turned half round about the fingers' way, the palm away from what it holds)
    if (readPlant.handsTurned) _q.multiply(_qTurned);
    // (his elbows down at his sides, a little out and back)
    _pole.set(left ? 0.3 : -0.3, -1, -0.3).transformDirection(j.root.matrixWorld);
    solveArm(j, left, { wrist: goal.wrist.clone(), hand: _q.clone(), pole: _pole.clone(), keep: 20 });
    const k = smooth(Math.min(1, goal.reach)) * reach;
    for (const joint of left ? (['shoulderL', 'elbowL', 'handL'] as const) : (['shoulderR', 'elbowR', 'handR'] as const)) {
      ease(j[joint], posed.get(joint)!, k);
    }
  }
  j.root.updateMatrixWorld(true);
  // (his fingers laid on what they hold once his hands are there; open and easy on their way)
  if (hands) {
    for (const side of ['L', 'R'] as const) {
      const goal = goals[side];
      if (!goal || goal.reach <= 0) continue;
      if (goal.board && goal.reach * reach > 0.85) layOn(hands[side], goal.board);
      else poseHand(hands[side], 0.3, 0.15);
    }
  }
  // --- his head: bowed to the book, running along each line and down the page as he reads ---
  j.head.getWorldPosition(_head);
  const dy = _head.y - r.at.y, flat = Math.hypot(r.at.x - _head.x, r.at.z - _head.z);
  const bowMost = readPlant.headDown ? Infinity : READ_HOLD.bow;
  const gaze = Math.atan2(dy, Math.max(0.05, flat)) - BEND.spine - BEND.chest;
  const pitch = Math.min(bowMost, gaze);
  const inLine = (r.t % LINE) / LINE, along = inLine < 0.85 ? inLine / 0.85 : 1 - (inLine - 0.85) / 0.15;
  const read = smooth(Math.min(1, r.read));
  const yaw = (along - 0.5) * 0.12 * read, down = ((r.t % (LINE * 6)) / (LINE * 6) - 0.5) * 0.06 * read;
  j.neck.rotation.set(pitch * 0.4, yaw * 0.4, 0);
  j.head.rotation.set(pitch * 0.6 + down, yaw * 0.6, 0);
  for (const k of ['neck', 'head'] as const) ease(j[k], posed.get(k)!, reach);
  // (his eyes down to the page the rest of the way his head doesn't bow, and along each line)
  for (const eye of eyesOf(j.head)) {
    eye.rotation.x = Math.min(EYES.down, Math.max(0, gaze - pitch)) * reach;
    eye.rotation.y = readPlant.still ? 0 : -(along - 0.5) * 2 * EYES.along * read;
  }
  j.root.updateMatrixWorld(true);
}

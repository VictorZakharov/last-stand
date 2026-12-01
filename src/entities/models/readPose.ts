// A hero reading a book held open before him (the library's study, #964: game/study.ts), laid over the pose his model
// has taken: Brother Hollis's standing read (world/scholarRounds.ts `readPose`, `readHands`) on a hero's rig, in his
// time. The open book before his chest, tipped toward him; each hand under a board by its outer edge, its palm on the
// back of the cover and its fingers up it (Hollis's left palm under the spine, solved within a hero's ranges, turned
// his forearm past them); his back bent a little and his head bowed to it, running along each line in Hollis's time
// (a line every `LINE` s) and down the page, a page turned now and then by his right hand. Taken up from a table: his
// hands go to the book where it lies, and it's brought up to read. Its arms are solved within the body's ranges
// (`solveArm`): dev builds report none past them as he reads (`lab insights --pose`).
import * as THREE from 'three';
import { solveArm } from './armIK';
import { layOn, poseHand, type Hand } from './hands';
import type { Joints } from './rig';
import { smooth } from '../../util';
import { tunable } from '../../core/tuning';

/** Hollis's reading loop and a line of it (models/scholar.ts `SCHOLAR_LOOP` 64 s, 20 lines) */
const LOOP = 64, LINE = LOOP / 20;
/** How he holds the open book (`--tune readPose.<field>=...` in the lab): where it is from the middle of his shoulders
 *  (m, his frame: ahead and down), how far its pages tip toward him from lying flat (rad: Hollis's `READ_TILT` from
 *  upright, 0.96, as a tip from flat); and each hand under a board by its outer edge, as a reader standing holds a book
 *  open (Hollis's left palm under the spine turned a hero's forearm past its range, 105 degrees over): how far out
 *  from the spine (m), how far up the page from its middle, how far under its origin the wrist is (its cover's
 *  underside 2 cm under, and the palm's depth), and how much each palm turns in toward the spine from facing straight
 *  up at the cover (a share). */
export const READ_HOLD = tunable('readPose', {
  ahead: 0.3, down: 0.17, tip: Math.PI / 2 - 0.96, edge: 0.13, up: -0.04, under: 0.045, palmIn: 0.8,
});
/** a harness's planted fault (`lab insights --canary`): the open book held flat, its pages to the ceiling */
export const readPlant = { flat: false };
/** how far he bends to the book: at his spine and his chest while he reads (rad), and more as he reaches down to a
 *  table for it, by how far under his shoulders it lies (rad a metre) */
const BEND = { spine: 0.06, chest: 0.05, reach: 0.55 };
/** a page turned: every so many s, taking so long, his right hand lifted and across */
const TURN = { every: LOOP / 3, takes: 1.6, lift: 0.06, across: 0.15 };

/** What the reading overlay is given each frame. */
export interface Reading {
  /** the open book's place and turn (world): where it's read, or on its way up from the table */
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  /** how far his arms have gone from his model's pose to the book (0 to 1) */
  reach: number;
  /** how far into reading he is: his head bowed and running the lines (0 to 1) */
  read: number;
  /** the time he's read (s), for his lines and page turns */
  t: number;
  /** each hand's own aim in place of the open book's hold (a hand to a shelf's book, both on a shut one's boards): a
   *  hand absent is left as his model posed it; none at all, both hold the open book */
  hands?: { L?: HandGoal | null; R?: HandGoal | null };
}

/** A hand's aim (world): where its wrist goes, the way its fingers point and its palm faces, how far it's gone to it
 *  (0 to 1), and the board its fingers lie on there (none: open and easy) */
export interface HandGoal {
  wrist: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3; reach: number;
  board?: { at: THREE.Vector3; normal: THREE.Vector3 } | null;
}

const _mid = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _f = new THREE.Vector3(), _l = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _up = new THREE.Vector3(), _w = new THREE.Vector3();
const _w2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _pole = new THREE.Vector3(), _head = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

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
export function readHold(j: Joints, at: THREE.Vector3, turn: THREE.Quaternion): void {
  frame(j);
  at.copy(_mid).addScaledVector(_f, READ_HOLD.ahead).addScaledVector(UP, -READ_HOLD.down);
  // (its x across to his right, its y its pages' face tipped toward him, its z up the page away from him)
  _x.copy(_l).negate();
  const tip = readPlant.flat ? 0 : READ_HOLD.tip;
  _y.copy(UP).multiplyScalar(Math.cos(tip)).addScaledVector(_f, -Math.sin(tip)).normalize();
  _z.crossVectors(_x, _y);
  turn.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** the hand joint's turn (world) for a hand whose palm faces `palm` with its fingers along `fingers` (the rig's hand:
 *  its fingers down its -y, its palm its -z) */
function handTurn(fingers: THREE.Vector3, palm: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  const fy = _a.copy(fingers).normalize().negate();
  const fz = _b.copy(palm).negate().addScaledVector(fy, -_b.copy(palm).negate().dot(fy)).normalize();
  const fx = _w.crossVectors(fy, fz);
  return out.setFromRotationMatrix(_m.makeBasis(fx, fy, fz));
}

/** each joint the overlay turns, and its turn as his model left it (to ease from) */
const JOINTS = ['spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR'] as const;
const posed = new Map<string, THREE.Quaternion>(JOINTS.map((k) => [k, new THREE.Quaternion()]));

/** `joint` eased from its turn as posed (`from`) to the one it has now, by `k` (a quaternion slerped into itself as
 *  `slerpQuaternions`' end is overwritten first, and gives back its start) */
function ease(joint: THREE.Object3D, from: THREE.Quaternion, k: number): void {
  if (k >= 1) return;
  _q.copy(joint.quaternion);
  joint.quaternion.copy(from).slerp(_q, k);
}

/** a goal's vectors, made once each (a pose's goals are written into these, never made a frame) */
export const newGoal = (): HandGoal => ({ wrist: new THREE.Vector3(), fingers: new THREE.Vector3(), palm: new THREE.Vector3(), reach: 0, board: { at: new THREE.Vector3(), normal: new THREE.Vector3() } });

/**
 * Each hand's aim holding the open book at `at`, turned `turn` (world), as he reads it, into `out`: under each board by
 * its outer edge, its palm on the back of the cover and its fingers up it, laid on it; `t` and `read` turn a page now
 * and then with his right hand, lifted off the cover and across toward the spine and back.
 */
export function openHold(at: THREE.Vector3, turn: THREE.Quaternion, t: number, read: number, out: { L: HandGoal; R: HandGoal }): void {
  _x.set(1, 0, 0).applyQuaternion(turn);
  _y.set(0, 1, 0).applyQuaternion(turn);
  _up.copy(UP).addScaledVector(_y, -_y.y).normalize();
  if (_up.lengthSq() < 1e-6) _up.set(0, 0, 1).applyQuaternion(turn);
  // (the first turn half a round in: a reader reads the page he opened to first)
  const into = (t + TURN.every / 2) % TURN.every, turning = into < TURN.takes ? Math.sin((Math.PI * into) / TURN.takes) * smooth(read) : 0;
  for (const side of ['L', 'R'] as const) {
    const goal = out[side], outward = side === 'L' ? -1 : 1, H = READ_HOLD;
    goal.wrist.copy(at).addScaledVector(_x, outward * H.edge).addScaledVector(_up, H.up).addScaledVector(_y, -H.under);
    goal.fingers.copy(_up);
    goal.palm.copy(_y).addScaledVector(_x, -outward * H.palmIn).normalize();
    goal.reach = 1;
    goal.board ??= { at: new THREE.Vector3(), normal: new THREE.Vector3() };
    goal.board.at.copy(at).addScaledVector(_y, -0.02);
    goal.board.normal.copy(_y).negate();
    if (side === 'R' && turning > 0) {
      goal.wrist.addScaledVector(_y, TURN.lift * turning).addScaledVector(_x, -TURN.across * turning);
      goal.fingers.addScaledVector(_x, -0.5 * turning).normalize();
      if (turning > 0.3) goal.board = null;
    }
  }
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
  const reach = smooth(Math.min(1, r.reach));
  j.spine.rotation.set(BEND.spine + low * BEND.reach * 0.6, 0, 0);
  j.chest.rotation.set(BEND.chest + low * BEND.reach * 0.4, 0, 0);
  for (const k of ['spine', 'chest'] as const) ease(j[k], posed.get(k)!, reach);
  j.root.updateMatrixWorld(true);
  // --- his hands: on the open book as he reads it, or each its own aim (a shelf's book, a shut one's boards) ---
  if (!r.hands) openHold(r.at, r.turn, r.t, r.read, holding);
  const goals = r.hands ?? holding;
  for (const side of ['L', 'R'] as const) {
    const goal = goals[side], left = side === 'L';
    if (!goal || goal.reach <= 0) continue;
    // (the posed hand's palm is its joint's +z here: turned by the joint's -z, its back lay on the cover)
    handTurn(goal.fingers, _w2.copy(goal.palm).negate(), _q);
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
  const pitch = Math.atan2(dy, Math.max(0.05, flat)) - BEND.spine - BEND.chest;
  const inLine = (r.t % LINE) / LINE, along = inLine < 0.85 ? inLine / 0.85 : 1 - (inLine - 0.85) / 0.15;
  const read = smooth(Math.min(1, r.read));
  const yaw = (along - 0.5) * 0.12 * read, down = ((r.t % (LINE * 6)) / (LINE * 6) - 0.5) * 0.06 * read;
  j.neck.rotation.set(pitch * 0.4, yaw * 0.4, 0);
  j.head.rotation.set(pitch * 0.6 + down, yaw * 0.6, 0);
  for (const k of ['neck', 'head'] as const) ease(j[k], posed.get(k)!, reach);
  j.root.updateMatrixWorld(true);
}

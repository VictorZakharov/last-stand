// A hero's emote (#993, game/emotes.ts) laid over the pose his model has just made (`AnimState.over`: after his arms and
// hands, before his wrists and sleeves follow them): a wave of his right hand up beside his head, both fists raised in
// a cheer, a clap before his chest, a dance's sway of his back with his fists rolling before him. His legs are his own
// (each over the stand his model gave him, his feet where they stand). Each arm goes by the IK within a body's ranges
// (`solveArm`), its wrist to a point in his own frame from his shoulder, in lengths of his arm, its elbow towards a
// side as a person's goes, and its hand turned by where its fingers point and its palm faces; then the whole is eased
// in from his own pose by the emote's weight (`w`, 0 to 1). The sit isn't posed here: it's a sit on the floor
// (`entities/sitting.ts`, `models/sit.ts`).
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { solveArm } from './armIK';
import { bodyShape, type BodyShape } from './anatomy';
import { poseHand, type Hand } from './hands';
import type { Joints } from './rig';
import type { EmoteId } from '../../data/emotes';
import { smooth } from '../../util';
import { tunable } from '../../core/tuning';

/** Where each emote puts his hands, in lengths of his arm from his shoulder (`side` out to his side, `up`, `ahead`),
 *  how fast it goes (Hz) and how far it moves; his fingers (`curl`, `spread`: `poseHand`'s). */
export const EMOTE_POSE = tunable('emote', {
  /** the right hand up beside and above his head (the upper arm raised past level, not square at the shoulder), swung out and in (`swing`, at `rate`), the hand tipped with it (`tip`, rad) */
  wave: [0.36, 0.78, 0.16], waveSwing: 0.1, waveRate: 1.7, waveTip: 0.3, waveHand: [0.12, 0.5],
  /** both fists over his head, the arms near straight (an arm's length up and a little out), pumped down (`pump`, at `rate`); his back arched and his head up a little (rad) */
  cheer: [0.24, 0.93, 0.1], cheerPump: 0.08, cheerRate: 2, cheerArch: 0.05, cheerLook: 0.1, cheerHand: [1.4, 0],
  /** the hands before his chest (from between his shoulders), apart as far as `open` and together, `rate` claps a
   *  second; and how far each wrist stands from the middle as the palms meet (the rig's units: a hand's half depth,
   *  and a little air, so the palms meet and don't pass into each other) */
  clap: [0, -0.22, 0.4], clapOpen: 0.17, clapRate: 2.3, clapShut: 0.02, clapHand: [0.1, 0.05],
  /** a dance: beats a second, his back's sway side to side (rad: bent, twisted), his chest against it, his head's nod,
   *  his fists before him (from each shoulder), rolled up and down each in turn (`roll`) and swung with his back */
  danceBeat: 2, danceBend: 0.09, danceTwist: 0.16, danceChest: 0.05, danceNod: 0.07,
  dance: [0.06, -0.3, 0.42], danceRoll: 0.1, danceSwing: 0.1, danceHand: [0.9, 0.05],
});

/** each joint the emote turns, and its turn as his model left it (to ease from) */
const JOINTS = ['spine', 'chest', 'neck', 'head', 'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR'] as const;
const posed = new Map<string, Quat>(JOINTS.map((k) => [k, new Quat()]));

const UP = new Vec3(0, 1, 0);
const _f = new Vec3(), _l = new Vec3(), _sL = new Vec3(), _sR = new Vec3(), _mid = new Vec3(), _e = new Vec3();
const _h = new Vec3(), _wrist = new Vec3(), _fingers = new Vec3(), _palm = new Vec3(), _pole = new Vec3();
const _x = new Vec3(), _y = new Vec3(), _z = new Vec3(), _m = new Mat4(), _q = new Quat(), _hand = new Quat();
/** his arm's length (m, the world's: his shoulder to his wrist) and his size (the rig's units to the world's) */
let arm = 0.57, size = 1;

/** His frame in the world: his way ahead and his left on the floor, his shoulders, his arm's length. */
function frame(j: Joints): void {
  j.root.updateMatrixWorld(true);
  _f.set(0, 0, 1).transformDirection(j.root.matrixWorld).setY(0).normalize();
  _l.set(1, 0, 0).transformDirection(j.root.matrixWorld).setY(0).normalize();
  j.shoulderL.getWorldPosition(_sL);
  j.shoulderR.getWorldPosition(_sR);
  _mid.addVectors(_sL, _sR).multiplyScalar(0.5);
  j.elbowR.getWorldPosition(_e);
  j.handR.getWorldPosition(_h);
  arm = _sR.distanceTo(_e) + _e.distanceTo(_h);
  size = arm / (j.P.upperL + j.P.foreL);
}

/** `from` moved `side` out to his left (his right where less than 0), `up` and `ahead`, in lengths of his arm. */
function from(out: Vec3, at: Vec3, side: number, up: number, ahead: number): Vec3 {
  return out.copy(at).addScaledVector(_l, side * arm).addScaledVector(UP, up * arm).addScaledVector(_f, ahead * arm);
}

/** a direction in his frame (left, up, ahead), into `out` */
function way(out: Vec3, left: number, up: number, ahead: number): Vec3 {
  return out.set(0, 0, 0).addScaledVector(_l, left).addScaledVector(UP, up).addScaledVector(_f, ahead).normalize();
}

/** a hand joint's turn in the world: its fingers along `fingers`, its palm (its -z) facing `palm` */
function handTurn(fingers: Vec3, palm: Vec3, out: Quat): Quat {
  _y.copy(fingers).normalize().negate();
  _z.copy(palm).negate();
  _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** each hero's body (`bodyShape`: his head, neck and trunk, so his arms keep out of them), made once */
const bodies = new WeakMap<Joints, BodyShape>();
let body: BodyShape | undefined;

/**
 * One arm to its wrist's place, its hand turned so, its elbow towards `pole`: kept out of his head and trunk, and his
 * shoulder girdle free to lift the shoulder as a raised arm's does (from review: the cheer and the wave "look like a
 * dislocated shoulder", the arm pinned at the shoulder's resting place and bent square at the elbow).
 */
function reach(j: Joints, left: boolean, wrist: Vec3, fingers: Vec3, palm: Vec3, pole: Vec3): void {
  handTurn(fingers, palm, _hand);
  solveArm(j, left, { wrist: _wrist.copy(wrist), hand: _hand, pole: _pole.copy(pole), keep: 20, remember: false,
    body, girdle: true });
}

/** the nodes of a hand its fingers' pose turns (the hand as drawn and each finger's and the thumb's bones), made once */
const handNodes = new WeakMap<Hand, { nodes: Node[]; was: Quat[] }>();
function nodesOf(h: Hand): { nodes: Node[]; was: Quat[] } {
  let kept = handNodes.get(h);
  if (!kept) {
    const nodes = [h.vis, ...h.f.flatMap((f) => f.j), ...h.thumb.j];
    kept = { nodes, was: nodes.map(() => new Quat()) };
    handNodes.set(h, kept);
  }
  return kept;
}

/** A hand's fingers posed (`poseHand`), eased in from how his model left them by `k`. */
function fingers(h: Hand | undefined, curl: number, spread: number, k: number): void {
  if (!h) return;
  const { nodes, was } = nodesOf(h);
  nodes.forEach((node, at) => was[at].copy(node.quaternion));
  poseHand(h, curl, spread);
  if (k >= 1) return;
  nodes.forEach((node, at) => {
    _q.copy(node.quaternion);
    node.quaternion.copy(was[at]).slerp(_q, k);
  });
}

/**
 * Emote `id` at `t` s into it laid over `j`'s pose (his hands `hands`), as far as `w` (0 none, 1 whole). `still`: his back
 * and head kept as his model posed them (through his eyes, where the camera rides his head).
 */
export function emotePose(j: Joints, hands: { L: Hand; R: Hand } | undefined, id: EmoteId, t: number, w: number,
  still = false): void {
  if (w <= 0 || id === 'sit') return;
  const k = smooth(Math.min(1, w)), P = EMOTE_POSE;
  for (const name of JOINTS) posed.get(name)!.copy(j[name].quaternion);
  // --- his back and head ---
  if (!still) {
    if (id === 'cheer') {
      j.spine.rotation.x -= P.cheerArch;
      j.neck.rotation.x -= P.cheerLook;
    } else if (id === 'dance') {
      const beat = t * P.danceBeat, sway = Math.sin(Math.PI * beat);
      j.spine.rotation.z += P.danceBend * sway;
      j.spine.rotation.y += P.danceTwist * sway;
      j.chest.rotation.z -= P.danceChest * sway;
      j.neck.rotation.x += P.danceNod * (0.5 - 0.5 * Math.cos(2 * Math.PI * beat));
      j.head.rotation.z -= P.danceChest * sway;
    }
  }
  frame(j);
  body = bodies.get(j);
  if (!body) bodies.set(j, (body = bodyShape(j, hands && { L: hands.L.vis, R: hands.R.vis })));
  // --- his arms ---
  switch (id) {
    case 'wave': {
      // (his right hand up beside his head, palm out, swung out and in from the elbow, the hand tipping with it)
      const swing = Math.sin(2 * Math.PI * P.waveRate * t), [side, up, ahead] = P.wave;
      from(_h, _sR, -(side + P.waveSwing * swing), up, ahead);
      way(_fingers, -P.waveTip * Math.sin(2 * Math.PI * P.waveRate * t + 0.6), 1, 0);
      reach(j, false, _h, _fingers, way(_palm, 0, 0, 1), way(_e, -1, -0.15, -0.1));
      break;
    }
    case 'cheer': {
      // (both fists up over his head, palms ahead and in, pumped down and up)
      const pump = P.cheerPump * (0.5 - 0.5 * Math.cos(2 * Math.PI * P.cheerRate * t)), [side, up, ahead] = P.cheer;
      for (const s of [1, -1]) {
        from(_h, s > 0 ? _sL : _sR, s * side, up - pump, ahead);
        reach(j, s > 0, _h, way(_fingers, 0, 1, 0), way(_palm, -0.6 * s, 0, 0.6), way(_e, s, 0.2, -0.1));
      }
      break;
    }
    case 'clap': {
      // (the palms brought together quickly, parted slower: apart `open` at the clap's start, together at 35% of it)
      const at = (t * P.clapRate) % 1, [side, up, ahead] = P.clap;
      const apart = at < 0.35 ? 1 - (at / 0.35) ** 2 : smooth((at - 0.35) / 0.65);
      const shut = (P.clapShut * size) / arm, half = shut + (P.clapOpen - shut) * apart;
      for (const s of [1, -1]) {
        from(_h, _mid, s * (side + half), up, ahead);
        reach(j, s > 0, _h, way(_fingers, 0.15 * s, 0.55, 1), way(_palm, -s, 0, 0), way(_e, 0.7 * s, -1, -0.2));
      }
      break;
    }
    case 'dance': {
      // (his fists before him rolled up and down in turn, swung with his back's sway)
      const beat = t * P.danceBeat, sway = Math.sin(Math.PI * beat), [side, up, ahead] = P.dance;
      for (const s of [1, -1]) {
        const roll = P.danceRoll * Math.sin(Math.PI * beat + (s > 0 ? 0 : Math.PI));
        from(_h, s > 0 ? _sL : _sR, s * side + P.danceSwing * sway, up + roll, ahead);
        reach(j, s > 0, _h, way(_fingers, 0, 0.4, 1), way(_palm, -s, 0, 0), way(_e, 0.5 * s, -1, -0.5));
      }
      break;
    }
  }
  // --- eased in from his own pose ---
  if (k < 1) {
    for (const name of JOINTS) {
      _q.copy(j[name].quaternion);
      j[name].quaternion.copy(posed.get(name)!).slerp(_q, k);
    }
  }
  j.root.updateMatrixWorld(true);
  // --- his fingers ---
  const hand = id === 'wave' ? P.waveHand : id === 'cheer' ? P.cheerHand : id === 'clap' ? P.clapHand : P.danceHand;
  if (id !== 'wave') fingers(hands?.L, hand[0], hand[1], k);
  fingers(hands?.R, hand[0], hand[1], k);
}

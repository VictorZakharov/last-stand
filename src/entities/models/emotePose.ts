// A hero's emote (#993, game/emotes.ts) laid over the pose his model has just made (`AnimState.over`: after his arms and
// hands, before his wrists and sleeves follow them): a wave of his right hand up beside his head, both fists raised in
// a cheer, a clap before his chest, a dance's alternating steps with his fists rolling before him.
// Each arm goes by the IK within a body's ranges
// (`solveArm`), its wrist to a point in his own frame from his shoulder, in lengths of his arm, its elbow towards a
// side as a person's goes, and its hand turned by where its fingers point and its palm faces; then the whole is eased
// in from his own pose by the emote's weight (`w`, 0 to 1). The sit isn't posed here: it's a sit on the floor
// (`entities/sitting.ts`, `models/sit.ts`).
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { recall, remembered, solveArm } from './armIK';
import { bodyShape, wristAngles, wristTurn, type BodyShape } from './anatomy';
import { poseHand, type HandJoints } from './hands';
import { reachArm, type Joints } from './rig';
import type { EmoteId } from '../../data/emotes';
import { lerp, smooth } from '../../util';
import { tunable } from '../../core/tuning';

/** Fraction of each clap when the palms touch and the strike sounds. */
export const CLAP_CONTACT = .35;

/** Where each emote puts his hands, in lengths of his arm from his shoulder (`side` out to his side, `up`, `ahead`),
 *  how fast it goes (Hz) and how far it moves; his fingers (`curl`, `spread`: `poseHand`'s). */
export const EMOTE_POSE = tunable('emote', {
  /** the right hand up beside his head, swung out and in (`swing`, at `rate`), the hand tipped with it (`tip`, rad) */
  wave: [0.32, 0.32, 0.43], wavePole: [-0.4, -1, 0.25], waveSwing: 0.13, waveRate: 1.7, waveTip: 0.3, waveHand: [0.12, 0.5],
  /** both fists over his head, pumped down (`pump`, at `rate`); his back arched and his head up a little (rad) */
  cheer: [0.21, 0.65, 0.55], cheerPole: [0.12, -1, 0.25], cheerPump: 0.18, cheerRate: 1.6, cheerArch: 0.05, cheerLook: 0.1, cheerHand: [1.4, 0],
  /** the hands before his chest (from between his shoulders), apart as far as `open` and together, `rate` claps a
   *  second; and how far each wrist stands from the middle as the palms meet (the rig's units: a hand's half depth,
   *  and a little air, so the palms meet and don't pass into each other) */
  clap: [0, -0.15, 0.46], clapOpen: 0.3, clapRate: 2.5, clapShut: 0.02, clapHand: [0.1, 0.05],
  /** Think: wrist to the right of the chin, below it and in front of the head pivot (rig metres). */
  think: [-0.072, -0.126, 0.148], thinkHand: [1.16, 0.025],
  /** a dance: beats a second, his back's sway side to side (rad: bent, twisted), his chest against it, his head's nod,
   *  his fists before him (from each shoulder), rolled up and down each in turn (`roll`) and swung with his back */
  danceBeat: 2, danceBend: 0.14, danceTwist: 0.22, danceChest: 0.05, danceNod: 0.07,
  /** weight over the planted boot, the free boot up, out and forward (rig units) */
  shift: 0.095, dip: 0.048, hipTurn: 0.12, lift: 0.11, out: 0.065, step: 0.125,
  dance: [0.24, 0.02, 0.43], danceRoll: 0.28, danceSwing: 0.09, danceHand: [0.9, 0.05],
});

const feet = [1, -1].map(side => ({ side, at: new Vec3(), turn: new Quat(), pole: new Vec3() }));
const shin = new Quat(), pitch = new Quat(), across = new Vec3(1, 0, 0);

/** Keep the gait's actual floor contacts, including on steps. Sink on the beat and transfer the weight
 *  before the other foot comes up. Solve in the new pelvis frame, then give each boot its heading back. */
export function danceSteps(j: Joints, t: number, w: number, stride: number): void {
  if (w <= 0) return;
  const sway = Math.sin(Math.PI * t * EMOTE_POSE.danceBeat), k = smooth(w);
  const P = EMOTE_POSE;
  j.root.updateMatrixWorld(true);
  for (const f of feet) {
    const left = f.side > 0, ankle = left ? j.ankleL : j.ankleR;
    ankle.getWorldPosition(f.at);
    ankle.getWorldQuaternion(f.turn);
    // The thigh's forward direction keeps the original knee plane as the dance blends out.
    f.pole.set(0, 0, 1).applyQuaternion((left ? j.thighL : j.thighR).quaternion);
  }
  // A long hem needs a smaller bend and a narrower step, with the knee tracking the boot.
  j.body.position.x += P.shift * sway * k * lerp(0.5, 1, stride);
  j.body.position.y -= P.dip * (1.35 - 0.65 * sway * sway) * k * stride;
  j.hips.rotation.y -= P.hipTurn * sway * k;
  j.hips.rotation.z += 0.055 * sway * k;
  j.hips.updateWorldMatrix(true, false);
  for (const f of feet) {
    const left = f.side > 0, thigh = left ? j.thighL : j.thighR;
    const knee = left ? j.kneeL : j.kneeR, ankle = left ? j.ankleL : j.ankleR;
    const lift = Math.max(0, -sway * f.side) ** 2 * k * stride;
    j.root.worldToLocal(f.at);
    f.at.x += f.side * P.out * lift * stride;
    f.at.y += P.lift * lift;
    f.at.z += P.step * lift;
    j.hips.worldToLocal(j.root.localToWorld(f.at));
    f.pole.lerp(_pole.set(0.25 * f.side * stride, 0, 1), k);
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, f.at, f.pole, -1);
    knee.getWorldQuaternion(shin);
    ankle.quaternion.copy(shin.invert()).multiply(f.turn).multiply(pitch.setFromAxisAngle(across, 0.22 * lift));
  }
}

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
function reach(j: Joints, left: boolean, wrist: Vec3, fingers: Vec3, palm: Vec3, pole: Vec3,
  girdleSet?: [number, number]): void {
  handTurn(fingers, palm, _hand);
  solveArm(j, left, { wrist: _wrist.copy(wrist), hand: _hand, pole: _pole.copy(pole), keep: 20, remember: false,
    body, girdle: true, girdleSet });
}

/** the nodes of a hand its fingers' pose turns (the hand as drawn and each finger's and the thumb's bones), made once */
const handNodes = new WeakMap<HandJoints, { nodes: Node[]; was: Quat[] }>();
function nodesOf(h: HandJoints): { nodes: Node[]; was: Quat[] } {
  let kept = handNodes.get(h);
  if (!kept) {
    const nodes = [h.vis, ...h.f.flatMap((f) => f.j), ...h.thumb.j];
    kept = { nodes, was: nodes.map(() => new Quat()) };
    handNodes.set(h, kept);
  }
  return kept;
}

/** A hand's fingers posed (`poseHand`), eased in from how his model left them by `k`. */
function fingers(h: HandJoints | undefined, curl: number, spread: number, k: number): void {
  if (!h) return;
  const { nodes, was } = nodesOf(h);
  const offset = _mid.copy(h.vis.position);
  nodes.forEach((node, at) => was[at].copy(node.quaternion));
  poseHand(h, curl, spread);
  if (k >= 1) return;
  h.vis.position.lerp(offset, 1 - k);
  nodes.forEach((node, at) => {
    _q.copy(node.quaternion);
    node.quaternion.copy(was[at]).slerp(_q, k);
  });
}

/**
 * Emote `id` at `t` s into it laid over `j`'s pose (his hands `hands`), as far as `w` (0 none, 1 whole). `still`: his back
 * and head kept as his model posed them (through his eyes, where the camera rides his head).
 */
export function emotePose(j: Joints, hands: { L: HandJoints; R: HandJoints } | undefined, id: EmoteId, t: number, w: number,
  still = false): void {
  if (w <= 0 || id === 'sit') return;
  const k = smooth(Math.min(1, w)), P = EMOTE_POSE;
  // Look up at the other player before answering. Two beats, the second smaller.
  // Chess has its own camera, so the seated hero can move his head without steering it.
  if (id === 'nod' || id === 'shake') {
    const beat = Math.max(0, Math.min(2, (t - 0.45) / (id === 'nod' ? 0.77 : 0.88)));
    const strength = k * (1 - 0.2 * beat);
    const pitch = -0.12 * k + (id === 'nod' ? 0.39 * strength * Math.sin(Math.PI * beat) ** 2 : 0);
    const yaw = id === 'shake' ? 0.56 * strength * Math.sin(2 * Math.PI * beat) : 0;
    j.neck.rotation.x += pitch * 0.42;
    j.head.rotation.x += pitch * 0.58;
    j.neck.rotation.y += yaw * 0.6;
    j.head.rotation.y += yaw * 0.4;
    j.head.updateWorldMatrix(true, true);
    return;
  }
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
  if (id === 'think') {
    // Hold the gaze down the board even while the idle pose shifts the chest.
    j.chest.getWorldQuaternion(_q).invert().multiply(j.root.getWorldQuaternion(_hand));
    j.neck.quaternion.copy(_q).multiply(pitch.setFromAxisAngle(across, 0.34));
    j.head.rotation.set(0, 0, -0.085);
  }
  frame(j);
  body = bodies.get(j);
  if (!body) bodies.set(j, (body = bodyShape(j, hands && { L: hands.L.vis, R: hands.R.vis })));
  // --- his arms ---
  switch (id) {
    case 'think': {
      // Rest the chin against loosely curled knuckles, elbow tucked under the hand.
      const [side, up, ahead] = P.think;
      j.head.getWorldPosition(_h);
      _h.addScaledVector(_l, side * size).addScaledVector(UP, up * size).addScaledVector(_f, ahead * size);
      reach(j, false, _h, way(_fingers, 0.85, 1, -0.16), way(_palm, 0.45, 0, -1), way(_e, -0.35, -1, 0.55));
      break;
    }
    case 'wave': {
      // (his right hand up beside his head, palm out, swung out and in from the elbow, the hand tipping with it)
      const swing = Math.sin(2 * Math.PI * P.waveRate * t), [side, up, ahead] = P.wave;
      from(_h, _sR, -(side + P.waveSwing * swing), up, ahead);
      way(_fingers, -P.waveTip * Math.sin(2 * Math.PI * P.waveRate * t + 0.6), 1, 0);
      reach(j, false, _h, _fingers, way(_palm, 0, 0, 1), way(_e, ...(P.wavePole as [number, number, number])), [10, 9]);
      break;
    }
    case 'cheer': {
      // (both fists up over his head, palms ahead and in, pumped down and up)
      const pump = P.cheerPump * (0.5 - 0.5 * Math.cos(2 * Math.PI * P.cheerRate * t)), [side, up, ahead] = P.cheer;
      for (const s of [1, -1]) {
        from(_h, s > 0 ? _sL : _sR, s * side, up - pump, ahead);
        reach(j, s > 0, _h, way(_fingers, 0, 1, 0), way(_palm, -s, 0, 0.25),
          way(_e, s * P.cheerPole[0], P.cheerPole[1], P.cheerPole[2]), [18 - pump * 30, 10]);
      }
      break;
    }
    case 'clap': {
      // (the palms brought together quickly, parted slower: apart `open` at the clap's start, together at 35% of it)
      const at = (t * P.clapRate) % 1, [side, up, ahead] = P.clap;
      const apart = at < CLAP_CONTACT ? 1 - (at / CLAP_CONTACT) ** 2 : smooth((at - CLAP_CONTACT) / (1 - CLAP_CONTACT));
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
        // A change of grip underneath the dance mustn't pull its elbow around.
        const shoulder = s > 0 ? j.shoulderL : j.shoulderR, grip = remembered(shoulder);
        recall(shoulder, {});
        from(_h, s > 0 ? _sL : _sR, s * side + P.danceSwing * sway, up + roll, ahead);
        reach(j, s > 0, _h, way(_fingers, 0, 0.4, 1), way(_palm, -s, 0, 0), way(_e, 0.5 * s, -1, -0.5));
        recall(shoulder, grip);
      }
      break;
    }
  }
  // --- eased in from his own pose ---
  if (k < 1) {
    // The clavicles must travel with the arms through the whole blend, including the return to idle.
    for (const sh of [j.shoulderL, j.shoulderR]) sh.position.lerp(sh.userData.rest, 1 - k);
    for (const name of JOINTS) {
      _q.copy(j[name].quaternion);
      const base = posed.get(name)!;
      if (name === 'handL' || name === 'handR') {
        // The shortest quaternion arc to a grip can roll the forearm through the back of its range.
        const left = name === 'handL', a = wristAngles(base, left), b = wristAngles(_q, left);
        wristTurn(lerp(a.pronation, b.pronation, k), lerp(a.flexion, b.flexion, k),
          lerp(a.radial, b.radial, k), left, j[name].quaternion);
      } else j[name].quaternion.copy(base).slerp(_q, k);
    }
  }
  j.root.updateMatrixWorld(true);
  // --- his fingers ---
  if (id === 'think') {
    fingers(hands?.R, P.thinkHand[0], P.thinkHand[1], k);
    return;
  }
  const hand = id === 'wave' ? P.waveHand : id === 'cheer' ? P.cheerHand : id === 'clap' ? P.clapHand : P.danceHand;
  if (id !== 'wave') fingers(hands?.L, hand[0], hand[1], k);
  fingers(hands?.R, hand[0], hand[1], k);
}

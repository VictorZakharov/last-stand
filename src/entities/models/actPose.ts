// A hero posed by Brother Hollis's act (`ScholarAct`, set each frame by his rounds' beats run on the hero:
// world/scholarRounds.ts `RoundsAs.reader`): the library's study takes, reads and puts back its books on Hollis's own
// beats (from Kenneth's play: "I want EXACT animation from Hollis, not similar"), and this is Hollis's `standing`
// (models/scholar.ts) on a hero's rig, the same rig as his: his stoop and his bend to a low aim, his head to what he
// looks at, each arm by the rig's IK (`reachArm`) to its hand's aim along his arc with his elbows' pole, each hand turned
// from hanging by way of his palm-down midway to its aim, his fingers closed by his grip and laid on or pinching what
// they hold, drawn into a hold over `HOLD_IN`; and the whole followed at his rate and his fastest turn (`FOLLOW`). Left
// out: his legs (the hero's own stand and steps hold his feet) and what he does sat, walking or talking. Added: his
// breath, which Hollis's standing has none of (his model breathes "all the while" sat): a man stood still as a statue
// reads as frozen (Kenneth's clip of the hero's read), so the hero's chest rises and falls as it did before this pose
// took his read over (`readPose.ts`'s), under his arms' IK, which still puts each hand on its aim; and his eyes run
// along the lines while the open book is in his hands (`EYES`, `readPose.ts`'s): his eyes followed his look alone, a
// tenth of his head's turn, and over a read with his head still they stood fixed on the page.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { layOn, pinch, poseHand, type Hand } from './hands';
import { reachArm, type Joints } from './rig';
import { BEND, FOLLOW, HOLD_IN, HOLD_TURN, STOOP, drawElbow, elbowEase, type ScholarAct } from './scholar';
import { readPlant } from './readPose';
import { clamp, damp, lerp, smooth } from '../../util';

/** how long a hero's pose is let go of to his model's own as his reading ends (s) */
const LET_GO = 0.4;
/** his breath: its time (s), and how far his chest and his spine rise and fall with it (rad: `readPose.ts`'s) */
const BREATH = { every: 4.2, chest: 0.018, spine: 0.01 };
/** his eyes along the lines as he reads: a line every `line` s, out along it and back quicker, `along` from its middle
 *  (rad: `readPose.ts`'s), eased in and out at `ease` as the open book comes into his hands and leaves them */
const EYES = { line: 3.2, along: 0.16, ease: 3 };

/** What a hero's Hollis pose remembers from frame to frame: each joint's turn and turning as followed, his look, his
 *  grip, his holds drawn in, and how far his pose is his model's own again. */
export interface ActState {
  joints: Node[] | null;
  was: Map<Node, Quat>;
  spins: Map<Node, Vec3>;
  following: boolean;
  look: { yaw: number; pitch: number };
  grip: number;
  holdIn: { kind: string; w: number }[];
  heldWas: Map<Node, Quat>;
  /** how each elbow is drawn off its place at his side (left, right: `drawElbow`) */
  drawn: [Vec3, Vec3];
  /** how far his pose is Hollis's (1) or his model's own (0) */
  on: number;
  /** his breath's clock (s) */
  t: number;
  /** how far his eyes run along the lines (0 to 1: the open book in his hands) */
  reading: number;
}
export const newActState = (): ActState => ({
  joints: null, was: new Map(), spins: new Map(), following: false, look: { yaw: 0, pitch: 0 }, grip: 0,
  holdIn: [{ kind: '', w: 0 }, { kind: '', w: 0 }], heldWas: new Map(), drawn: [new Vec3(), new Vec3()], on: 0, t: 0, reading: 0,
});

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const _fx = new Vec3(), _fy = new Vec3(), _fz = new Vec3(), _basis = new Mat4();
const _tmp = new Vec3(), _hang = new Vec3(), _handAt = new Vec3(), _headAt = new Vec3(), _lookAt = new Vec3();
const _pole = new Vec3(), _fingers = new Vec3(), _palm = new Vec3();
const _qa = new Quat(), _qb = new Quat(), _qp = new Quat(), _qr = new Quat(), _turnBy = new Quat(), _to = new Quat();
const _wantSpin = new Vec3(), _axis = new Vec3(), _reachTo = new Vec3(), _inv = new Quat();
const posed = new Map<Node, Quat>();

/** a hand's turn in his frame: its fingers along `fingers`, its palm facing `palm` (Hollis's `handTurn`) */
function handTurn(fingers: Vec3, palm: Vec3, out: Quat): Quat {
  _fy.copy(fingers).normalize().negate();
  _fz.copy(palm).negate().addScaledVector(_fy, -palm.clone().negate().dot(_fy)).normalize();
  _fx.crossVectors(_fy, _fz);
  return out.setFromRotationMatrix(_basis.makeBasis(_fx, _fy, _fz));
}

/** the joints his pose sets and follows: his back, neck and head, his arms, his fingers, his eyes */
function jointsOf(j: Joints, hands: { L: Hand; R: Hand }, eyes: readonly Node[]): Node[] {
  const out: Node[] = [j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR];
  for (const hand of [j.handL, j.handR]) hand.traverse((o) => { if (!(o as { isMesh?: boolean }).isMesh && !out.includes(o)) out.push(o); });
  for (const e of eyes) if (!out.includes(e)) out.push(e);
  return out;
}

/**
 * Hero `j` (his hands `hands`, his eyes `eyes`) posed by `act` over the pose his model has just taken, `dt` since the
 * last, `st` his own; `on` whether he reads now (his pose let go of to his model's over `LET_GO` once he doesn't).
 */
export function poseByAct(j: Joints, hands: { L: Hand; R: Hand }, eyes: readonly Node[], act: ScholarAct, dt: number,
  st: ActState, on: boolean): void {
  st.joints ??= jointsOf(j, hands, eyes);
  st.on = on ? 1 : Math.max(0, st.on - dt / LET_GO);
  if (st.on <= 0) { st.following = false; st.was.clear(); st.spins.clear(); st.heldWas.clear(); return; }
  for (const o of st.joints) (posed.get(o) ?? posed.set(o, new Quat()).get(o)!).copy(o.quaternion);
  // (begun from his model's pose: followed from it)
  if (!st.following) for (const o of st.joints) (st.was.get(o) ?? st.was.set(o, new Quat()).get(o)!).copy(o.quaternion);
  const P = j.P;
  // --- his back: Hollis's stoop, and bent to what a hand goes to low ---
  for (const o of [j.spine, j.chest, j.neck, j.head, j.shoulderL, j.shoulderR, j.elbowL, j.elbowR, j.handL, j.handR]) o.rotation.set(0, 0, 0);
  j.spine.rotation.x = STOOP.spine;
  j.chest.rotation.x = STOOP.chest;
  j.root.updateMatrixWorld(true);
  let low = Infinity;
  for (const [aim, reach] of [[act.handL, act.reachL], [act.handR, act.reachR]] as const) {
    if (aim && reach > 0) low = Math.min(low, lerp(1.2, j.root.worldToLocal(_tmp.copy(aim.at)).y, smooth(clamp(reach, 0, 1))));
  }
  const bend = Math.max(smooth(clamp((BEND.from - low) / BEND.over, 0, 1)), act.lean ?? 0);
  j.spine.rotation.x += 0.95 * bend;
  j.chest.rotation.x += 0.35 * bend;
  // (his breath, before his arms are reached: they're solved from his chest as it is)
  st.t += dt;
  const breath = readPlant.still ? 0 : Math.sin((Math.PI * 2 * st.t) / BREATH.every);
  j.spine.rotation.x += breath * BREATH.spine;
  j.chest.rotation.x -= breath * BREATH.chest;
  j.neck.rotation.x = 0.08;
  j.root.updateMatrixWorld(true);
  // --- his head: to what he looks at, or ahead ---
  j.neck.getWorldPosition(_headAt);
  j.root.worldToLocal(_headAt);
  if (act.look) _lookAt.copy(act.look); else _lookAt.set(0, 1.2, 1.5).applyMatrix4(j.root.matrixWorld);
  j.root.worldToLocal(_lookAt);
  _tmp.subVectors(_lookAt, _headAt);
  const yaw = clamp(Math.atan2(_tmp.x, _tmp.z), -1.75, 1.75), pitch = clamp(Math.atan2(_tmp.y, Math.hypot(_tmp.x, _tmp.z)), -0.9, 0.6);
  if (!st.following) { st.look.yaw = yaw; st.look.pitch = pitch; }
  st.look.yaw = damp(st.look.yaw, yaw, 5, dt);
  st.look.pitch = damp(st.look.pitch, pitch, 5, dt);
  const bodyPitch = j.spine.rotation.x + j.chest.rotation.x;
  j.spine.rotation.y += st.look.yaw * 0.1;
  j.chest.rotation.y += st.look.yaw * 0.2;
  j.neck.rotation.y = st.look.yaw * 0.25;
  j.neck.rotation.x = -(st.look.pitch + bodyPitch) * 0.4;
  j.head.rotation.set(-(st.look.pitch + bodyPitch) * 0.6, st.look.yaw * 0.45, 0);
  // (his eyes along each line while the open book is in his hands: both of them laid under its cover)
  st.reading = damp(st.reading, act.flatL && act.flatR ? 1 : 0, EYES.ease, dt);
  const inLine = (st.t % EYES.line) / EYES.line, along = inLine < 0.85 ? inLine / 0.85 : 1 - (inLine - 0.85) / 0.15;
  const lines = readPlant.still ? 0 : -(along - 0.5) * 2 * EYES.along * st.reading;
  for (const e of eyes) e.rotation.set(-st.look.pitch * 0.15 + 0.05, st.look.yaw * 0.1 + lines, 0);
  j.root.updateMatrixWorld(true);
  // --- his arms: each hand hanging at his side, or gone to its aim ---
  const inv = _inv.copy(j.root.getWorldQuaternion(_qb)).invert();
  for (const [shoulder, elbow, hand, aim, reach, sd] of [
    [j.shoulderL, j.elbowL, j.handL, act.handL, act.reachL, 1], [j.shoulderR, j.elbowR, j.handR, act.handR, act.reachR, -1],
  ] as const) {
    shoulder.getWorldPosition(_hang);
    j.root.worldToLocal(_hang);
    _hang.add(_tmp.set(sd * 0.04, -0.6, 0.06));
    _handAt.copy(_hang);
    const k = aim ? smooth(clamp(reach, 0, 1)) : 0;
    if (aim) {
      _handAt.lerp(j.root.worldToLocal(_tmp.copy(aim.at)), k);
      // (out to his side and ahead in an arc on its way)
      _handAt.add(_tmp.set(sd * 0.1, 0, 0.08).multiplyScalar(Math.sin(Math.PI * k)));
    }
    _pole.set(sd * 0.25, -1, -0.35);
    if (aim) _tmp.copy(aim.fingers).applyQuaternion(inv);
    drawElbow(_pole, st.drawn[sd > 0 ? 0 : 1], aim && _tmp, k, sd, st.following ? elbowEase(dt) : 1);
    reachArm(shoulder, elbow, P.upperL, P.foreL, j.chest.worldToLocal(j.root.localToWorld(_reachTo.copy(_handAt))), _pole, 1, 0.08);
    j.root.updateMatrixWorld(true);
    // (hanging: fingers down, the palm in to the thigh; at its aim, as the aim has it, by way of a hand held out, palm
    // down and fingers ahead)
    handTurn(V(0, -1, 0.15), V(-sd, 0, 0), _qa);
    if (aim) {
      handTurn(_fingers.copy(aim.fingers).applyQuaternion(inv), _palm.copy(aim.palm).applyQuaternion(inv), _qr);
      handTurn(V(0, -0.35, 1), V(-sd * 0.6, -1, 0), _qp);
      if (k < 0.5) _qa.slerp(_qp, k * 2);
      else _qa.copy(_qp).slerp(_qr, k * 2 - 1);
    }
    // (set in his frame at the end of its posed arm)
    hand.parent!.getWorldQuaternion(_qp);
    j.root.getWorldQuaternion(_qb);
    hand.quaternion.copy(_qp.invert().multiply(_qb).multiply(_qa));
    j.root.updateMatrixWorld(true);
  }
  st.grip = st.following ? damp(st.grip, act.grip, 8, dt) : act.grip;
  poseHand(hands.L, lerp(0.25, 0.75, st.grip * smooth(clamp(act.reachL, 0, 1))), 0.15, 0, 0, 0);
  poseHand(hands.R, lerp(0.25, 0.75, st.grip * smooth(clamp(act.reachR, 0, 1))), 0.15, 0, 0, 0);
  holdWhatTheyHold(hands, act);
  // --- followed, as his is, and his holds drawn in from where the follow has his fingers ---
  follow(st, dt);
  holdAsDrawn(j, hands, act, st, dt);
  // --- let go of to his model's pose as his reading ends ---
  if (st.on < 1) {
    const w = smooth(st.on);
    for (const o of st.joints) o.quaternion.copy(_to.copy(posed.get(o)!).slerp(o.quaternion, w));
  }
  j.root.updateMatrixWorld(true);
}

/** each hand's fingers and thumb on what it holds once it's most of the way there; whether either holds anything */
function holdWhatTheyHold(hands: { L: Hand; R: Hand }, act: ScholarAct): boolean {
  let any = false;
  for (const [hand, aimed, reach, held, board] of [
    [hands.L, act.handL, act.reachL, act.pinchL, act.flatL], [hands.R, act.handR, act.reachR, act.pinchR, act.flatR],
  ] as const) {
    if (!aimed || reach <= 0.5) continue;
    if (held) pinch(hand, held.board, held.thick, held.end, held.open);
    else if (board) layOn(hand, board);
    else continue;
    any = true;
  }
  return any;
}

/** the pose this frame set, reached a share of the way from the last frame's, no faster than a man's joint turns
 *  (Hollis's `follow` on his feet) */
function follow(st: ActState, dt: number): void {
  const k = st.following && dt > 0 ? 1 - Math.exp(-FOLLOW.up * dt) : 1;
  const held = st.following && dt > 0;
  for (const o of st.joints!) {
    let q = st.was.get(o), spin = st.spins.get(o);
    if (!q) st.was.set(o, q = o.quaternion.clone());
    if (!spin) st.spins.set(o, spin = new Vec3());
    _to.copy(q).slerp(o.quaternion, k);
    if (!held) { q.copy(_to); spin.set(0, 0, 0); o.quaternion.copy(q); continue; }
    _turnBy.copy(q).invert().multiply(_to);
    if (_turnBy.w < 0) _turnBy.set(-_turnBy.x, -_turnBy.y, -_turnBy.z, -_turnBy.w);
    const angle = 2 * Math.acos(Math.min(1, _turnBy.w)), sin = Math.sqrt(Math.max(0, 1 - _turnBy.w * _turnBy.w));
    _wantSpin.set(_turnBy.x, _turnBy.y, _turnBy.z).multiplyScalar(sin > 1e-6 ? angle / sin / dt : 0);
    if (_wantSpin.length() > FOLLOW.most) _wantSpin.setLength(FOLLOW.most);
    const change = _wantSpin.sub(spin), most2 = FOLLOW.speeds * dt;
    if (change.length() > most2) change.setLength(most2);
    spin.add(change);
    const by = spin.length() * dt;
    if (by > 1e-9) q.multiply(_turnBy.setFromAxisAngle(_axis.copy(spin).divideScalar(spin.length()), by));
    o.quaternion.copy(q);
  }
  st.following = dt > 0;
}

/** his fingers on what they hold solved again on his arms as drawn, drawn into it over `HOLD_IN` as a hold begins or
 *  changes and no faster than `HOLD_TURN` a frame (Hollis's `holdAsDrawn`) */
function holdAsDrawn(j: Joints, hands: { L: Hand; R: Hand }, act: ScholarAct, st: ActState, dt: number): void {
  const fingersOf = [j.handL, j.handR].map((hand) => st.joints!.filter((o) => o !== hand && isUnder(o, hand)));
  const kinds = [act.pinchL ? 'pinch' : act.flatL ? 'flat' : '', act.pinchR ? 'pinch' : act.flatR ? 'flat' : ''];
  const followedNow = fingersOf.map((joints) => joints.map((o) => o.quaternion.clone()));
  j.root.updateMatrixWorld(true);
  if (!holdWhatTheyHold(hands, act)) { for (const h of st.holdIn) { h.kind = ''; h.w = 0; } st.heldWas.clear(); return; }
  fingersOf.forEach((joints, side) => {
    const h = st.holdIn[side];
    if (kinds[side] !== h.kind) { h.kind = kinds[side]; h.w = 0; }
    // (its fingers as last held forgotten, as his are: its next hold would begin from them)
    if (!h.kind) { joints.forEach((o, i) => { o.quaternion.copy(followedNow[side][i]); st.heldWas.delete(o); }); return; }
    h.w = Math.min(1, h.w + dt / HOLD_IN);
    const e = smooth(h.w);
    joints.forEach((o, i) => {
      o.quaternion.copy(followedNow[side][i].slerp(o.quaternion, e));
      const last = st.heldWas.get(o);
      if (last) o.quaternion.copy(_qr.copy(last).rotateTowards(o.quaternion, HOLD_TURN * dt * 60));
      if (last) last.copy(o.quaternion);
      else st.heldWas.set(o, o.quaternion.clone());
      st.was.get(o)?.copy(o.quaternion);
    });
  });
}

const isUnder = (o: Node, under: Node): boolean => {
  for (let p = o.parent; p; p = p.parent) if (p === under) return true;
  return false;
};

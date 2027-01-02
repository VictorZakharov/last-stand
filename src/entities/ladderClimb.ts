// A hero on a watchtower's ladder: where his body is `t` seconds up its way, which rung each hand and foot is on, and
// his limbs posed there. All of it follows from the tower and `t` alone, so his partners' games pose the same climb
// from the one number his own sends them. From Kenneth: "need better animation for getting up and down the ladder"; a
// pose swung by the height climbed had his hands and feet beside the rungs, never on them.
//
// A hand and the other side's foot move together, two rungs at a time, while the other pair holds. His body goes up
// steadily. Past the last rung his hands take the poles, and he steps off over the platform's edge, a foot at a time.
// Down is the same way back, and he may stop wherever all four hold (`RESTS`; game/ladderWay.ts takes him along it).
import { boundsOf, Node, Quat, Vec3 } from '../engine/api';
import type { Model } from '../types';
import { fromTower, ladderAt, TOWER, type Tower } from '../data/watchtowers';
import { bodyShape, clampAnkle, clampWrist, GRIPPED_FLEXION, ROM, twistAngle, type BodyShape } from './models/anatomy';
import { solveArm } from './models/armIK';
import { fistReach, fistTurn, hold, loosen, type Hand } from './models/hands';
import { reachArm, updateJoints, type Joints } from './models/rig';

/** the way's three parts (s): coming onto the ladder's foot, up it, and over the platform's edge */
export const CLIMB = { on: 0.45, up: 3.9, over: 1.35, step: TOWER.ladder.rung };
export const CLIMB_LONG = CLIMB.on + CLIMB.up + CLIMB.over;
/** rungs are this far apart (m), and a limb goes up two at a time */
const { rung: RUNG, half: ACROSS } = TOWER.ladder;
const STRIDE = RUNG * 2;
/** how far his feet's lower rung is over the height his body is climbed to (m): his lower leg never quite straight */
const UNDER = 0.08;
/** how high he's climbed as he starts over the edge: one foot on the last rung, the other about to leave its own */
const LAST = Math.floor((TOWER.top - 0.05) / RUNG) * RUNG;
const CLIMBED = LAST - RUNG - UNDER;
/** how far his hips hang out from the ladder (m), and how high over his feet his hands hold */
const HANGS = 0.38, HANDS = RUNG * 4;
/** a foot's and a hand's place across, a rung's and a pole's radius, how far under its ankle a boot's sole is, and how
 *  far behind the ball of the foot (m, a hero's own scale) */
const FOOT_X = 0.11, HAND_X = 0.19, ROUND = { rung: 0.024, pole: 0.042 }, SOLE = 0.09, HEEL = 0.1;
/** where each foot comes down past the edge, and where he ends (the tower's frame, out toward the ladder) */
const LANDS = { first: 1.18, second: 0.74 }, ENDS = 0.42;

/** Where he is on a ladder: whose, and how many seconds up its way (0 at its foot). */
export interface Climbing { tower: Tower; t: number }

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The parts of the way at `t`: how far onto the ladder, how high up it (m), and how far over the edge (0 to 1). */
function partsAt(t: number): { on: number; high: number; over: number } {
  const k = clamp01((t - CLIMB.on) / CLIMB.up);
  // (set off and stopped gently, a steady climb between)
  return { on: clamp01(t / CLIMB.on), high: CLIMBED * mix(k, smooth(k), 0.25), over: clamp01((t - CLIMB.on - CLIMB.up) / CLIMB.over) };
}

/** Where on the way both his hands and both his feet are on their rungs (s), from the foot up: all he may stop at. */
export const RESTS: readonly number[] = (() => {
  const at: number[] = [];
  for (let high = RUNG - UNDER; high < CLIMBED + 0.01; high += RUNG) {
    let low = CLIMB.on, top = CLIMB.on + CLIMB.up;
    for (let k = 0; k < 40; k++) {
      const middle = (low + top) / 2;
      if (partsAt(middle).high < high - 1e-9) low = middle;
      else top = middle;
    }
    at.push(top);
  }
  return at;
})();

/** His body's place at `t`: across and out in the tower's frame, and up (m). */
export function bodyAt(t: number): { x: number; z: number; y: number } {
  const { high, over } = partsAt(t);
  const hung = ladderAt(high) + HANGS, off = smooth(over / 0.88);
  // Let the pelvis cross over each loaded boot, then settle on the deck.
  const weight = Math.sin(2 * Math.PI * over) * Math.sin(Math.PI * over);
  return { x: 0.1 * smooth((over - 0.5) / 0.5) - 0.033 * weight,
    z: mix(hung, ENDS, smooth(over)), y: mix(high, TOWER.top, off)
      - 0.043 * Math.sin(Math.PI * smooth((over - 0.54) / 0.46)) ** 2 };
}

/** How far his limbs are the ladder's at `t` (0 his own): his legs', and his arms', which let go first at the top. */
function heldAt(t: number): { legs: number; arms: number } {
  const { on, over } = partsAt(t), begun = smooth((on - 0.35) / 0.65);
  return { legs: begun * (1 - smooth((over - 0.84) / 0.16)), arms: begun * (1 - smooth((over - 0.28) / 0.27)) };
}

/** A limb at `t`: the height it holds at, how far through a move it is (0 holding), and its place out if it's past the
 *  ladder's edge. `first`: of the pair that moves first (the left foot, the right hand). */
interface Hold { y: number; moving: number; z: number | null }

/** The height a pair holds at, `high` up: on its rung, or on its way to the next. */
function rungHeld(high: number, first: boolean): { y: number; moving: number } {
  const cycle = (high + UNDER) / STRIDE - (first ? 0 : 0.5), n = Math.floor(cycle), f = cycle - n;
  const from = n * STRIDE + (first ? 0 : RUNG);
  if (f >= 0.5) return { y: from + STRIDE, moving: 0 };
  // Close on the next rung just before the opposite pair let go.
  const shift = smooth((f * 2 - 0.03) / 0.94);
  return { y: from + STRIDE * shift, moving: 4 * shift * (1 - shift) };
}

function footAt(t: number, first: boolean): Hold {
  const { high, over } = partsAt(t);
  const { y, moving } = rungHeld(high, first);
  if (!over) return { y: Math.max(0, y), moving, z: null };
  // (over the edge the foot below goes first)
  // The trailing boot takes another short step instead of stretching back
  // to the platform lip while the hips move past the standing leg.
  if (!first && over > 0.62) {
    const step = smooth((over - 0.62) / 0.31);
    return { y: TOWER.top + Math.sin(Math.PI * step) * 0.085, moving: 0, z: mix(LANDS.first, ENDS - HEEL, step) };
  }
  const k = clamp01(first ? (over - 0.32) / 0.3 : over / 0.32), from = first ? LAST : LAST - RUNG;
  const eased = smooth(k), out = ladderAt(from);
  return { y: mix(from, TOWER.top, smooth(k * 1.5)) + Math.sin(eased * Math.PI) * 0.1, moving: 0, z: mix(out, first ? LANDS.second : LANDS.first, eased) };
}

function handAt(t: number, first: boolean): { y: number; moving: number; pole: number } {
  const { y, moving } = rungHeld(partsAt(t).high, first);
  const at = Math.min(y + HANDS, TOWER.top + 0.78);
  const pole = smooth((at - LAST) / RUNG);
  return { y: at, moving: at < y + HANDS ? 0 : moving, pole };
}

/** Where each hand and foot holds at `t`, in the world, for a harness: the point of the ladder it's to be on, and how
 *  far it's held there (0 as it moves). */
export function holdsAt(climb: Climbing): { name: 'handL' | 'handR' | 'ankleL' | 'ankleR'; at: Vec3; held: boolean; radius: number }[] {
  const held = heldAt(climb.t), over = partsAt(climb.t).over;
  return [1, -1].flatMap((side) => {
    const hand = handAt(climb.t, side < 0), foot = footAt(climb.t, side > 0);
    const left = side > 0;
    return [
      { name: left ? 'handL' as const : 'handR' as const, at: gripPoint(climb.tower, side, hand, new Vec3()),
        held: held.arms > 0.99 && hand.moving < 1e-3 && !over, radius: mix(ROUND.rung, ROUND.pole, hand.pole) },
      { name: left ? 'ankleL' as const : 'ankleR' as const, at: treadPoint(climb.tower, side, foot, new Vec3()),
        held: held.legs > 0.99 && foot.moving < 1e-3 && !over, radius: ROUND.rung },
    ];
  });
}

/** (his left is the tower's right as he faces the ladder) */
function world(tower: Tower, x: number, y: number, z: number, out: Vec3): Vec3 {
  const [wx, wz] = fromTower(tower, [x, z]);
  return out.set(wx, y, wz);
}
const gripPoint = (tower: Tower, side: number, h: { y: number; moving: number; pole: number }, out: Vec3): Vec3 =>
  world(tower, -side * mix(HAND_X, ACROSS, h.pole), h.y, ladderAt(h.y) + h.moving * 0.09, out);
const treadPoint = (tower: Tower, side: number, f: Hold, out: Vec3): Vec3 =>
  world(tower, -side * FOOT_X, f.y, (f.z ?? ladderAt(f.y)) + f.moving * 0.11, out);

const _at = new Vec3(), _dir = new Vec3(), _up = new Vec3(), _wrist = new Vec3(), _pole = new Vec3(), _q = new Quat(), _w = new Quat();
const shapes = new WeakMap<Model, BodyShape>();

/** `node`'s turn eased from `from` onto the one it was just given, `w` of the way. */
function eased(node: Node, from: Quat, w: number): void {
  if (w < 1) node.quaternion.copy(from.slerp(node.quaternion, w));
}

/** His legs on their rungs, his trunk along the ladder. */
function legsOn(j: Joints, { tower, t }: Climbing, w: number): void {
  const yaw = tower.turn + Math.PI, k = j.root.scale.x, { high, over } = partsAt(t);
  // (his weight goes over the foot that holds, a little, and his hips are square to the ladder)
  const sway = Math.sin(((high + UNDER) / STRIDE) * Math.PI * 2) * (over ? 0 : 1);
  for (const [joint, x, z] of [[j.hips, 0.02, sway * 0.03], [j.spine, 0.1 * (1 - over), -sway * 0.04], [j.chest, 0.04, 0]] as const) {
    joint.rotation.x += (x - joint.rotation.x) * w;
    joint.rotation.y += (0 - joint.rotation.y) * w;
    joint.rotation.z += (z - joint.rotation.z) * w;
  }
  j.body.position.x += (sway * 0.025 - j.body.position.x) * w;
  updateJoints(j.root);
  for (const side of [1, -1]) {
    const thigh = side > 0 ? j.thighL : j.thighR, knee = side > 0 ? j.kneeL : j.kneeR, ankle = side > 0 ? j.ankleL : j.ankleR;
    const were = [thigh, knee, ankle].map((node) => node.quaternion.clone());
    const foot = footAt(t, side > 0);
    treadPoint(tower, side, foot, _at);
    // (the ball of his foot on the rung, his ankle behind it and over it)
    _at.x -= Math.sin(yaw) * HEEL * k;
    _at.z -= Math.cos(yaw) * HEEL * k;
    _at.y += (foot.z === null && foot.y > 0 ? ROUND.rung : 0) + SOLE * k;
    j.hips.worldToLocal(_at);
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, _at, _pole.set(side * 0.28, 0.1, 1), -1);
    updateJoints(thigh);
    _w.setFromAxisAngle(_dir.set(0, 1, 0), yaw + side * 0.12).multiply(_q.setFromAxisAngle(_dir.set(1, 0, 0), foot.moving * 0.38 + 0.04));
    ankle.quaternion.copy(knee.getWorldQuaternion(_q).invert()).multiply(_w);
    [thigh, knee, ankle].forEach((node, i) => eased(node, were[i], w));
    // Square the free boot as the weapons stance gives way to the first rung.
    if (w < 1) {
      const axis = _dir.set(0, 1, 0), turn = twistAngle(thigh.quaternion, axis);
      const limit = (ROM['hip.rotation'][1] - 2) * Math.PI / 180;
      if (Math.abs(turn) > limit) thigh.quaternion.multiply(_w.setFromAxisAngle(axis, Math.sign(turn) * limit - turn));
    }
    clampAnkle(ankle.quaternion, side > 0, foot.moving < 0.1);
  }
  updateJoints(j.root);
}

// With the weapon slung, let the free palm relax. The bow stance can otherwise
// twist the wrist mid-blend. The elbow contributes some of the forearm roll.
function freePalms(j: Joints, hands: { L: Hand; R: Hand }): void {
  for (const left of [true, false]) {
    const elbow = left ? j.elbowL : j.elbowR, hand = left ? j.handL : j.handR;
    const palm = (left ? hands.L : hands.R).vis;
    const axis = _dir.set(0, 1, 0);
    const turn = twistAngle(elbow.quaternion, axis);
    _w.setFromAxisAngle(axis, turn).multiply(hand.quaternion);
    _q.copy(_w).multiply(palm.quaternion);
    if (clampWrist(_q, left, _q, undefined, 1)) {
      palm.quaternion.copy(_w.invert().multiply(_q));
      updateJoints(palm);
    }
  }
}

/** His hands round their rungs, or the poles past the last. */
function armsOn(model: Model, j: Joints, hands: { L: Hand; R: Hand }, { tower, t }: Climbing, w: number, gaze: number): void {
  if (w <= 0) return freePalms(j, hands);
  let body = shapes.get(model);
  if (!body) shapes.set(model, body = bodyShape(j, { L: hands.L.vis, R: hands.R.vis }));
  const c = Math.cos(tower.turn), s = Math.sin(tower.turn);
  for (const side of [1, -1]) {
    const left = side > 0, h = left ? hands.L : hands.R, at = handAt(t, !left);
    // Transfer the load to the left hand before freeing the leading hand.
    const { over } = partsAt(t);
    const grip = w * (left ? 1 : 1 - smooth((over - 0.27) / 0.225));
    const shoulder = left ? j.shoulderL : j.shoulderR, elbow = left ? j.elbowL : j.elbowR, hand = left ? j.handL : j.handR;
    const were = [shoulder, elbow, hand].map((node) => node.quaternion.clone()), rest = shoulder.position.clone();
    gripPoint(tower, side, at, _at);
    // (across the rung, his thumbs in toward each other; up the pole, his thumbs up)
    const lean = (TOWER.ladder.foot - TOWER.ladder.head) / TOWER.top;
    _dir.set(side * c * (1 - at.pole) - s * lean * at.pole, at.pole, -side * s * (1 - at.pole) - c * lean * at.pole).normalize();
    _up.set(s * 0.8, -0.6, c * 0.8).normalize();
    const r = mix(ROUND.rung, ROUND.pole, at.pole);
    fistReach(h, _dir, _up, r, _wrist).negate().add(_at);
    fistTurn(h, _dir, _up, _q);
    const fit = solveArm(j, left, {
      wrist: _wrist, pole: _pole.set(-side * c * 0.55 + s * 0.35, -1, side * s * 0.55 + c * 0.35),
      hand: _q, roll: { axis: _dir, at: _at, range: 0.88 }, slant: 0.34, slantOnHandle: true,
      body, girdle: true, flexion: GRIPPED_FLEXION, glide: 0.38, inside: 2,
    });
    // Carry the visible palm through the blend, including its previous
    // weapon turn. Keep the wrist the solver found as the fingers close.
    were[2].multiply(h.vis.quaternion);
    hand.quaternion.multiply(_q.setFromAxisAngle(_dir.set(0, 0, 1), fit.slant));
    [shoulder, elbow, hand].forEach((node, i) => eased(node, were[i], grip));
    if (grip < 1) shoulder.position.lerpVectors(rest, shoulder.position, grip);
    updateJoints(shoulder);
    hand.getWorldQuaternion(_q).multiply(_w.setFromAxisAngle(_dir.set(0, 0, 1), -fit.slant));
    hold(h, _dir.set(-h.s, 0, 0).applyQuaternion(_q), r, _up.set(0, 1, 0).applyQuaternion(_q), fit.slant);
    const open = Math.max(1 - grip, at.moving);
    loosen(h, open * 0.68, open * 0.81);
    for (const joint of h.thumb.j) joint.rotation.x *= 1 - open * 0.42;
  }
  if (w < 1) freePalms(j, hands);
  // (he looks at where he's going: up at the next rung, or down past his arm at the last)
  const nod = mix(-0.3, 0.42, gaze);
  j.neck.rotation.x += (nod * 0.4 - j.neck.rotation.x) * w;
  j.head.rotation.x += (nod * 0.6 - j.head.rotation.x) * w;
  j.head.rotation.y += (gaze * 0.35 - j.head.rotation.y) * w;
}

/** What poses a hero on a ladder over his own standing pose (`AnimState.over`): his legs before his cloth is laid,
 *  then his arms. `gaze`: 0 as he looks up the ladder, 1 down it. */
export function climbOver(model: Model, climb: Climbing, gaze: number): (() => void) & { legs: () => void } {
  const j = model.joints!, hands = model.hands!, held = heldAt(climb.t);
  return Object.assign(() => armsOn(model, j, hands, climb, held.arms, gaze), { legs: () => legsOn(j, climb, held.legs) });
}

// --- what he carries, on his back -----------------------------------------------------------------------------------

/** the least of a thing's length slung on his back (m): a book is only put away */
const SLUNG = 0.6;
/** how each thing slung crosses his back (rad from upright): one, then a second the other way */
const SLANTS = [0.5, -0.5];

/** `thing` copied whole, its parts' notes shared: a copy's go through JSON, and a bow's hold its own materials, which go
 *  round in a ring and threw there (the ranger couldn't climb). */
function copied(thing: Node): Node {
  const parts: Node[] = [], notes: Node['userData'][] = [];
  thing.traverse((part) => { parts.push(part); notes.push(part.userData); });
  for (const part of parts) part.userData = {};
  try {
    const copy = thing.clone();
    let k = 0;
    copy.traverse((part) => { part.userData = { ...notes[k++] }; });
    return copy;
  } finally {
    parts.forEach((part, k) => { part.userData = notes[k]; });
  }
}

/** What was in his hands, slung on his back while he climbs with both: copies, his own put away meanwhile. */
export class OnBack {
  private packs: Node[] = [];

  sling(model: Model): void {
    this.drop();
    const j = model.joints;
    if (!j) return;
    for (const thing of model.carried ?? []) {
      if (!thing.visible || !inHand(thing, j)) continue;
      const copy = copied(thing);
      copy.position.set(0, 0, 0);
      copy.quaternion.identity();
      const bare = new Node();
      bare.add(copy);
      bare.updateMatrixWorld(true);
      const box = boundsOf(bare), size = box.getSize(new Vec3()), middle = box.getCenter(new Vec3());
      if (Math.max(size.x, size.y, size.z) < SLUNG) continue;
      const pack = new Node(), turned = new Node(), k = this.packs.length;
      // (its thinnest way to his back)
      if (size.x < size.z) turned.rotation.y = Math.PI / 2;
      copy.position.copy(middle).negate();
      turned.add(copy);
      pack.add(turned);
      pack.name = 'on his back';
      pack.position.set(0, 0.04, -(j.P.chestD + 0.05 + Math.min(size.x, size.z) / 2 + k * 0.05));
      pack.rotation.z = SLANTS[k % SLANTS.length];
      j.chest.add(pack);
      this.packs.push(pack);
    }
  }

  /** Copies slung after the rig's body list was cached follow the same
   *  camera cut as his back, even in the middle of a view change. */
  show(on: boolean): void {
    for (const pack of this.packs) pack.visible = on;
  }

  drop(): void {
    for (const pack of this.packs) pack.removeFromParent();
    this.packs.length = 0;
  }
}

function inHand(thing: Node, j: Joints): boolean {
  for (let node: Node | null = thing.parent; node; node = node.parent) if (node === j.handL || node === j.handR) return true;
  return false;
}

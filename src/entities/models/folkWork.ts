// How a figure of the village moves at its work (the smith's at his forge, Odo's as he fetches his swords): walked by the
// folk's gait (folkGait.ts), its trunk leaning, turning and giving at the knees as it's asked, its head on what it looks
// at, and each fist brought to the handle it's told of, where that is (`HandOn`): what's held is placed by the work, and
// the hand is truly on it. An arm comes up from its side through the air round the body, never through it.
import { Mat4, type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { clamp, damp, smooth } from '../../util';
import { footShape, type FootShape } from './ik';
import { FolkGait } from './folkGait';
import { type Clasp, claspHand } from './handClasp';
import { fistAxisLocal, type HandJoints, hold, poseHand } from './hands';
import { type Joints, reachArm, resetPose } from './rig';
import { WorkWalk } from './workWalk';

/** how far his wrist stands back from what he grips before it's solved (m, his own frame: aside, up, back) */
const WRIST_BACK = new Vec3(0.02, 0.05, -0.07);
/** down on one knee: how high his hips are (m), and where each foot is (his own frame, m: aside, ahead; turned out, rad) */
const KNEELS = { hips: 0.47, front: [0.29, -0.02, 0.7], back: [-0.11, -0.52, -0.05] } as const;
/** how long a hand takes from one thing to the next (s) */
const REGRIP = 0.36;
/** how long it takes to come up from his side, or go back to it (s), and how far out round himself it goes on the way (m) */
const RAISE = 0.62, ROUND_HIM = 0.11;
/** how far a wrist may be from the middle of what its fist holds (m), how fast a hand may shift its hold on what it holds (m/s), and turn on its wrist (rad/s): where two holds are as good
 *  as each other, the solve goes from one to the other in a frame */
/** a hand laid flat: its palm's middle in its own frame, how far that is before its wrist and under it (m) */
const FLAT = { palm: new Vec3(0, -0.05, -0.02), back: 0.07, over: 0.03 };
/** how far a hand hung by his side is turned in, its thumb ahead (rad) */
const HANGS = 0.8;
const PALM = 0.15, SHIFT = 1.7, WRIST_TURN = 13, FINGERS = 16;
/** an empty hand's turn about its forearm (rad: 0 its palm down before him, a quarter turn its thumb up, half a turn its
 *  palm up): the least and most a man's goes, how far his wrist bends besides, and how fast each follows (1/s). Turned
 *  the shortest way to where it was sent, it went round past its palm up at 745 degrees a second (from Kenneth: "they
 *  flip their hand in a weird way") */
const WRIST = { least: -0.6, most: 2.75, bends: 1.2, turns: 5.5, eases: 6 };
/** how many times quicker a hand turns to one it's to clasp: late, it was still turning as their palms met, 12 mm into it */
const CLASPS = 1.8;
/** how fast his body follows what's asked of it (1/s), and his gaze */
const BODY_EASE = 9, LOOK_EASE = 6;


/** A hand on a handle for the frame: where the handle is (world), the way it runs, how thick it is there. */
export interface HandOn { at: Vec3; dir: Vec3; r: number; /** what it's on: a hand on one thing goes to another, never jumps */ key?: string; /** the elbow's way out, 0 hanging by his side to 1 lifted level */ elbow?: number; /** the open hand's wrist at `at`, nothing in it */ open?: boolean; /** the hand laid open on a thing: its palm's middle at `at`, its back to `dir`, its fingers this way */ flat?: Vec3; /** how far that hand's fingers are bent (rad: `poseHand`'s curl) */ curl?: number; /** shown, not laid on anything: its wrist near straight, whatever way the arm comes */ loose?: boolean; /** clasped in another's hand (with `flat`), by this share of it */ clasp?: { hand: Clasp; share: number } }

/** His body for the frame: his root's place and turn are set by his work beforehand. */
export interface WorkPose {
  /** the speed he walks at (m/s), and the velocity he's taken to (his root's parent's x and z) */
  speed: number; goal: { x: number; z: number };
  /** how far his trunk leans over (rad), turns (rad, to his left) and tips aside (rad), and how far his knees give (m) */
  lean: number; twist: number; tip: number; sink: number;
  /** down on one knee by this share (his right, his left foot flat before him) */
  kneel?: number;
  /** his head dipped by this besides (rad) */
  nod?: number;
  /** what he looks at (world) */
  look: Vec3 | null;
  /** each hand on a handle, open and flat on a thing (`palm`), or hanging */
  left: HandOn | null; right: HandOn | null;
  /** how far round he has to turn to where he's bound (rad, to his left): his head goes there first */
  bound?: number;
  /** how quickly his trunk follows (a share of `BODY_EASE`; the blow of a hammer is quicker than a turn) */
  brisk?: number;
}

/** A figure as it's to be moved: its rig, its hands (left, right), its eyes, and how it's built. */
export interface FolkBuild {
  j: Joints; feet?: FootShape; hands: readonly [HandJoints, HandJoints]; eyes: readonly Node[];
  /** how far each foot stands from its middle at work (m) */
  stance: number;
  /** its arms hanging: off its sides, ahead, turned in, and bent at each elbow (rad) */
  rests: { out: number; ahead: number; turned: number; bent: readonly [number, number] };
  /** its trunk, dressed (half its width, its depth before and behind, m): what an arm keeps out of */
  trunk: { wide: number; front: number; back: number };
  /** what lies on its legs, laid again once they've moved */
  dress?(): void;
}
export interface WorkBody {
  pose(dt: number, p: WorkPose): void;
  /** put somewhere at once: its feet set under it there */
  placed(): void;
  /** where each fist closes now (world), the left's and the right's */
  fists(out: [Vec3, Vec3]): void;
}

/** How deep `p` (his chest's frame) is in a trunk as `t` has it, his clothes on it, for a limb `r` thick (m). */
function inTrunk(t: FolkBuild['trunk'], p: Vec3, r: number): number {
  if (p.y > 0.21 || p.y < -0.5) return 0;
  const w = t.wide + r, d = (p.z > 0 ? t.front : t.back) + r, share = Math.sqrt((p.x / w) ** 2 + (p.z / d) ** 2);
  return share < 1 ? (1 - share) * Math.min(w, d) : 0;
}

/** A value brought to where it's sent as a weight on a spring is, critically damped: it gathers way and loses it. */
class Ease {
  at = 0;
  private by = 0;
  to(goal: number, rate: number, dt: number): void {
    const k = Math.exp(-rate * dt), off = this.at - goal, run = (this.by + rate * off) * dt;
    this.at = goal + (off + run) * k;
    this.by = (this.by - rate * run) * k;
  }
}

const ALONG = new Vec3(0, 1, 0), LEVEL = new Quat();

/** `spec` made to move. */
export function workBody(spec: FolkBuild): WorkBody {
  const { j, hands, rests } = spec, P = j.P, hipY = j.hips.position.y, hipZ = j.hips.position.z;
  j.root.updateMatrixWorld(true);
  const gait = new FolkGait(j, spec.feet ?? footShape(j.ankleL, j.root)), walk = new WorkWalk(j, gait);

  const eased = { lean: new Ease(), twist: new Ease(), tip: new Ease(), sink: new Ease(), yaw: new Ease(), pitch: new Ease(), kneel: new Ease() };
  let gaze = 0, clock = 0;
  /** each arm's share of its goal over the walk's swing, and its elbow's pole and the hold it last had */
  const arms = hands.map((h, i) => ({
    h, left: i === 0, weight: 0, last: null as HandOn | null, elbow: 0.4, key: '', moving: 0, off: new Vec3(), way: new Vec3(),
    shoulder: i ? j.shoulderR : j.shoulderL, joint: i ? j.elbowR : j.elbowL,
    // (how the wrist lay to what it held last frame, the hand's turn on it, its fingers' bends)
    lay: new Vec3(), laid: false, clear: 0, rolls: new Ease(), bent: new Quat(), palm: new Quat(), fingers: [...h.f, h.thumb].flatMap((d) => d.j).map((node) => ({ node, was: node.quaternion.clone() })),
  }));
  type Arm = (typeof arms)[number];
  const wrist = new Vec3(), at = new Vec3(), off = new Vec3(), pole = new Vec3(), local = new Vec3(), turn = new Quat(), back = new Quat();
  const _x = new Vec3(), _y = new Vec3(), basis = new Mat4(), flatTurn = new Quat(), sent = new Quat();
  const hangs = new Vec3(), bows = new Vec3(), goes = new Vec3();

  /** One arm to its handle: its fist closed round it and moved until the handle runs through the palm. */
  function reach(a: Arm, g: HandOn, dt: number): void {
    const side = a.left ? 1 : -1;
    a.elbow = damp(a.elbow, g.elbow ?? 0.4, 7, dt);
    const lift = a.elbow + a.clear;
    pole.set(side * (0.35 + lift * 0.65), -0.75 + lift * 0.75, -0.6 + a.clear * 0.45).normalize();
    const bend = (): void => {
      reachArm(a.shoulder, a.joint, P.upperL, P.foreL, j.chest.worldToLocal(local.copy(wrist)), pole, 1, 0.05);
      j.root.updateMatrixWorld(true);
    };
    if (g.flat) {
      wrist.copy(g.at).addScaledVector(g.flat, -FLAT.back).addScaledVector(g.dir, FLAT.over);
      a.laid = false;
      // (the hand's own frame: its fingers down -y, its back +z)
      _y.copy(g.flat).addScaledVector(g.dir, -g.flat.dot(g.dir)).normalize().negate();
      flatTurn.setFromRotationMatrix(basis.makeBasis(_x.crossVectors(_y, g.dir), _y, g.dir));
      for (let pass = 0; pass < 3; pass++) {
        bend();
        poseHand(a.h, g.curl ?? 0.1, 0.05, 0, 0, 0);
        if (g.clasp) claspHand(a.h, g.clasp.hand, g.clasp.share);
        a.h.vis.quaternion.copy(a.h.vis.parent!.getWorldQuaternion(turn).invert().multiply(flatTurn));
        a.h.vis.updateWorldMatrix(true, false);
        wrist.add(off.subVectors(g.at, a.h.vis.localToWorld(at.copy(FLAT.palm))));
      }
      return;
    }
    if (g.open) {
      wrist.copy(g.at);
      a.laid = false;
      bend();
      poseHand(a.h, 0.3, 0.12, 0, 0, 0);
      return;
    }
    j.root.getWorldQuaternion(turn);
    back.copy(turn).invert();
    // (begun from how the wrist lay to it last frame, so of two holds as good it keeps the one it has)
    if (a.laid) off.copy(a.lay); else off.set(WRIST_BACK.x * side, WRIST_BACK.y, WRIST_BACK.z);
    wrist.copy(g.at).add(off.applyQuaternion(turn));
    for (let pass = 0; pass < 5; pass++) {
      bend();
      hold(a.h, g.dir, g.r);
      a.h.vis.updateWorldMatrix(true, false);
      a.h.vis.localToWorld(fistAxisLocal(a.h, g.r, at));
      wrist.addScaledVector(off.subVectors(g.at, at), pass < 2 ? 1 : 0.6);
      // (never further from it than his hand is long: past his reach, it would wander off and have to come back)
      off.subVectors(wrist, g.at);
      if (off.length() > PALM) wrist.copy(g.at).add(off.setLength(PALM));
    }
    off.subVectors(wrist, g.at).applyQuaternion(back);
    if (a.laid && dt > 0) {
      // (half the way there from last frame's, and no faster than a hand shifts: near a turn where one hold is as good as
      // the next, the solve went to and fro between them, a frame each)
      const gap = off.distanceTo(a.lay);
      off.lerpVectors(a.lay, off, Math.min(0.5, (SHIFT * dt) / Math.max(1e-6, gap)));
      wrist.copy(g.at).add(at.copy(off).applyQuaternion(turn));
      bend();
      hold(a.h, g.dir, g.r);
    }
    a.lay.copy(off);
    a.laid = true;
  }

  /** A hand hung open, its thumb ahead. */
  function hang(a: Arm, curl = 0.42): void {
    const swung = walk.hand(curl);
    poseHand(a.h, swung.curl, 0.05, 0, 0, 0);
    a.h.vis.quaternion.setFromAxisAngle(ALONG, (HANGS + swung.turn) * (a.left ? 1 : -1));
  }

  /** An arm's elbow taken out from him while any of the arm is in his trunk, and let back slowly. */
  function keepClear(a: Arm, dt: number): void {
    a.shoulder.getWorldPosition(at);
    a.joint.getWorldPosition(off);
    a.h.vis.parent!.getWorldPosition(wrist);
    let deep = 0;
    for (const t of [0.75, 1, 1.35, 1.7]) {
      local.copy(t <= 1 ? at : off).lerp(t <= 1 ? off : wrist, t <= 1 ? t : t - 1);
      deep = Math.max(deep, inTrunk(spec.trunk, j.chest.worldToLocal(local), t > 1 ? 0.055 : 0.03));
    }
    a.clear = clamp(a.clear + (deep > 0 ? Math.min(3.2, deep * 90) : -0.7) * dt, 0, 0.85);
  }

  /** A hand's turn on its wrist and its fingers' bends brought from last frame's to this one's, never in a snap: an
   *  `empty` one's by its roll about its forearm, the way round a wrist goes, and its bend apart. */
  function ease(a: Arm, dt: number, empty: boolean, loose = false, clasped: HandOn['clasp'] | null = null): void {
    const vis = a.h.vis.quaternion, side = a.left ? 1 : -1, quick = clasped ? CLASPS : 1;
    if (clasped) sent.copy(vis);
    let roll = 2 * Math.atan2(vis.y, vis.w) * side;
    roll = Math.atan2(Math.sin(roll), Math.cos(roll));
    if (roll < -1.75) roll += Math.PI * 2;
    if (empty) {
      flatTurn.setFromAxisAngle(ALONG, roll * side);
      const swing = flatTurn.invert().premultiply(vis), by = 2 * Math.acos(clamp(Math.abs(swing.w), 0, 1));
      if (loose) swing.slerp(LEVEL, 0.7); else if (by > WRIST.bends) swing.slerp(LEVEL, 1 - WRIST.bends / by);
      a.rolls.to(clamp(roll, WRIST.least, WRIST.most), WRIST.turns * quick, dt);
      a.bent.slerp(swing, 1 - Math.exp(-WRIST.eases * quick * dt));
      vis.copy(a.bent).multiply(flatTurn.setFromAxisAngle(ALONG, a.rolls.at * side));
      // (closed on the other's hand it turns as that does: late, two hands shaken turned into each other)
      if (clasped) vis.slerp(sent, clasped.share);
    } else {
      const by = a.palm.angleTo(vis);
      if (by > WRIST_TURN * dt) vis.copy(a.palm.slerp(vis, (WRIST_TURN * dt) / by));
      // (what an empty hand goes on from)
      roll = 2 * Math.atan2(vis.y, vis.w) * side;
      roll = Math.atan2(Math.sin(roll), Math.cos(roll));
      a.rolls.at = roll < -1.75 ? roll + Math.PI * 2 : roll;
      a.bent.copy(flatTurn.setFromAxisAngle(ALONG, roll * side).invert().premultiply(vis));
    }
    a.palm.copy(vis);
    const k = 1 - Math.exp(-FINGERS * dt);
    for (const f of a.fingers) f.node.quaternion.copy(f.was.slerp(f.node.quaternion, k));
  }

  function pose(dt: number, p: WorkPose): void {
    resetPose(j);
    clock += dt;
    walk.before();
    gait.advance(dt, p.speed);
    const rate = BODY_EASE * (p.brisk ?? 1) * 1.7;
    for (const k of ['lean', 'twist', 'tip', 'sink'] as const) eased[k].to(p[k], rate, dt);
    // (his foot back first, and then down: sunk on his two feet, both his knees went out before him)
    eased.kneel.to(p.kneel ?? 0, rate * 0.4, dt);
    const kneel = smooth(clamp(eased.kneel.at * 1.35 - 0.35, 0, 1)), twist = eased.twist.at, tip = eased.tip.at, sink = eased.sink.at;
    j.hips.position.y = hipY;
    gait.cycle();
    const lean = walk.leant(eased.lean.at) + walk.body(dt, p.speed, smooth(Math.min(arms[0].weight, arms[1].weight)));
    const standing = gait.stands(p.speed) && Math.hypot(p.goal.x, p.goal.z) < 0.2;
    // (he breathes, and stood still his weight goes slowly from one leg to the other)
    const breath = Math.sin(clock * 1.7), still = standing ? 1 : 0;
    for (const a of arms) {
      walk.arm(a.left ? 0 : 1, dt, rests);
      a.shoulder.rotation.z += (a.left ? 0.012 : -0.012) * breath;
    }
    j.hips.position.y -= sink * (1 - kneel) + kneel * (hipY - KNEELS.hips);
    j.hips.position.x = 0.012 * Math.sin(clock * 0.43) * still + tip * 0.12;
    // (a turn of his trunk starts at his hips, and he sits back a little against a lean)
    j.hips.rotation.y += twist * 0.3;
    j.hips.position.z = hipZ - Math.max(0, lean) * 0.09;
    // (a wide stance at his work, one foot a little ahead; walking, his feet where the gait puts them)
    if (standing) {
      const { front, back: behind } = KNEELS, down = (p.kneel ?? 0) > 0 || kneel > 0.45;
      gait.stance(0, down ? front[0] : spec.stance, down ? front[1] : 0.07, down ? front[2] : 0.16);
      gait.stance(1, down ? behind[0] : -spec.stance, down ? behind[1] : -0.05, down ? behind[2] : -0.16);
    } else gait.standOrWalk(false);
    gait.plant(dt, p.goal);
    j.root.updateMatrixWorld(true);
    spec.dress?.();
    j.spine.rotation.x += 0.03 + lean * 0.62;
    j.spine.rotation.y += twist * 0.25;
    j.spine.rotation.z += tip * 0.6;
    j.chest.rotation.x += lean * 0.38 - 0.013 * breath;
    j.chest.rotation.y += twist * 0.45;
    j.chest.rotation.z += tip * 0.4;
    j.root.updateMatrixWorld(true);
    // his eyes on his work: his neck and head take the way his trunk leaves
    gaze = damp(gaze, p.look ? 1 : 0, 5, dt);
    if (p.look) {
      j.neck.getWorldPosition(at);
      j.chest.worldToLocal(local.copy(p.look)).sub(j.chest.worldToLocal(at));
      local.y -= 0.12;
      eased.yaw.to(clamp(Math.atan2(local.x, Math.max(0.02, local.z)), -1.15, 1.15), LOOK_EASE * 1.7, dt);
      eased.pitch.to(clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.75, 0.55), LOOK_EASE * 1.7, dt);
    }
    const yaw = eased.yaw.at, pitch = eased.pitch.at;
    j.neck.rotation.set(-pitch * 0.3 * gaze, yaw * 0.3 * gaze, 0);
    j.head.rotation.set(-pitch * 0.5 * gaze + (p.nod ?? 0), yaw * 0.6 * gaze, -tip * 0.5);
    walk.head(dt, lean, p.bound ?? 0, 1 - gaze);
    for (const eye of spec.eyes) eye.rotation.set(-Math.min(0, pitch) * 0.25 * gaze, yaw * 0.1 * gaze, 0);
    j.root.updateMatrixWorld(true);
    for (const a of arms) {
      const goal = a.left ? p.left : p.right;
      a.weight = clamp(a.weight + (goal ? dt : -dt) / RAISE, 0, 1);
      if (goal) {
        // (on to another thing: carried there from where it was, in his own frame, over `REGRIP`)
        if (goal.key !== a.key && a.last && a.weight > 0.05) {
          j.root.worldToLocal(a.off.copy(a.last.at)).sub(j.root.worldToLocal(local.copy(goal.at)));
          a.way.copy(a.last.dir);
          a.moving = 1;
        }
        a.key = goal.key ?? '';
        a.moving = Math.max(0, a.moving - dt / REGRIP);
        const m = smooth(a.moving);
        a.last = { at: goal.at.clone(), dir: goal.dir.clone(), r: goal.r, elbow: goal.elbow, open: goal.open, flat: goal.flat?.clone(), curl: goal.curl, loose: goal.loose, clasp: goal.clasp };
        if (m > 0) {
          a.last.at.copy(j.root.localToWorld(j.root.worldToLocal(local.copy(goal.at)).addScaledVector(a.off, m)));
          // (the shorter way round to the new handle's: a fist takes a bar from either end)
          if (a.way.dot(goal.dir) < 0) a.way.negate();
          a.last.dir.lerp(a.way, m).normalize();
        }
      }
      const to = a.last, k = smooth(smooth(a.weight));
      if (!to || k <= 0) {
        a.last = null;
        a.laid = false;
        hang(a);
        ease(a, dt, true);
        continue;
      }
      if (k < 1) {
        // (where his arm would hang: the wrist and the elbow, in his chest's frame)
        a.h.vis.parent!.getWorldPosition(hangs);
        j.chest.worldToLocal(hangs);
        j.chest.worldToLocal(a.joint.getWorldPosition(bows)).sub(a.shoulder.position);
      }
      reach(a, to, dt);
      if (k < 1) {
        // carried there through the air: from his side out round him and before him, never through him
        a.h.vis.parent!.getWorldPosition(goes);
        j.chest.worldToLocal(goes);
        const side = a.left ? 1 : -1, bow = 4 * k * (1 - k);
        goes.lerpVectors(hangs, goes, k);
        goes.x += side * ROUND_HIM * bow;
        goes.z += ROUND_HIM * 0.7 * bow;
        pole.lerpVectors(bows.normalize(), pole, k).normalize();
        reachArm(a.shoulder, a.joint, P.upperL, P.foreL, goes, pole, 1, 0.05);
        if (!goal || k < 0.35) hang(a, 0.42 * (1 - k) + 0.2);
        j.root.updateMatrixWorld(true);
      }
      keepClear(a, dt);
      ease(a, dt, !goal || !!goal.flat || !!goal.open || k < 0.35, !!goal?.loose, goal?.clasp);
    }
    j.root.updateMatrixWorld(true);
  }

  return {
    pose,
    placed() {
      gait.place();
      walk.placed();
      for (const a of arms) { a.weight = 0; a.last = null; a.laid = false; }
    },
    fists(out) {
      for (const [i, a] of arms.entries()) {
        a.h.vis.updateWorldMatrix(true, false);
        a.h.vis.localToWorld(fistAxisLocal(a.h, 0.016, out[i]));
      }
    },
  };
}

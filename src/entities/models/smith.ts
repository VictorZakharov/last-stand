// The blacksmith at the forge (world/places/forge.ts; his work is world/smithLife.ts'): broad and heavy in the arm, his
// head shaved, a full black beard drawn through a brass ring, in a rust red shirt with its sleeves torn off, a scorched
// leather apron to his shins on a wide belt, a thick glove on the hand that holds hot steel and a bracer on the one
// that swings the hammer. The heroes' rig, hands and head (a face of his own, face.ts `VARIANTS.smith`), dressed as the
// tavern's keeper is (keeper.ts), and walked by the same gait (folkGait.ts).
// What he holds is placed by his work, not by his hand: each fist is brought to the handle where it is (`HandOn`), so
// a hammer lands where it's sent and the hand is truly on it.
import { Geometry, type LitMaterial, type Material, Mesh, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { createKit } from '../../core/materials';
import { clamp, damp, smooth } from '../../util';
import { FolkGait } from './folkGait';
import { bare, buildHand, fistAxisLocal, hold, poseHand } from './hands';
import { buildNeck, handSkin, type Head, HEAD_MM, headSteps, type HeadSpec } from './head';
import { LegCloth } from './legCloth';
import { buildHumanoid, type Joints, reachArm, resetPose } from './rig';
import { stripRig } from './shapes';
import { dressSmith, smithCloths } from './smithDress';
import { groomSmith } from './smithFace';
import { built } from './steps';

/** his head: a face of his own, his hair swept back under a band */
export const SMITH_HEAD: HeadSpec = { who: 'smith', hair: 'swept' };

/** his build: a head shorter than he is broad, thick through the chest and the arms */
const BUILD = {
  chestW: 0.235, chestD: 0.155, waistW: 0.19, hipW: 0.21, shoulderW: 0.262, upperR: 0.068, foreR: 0.054, neckL: 0.072,
};
/** how far each foot stands from his middle (m): a man braced over an anvil */
const STANCE = 0.16;
/** how far his wrist stands back from what he grips before it's solved (m, his own frame: aside, up, back) */
const WRIST_BACK = new Vec3(0.02, 0.05, -0.07);
/** how long a hand takes from one thing to the next (s) */
const REGRIP = 0.36;
/** how long it takes to come up from his side, or go back to it (s), and how far out round himself it goes on the way (m) */
const RAISE = 0.62, ROUND_HIM = 0.11;
/** how far a wrist may be from the middle of what its fist holds (m), how fast a hand may shift its hold on what it holds (m/s), and turn on its wrist (rad/s): where two holds are as good
 *  as each other, the solve goes from one to the other in a frame */
const PALM = 0.15, SHIFT = 1.7, WRIST_TURN = 13, FINGERS = 16;
/** how fast his body follows what's asked of it (1/s), and his gaze */
const BODY_EASE = 9, LOOK_EASE = 6;


/** A hand on a handle for the frame: where the handle is (world), the way it runs, how thick it is there. */
export interface HandOn { at: Vec3; dir: Vec3; r: number; /** what it's on: a hand on one thing goes to another, never jumps */ key?: string; /** the elbow's way out, 0 hanging by his side to 1 lifted level */ elbow?: number; /** the open hand's wrist at `at`, nothing in it, the back of it to `dir` */ open?: boolean }

/** His body for the frame: his root's place and turn are set by his work beforehand. */
export interface SmithPose {
  /** the speed he walks at (m/s), and the velocity he's taken to (his root's parent's x and z) */
  speed: number; goal: { x: number; z: number };
  /** how far his trunk leans over (rad), turns (rad, to his left) and tips aside (rad), and how far his knees give (m) */
  lean: number; twist: number; tip: number; sink: number;
  /** his head dipped by this besides (rad) */
  nod?: number;
  /** what he looks at (world) */
  look: Vec3 | null;
  /** each hand on a handle, open and flat on a thing (`palm`), or hanging */
  left: HandOn | null; right: HandOn | null;
  /** how quickly his trunk follows (a share of `BODY_EASE`; the blow of a hammer is quicker than a turn) */
  brisk?: number;
}

export interface Smith {
  /** his root, which his work stands on the floor and turns */
  root: Node;
  pose(dt: number, p: SmithPose): void;
  /** put somewhere at once: his feet set under him there */
  placed(): void;
  /** the skin of his brow, `az` round from its middle (rad, + his left) and `lift` m off it (world) */
  brow(az: number, lift: number, out: Vec3): Vec3;
  /** where each fist closes now (world), the left's and the right's (a harness's) */
  fists(out: [Vec3, Vec3]): void;
  readonly joints: Joints;
}

/** How deep `p` (his chest's frame) is in his trunk, his apron on it, for a limb `r` thick (m). */
function inTrunk(p: Vec3, r: number): number {
  if (p.y > 0.21 || p.y < -0.5) return 0;
  const w = 0.235 + r, d = (p.z > 0 ? 0.215 : 0.17) + r, share = Math.sqrt((p.x / w) ** 2 + (p.z / d) ** 2);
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

/** The smith built whole (a harness's). */
export const buildSmith = (): Smith => built(smithSteps());

/** The smith, built a piece at a time (models/steps.ts). His head and hands are the heroes': build him once their workers
 *  have made them (`readyHead`, `readyFace`, `preloadHands`). */
export function* smithSteps(): Generator<void, Smith, undefined> {
  const kit = createKit(0xffb060);
  const j: Joints = buildHumanoid({ skin: kit.std({ color: 0x4c5962 }) }, BUILD);
  stripRig(j.root);
  for (const [name, o] of Object.entries(j)) if (o instanceof Node && !o.name) o.name = `smith ${name}`;
  const P = j.P, hipY = j.hips.position.y, hipZ = j.hips.position.z;
  yield;
  const head: Head = yield* headSteps(j.head, kit, SMITH_HEAD.who, SMITH_HEAD);
  yield;
  buildNeck(j.neck, kit, 'smith', P.neckL, j.head);
  yield;
  const skin = handSkin(kit, 'smith');
  const M = smithCloths(kit, skin as LitMaterial);
  const handL = buildHand(j.handL, 1, M.glove, M.glove, 1.27), handR = buildHand(j.handR, -1, skin, skin, 1.14, skin);
  bare(handR, true);
  yield;
  const add = (geometry: Geometry, material: Material, on: Node, name: string, cast = true): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = `smith ${name}`;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    on.add(mesh);
    return mesh;
  };
  yield* groomSmith(head, add, M);
  yield;
  const skirt = yield* dressSmith(j, add, M);
  yield;
  const apronCloth = new LegCloth(skirt.lap, skirt.cols, j.hips, [
    { from: j.thighL, to: j.kneeL, r: 0.122 }, { from: j.kneeL, to: j.ankleL, r: 0.1 },
    { from: j.thighR, to: j.kneeR, r: 0.122 }, { from: j.kneeR, to: j.ankleR, r: 0.1 },
  ]);
  for (const piece of skirt.sewn) {
    apronCloth.carry(piece);
    yield;
  }
  j.root.updateMatrixWorld(true);
  const gait = new FolkGait(j);

  // --- his pose, a frame at a time ---
  const eased = { lean: new Ease(), twist: new Ease(), tip: new Ease(), sink: new Ease(), yaw: new Ease(), pitch: new Ease() };
  let gaze = 0, clock = 0;
  /** each arm's share of its goal over the walk's swing, and its elbow's pole and the hold it last had */
  const arms = [handL, handR].map((h, i) => ({
    h, left: i === 0, weight: 0, last: null as HandOn | null, elbow: 0.4, key: '', moving: 0, off: new Vec3(), way: new Vec3(),
    shoulder: i ? j.shoulderR : j.shoulderL, joint: i ? j.elbowR : j.elbowL,
    // (how the wrist lay to what it held last frame, the hand's turn on it, its fingers' bends)
    lay: new Vec3(), laid: false, clear: 0, palm: new Quat(), fingers: [...h.f, h.thumb].flatMap((d) => d.j).map((node) => ({ node, was: node.quaternion.clone() })),
  }));
  type Arm = (typeof arms)[number];
  const wrist = new Vec3(), at = new Vec3(), off = new Vec3(), pole = new Vec3(), local = new Vec3(), turn = new Quat(), back = new Quat();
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

  /** An arm's elbow taken out from him while any of the arm is in his trunk, and let back slowly. */
  function keepClear(a: Arm, dt: number): void {
    a.shoulder.getWorldPosition(at);
    a.joint.getWorldPosition(off);
    a.h.vis.parent!.getWorldPosition(wrist);
    let deep = 0;
    for (const t of [0.75, 1, 1.35, 1.7]) {
      local.copy(t <= 1 ? at : off).lerp(t <= 1 ? off : wrist, t <= 1 ? t : t - 1);
      deep = Math.max(deep, inTrunk(j.chest.worldToLocal(local), t > 1 ? 0.055 : 0.03));
    }
    a.clear = clamp(a.clear + (deep > 0 ? Math.min(3.2, deep * 90) : -0.7) * dt, 0, 0.85);
  }

  /** A hand's turn on its wrist and its fingers' bends brought from last frame's to this one's, never in a snap. */
  function ease(a: Arm, dt: number): void {
    const vis = a.h.vis.quaternion, by = a.palm.angleTo(vis);
    if (by > WRIST_TURN * dt) vis.copy(a.palm.slerp(vis, (WRIST_TURN * dt) / by));
    a.palm.copy(vis);
    const k = 1 - Math.exp(-FINGERS * dt);
    for (const f of a.fingers) f.node.quaternion.copy(f.was.slerp(f.node.quaternion, k));
  }

  function pose(dt: number, p: SmithPose): void {
    resetPose(j);
    clock += dt;
    gait.advance(dt, p.speed);
    const rate = BODY_EASE * (p.brisk ?? 1) * 1.7;
    for (const k of ['lean', 'twist', 'tip', 'sink'] as const) eased[k].to(p[k], rate, dt);
    const lean = eased.lean.at, twist = eased.twist.at, tip = eased.tip.at, sink = eased.sink.at;
    j.hips.position.y = hipY;
    gait.cycle();
    const standing = gait.stands(p.speed) && Math.hypot(p.goal.x, p.goal.z) < 0.2;
    // (he breathes, and stood still his weight goes slowly from one leg to the other)
    const breath = Math.sin(clock * 1.7), still = standing ? 1 : 0;
    // his arms at rest: heavy, bent at the elbow, held a little off his sides by their own muscle
    for (const a of arms) {
      const side = a.left ? 1 : -1;
      a.shoulder.rotation.z += side * (0.2 + 0.012 * breath);
      a.shoulder.rotation.x += 0.08;
      a.shoulder.rotation.y -= side * 0.22;
      a.joint.rotation.x -= a.left ? 0.34 : 0.4;
    }
    j.hips.position.y -= sink;
    j.hips.position.x = 0.012 * Math.sin(clock * 0.43) * still + tip * 0.12;
    // (a turn of his trunk starts at his hips, and he sits back a little against a lean)
    j.hips.rotation.y += twist * 0.3;
    j.hips.position.z = hipZ - Math.max(0, lean) * 0.09;
    // (a wide stance at his work, one foot a little ahead; walking, his feet where the gait puts them)
    if (standing) {
      gait.stance(0, STANCE, 0.07, 0.16);
      gait.stance(1, -STANCE, -0.05, -0.16);
    } else gait.standOrWalk(false);
    gait.plant(dt, p.goal);
    j.root.updateMatrixWorld(true);
    apronCloth.lay();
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
    for (const eye of head.eyes) eye.rotation.set(-Math.min(0, pitch) * 0.25 * gaze, yaw * 0.1 * gaze, 0);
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
        a.last = { at: goal.at.clone(), dir: goal.dir.clone(), r: goal.r, elbow: goal.elbow, open: goal.open };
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
        poseHand(a.h, 0.42, 0.05, 0, 0, 0);
        ease(a, dt);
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
        if (!goal || k < 0.35) poseHand(a.h, 0.42 * (1 - k) + 0.2, 0.08, 0, 0, 0);
        j.root.updateMatrixWorld(true);
      }
      keepClear(a, dt);
      ease(a, dt);
    }
    j.root.updateMatrixWorld(true);
  }

  return {
    root: j.root, pose, joints: j,
    placed() {
      gait.place();
      for (const a of arms) { a.weight = 0; a.last = null; a.laid = false; }
    },
    brow(az, lift, out) { return head.group.localToWorld(head.surface(az, 0.5, lift / HEAD_MM, out)); },
    fists(out) {
      for (const [i, a] of arms.entries()) {
        a.h.vis.updateWorldMatrix(true, false);
        a.h.vis.localToWorld(fistAxisLocal(a.h, 0.016, out[i]));
      }
    },
  };
}

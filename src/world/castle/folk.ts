// The castle's folk (data/castle.ts), each a body on the heroes' rig in clothes of their own (dress.ts), with the
// heroes' heads and hands: walked on the heroes' gait as every folk figure is (entities/models/folkGait.ts), their arms
// to what they're at (acts.ts). The guards and the recruits wear closed helms, so no face is made for them: a head's
// paint and hair cost as much as all their clothes.
import { createKit } from '../../core/materials';
import type { CastleSpeaker, Livery } from '../../data/castle';
import { FRONT, FRONT_FOOT } from '../../data/castlePlan';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { atHeroDetail, heroDetail } from '../../entities/models/detail';
import { FolkGait } from '../../entities/models/folkGait';
import { bare, buildHand, poseHand, type Hand } from '../../entities/models/hands';
import { buildHumanoid, idle, reachArm, resetPose, type Joints } from '../../entities/models/rig';
import { clamp, damp, TAU } from '../../util';
import { Dress, type Hem } from './dress';
import { dressMaterials } from './dressMaterials';
import { takeClothes } from './clothes';
import { WARD_HEAD_DETAIL } from './folkFace';
import { buildNeck, handSkin, headSteps, type Head, type HeadSpec } from './folkHead';
import { dressHead, dressHelm } from './headwear';
import { lighten, readyLighter } from './lighter';
import { CASTLE_BOOT, dressLimbs } from './limbwear';
import { DARK, LOOKS } from './looks';
import { outfit, proportions } from './outfit';
import { portrait } from './portrait';
import { stairSwing } from './stairSwing';
import { dressTrunk, smooth, V } from './tailoring';
import type { Treads } from './treads';

/** What a body does this frame, in its own frame (x to its left, z ahead). */
export interface Doing {
  /** the speed it's walked at (m/s), and the velocity it's taken to in its parent's frame */
  speed: number;
  goal: { x: number; z: number } | null;
  stair?: Pick<Treads, 'place'> & { gather?: number; uphill?: number };
  /** Drop into a bent-knee stance on the practice ground. */
  sink?: number;
  lean: number;
  turn: number;
  roll?: number;
  nod?: number;
  glance?: number;
  /** Left (+) or right (-) hand shading the eyes, including the lift and release. */
  shade?: number;
  /** Speed of a deliberate strike in metres per second, before the arm solve. */
  strike?: number;
  /** where each wrist is wanted, if anywhere, and how much of the reach is its own pose's (0 to 1) */
  left: Vec3 | null;
  right: Vec3 | null;
  /** Both hands already follow the same eased handle. Do not ease them a second time. */
  gripped?: boolean;
  /** where it looks (the ward's frame), if anywhere */
  look: Vec3 | null;
}

/** One of them, standing in the ward. */
export interface Body {
  readonly root: Node;
  readonly j: Joints;
  head: Head | null;
  readonly hands: { L: Hand; R: Hand };
  readonly gait: FolkGait;
  /** posed for a step; `walks` false stands them where there's no floor of the ward's (the wall-walk) */
  pose(dt: number, t: number, doing: Doing, walks?: boolean): void;
}


/** The way an elbow points as an arm reaches: out and down, a little back. */
const POLE = { L: V(0.55, -1, -0.45), R: V(-0.55, -1, -0.45) };
const SIGNAL_POLE = V(0.92, -1, 0.2);
/** how far a head turns off the chest, and up or down (rad) */
const NECK = { turn: 1.05, up: 0.35, down: 0.5 };
/** The castle boots have a thinner sole than Odo's. Leave a centimetre of
 * knee bend at rest so the first step starts on the floor. */
const SOLE = CASTLE_BOOT.sole;

/** What `id` is built of that's made off the page: their head's shape and face, the hands, the thinner. */
export function readyFolk(id: CastleSpeaker | Livery): Promise<void> {
  const pending = preparations.get(id);
  if (pending) return pending;
  const { head } = LOOKS[id];
  // main.ts already warmed every hand. Preloading per role spun up all those
  // workers again and overwrote the mobile sculpt setting with the desktop one.
  const detail = Math.min(heroDetail(), WARD_HEAD_DETAIL);
  headDetail.set(id, detail);
  const making = Promise.all([readyLighter(), head && portrait(head, detail)])
    .then(() => { prepared.add(id); });
  preparations.set(id, making);
  void making.catch(() => preparations.delete(id));
  return making;
}
const headDetail = new Map<CastleSpeaker | Livery, number>();
const preparations = new Map<CastleSpeaker | Livery, Promise<void>>();
const prepared = new Set<CastleSpeaker | Livery>();

/** A ward portrait bound to the existing neck and head joints. A visiting
 * merchant can change with the round without building another body. */
export function* folkPortrait(j: Joints, kit: ReturnType<typeof createKit>, id: CastleSpeaker | Livery) {
  if (!prepared.has(id)) yield readyFolk(id);
  return yield* portraitSteps(j, kit, LOOKS[id].head!, headDetail.get(id)!);
}

/** The head `spec` and its neck on a rig's joints, its shape and paint made already (portrait.ts). */
export function* portraitSteps(j: Joints, kit: ReturnType<typeof createKit>, spec: HeadSpec, detail: number) {
  const head = yield* atHeroDetail(headSteps(j.head, kit, spec.who, spec), detail);
  const next = j.neck.children.length;
  buildNeck(j.neck, kit, spec.who, j.P.neckL, j.head);
  // The neck is drawn whole however far off he is, as it bends with his head.
  const neck = j.neck.children[next];
  lighten(neck);
  yield;
  return { head, neck };
}

/** One of the castle's folk built by `id` (a speaker's, or a livery), a piece a step: their head's made by the workers
 *  first. */
export function* folkSteps(id: CastleSpeaker | Livery, practiceColour?: number, post = 0): Generator<void | PromiseLike<unknown>, Body, undefined> {
  const look = outfit(id, practiceColour, post);
  // A resolved promise resumes in the same task, but builtInSlices starts a new time
  // budget at every await. Keep one budget across the whole row of prepared guards.
  if (!prepared.has(id)) yield readyFolk(id);
  const kit = createKit(0xffc27a);
  const plain = kit.std({ color: 0xffffff });
  const j = buildHumanoid({ skin: plain }, proportions(look), true);
  j.shoulderL.name = 'left shoulder';
  j.handL.name = 'left wrist';
  j.handR.name = 'right wrist';
  if (id === 'quartermaster' && import.meta.env.DEV) {
    j.kneeL.name = 'bearing knee';
    j.ankleL.name = 'bearing ankle';
  }
  j.head.name = 'head pivot';
  const head = look.head ? (yield* folkPortrait(j, kit, id)).head : null;
  const gloved = kit.std({ color: 0x4a2f1b, roughness: 0.6 });
  const skin = look.head ? handSkin(kit, look.head.who) : gloved;
  const size = look.woman ? 0.94 : 1.05;
  // (a falcon's carried on a gauntlet, the fist shut)
  const fist = id === 'falconer';
  const worn = fist ? gloved : skin;
  const L = buildHand(j.handL, 1, worn, worn, size, worn);
  yield;
  const R = buildHand(j.handR, -1, skin, skin, size, skin);
  if (id === 'guard') L.vis.name = 'signal hand';
  if (id === 'page' && import.meta.env.DEV) {
    L.vis.name = 'pitcher hand';
    j.root.userData.pageHands = [L, R];
  }
  if (id === 'cook' && import.meta.env.DEV) j.root.userData.bakerHands = [L, R];
  if ((id === 'housekeeper' || id === 'cook' || id === 'chronicler' || id === 'castellan' || id === 'quartermaster' || id === 'page') && import.meta.env.DEV) {
    for (const [name, finger] of [['left middle', L.f[1]], ['right middle', R.f[1]],
      ['left index', L.f[0]], ['left thumb', L.thumb], ['right index', R.f[0]]] as const) {
      const tip = finger.j[2];
      tip.name = name + ' fingertip';
      tip.userData.length = finger.len[2];
      tip.userData.radius = finger.r;
    }
  }
  bare(L, true);
  bare(R, true);
  yield;
  lighten(L.vis);
  yield;
  lighten(R.vis);
  poseHand(L, fist ? 1.15 : 0.45, fist ? 0 : 0.1);
  poseHand(R, 0.45, 0.1);
  yield;
  const dress = new Dress(j.root);
  const cut = takeClothes(id, post, practiceColour);
  if (cut) dress.fromCut(j, cut);
  else {
    dressTrunk(dress, j, look, id);
    yield;
    dressLimbs(dress, j, look, look.head ? skin.color.getHex() : DARK);
  }
  yield;
  if (head) { dressHead(dress, j, head, look); yield; }
  if (look.helm && (!cut || head)) { dressHelm(dress, j, look.helm, look.light); yield; }
  yield* dress.hang(dressMaterials(), look.head || practiceColour ? undefined : id + post);
  j.root.scale.setScalar(look.tall);
  j.root.userData.folk = true;
  yield;
  const phase = post + (practiceColour === 0x912f2b ? 1 : 0);
  return bodyOf(j, head, { L, R }, id === 'guard' || id === 'gateSergeant', phase, dress.hem);
}

const wanted = new Vec3(), kept = new Quat(), kneeKept = new Quat(), aim = new Vec3();

/** The body's posing, over its joints. */
export function bodyOf(j: Joints, head: Head | null, hands: Body['hands'], onWatch: boolean, post: number, hem?: Hem): Body {
  // Use Hollis's eased feet. Bring the pelvis along sooner on the stairs,
  // where the foot taking the weight would otherwise hang above its tread.
  const gait = new FolkGait(j, CASTLE_BOOT, { feet: 26, body: 20, soft: 0.02, shoe: SOLE });
  const rise = j.P.thighL + j.P.shinL + SOLE - 0.01 - j.P.hipY;
  if (import.meta.env.DEV) j.root.userData.motionRig = { j, hands, gait };
  const gaze = { turn: 0, pitch: 0 };
  const reach = { L: 0, R: 0 };
  let firstPose = true;
  const last = { L: V(0, 0, 0), R: V(0, 0, 0) };
  const brow = new Vec3(), elbowOut = new Vec3();
  let lean = 0, turn = 0, roll = 0, nod = 0, glance = 0;
  let balance = 0;
  const phase = (j.root.scale.x * 313 + post * 2.4) % TAU;

  function gatherFold(fold: Node, knee: Node, gather: number, climbing: number) {
    fold.quaternion.identity();
    fold.position.set(0, 0, 0);
    fold.scale.x = 1 - 0.2 * gather;
    if (!gather) return;
    const inverse = knee.getWorldQuaternion(kept).invert();
    fold.position.y = gather * (0.176 + 0.02 * climbing);
    fold.position.applyQuaternion(inverse);
    // The skirt cannot follow the trailing shin all the way to horizontal.
    fold.quaternion.slerp(inverse.multiply(j.root.quaternion), 0.64 * gather);
    // The knee only lifts the leading edge. Drop the fabric on the calf
    // instead of raising the whole skirt in a rigid horizontal circle.
    if (climbing) fold.rotateX(-0.225 * climbing * gather);
  }

  /** the arm of `side` eased to its wrist at `target` (the body's frame), or back to its own swing */
  function arm(side: 'L' | 'R', target: Vec3 | null, dt: number, doing: Doing, walks: boolean): void {
    const { gripped, shade = 0 } = doing;
    const sign = side === 'L' ? 1 : -1;
    const lift = Math.max(0, sign * shade);
    if (lift && target) {
      // Anchor the wrist to the moving temple, including pitch as the bird climbs.
      j.head.localToWorld(brow.set(sign * 0.147, 0.19, 0.198));
      j.root.worldToLocal(brow).lerp(target, 1 - lift);
      target = brow;
    }
    if (target) {
      const from = last[side];
      if (reach[side] < 0.002) from.copy(target);
      else {
        // A new task can start a forearm's length from the previous one.
        // Walk the target to the new mark before solving the two rigid bones.
        const distance = from.distanceTo(target);
        const speed = doing.strike ?? (gripped ? 2.45 : 1.85);
        const fraction = gripped ? 1 : 1 - Math.exp(-dt * 48);
        if (distance > 0) from.lerp(target, walks ? Math.min(fraction, speed * dt / distance) : fraction);
      }
    }
    // A tool held at spawn has no previous swing to ease out of.
    reach[side] = firstPose && target ? 1 : clamp(reach[side] + dt * (target ? 4.1 : -3), 0, 1);
    if (reach[side] < 0.002) return;
    const shoulder = side === 'L' ? j.shoulderL : j.shoulderR;
    const elbow = side === 'L' ? j.elbowL : j.elbowR;
    kept.copy(shoulder.quaternion);
    kneeKept.copy(elbow.quaternion);
    j.root.localToWorld(wanted.copy(last[side]));
    j.chest.worldToLocal(wanted);
    const signal = onWatch && side === 'L';
    if (signal) {
      // Make room for the vambrace in front of the breastplate. Shortening the entire
      // reach pulled the wrist through the chest on the return from a high signal.
      wanted.sub(shoulder.position);
      const across = Math.hypot(wanted.x, wanted.y);
      const overPlate = clamp(-wanted.x - 0.095, 0, 0.2);
      const forward = clamp(wanted.z, 0.282 + 0.16 * overPlate, 0.37);
      const span = Math.sqrt(0.415 ** 2 - forward ** 2);
      if (across > span) wanted.multiplyScalar(span / across);
      wanted.z = forward;
      wanted.add(shoulder.position);
    }
    const pole = signal ? SIGNAL_POLE : POLE[side];
    if (lift) elbowOut.set(sign, -0.34, 0.57).lerp(pole, 1 - lift);
    reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wanted, lift ? elbowOut : pole, 1, 0.06);
    shoulder.quaternion.slerp(kept, 1 - reach[side]);
    elbow.quaternion.slerp(kneeKept, 1 - reach[side]);
  }

  /** the neck and head eased towards `at` (the ward's frame), or ahead */
  function look(at: Vec3 | null, dt: number): void {
    let toTurn = 0, toPitch = 0;
    if (at) {
      const from = j.head.getWorldPosition(aim);
      const dx = at.x - from.x, dy = at.y - (from.y + 0.1), dz = at.z - from.z;
      const facing = j.root.rotation.y + turn;
      const relative = Math.atan2(dx, dz) - facing;
      const away = Math.atan2(Math.sin(relative), Math.cos(relative));
      // (one behind them isn't looked round at: the head comes back ahead)
      toTurn = Math.abs(away) > 2.2 ? 0 : clamp(away, -NECK.turn, NECK.turn);
      toPitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -NECK.up, NECK.down);
    }
    gaze.turn = damp(gaze.turn, toTurn, 5, dt);
    gaze.pitch = damp(gaze.pitch, toPitch, 5, dt);
    if (body.head) {
      // The eyes lead a turn, then settle forward as the head catches up.
      for (const eye of body.head.eyes) {
        eye.rotation.y = clamp(toTurn - gaze.turn, -0.21, 0.21);
        eye.rotation.x = clamp(toPitch - gaze.pitch, -0.13, 0.13);
      }
    }
    j.neck.rotation.y += gaze.turn * 0.4;
    j.head.rotation.y += gaze.turn * 0.6;
    j.neck.rotation.x += gaze.pitch * 0.4 - lean * 0.45;
    j.head.rotation.x += gaze.pitch * 0.6;
  }

  function pose(dt: number, t: number, doing: Doing, walks = true): void {
    resetPose(j);
    lean = damp(lean, doing.lean, 6, dt);
    turn = damp(turn, doing.turn, 6, dt);
    roll = damp(roll, doing.roll ?? 0, 10, dt);
    nod = damp(nod, doing.nod ?? 0, 12, dt);
    glance = damp(glance, doing.glance ?? 0, 11, dt);
    if (walks) gait.advance(dt, doing.speed);
    // As on Odo, leave the legs room to extend on a full stride.
    j.body.position.y = walks ? rise - 0.04 * Math.min(1, gait.speed / 0.5) : -(doing.sink ?? 0);
    if (walks) gait.cycle();
    const still = onWatch && !doing.left && !doing.speed;
    const breath = (1 - gait.amt) * (still ? 0.32 : 1);
    idle(j, t + phase, breath);
    const sway = Math.sin(1.12 * t + phase) * breath;
    if (still) {
      j.shoulderL.rotation.z += 0.12;
      j.elbowL.rotation.x -= 0.12;
    }
    j.spine.rotation.z += 0.026 * sway + roll * 0.68;
    j.chest.rotation.z += roll * 0.32 - 0.014 * sway;
    j.head.rotation.z += (still ? 0.004 : 0.021) * Math.sin(1.36 * t + phase);
    if (!doing.left) j.elbowL.rotation.x -= 0.09 + 0.058 * sway;
    if (!doing.right) j.elbowR.rotation.x -= 0.09 - 0.058 * sway;
    j.spine.rotation.x += lean * 0.6;
    j.chest.rotation.x += lean * 0.4;
    j.spine.rotation.y += turn * 0.5;
    j.chest.rotation.y += turn * 0.5;
    look(doing.look, dt);
    j.head.rotation.x += nod;
    j.head.rotation.y += glance;
    j.head.rotation.z -= roll * 0.54;
    // These rigs have no manually written matrices. Each solver updates its
    // chain on demand. Avoid walking every finger and costume joint twice.
    if (walks) {
      gait.standOrWalk(gait.stands(doing.goal ? Math.hypot(doing.goal.x, doing.goal.z) : doing.speed));
      gait.plant(dt, doing.goal);
      doing.stair?.place(j, doing.goal, dt);
    }
    if (hem) {
      // The uphill side meets the next tread while the downhill edge can
      // still hang free. Gather over the approach, release on the landing.
      const z = j.root.position.z;
      const near = Math.min(z - FRONT.edge, FRONT_FOOT - z);
      const gather = doing.stair?.gather ?? (doing.stair ? smooth(-0.86, -0.36, near) : 0);
      const slope = doing.stair?.uphill ?? Math.cos(j.root.rotation.y);
      hem.front.position.y = gather * (0.74 - 0.53 * slope);
      const climbing = Math.max(0, -(doing.stair?.uphill ?? 0));
      hem.train.position.y = gather * (0.60 + 0.24 * slope - 0.28 * climbing);
      hem.train.position.z = -0.09 * gather;
      // The keep's brass rods sit proud of the runner. Carry the apron
      // with the rising knees on the steep flight, including mid-step waits.
      gatherFold(hem.leftFold, j.kneeL, gather, climbing);
      gatherFold(hem.rightFold, j.kneeR, gather, climbing);
      // Keep the swing at the shoulders, but bring the forearms ahead of
      // the lifted skirt for balance, including a pause on a narrow tread.
      balance = damp(balance, doing.stair?.uphill !== undefined ? 1 : 0, 9, dt);
      for (const side of [1, -1]) {
        const shoulder = side > 0 ? j.shoulderL : j.shoulderR;
        const elbow = side > 0 ? j.elbowL : j.elbowR;
        shoulder.rotation.z += side * 0.39 * balance;
        shoulder.rotation.x *= 1 - 0.34 * balance;
        elbow.rotation.x += (-0.41 - 0.42 * elbow.rotation.x) * balance;
        elbow.rotation.z += side * 0.12 * balance;
      }
    }
    if (doing.stair) {
      const z = j.root.position.z;
      const grade = doing.stair.uphill;
      const share = grade === undefined
        ? smooth(-0.45, -0.08, Math.min(z - FRONT.edge, FRONT_FOOT - z)) : Math.abs(grade);
      stairSwing(j, share, gait.speed, !!hem);
    }
    arm('L', doing.left, dt, doing, walks);
    arm('R', doing.right, dt, doing, walks);
    firstPose = false;
  }
  const body: Body = { root: j.root, j, head, hands, gait, pose };
  return body;
}

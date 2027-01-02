// A hero's poses through a cutscene: each a set of joint turns laid over whatever the model posed this frame, as the
// landing is (landPose.ts), blended from one to the next as the cutscene says (`Player.scenePose`, game/ruinsWake.ts,
// game/chamberWake.ts), and his head turned to what the cutscene looks at (`PoseNow.look`). Round 22 (Kenneth: the
// poses "far too goofy. Keep the hero's body poses very minimal, mostly just the head, and even the head is too much
// now... the head must look at what is happening, never away from it"; round 20's held his right arm out stiff beside
// him): the body barely moves, a weight shifted or a knee eased, and his head and neck turn together toward a point
// the cutscene follows (the key, the lock, the stones, the beam), within a man's reach of a turn. The rig is every
// class's (models/rig.ts), so each pose fits every hero. Round 23 (Kenneth: "his head turns wayyy too much... his
// right hand was not relaxed, like he was still holding the staff"): his head turns no more than 25 degrees off his
// chest, eased and never faster than a calm turn (`HEAD`), and every pose names both arms (`EASY`, hanging loose,
// palms in): a pose that named none left the weapon's own carry showing through (the mage's staff arm, raised and
// bent round a staff put away).
import { clampWrist } from './models/anatomy';
import { solveArm } from './models/armIK';
import { Quat, Vec3 } from '../engine/api';
import { tunable } from '../core/tuning';
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** A pose: each joint's turn (rad, from the rig at rest, as landPose.ts reads them: a thigh's `-x` takes it forward, a
 *  knee's `+x` bends it, a shoulder's `-x` takes its arm forward (as the walk swings it, models/rig.ts: round 21's
 *  poses read it the other way and sent his arm out behind him) and its `+z` the left arm out (the right's `-z`), an
 *  elbow's `-x` bends it), and how far his hips drop (m). No pose turns his head: his look does. */
export interface ScenePose {
  joints: Partial<Record<keyof Joints, { x: number; y?: number; z?: number }>>;
  drop: number;
  /** his right hand's fingers' curl (rad a joint; none: the open hang's, floatPose.ts) */
  curl?: number;
}

/** his arms at ease, which every pose starts from where it names none of an arm's joints (`easyArm`): hanging out
 *  from his sides by `out` (rad) and a little forward, the elbows bent by `elbow`, the palms turned in toward his
 *  thighs by `palm` (a hand's `y` turns it about the forearm: 0 is the rig's palms back), and swung by `swing` of his
 *  opposite thigh's turn as he walks. Round 24 (Kenneth: "when he just starts to walk (cave cutscene), his right hand
 *  is inside the clothing"): at 0.07 out and 0.22 bent his hands hung 2 to 8 cm into his coat, belt and tunic's hem
 *  (`lab walkhands`): now 0.2 out and 0.38 bent, a hero whose hem flares further out (`ClassDef.restArmsOut`). */
export const EASY_ARMS = tunable('sceneArms', { out: 0.2, forward: -0.04, elbow: -0.38, wrist: 0.05, palm: 0.95, swing: 0.3 });

/** the six joints of his arms, which a pose names or leaves to `EASY_ARMS` */
const ARM_JOINTS = ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'] as const;
type ArmJoint = (typeof ARM_JOINTS)[number];

/** An arm's joint at ease (`EASY_ARMS`, read as it's asked, so a harness's tuning reaches it), hung `wider` (rad)
 *  further out. */
function easyArm(name: ArmJoint, wider: number): { x: number; y?: number; z?: number } {
  const arms = EASY_ARMS, left = name.endsWith('L') ? 1 : -1;
  if (name.startsWith('shoulder')) return { x: arms.forward, z: (arms.out + wider) * left };
  if (name.startsWith('elbow')) return { x: arms.elbow };
  return { x: arms.wrist, y: arms.palm * left };
}

// A low right knee leaves room for the muzzle. The stroke goes from crown to scruff.
function stroke(low: boolean, out: boolean): ScenePose {
  return {
    drop: 0.385, curl: low ? 0.18 : out ? 0.31 : 0.12,
    joints: {
      spine: { x: low ? 0.69 : out ? 0.35 : 0.25 }, chest: { x: low ? 0.37 : 0.16 },
      thighL: { x: -1.34, z: 0.19 }, kneeL: { x: 1.56 }, ankleL: { x: -0.22 },
      thighR: { x: 0.06 }, kneeR: { x: 1.51 }, ankleR: { x: 0.27 },
      shoulderL: { x: low ? -0.57 : -0.42, z: low ? 0.36 : 0.23 }, elbowL: { x: low ? -0.73 : -0.75 }, handL: { x: 0.15, y: 0.7 },
      shoulderR: { x: low ? (out ? -1.14 : -0.88) : (out ? -1.31 : -0.98), z: -0.04 },
      elbowR: { x: out ? -0.43 : -0.97 }, handR: { x: -0.08, y: -0.13 },
    },
  };
}

/** the poses: standing easy; the key taken from his belt (his right hand down at his hip); held out on his open
 *  palm before his chest, palm up and flat, his forearm raised and his elbow in at his side, the wrist straight (round
 *  23: round 22's hand was turned palm down over the key); a weight shifted back as something breaks before him; a
 *  knee eased as he braces a little; leaning out round a tunnel's mouth, a little */
export const POSES = {
  stand: { drop: 0, joints: {} },
  dogCrown: stroke(false, false),
  dogBack: stroke(false, true),
  catCrown: stroke(true, false),
  catBack: stroke(true, true),
  // Follow the run, then lean to meet the returning dog. Keep the soles
  // planted by sharing the knee bend between hip and ankle.
  watchFetch: { drop: 0, curl: 0.38, joints: {
    spine: { x: 0.07 }, chest: { x: 0.045, y: -0.065, z: 0.025 },
    shoulderL: { x: 0.04, z: 0.14 }, elbowL: { x: -0.44 },
    shoulderR: { x: 0.09, z: -0.17 }, elbowR: { x: -0.58 },
  } },
  welcomeDog: { drop: 0.046, curl: 0.24, joints: {
    thighL: { x: -0.31 }, kneeL: { x: 0.62 }, ankleL: { x: -0.31 },
    thighR: { x: -0.31 }, kneeR: { x: 0.62 }, ankleR: { x: -0.31 },
    spine: { x: 0.29 }, chest: { x: 0.16, y: 0.12 },
    shoulderL: { x: -0.22, z: 0.19 }, elbowL: { x: -0.52 },
    shoulderR: { x: -0.51, z: -0.2 }, elbowR: { x: -0.63 }, handR: { x: 0.12, y: -0.72 },
  } },
  cradle: { drop: 0, curl: 0.77, joints: {
    shoulderR: { x: -0.13, z: -0.32 }, elbowR: { x: -1.15 }, handR: { x: -0.12, y: -0.8 },
  } },
  windUp: { drop: 0.055, curl: 0.81, joints: {
    chest: { x: 0.13, y: -0.28 }, shoulderR: { x: 0.87, z: -0.43 }, elbowR: { x: -0.32 },
    shoulderL: { x: -0.52, z: 0.32 }, elbowL: { x: -0.54 }, handR: { x: 0.1, y: -0.7 },
  } },
  releaseBall: { drop: 0.035, curl: 0.6, joints: {
    chest: { x: 0.17, y: 0.12 }, shoulderR: { x: -0.81, z: -0.32 }, elbowR: { x: -0.33 },
    shoulderL: { x: 0.08, z: 0.4 }, elbowL: { x: -0.38 }, handR: { x: -0.15, y: -0.74 },
  } },
  toss: { drop: 0.01, curl: 0.16, joints: {
    chest: { x: 0.12, y: 0.33 }, shoulderR: { x: -1.46, z: -0.17 }, elbowR: { x: -0.53 },
    shoulderL: { x: 0.32, z: 0.39 }, elbowL: { x: -0.36 }, handR: { x: -0.21, y: -0.51 },
  } },
  belt: {
    drop: 0,
    joints: { shoulderR: { x: 0.12, z: -0.1 }, elbowR: { x: -0.6 }, handR: { x: 0.2, y: -0.7 }, spine: { x: 0.03 } },
    curl: 0.75,
  },
  present: {
    drop: 0,
    joints: {
      shoulderR: { x: -0.3, z: 0.14 }, elbowR: { x: -1.55 }, handR: { x: 0, y: -2.75 },
      spine: { x: 0.06 }, chest: { x: 0.03 },
    },
    curl: 0.14,
  },
  // The Trial won. Recover over the front leg, turn the open palm up into the
  // light, then close the fingers and draw the gift back against the heart.
  recover: {
    drop: 0.065, curl: 0.6,
    joints: {
      thighR: { x: -0.55, z: -0.12 }, kneeR: { x: 0.63 }, thighL: { x: 0.04, z: 0.14 }, kneeL: { x: 0.37 },
      spine: { x: 0.23, y: 0.17 }, chest: { x: 0.09 }, shoulderR: { x: -0.15, z: -0.24 }, elbowR: { x: -0.74 },
      shoulderL: { x: 0.39, z: 0.31 },
    },
  },
  receive: {
    drop: 0.025, curl: 0.18,
    joints: {
      thighR: { x: -0.35, z: -0.12 }, kneeR: { x: 0.36 }, thighL: { x: 0.04, z: 0.14 }, kneeL: { x: 0.21 },
      spine: { x: -0.06, y: 0.18 }, chest: { x: -0.05, y: 0.15, z: 0.06 },
      shoulderR: { x: -1.19, y: -0.25, z: -0.26 }, elbowR: { x: -1.02 }, handR: { x: 0.49, y: -2.95 },
      shoulderL: { x: 0.52, z: 0.49 }, elbowL: { x: -0.54 },
    },
  },
  claim: {
    drop: 0.04, curl: 1.05,
    joints: {
      thighR: { x: -0.44, z: -0.12 }, kneeR: { x: 0.49 }, thighL: { x: 0.04, z: 0.14 }, kneeL: { x: 0.28 },
      spine: { x: 0.08, y: -0.12 }, chest: { x: 0.03, y: -0.14, z: -0.05 },
      shoulderR: { x: -0.43, y: 0.76, z: -0.2 }, elbowR: { x: -2.12 }, handR: { x: 0.12, y: -1.67 },
      shoulderL: { x: 0.28, z: 0.32 }, elbowL: { x: -0.84 },
    },
  },
  shift: {
    drop: 0.01,
    joints: { spine: { x: -0.04 }, thighR: { x: 0.1 }, kneeR: { x: 0.08 }, thighL: { x: -0.04 }, kneeL: { x: 0.06 } },
  },
  brace: {
    drop: 0.03,
    joints: { spine: { x: 0.05 }, thighL: { x: -0.1 }, kneeL: { x: 0.14 }, kneeR: { x: 0.1 } },
  },
  peek: {
    drop: 0.02,
    joints: { spine: { x: 0.06, z: 0.07 }, chest: { x: 0, z: 0.04 }, thighL: { x: -0.08 }, kneeL: { x: 0.12 } },
  },
} as const satisfies Record<string, ScenePose>;
export type PoseName = keyof typeof POSES;

/** What a cutscene asks of him now: a pose blended toward the next by `mix`, the whole laid over at `weight`, his
 *  arms held to it at `arms` where that's more (a walk the cutscene lets his own legs take: round 24, the walk's
 *  weight 0 let the mage's staff arm and his arcana's green hand show through), the point his head turns to (the
 *  world's; none: ahead), and the frame's step (s) his head's turn is eased by. */
export interface PoseNow {
  from: PoseName; to: PoseName; mix: number; weight: number; arms?: number; look?: Vec3 | null; dt?: number;
  /** A little of a long look taken by the shoulders (rad). */
  shoulderTurn?: number;
  /** Keep looking at the scene while the legs blend back into a walk. */
  gazeWeight?: number;
  /** Where the open palm rests on a moving animal, and its stroke direction. */
  stroke?: { wrist: Vec3; yaw: number; pitch?: number; feeding?: boolean };
}

/** How far a cutscene holds him at rest (0 to 1): his arms' hold, or the whole pose's. */
export const poseCalm = (now: PoseNow): number => Math.max(now.weight, now.arms ?? 0);

/** For a harness: his head left as his own pose has it, whatever the cutscene looks at (`--canary look`), or turned
 *  as round 22 turned it, 69 degrees at the most and at once (`--canary head`). */
export const SCENE_LOOK = { off: false, wide: false };

/** His right hand's fingers' curl in the pose `now` asks (rad), or none where neither pose says. */
export function poseCurl(now: PoseNow): number | undefined {
  if (now.stroke?.feeding) return 0.24 + 0.29 * (1 - now.mix);
  const a = (POSES[now.from] as ScenePose).curl, b = (POSES[now.to] as ScenePose).curl;
  if (a === undefined && b === undefined) return undefined;
  return (a ?? OPEN_CURL) * (1 - now.mix) + (b ?? OPEN_CURL) * now.mix;
}
/** the open hang's curl (floatPose.ts's `OPEN_HANDS`), for a pose blended from one that names none */
const OPEN_CURL = 0.45;

/** Blends `j` toward the pose `now` asks (each joint between its two poses, the rest at rest in them), his arms at
 *  ease hung `wider` (rad) further out where his class says (`ClassDef.restArmsOut`). */
export function poseLimbs(j: Joints, now: PoseNow, wider = 0): void {
  const a = POSES[now.from].joints as ScenePose['joints'], b = POSES[now.to].joints as ScenePose['joints'];
  const names = new Set([...Object.keys(a), ...Object.keys(b), ...ARM_JOINTS] as (keyof Joints)[]);
  // (his walk's swing, read off his thighs as his own gait turned them, before the pose lays his arms over it)
  const swingL = (j.thighR?.rotation.x ?? 0) * EASY_ARMS.swing, swingR = (j.thighL?.rotation.x ?? 0) * EASY_ARMS.swing;
  const arms = now.arms ?? 0;
  for (const name of names) {
    const r = (j[name] as Node | undefined)?.rotation;
    if (!r) continue;
    const arm = (ARM_JOINTS as readonly string[]).includes(name);
    const p = a[name] ?? (arm ? easyArm(name as ArmJoint, wider) : undefined);
    const q = b[name] ?? (arm ? easyArm(name as ArmJoint, wider) : undefined);
    const m = now.mix, w = arm ? Math.max(now.weight, arms) : now.weight;
    const x = (p?.x ?? 0) * (1 - m) + (q?.x ?? 0) * m;
    const y = (p?.y ?? 0) * (1 - m) + (q?.y ?? 0) * m;
    const z = (p?.z ?? 0) * (1 - m) + (q?.z ?? 0) * m;
    r.x += (x - r.x) * w;
    r.y += (y - r.y) * w;
    r.z += (z - r.z) * w;
  }
  // (held at ease where his legs are his own, his arms swing a little with them: opposite arm, opposite leg)
  const swinging = Math.max(0, arms - now.weight);
  if (swinging > 0) {
    j.shoulderL.rotation.x += swingL * swinging;
    j.shoulderR.rotation.x += swingR * swinging;
  }
  if (now.shoulderTurn) j.chest.rotation.y += now.shoulderTurn * now.weight;
  // Lower the offering shoulder rather than hinging the hand up at the wrist.
  if (now.stroke?.feeding) j.chest.rotation.z += 0.2 * now.weight;
  // Carry the shoulder over the planted knee so the elbow can stay bent
  // from crown to scruff, even under the Warrior's broad shoulder plates.
  else if (now.stroke && now.from === 'dogCrown') j.spine.rotation.x += 0.12 * now.weight;
  if (!SCENE_LOOK.off) lookHead(j, now.look ?? null, now.gazeWeight ?? now.weight, now.dt ?? 1 / 60);
  // (the model made its world matrices as it posed: laid over after, the pose is drawn only once they're made again;
  // round 21's were read by the lab, whose reads make them, and drawn half, an arm at his side)
  j.body.updateMatrixWorld(true);
  if (now.stroke && now.weight > 0.35) {
    const { wrist, yaw, pitch = -1.47 } = now.stroke;
    const hand = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), yaw)
      .multiply(new Quat().setFromAxisAngle(new Vec3(1, 0, 0), pitch));
    if (now.stroke.feeding) hand.multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), Math.PI));
    const pole = new Vec3(-Math.cos(yaw), -1, Math.sin(yaw));
    if (now.stroke.feeding) pole.add(new Vec3(-2.4 * Math.sin(yaw), 0, -2.4 * Math.cos(yaw)));
    const arm = [j.shoulderR, j.elbowR, j.handR];
    const prior = arm.map(joint => joint.quaternion.clone());
    const base = j.shoulderR.position.clone();
    solveArm(j, false, { wrist, hand, pole, girdle: true, keep: 15, remember: false,
      wristW: now.stroke.feeding ? 0.65 : 0 });
    const back = Math.max(0, (1 - now.weight) / 0.65);
    arm.forEach((joint, i) => joint.quaternion.slerp(prior[i], back));
    // A legal palm-up offer can still pass through excessive side bend
    // halfway between the lowered arm and the solved forearm.
    clampWrist(j.handR.quaternion, false, j.handR.quaternion);
    j.shoulderR.position.lerp(base, back);
    j.shoulderR.updateMatrixWorld(true);
  }
}

/** How far his head turns to a look, round 22's (the canary's): across (rad either way), up and down (rad), and the
 *  neck's share of it (the head's the rest), a man's whole range (models/anatomy.ts). */
export const HEAD_TURN = { across: 1.2, up: 0.85, down: 0.82, neck: 0.4 } as const;

/** His head's turn in a cutscene (round 23): no more than `most` off his chest's forward (rad: 25 degrees, across and
 *  up and down together), eased onto its aim at `ease` a second and never turning faster than `fastest` (rad/s: a
 *  calm turn's 60 degrees a second), the neck's share `neck`. At 69 degrees and at once the turn read as a whip. */
export const HEAD = { most: 0.436, ease: 4, fastest: 1.05, neck: 0.4 } as const;

/** each posed rig's head's turn as it stands (across, up: rad), eased frame by frame */
const turned = new WeakMap<Joints, { across: number; up: number }>();

const _head = new Vec3(), _to = new Vec3();
/** His head and neck turned toward `at` (the world; none: ahead), `weight` of the way, from where his chest stands as
 *  last drawn, eased by the frame's step `dt` (s). */
function lookHead(j: Joints, at: Vec3 | null, weight: number, dt: number): void {
  let across = 0, up = 0;
  if (at) {
    j.head.getWorldPosition(_head);
    // (the way to it in his chest's frame: his forward is +z there, as the rig faces)
    j.chest.worldToLocal(_head);
    j.chest.worldToLocal(_to.copy(at));
    _to.sub(_head);
    across = Math.atan2(_to.x, _to.z);
    up = Math.atan2(_to.y, Math.hypot(_to.x, _to.z));
  }
  if (SCENE_LOOK.wide) {
    across = Math.max(-HEAD_TURN.across, Math.min(HEAD_TURN.across, across));
    up = Math.max(-HEAD_TURN.down, Math.min(HEAD_TURN.up, up));
  } else {
    ({ across, up } = easedTurn(j, across, up, weight, dt));
  }
  const share = SCENE_LOOK.wide ? HEAD_TURN.neck : HEAD.neck;
  // (a head's or a neck's -x lifts it)
  turnToward(j.neck, -up * share, across * share, weight);
  turnToward(j.head, -up * (1 - share), across * (1 - share), weight);
}

/** `j`'s head's turn eased a step `dt` (s) toward (`across`, `up`), capped to `HEAD.most` off ahead; begun again from
 *  ahead as a cutscene's pose comes in (`weight` 0). */
function easedTurn(j: Joints, across: number, up: number, weight: number, dt: number): { across: number; up: number } {
  const far = Math.hypot(across, up);
  if (far > HEAD.most) {
    across *= HEAD.most / far;
    up *= HEAD.most / far;
  }
  let now = turned.get(j);
  if (!now || weight <= 0) turned.set(j, (now = { across: 0, up: 0 }));
  const k = 1 - Math.exp(-HEAD.ease * Math.max(0, dt));
  let stepAcross = (across - now.across) * k, stepUp = (up - now.up) * k;
  const step = Math.hypot(stepAcross, stepUp), most = HEAD.fastest * Math.max(0, dt);
  if (step > most) {
    stepAcross *= most / step;
    stepUp *= most / step;
  }
  now.across += stepAcross;
  now.up += stepUp;
  return now;
}

/** A joint's turn eased toward `x` (up and down) and `y` (across), its roll let go, `weight` of the way. */
function turnToward(joint: Node, x: number, y: number, weight: number): void {
  const r = joint.rotation;
  r.x += (x - r.x) * weight;
  r.y += (y - r.y) * weight;
  r.z += (0 - r.z) * weight;
}

/** How far his hips drop in the pose `now` asks (m). */
export const poseDrop = (now: PoseNow): number =>
  (POSES[now.from].drop * (1 - now.mix) + POSES[now.to].drop * now.mix) * now.weight;

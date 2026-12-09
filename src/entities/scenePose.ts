// A hero's poses through a cutscene: each a set of joint turns laid over whatever the model posed this frame, as the
// landing is (landPose.ts), blended from one to the next as the cutscene says (`Player.scenePose`, game/ruinsWake.ts,
// game/chamberWake.ts), and his head turned to what the cutscene looks at (`PoseNow.look`). Round 22 (Kenneth: the
// poses "far too goofy. Keep the hero's body poses very minimal, mostly just the head, and even the head is too much
// now... the head must look at what is happening, never away from it"; round 20's held his right arm out stiff beside
// him): the body barely moves, a weight shifted or a knee eased, and his head and neck turn together toward a point
// the cutscene follows (the key, the lock, the stones, the beam), within a man's reach of a turn. The rig is every
// class's (models/rig.ts), so each pose fits every hero.
import { Vec3 } from '../engine/api';
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** A pose: each joint's turn (rad, from the rig at rest, as landPose.ts reads them: a thigh's `-x` takes it forward, a
 *  knee's `+x` bends it, a shoulder's `-x` takes its arm forward (as the walk swings it, models/rig.ts: round 21's
 *  poses read it the other way and sent his arm out behind him) and its `+z` the left arm out (the right's `-z`), an
 *  elbow's `-x` bends it), and how far his hips drop (m). No pose turns his head: his look does. */
export interface ScenePose {
  joints: Partial<Record<keyof Joints, { x: number; y?: number; z?: number }>>;
  drop: number;
}

/** the poses: standing easy; the key taken from his belt (his right hand down at his hip); presented before his
 *  chest on his palm, his forearm raised from his side as a man shows a thing in his hand; a weight shifted back as
 *  something breaks before him; a knee eased as he braces a little; leaning out round a tunnel's mouth, a little */
export const POSES = {
  stand: { drop: 0, joints: {} },
  belt: {
    drop: 0,
    joints: { shoulderR: { x: 0.12, z: -0.1 }, elbowR: { x: -0.6 }, handR: { x: 0.2 }, spine: { x: 0.03 } },
  },
  present: {
    drop: 0,
    joints: { shoulderR: { x: -0.38, z: 0.05 }, elbowR: { x: -1.3 }, handR: { x: -0.15 }, spine: { x: 0.1 }, chest: { x: 0.05 } },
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

/** What a cutscene asks of him now: a pose blended toward the next by `mix`, the whole laid over at `weight`, and the
 *  point his head turns to (the world's; none: his head as his own pose has it). */
export interface PoseNow { from: PoseName; to: PoseName; mix: number; weight: number; look?: Vec3 | null }

/** For a harness (`--canary look`): his head left as his own pose has it, whatever the cutscene looks at. */
export const SCENE_LOOK = { off: false };

/** Blends `j` toward the pose `now` asks (each joint between its two poses, the rest at rest in them). */
export function poseLimbs(j: Joints, now: PoseNow): void {
  const a = POSES[now.from].joints as ScenePose['joints'], b = POSES[now.to].joints as ScenePose['joints'];
  const names = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof Joints)[]);
  for (const name of names) {
    const r = (j[name] as Node | undefined)?.rotation;
    if (!r) continue;
    const p = a[name], q = b[name], m = now.mix, w = now.weight;
    const x = (p?.x ?? 0) * (1 - m) + (q?.x ?? 0) * m;
    const y = (p?.y ?? 0) * (1 - m) + (q?.y ?? 0) * m;
    const z = (p?.z ?? 0) * (1 - m) + (q?.z ?? 0) * m;
    r.x += (x - r.x) * w;
    r.y += (y - r.y) * w;
    r.z += (z - r.z) * w;
  }
  if (now.look && !SCENE_LOOK.off) lookHead(j, now.look, now.weight);
  // (the model made its world matrices as it posed: laid over after, the pose is drawn only once they're made again;
  // round 21's were read by the lab, whose reads make them, and drawn half, an arm at his side)
  j.body.updateMatrixWorld(true);
}

/** How far his head turns to a look: across (rad either way), up and down (rad), and the neck's share of it (the
 *  head's the rest): a man turns his head some 70 degrees, lifts it some 50 and bows it some 50 (the neck's range, models/anatomy.ts) without turning his shoulders. */
export const HEAD_TURN = { across: 1.2, up: 0.85, down: 0.82, neck: 0.4 } as const;

const _head = new Vec3(), _to = new Vec3();
/** His head and neck turned toward `at` (the world), `weight` of the way, from where his chest stands as last drawn. */
function lookHead(j: Joints, at: Vec3, weight: number): void {
  j.head.getWorldPosition(_head);
  // (the way to it in his chest's frame: his forward is +z there, as the rig faces)
  j.chest.worldToLocal(_head);
  j.chest.worldToLocal(_to.copy(at));
  _to.sub(_head);
  const across = Math.max(-HEAD_TURN.across, Math.min(HEAD_TURN.across, Math.atan2(_to.x, _to.z)));
  const up = Math.max(-HEAD_TURN.down, Math.min(HEAD_TURN.up, Math.atan2(_to.y, Math.hypot(_to.x, _to.z))));
  const share = HEAD_TURN.neck;
  // (a head's or a neck's -x lifts it)
  turnToward(j.neck, -up * share, across * share, weight);
  turnToward(j.head, -up * (1 - share), across * (1 - share), weight);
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

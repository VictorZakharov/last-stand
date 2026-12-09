// A hero's poses through a cutscene (round 20, Kenneth: "Make sure the character is also posing during all of this"):
// each a set of joint turns laid over whatever the model posed this frame, as the landing is (landPose.ts), blended
// from one to the next as the cutscene says (`Player.scenePose`, game/ruinsWake.ts). The rig is every class's
// (models/rig.ts), so each pose fits every hero.
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** A pose: each joint's turn (rad, from the rig at rest, as landPose.ts reads them: a thigh's `-x` takes it forward, a
 *  knee's `+x` bends it, a shoulder's `+x` takes its arm forward and its `+z` the left arm out (the right's `-z`), an
 *  elbow's `-x` bends it, a head's or a neck's `-x` lifts it), and how far his hips drop (m). */
export interface ScenePose {
  joints: Partial<Record<keyof Joints, { x: number; y?: number; z?: number }>>;
  drop: number;
}

/** the poses: his right hand out, palm up, the key on it; held out toward the door as the key floats off it; braced
 *  against the seal's breaking, a forearm up; stepping back from it, leaning away; looking up in awe; a lowered
 *  stance, ready, as the portal blooms; leaning out round a tunnel's mouth, a hand on its jamb, peeking (the chamber's
 *  waking, game/chamberWake.ts); an arm thrown up against the beam's light */
export const POSES = {
  reach: {
    drop: 0,
    joints: {
      spine: { x: 0.08 }, chest: { x: 0.04 }, neck: { x: 0.12 }, head: { x: 0.22 },
      shoulderR: { x: 1.15, z: -0.08 }, elbowR: { x: -0.4 }, handR: { x: -0.25 },
      shoulderL: { x: 0.1, z: 0.08 }, elbowL: { x: -0.2 },
    },
  },
  hold: {
    drop: 0.03,
    joints: {
      spine: { x: 0.14 }, chest: { x: 0.06 }, neck: { x: 0.1 }, head: { x: 0.18 },
      shoulderR: { x: 1.45, z: -0.05 }, elbowR: { x: -0.08 }, handR: { x: 0.3 },
      shoulderL: { x: 0.35, z: 0.18 }, elbowL: { x: -0.55 },
      thighL: { x: -0.25 }, kneeL: { x: 0.3 }, thighR: { x: 0.12 }, kneeR: { x: 0.15 },
    },
  },
  brace: {
    drop: 0.12,
    joints: {
      spine: { x: 0.22 }, chest: { x: 0.1 }, neck: { x: -0.05 }, head: { x: -0.05 },
      shoulderL: { x: 1.25, z: 0.25 }, elbowL: { x: -1.5 }, handL: { x: 0.2 },
      shoulderR: { x: 0.45, z: -0.4 }, elbowR: { x: -0.8 },
      thighL: { x: -0.45 }, kneeL: { x: 0.6 }, ankleL: { x: -0.15 }, thighR: { x: 0.2 }, kneeR: { x: 0.45 },
    },
  },
  back: {
    drop: 0.04,
    joints: {
      spine: { x: -0.12 }, chest: { x: -0.08 }, neck: { x: -0.12 }, head: { x: -0.15 },
      shoulderL: { x: 0.25, z: 0.35 }, elbowL: { x: -0.45 }, shoulderR: { x: 0.25, z: -0.35 }, elbowR: { x: -0.45 },
      thighL: { x: -0.2 }, kneeL: { x: 0.2 }, thighR: { x: 0.3 }, kneeR: { x: 0.3 }, ankleR: { x: 0.1 },
    },
  },
  awe: {
    drop: 0,
    joints: {
      spine: { x: -0.16 }, chest: { x: -0.1 }, neck: { x: -0.28 }, head: { x: -0.32 },
      shoulderL: { x: 0.15, z: 0.28 }, elbowL: { x: -0.25 }, shoulderR: { x: 0.15, z: -0.28 }, elbowR: { x: -0.25 },
    },
  },
  low: {
    drop: 0.2,
    joints: {
      spine: { x: 0.32 }, chest: { x: 0.1 }, neck: { x: -0.22 }, head: { x: -0.18 },
      shoulderL: { x: 0.45, z: 0.32 }, elbowL: { x: -0.65 }, shoulderR: { x: 0.45, z: -0.32 }, elbowR: { x: -0.65 },
      thighL: { x: -0.65 }, kneeL: { x: 0.95 }, ankleL: { x: -0.3 }, thighR: { x: -0.25 }, kneeR: { x: 0.85 },
      ankleR: { x: -0.45 },
    },
  },
  peek: {
    drop: 0.08,
    joints: {
      spine: { x: 0.18, z: 0.16 }, chest: { x: 0.08, z: 0.1 }, neck: { x: 0.12, y: 0.1 }, head: { x: 0.1, y: 0.15 },
      shoulderR: { x: 0.75, z: -0.55 }, elbowR: { x: -1.1 }, handR: { x: 0.3 },
      shoulderL: { x: 0.2, z: 0.12 }, elbowL: { x: -0.5 },
      thighL: { x: -0.3 }, kneeL: { x: 0.4 }, thighR: { x: 0.15 }, kneeR: { x: 0.25 },
    },
  },
  shield: {
    drop: 0.1,
    joints: {
      spine: { x: 0.12 }, chest: { x: 0.06 }, neck: { x: 0.12 }, head: { x: 0.18, y: -0.2 },
      shoulderR: { x: 1.55, z: 0.2 }, elbowR: { x: -1.65 }, handR: { x: 0.35 },
      shoulderL: { x: 0.3, z: 0.35 }, elbowL: { x: -0.5 },
      thighL: { x: -0.35 }, kneeL: { x: 0.45 }, thighR: { x: 0.25 }, kneeR: { x: 0.35 },
    },
  },
} as const satisfies Record<string, ScenePose>;
export type PoseName = keyof typeof POSES;

/** What a cutscene asks of him now: a pose blended toward the next by `mix`, the whole laid over at `weight`. */
export interface PoseNow { from: PoseName; to: PoseName; mix: number; weight: number }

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
}

/** How far his hips drop in the pose `now` asks (m). */
export const poseDrop = (now: PoseNow): number =>
  (POSES[now.from].drop * (1 - now.mix) + POSES[now.to].drop * now.mix) * now.weight;

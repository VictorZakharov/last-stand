// A hero floating weightless (the Trial's rise, game/trialRise.ts; Kenneth's round 17, from his references: "a slow
// drift with lag in the limbs"): laid over whatever the model posed this frame, the back arched, the head thrown back,
// the arms hanging loose toward the ground and the legs trailing bent, each swaying slowly, the further from the body
// the later (the lag); what he held let go to drift beside him, tumbling slowly, put back in his hand as he comes down.

import { Mat4, Quat, Vec3 } from '../engine/api';
import type { Joints } from './models/rig';
import type { Node } from '../engine/api';

/** how slowly he sways (rad/s), and how much later each joint out from the spine follows (rad) */
const SWAY = { rate: 0.9, lag: 0.35 };

/** each joint's pose floating (rad, from the rig at rest): its lean and how far it sways */
interface Bend { x?: number; z?: number; sway: number; lag: number }

/** his pose floating, as the references hold it (`+x` leans a joint forward, a knee's bends it; a shoulder's `+z`
 *  takes the left arm out, the right's `-z`): his body lain back, the arms hang behind it toward the ground */
const FLOAT: Partial<Record<keyof Joints, Bend>> = {
  spine: { x: -0.32, sway: 0.04, lag: 0 },
  chest: { x: -0.4, sway: 0.05, lag: 1 },
  neck: { x: -0.3, sway: 0.06, lag: 2 },
  head: { x: -0.32, sway: 0.07, lag: 3 },
  shoulderL: { x: 0.95, z: 0.22, sway: 0.14, lag: 2 },
  shoulderR: { x: 0.8, z: -0.28, sway: 0.14, lag: 2.6 },
  elbowL: { x: -0.25, sway: 0.12, lag: 3.5 },
  elbowR: { x: -0.15, sway: 0.12, lag: 4.1 },
  handL: { x: 0.2, sway: 0.16, lag: 5 },
  handR: { x: 0.15, sway: 0.16, lag: 5.6 },
  thighL: { x: 0.42, sway: 0.08, lag: 1.5 },
  thighR: { x: 0.14, sway: 0.08, lag: 2.4 },
  kneeL: { x: 0.95, sway: 0.12, lag: 3 },
  kneeR: { x: 0.5, sway: 0.12, lag: 3.9 },
  ankleL: { x: 0.4, sway: 0.1, lag: 4.5 },
  ankleR: { x: 0.3, sway: 0.1, lag: 5.4 },
};

/** Blends `j` toward the floating pose at `weight` (0 to 1) at time `t` (s). */
export function floatLimbs(j: Joints, weight: number, t: number): void {
  if (weight <= 0) return;
  for (const name of Object.keys(FLOAT) as (keyof Joints)[]) {
    const bend = FLOAT[name]!, node = j[name] as Node;
    const sway = Math.sin(t * SWAY.rate - bend.lag * SWAY.lag) * bend.sway;
    // (blended toward it, not added: the pose under it, a stagger's raised staff arm, would show through)
    const r = node.rotation;
    r.x += ((bend.x ?? 0) + sway - r.x) * weight;
    r.y -= r.y * weight;
    r.z += ((bend.z ?? 0) + (bend.z ? sway * 0.5 * Math.sign(bend.z) : 0) - r.z) * weight;
  }
}

/** where what he held drifts, from his chest (m: out to his right, up) and how fast it follows him there (1/s: it
 *  trails his drift) and turns (rad/s) */
const LET_GO = { out: 0.55, up: 0.35, bob: 0.08, follow: 1.6, tumble: 0.35 };

const _parent = new Mat4(), _world = new Mat4(), _pos = new Vec3(), _quat = new Quat(), _size = new Vec3();
const _goal = new Vec3(), _spin = new Quat(), _axis = new Vec3(0.3, 0.2, 1).normalize();

/** What a floating hero held, let go to drift beside him: each weapon's place in his hand kept as the model posed it,
 *  put back before the model poses it again. */
export class LetGo {
  private readonly kept = new Map<Node, { pos: Vec3; quat: Quat }>();
  private readonly at = new Vec3();
  private placed = false;

  /** Puts each weapon back where the model last posed it in his hand (before the model poses again). */
  putBack(): void {
    for (const [node, k] of this.kept) {
      node.position.copy(k.pos);
      node.quaternion.copy(k.quat);
    }
    this.kept.clear();
  }

  /** Lets `held` go at `weight` (0 in his hand, 1 drifting free) beside `chest` (world), right of `facing`. */
  drift(held: readonly Node[], weight: number, chest: Vec3, facing: number, t: number, dt: number): void {
    if (weight <= 0 || !held.length) {
      this.placed = false;
      return;
    }
    _goal.set(chest.x - Math.cos(facing) * LET_GO.out, chest.y + LET_GO.up + Math.sin(t * 0.7) * LET_GO.bob,
      chest.z + Math.sin(facing) * LET_GO.out);
    if (!this.placed) this.at.copy(_goal);
    this.at.lerp(_goal, 1 - Math.exp(-LET_GO.follow * dt));
    this.placed = true;
    _spin.setFromAxisAngle(_axis, Math.sin(t * LET_GO.tumble) * 0.7);
    for (const node of held) {
      const parent = node.parent;
      if (!parent || !node.visible) continue;
      this.kept.set(node, { pos: node.position.clone(), quat: node.quaternion.clone() });
      parent.updateWorldMatrix(true, false);
      node.updateWorldMatrix(false, false);
      // (held: where the hand has it; free: drifted off, turning slowly about its own middle)
      node.matrixWorld.decompose(_pos, _quat, _size);
      _pos.lerp(this.at, weight);
      _quat.slerp(_spin.clone().multiply(_quat), weight);
      _world.compose(_pos, _quat, _size);
      _parent.copy(parent.matrixWorld).invert().multiply(_world);
      _parent.decompose(node.position, node.quaternion, _size);
    }
  }
}

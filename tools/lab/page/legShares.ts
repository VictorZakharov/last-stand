// Whose a leg is, frame by frame: how much of each leg the leg IK has and how much the pose (`models/ik.ts`'s `w` and
// a leg's own `lw`, their product), and the leg as the pose had it before the solver took it (tools/lab `legturns`).
// Read by standing in front of `LegIK.update` with what it is given, so it says the same of the script's solver and
// of the engine's port, which keeps its weights to itself, and of a commit from before either.
import type { LegIK } from '../../../src/entities/models/ik';
import type { Turn } from './legTurnRead';
import { damp } from '../../../src/util';
import { groundHeight } from '../../../src/world/ground';
import type { Joints } from '../../../src/entities/models/rig';
import { Vec3, type Node } from './sceneApi.ts';

/** the leg's joints read, by the rig's names, the left's first */
export const LEG_JOINTS = ['thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR'] as const;
/** Leg joint tracked through each frame of a movement. */
export type LegJoint = (typeof LEG_JOINTS)[number];

/** which leg a joint is of (0 left, 1 right) */
export const legOf = (joint: LegJoint): 0 | 1 => (joint.endsWith('L') ? 0 : 1);

/** how fast the solver's weights follow what they're asked for (1/s), and how far off the ground a body has no feet
 *  to plant (m), as `LegIK.update` and `followPose` have them */
const FOLLOWS = 10;
const OFF_GROUND = 0.5;

/** A body whose legs are followed: its root, its joints and the solver that has its legs. */
export interface LegBody {
  root: Node;
  joints: Joints;
  legs: LegIK;
}

/** The body `joints` is of, its solver as it stands now (a villager's is made anew for a visit). */
export function legBodyOf(joints: Joints): LegBody {
  const legs = joints.root.userData.legs as LegIK | undefined;
  if (!legs) throw new Error('lab: legturns: this body has no leg IK');
  return { root: joints.root, joints, legs };
}

/** A leg joint's turn, as its quaternion's numbers. */
export function turnOf({ joints }: LegBody, joint: LegJoint): Turn {
  const { x, y, z, w } = joints[joint].quaternion;
  return { x, y, z, w };
}

/** What `LegIK.update` is given. */
export type UpdateArgs = Parameters<LegIK['update']>;

/** The solver's weights over one body's legs, moved on as it moves them. */
export class LegWeights {
  /** how much of each leg is the solver's (0 to 1) */
  readonly share: [number, number] = [1, 1];
  private body = 1;
  private readonly leg: [number, number] = [1, 1];
  private readonly at = new Vec3();

  constructor(private readonly legs: LegIK) {}

  /** A frame of `legs` on the body `root` stands for, given what the solver is. */
  follow(root: Node, [dt, , dead, weight = 1, , legW]: UpdateArgs): void {
    if (dead < 0 && this.legs.active && dt <= 0) return;
    root.getWorldPosition(this.at);
    const flying = Math.abs(this.at.y - groundHeight(this.at.x, this.at.z)) > OFF_GROUND;
    this.body = dead >= 0 || !this.legs.active ? 0 : damp(this.body, flying ? 0 : weight, FOLLOWS, dt);
    for (const side of [0, 1] as const) {
      if (this.body > 0) this.leg[side] = damp(this.leg[side], legW ? legW[side] : 1, FOLLOWS, dt);
      this.share[side] = this.body * this.leg[side];
    }
  }
}

/** Follows whose a body's legs are from when it's made until it's let go of (`stop`). */
export class LegShares {
  /** how much of each leg is the solver's (0 to 1) */
  readonly share: readonly [number, number];
  /** the legs as the pose had them this frame, and as the solver left them */
  posed: Record<LegJoint, Turn>;
  solved: Record<LegJoint, Turn>;

  constructor(readonly body: LegBody) {
    const { legs, root } = body;
    this.posed = this.solved = this.read();
    const weights = new LegWeights(legs), update = legs.update.bind(legs);
    this.share = weights.share;
    legs.update = (...given) => {
      this.posed = this.read();
      weights.follow(root, given);
      update(...given);
      this.solved = this.read();
    };
  }

  stop(): void {
    // (the class's own again)
    delete (this.body.legs as Partial<LegIK>).update;
  }

  private read(): Record<LegJoint, Turn> {
    const turns = LEG_JOINTS.map((joint) => [joint, turnOf(this.body, joint)] as const);
    return Object.fromEntries(turns) as Record<LegJoint, Turn>;
  }
}

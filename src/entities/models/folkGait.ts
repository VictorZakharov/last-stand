// The heroes' walk, for the village's folk (keeper.ts's Bertram, scholar.ts's Brother Hollis, merchant.ts's Odo): rig.ts's
// `walkCycle` swings the body and ik.ts's `LegIK` plants the feet, the cycle moved on by how fast the body really goes
// (`gaitRate`: its steps as long as its speed asks, so a planted foot keeps its place), as a hero's and every walking
// foe's. Each figure's brain moves and turns its root; this walks its legs under it. From play (#933): "Use the Same
// Walking Animations as Player Characters for All NPCs in the Game. (not just Bertram Tunwell)": Bertram walked on it,
// Odo on a heel-to-toe walker of his own and Hollis on the cycle's legs alone, his feet sliding under him.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { damp } from '../../util';
import { walkCycle, type Joints } from './rig';
import { gaitRate, legLength, LegIK } from './ik';

/** the speed the cycle is at its fullest (m/s): a folk walk's pace (Bertram's, data/tavern.ts `WALK`) */
export const FOLK_WALK_FULL = 1.1;
/** the cycle's swing of the body (rig.ts `WalkOpts`): its legs' stride and knee (which the leg IK takes over), its
 *  arms' swing (where the figure doesn't pose its arms itself) and its rise and fall */
const CYCLE = { stride: 0.5, knee: 1, arm: 0.25, bob: 0.05 };
/** how far each foot stands from the middle at rest (m: half a man's hips' width) */
export const FOLK_STANCE_HALF = 0.11;
/** how quickly the cycle's speed follows the body's (1/s) */
const SPEED_EASE = 12;
/** past this speed (m/s) a root wasn't walked but put somewhere at once (a room shown again, a co-op catch-up): its
 *  feet are set under it again there, never slid. No folk walks near it */
const PUT_AT_ONCE = 3;
/** under this speed (m/s), with the brain walking it no faster, the figure stands: its feet at its stance */
const STANDS_BELOW = 0.2;

export class FolkGait {
  /** the heroes' leg IK that walks the figure (the lab reads its feet as `lab feet` reads a hero's) */
  readonly legs: LegIK;
  /** the body's speed as the cycle follows it (m/s), and the cycle's share of a full walk this frame (0 to 1) */
  speed = 0;
  amt = 0;
  /** how many times its feet have been set afresh where it was put (the lab: feet set then aren't sliding) */
  placings = 0;
  private phase = 0;
  private replant = true;
  private readonly legLong: number;
  private readonly movedFrom = new Vec3();
  private readonly intendV = new Vec3();
  private readonly intendQ = new Quat();

  constructor(private readonly j: Joints) {
    this.legs = new LegIK(j);
    this.legLong = legLength({ joints: j, root: j.root });
  }

  /** put somewhere at once: its feet set under it again the next frame it's posed */
  place(): void {
    this.replant = true;
  }

  /**
   * The cycle moved on for the frame, by the speed the brain walks the figure at (`asked`, m/s) or by how far its root
   * really moved, the more (as a foe's cycle is: eased into a place a few cm a frame, a brain may call it still, and
   * its cycle stood while its planted feet were left behind). Call after its pose is reset and before `cycle`.
   */
  advance(dt: number, asked: number): number {
    const { j, legs } = this;
    let moved = dt > 0 ? Math.hypot(j.root.position.x - this.movedFrom.x, j.root.position.z - this.movedFrom.z) / dt : 0;
    if (moved > PUT_AT_ONCE) this.replant = true;
    if (this.replant) {
      legs.reset();
      // (settled there at once in one long step, its weight full and its feet planted under it: the gait eases its
      // weight in over a third of a second from a restart, and Bertram's first steps as the tavern opened were the walk
      // cycle's feet blended into the IK's, 27 cm a frame, `lab tavern`)
      j.root.updateMatrixWorld(true);
      legs.update(1, this.phase, -1);
      this.replant = false;
      this.placings++;
      moved = 0;
    }
    this.movedFrom.copy(j.root.position);
    this.speed = damp(this.speed, Math.max(moved, asked), SPEED_EASE, dt);
    this.phase += dt * this.speed * gaitRate(Math.max(this.speed, 0.05), this.legLong) * legs.cadence;
    this.amt = Math.min(1, this.speed / FOLK_WALK_FULL);
    return this.speed;
  }

  /** The body swung by the walk cycle (its legs, hips, trunk and arms, added to the pose): call once the hips are at
   *  their height. */
  cycle(): void {
    walkCycle(this.j, this.phase, this.amt, CYCLE);
  }

  /** whether the figure stands this frame: barely moving, and not walked (`asked`, m/s) */
  stands(asked: number): boolean {
    return this.speed < STANDS_BELOW && asked < STANDS_BELOW;
  }

  /** foot `i`'s place standing (its root's frame: x to its left, z ahead, the way it points, rad), or null: where the
   *  gait puts it */
  stance(i: number, x: number | null, z = 0, yaw = 0): void {
    this.legs.stance(i, x, z, yaw);
  }

  /** Each foot a hip's width either side of its middle (`standing`), in its root's own frame as the gait reads a stance
   *  (in the world's, they went nowhere; turned on the spot they were left 7.5 cm apart, `lab tavern`), which it steps
   *  them to; or walking, where the gait puts them. */
  standOrWalk(standing: boolean): void {
    if (standing) {
      this.legs.stance(0, FOLK_STANCE_HALF, 0, 0);
      this.legs.stance(1, -FOLK_STANCE_HALF, 0, 0);
    } else for (const i of [0, 1]) if (this.legs.feet[i].stand) this.legs.stance(i, null);
  }

  /**
   * The legs placed under the body as posed: call once its hips and trunk are. `goal`, the velocity its brain is taking
   * it to (m/s, its root's parent's x and z), told before they move as a hero's are told it by the controls
   * (`LegIK.intend`): its first stride planned as it sets off and its last as it stops (untold, Bertram's legs met his
   * walk a frame late and a planted foot was left behind as he set off, 12 cm, `lab tavern`). `weight`, the legs' share
   * over the pose's own (0: sat).
   */
  plant(dt: number, goal: { x: number; z: number } | null = null, weight = 1): void {
    const { j, legs } = this;
    j.root.updateMatrixWorld(true);
    if (goal) {
      this.intendV.set(goal.x, 0, goal.z);
      const parent = j.root.parent;
      if (parent) this.intendV.applyQuaternion(parent.getWorldQuaternion(this.intendQ));
      legs.intend(this.intendV, true);
    }
    legs.update(dt, this.phase, -1, weight);
  }

  /** how far forward the right leg's side swings against the left's, as the walk has it (-1 to 1, by the cycle's
   *  share: an arm swings with the other side's leg), for a figure that poses its own arms */
  armSwing(): number {
    return Math.sin(this.legs.bodyPhase(this.phase)) * this.amt;
  }

  /** whether each foot (left, right) is planted on the floor */
  planted(): [boolean, boolean] {
    return [this.legs.feet[0].state === 'plant', this.legs.feet[1].state === 'plant'];
  }
}

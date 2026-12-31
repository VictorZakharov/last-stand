// The heroes' walk, for the village's folk (keeper.ts's Bertram, scholar.ts's Brother Hollis, merchant.ts's Odo): rig.ts's
// `walkCycle` swings the body and ik.ts's `LegIK` plants the feet, the cycle moved on by how fast the body really goes
// (`gaitRate`: its steps as long as its speed asks, so a planted foot keeps its place), as a hero's and every walking
// foe's. Each figure's brain moves and turns its root; this walks its legs under it. From play (#933): "Use the Same
// Walking Animations as Player Characters for All NPCs in the Game. (not just Bertram Tunwell)": Bertram walked on it,
// Odo on a heel-to-toe walker of his own and Hollis on the cycle's legs alone, his feet sliding under him.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { damp } from '../../util';
import { groundFeet, walkCycle, type Joints } from './rig';
import { FOOT_H, gaitRate, legLength, LegIK, shoe, type FootShape } from './ik';
import { tunable } from '../../core/tuning';
import { CalmLegs, type Calm, type Seat } from './calmLegs';

/** the speed the cycle is at its fullest (m/s): a folk walk's pace (Bertram's, data/tavern.ts `WALK`) */
export const FOLK_WALK_FULL = 1.1;
/** the cycle's swing of the body (rig.ts `WalkOpts`): its legs' stride and knee (which the leg IK takes over), its
 *  arms' swing (where the figure doesn't pose its arms itself) and its rise and fall */
const CYCLE = { stride: 0.5, knee: 1, arm: 0.25, bob: 0.05 };
/** how far each foot stands from the middle at rest (m: half a man's hips' width) */
export const FOLK_STANCE_HALF = 0.11;
/** how quickly the cycle's speed follows the body's (1/s) */
const SPEED_EASE = 12;
/** the cycle begun with the first stride as a figure sets off (off, `lab tavern --canary`'s: from wherever it stood) */
export const FOLK_SETS_OFF = { on: true };
/** put somewhere as it walks, its feet set where the gait has them (`asLastStood`, `lab keeperday --parts seen
 *  --canary`'s: to the stance it was last given) */
export const FOLK_PLACED = { asLastStood: false };
/** asked to go this fast (m/s, a walk's pace: slower, he only shuffles), a standing figure's feet stay where they are for
 *  its first `hold` s, till its first stride takes one. Going faster than `pace` (m/s), it has set off */
const SETTING_OFF = { from: 0.7, hold: 0.4, pace: 0.6 };
/** round a bend, its cycle paced by the ground going by under its planted feet (`on` 0, by its own speed alone): eased by
 *  `ease` (1/s), and at most `most` times its own pace */
export const FOLK_BENDS = tunable('folkBends', { on: 1, ease: 12, most: 1.8 });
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
  /** whether it's setting off: asked to walk from a stand, and not yet at its pace */
  private settingOff = false;
  /** whether it said which way it goes, last it was planted (`plant`'s goal) */
  private saysWay = false;
  /** how many times its own speed the ground goes by under its planted feet (1 on a straight way) */
  private bend = 1;
  /** where each foot stood along the way it faces last frame (m, its root's frame: ahead), null while it isn't planted */
  private readonly along: [number | null, number | null] = [null, null];
  private readonly footAt = new Vec3();
  /** how long it has been asked to walk (s) */
  private gathering = 0;
  private replant = true;
  private readonly legLong: number;
  private readonly calmLegs: CalmLegs | null;
  private readonly movedFrom = new Vec3();
  /** the leg solver's share over the pose's own legs, as it eases it in */
  private solved = 0;
  /** how long this frame is (s), and where its body stood before the walk cycle swung it */
  private frame = 0;
  private readonly unswung = new Vec3();
  private readonly intendV = new Vec3();
  private readonly intendQ = new Quat();

  /** `feet`: how far each reaches from its ankle, its shoes on; `calm`: how quickly its feet and its body follow where
   *  the leg IK has them (1/s), an unhurried figure's (`calmLegs.ts`); null, at once */
  constructor(private readonly j: Joints, feet: FootShape, calm: Calm | null = null) {
    this.calmLegs = calm && new CalmLegs(j, calm);
    shoe(j, feet);
    this.legs = new LegIK(j);
    this.legLong = legLength({ joints: j, root: j.root });
  }

  /** put somewhere at once: its feet set under it again the next frame it's posed */
  place(): void {
    this.replant = true;
    this.calmLegs?.reset();
  }

  /**
   * The cycle moved on for the frame, by the speed the brain walks the figure at (`asked`, m/s) or by how far its root
   * really moved, the more (as a foe's cycle is: eased into a place a few cm a frame, a brain may call it still, and
   * its cycle stood while its planted feet were left behind). Call after its pose is reset and before `cycle`.
   */
  advance(dt: number, asked: number): number {
    const { j, legs } = this;
    this.frame = dt;
    let moved = dt > 0 ? Math.hypot(j.root.position.x - this.movedFrom.x, j.root.position.z - this.movedFrom.z) / dt : 0;
    if (moved > PUT_AT_ONCE) this.place();
    if (this.replant) {
      legs.reset();
      // (walking, the stance it was last given is let go of: last seen half way round a turn, Bertram's feet were set to
      // that turned stance and one stepped slowly off it as he already walked, landed 43 cm behind him, and his hips
      // sank 15 cm round the next bend, `lab keeperday --parts seen`)
      if (asked > 0 && !FOLK_PLACED.asLastStood) this.standOrWalk(false);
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
    // (from a stand, as it's asked to walk, till it's under way; and by a figure that says which way it goes alone, as the
    // foot it leaves goes first. Hollis says none, but his body's swing is eased: without that the cycle went over to
    // whichever foot stepped, half a turn on with his body swung by it, and his hips' speed changed 62 m/s in a second,
    // `lab scholar`. From wherever his last stop had left the cycle, his strides came to 58 cm, a foot left far behind,
    // 48 now, `lab scholarday --legs`)
    this.settingOff = (this.saysWay || !!this.calmLegs) && asked > 0 && (this.settingOff || this.speed < STANDS_BELOW);
    this.speed = damp(this.speed, Math.max(moved, asked), SPEED_EASE, dt);
    // (setting off from standing, the cycle starts with the first stride, as a hero's: from wherever his last stop had
    // left it, both feet stood till his body was 27 cm past them and the second till 72 cm, his hips sinking 9 cm as
    // he walked off, `lab tavern`, #1689)
    // (at its pace the legs would hand the phase back as it is: not asked, which copies every joint there and back)
    if (this.speed > SETTING_OFF.pace) this.settingOff = false;
    if (FOLK_SETS_OFF.on && this.settingOff) this.phase = legs.setOff(this.phase);
    this.bend = damp(this.bend, this.saysWay && FOLK_BENDS.on ? this.groundUnder(dt) : 1, FOLK_BENDS.ease, dt);
    this.phase += dt * this.speed * this.bend * gaitRate(Math.max(this.speed, 0.05), this.legLong) * legs.cadence;
    this.amt = Math.min(1, this.speed / FOLK_WALK_FULL);
    return this.speed;
  }

  /**
   * How many times its own speed the ground goes by under its planted feet, at least 1. Turning as it walks, the foot
   * on the outside of the bend is left behind by the turn as well: at 0.75 m/s round the bar's end the ground passed
   * it at 1.4 m/s, and paced by the body's speed alone its stride came late, the foot 60 cm off and his hips sunk
   * 10 to 17 cm (`lab keeperday --parts seen`, #1750).
   */
  private groundUnder(dt: number): number {
    const { j, legs, along, footAt } = this;
    j.root.updateMatrixWorld(true);
    let quickest = 0;
    for (const i of [0, 1] as const) {
      const foot = legs.feet[i];
      const was = along[i];
      along[i] = foot.state === 'plant' ? j.root.worldToLocal(footAt.copy(foot.P)).z : null;
      if (was !== null && along[i] !== null && dt > 0) quickest = Math.max(quickest, (was - along[i]!) / dt);
    }
    if (this.speed < SETTING_OFF.pace) return 1;
    return Math.min(FOLK_BENDS.most, Math.max(1, quickest / this.speed));
  }

  /** The body swung by the walk cycle (its legs, hips, trunk and arms, added to the pose): call once the hips are at
   *  their height. */
  cycle(): void {
    this.unswung.copy(this.j.body.position);
    walkCycle(this.j, this.phase, this.amt, CYCLE);
    this.calmLegs?.swing(this.frame, this.unswung);
  }

  /** where the cycle is in its stride (rad): 0 over its right foot, half a turn on over its left */
  get stride(): number {
    return this.phase;
  }

  /** whether the figure stands this frame: barely moving, and not walked (`asked`, m/s) */
  stands(asked: number): boolean {
    return this.speed < STANDS_BELOW && asked < STANDS_BELOW;
  }

  /** foot `i`'s place standing (its root's frame: x to its left, z ahead, the way it points, rad), or null: where the
   *  gait puts it */
  stance(i: number, x: number | null, z = 0, yaw = 0): void {
    // An unchanged stance leaves the split intact. Repeating it would send the same
    // request to Bulwark and copy out both feet and the stride plan on every frame.
    const { stand, syaw } = this.legs.feet[i];
    if (stand && stand.x === x && stand.z === z && syaw === yaw) return;
    this.legs.stance(i, x, z, yaw);
  }

  /** Each foot a hip's width either side of its middle (`standing`), in its root's own frame as the gait reads a stance
   *  (in the world's, they went nowhere; turned on the spot they were left 7.5 cm apart, `lab tavern`), which it steps
   *  them to; or walking, where the gait puts them. */
  standOrWalk(standing: boolean): void {
    if (standing) {
      this.stance(0, FOLK_STANCE_HALF);
      this.stance(1, -FOLK_STANCE_HALF);
    } else for (const i of [0, 1]) if (this.legs.feet[i].stand) this.legs.stance(i, null);
  }

  /**
   * The legs placed under the body as posed: call once its hips and trunk are. `goal`, the velocity its brain is taking
   * it to (m/s, its root's parent's x and z), told before they move as a hero's are told it by the controls
   * (`LegIK.intend`): its first stride planned as it sets off and its last as it stops (untold, Bertram's legs met his
   * walk a frame late and a planted foot was left behind as he set off, 12 cm, `lab tavern`). `weight`, the legs' share
   * over the pose's own (0: sat). `seat`: what it's on its way down to or up from, near enough to have its feet where
   * they stand sat there (a calm figure's).
   */
  plant(dt: number, goal: { x: number; z: number } | null = null, weight = 1, seat: Seat | null = null): void {
    const { j, legs } = this;
    j.root.updateMatrixWorld(true);
    if (goal) {
      this.intendV.set(goal.x, 0, goal.z);
      const parent = j.root.parent;
      if (parent) this.intendV.applyQuaternion(parent.getWorldQuaternion(this.intendQ));
      legs.intend(this.intendV, true);
    }
    // (a folk gathers its pace slowly, and before the gait called it walking a foot left 10 cm behind stepped back under
    // it as a standing one's does: its first stride landed short, the next left 70 cm behind and his hips sank 10 cm)
    this.saysWay = !!goal;
    this.gathering = goal && Math.hypot(goal.x, goal.z) >= SETTING_OFF.from ? this.gathering + dt : 0;
    legs.rooted = FOLK_SETS_OFF.on && this.gathering > 0 && this.gathering < SETTING_OFF.hold;
    this.calmLegs?.before();
    legs.update(dt, this.phase, -1, weight);
    // (the pose's own legs, from standing to sat, don't come out at the floor on the way: his thighs and his hips each
    // an even share of theirs, Hollis's boots were 15 cm under the boards half way down. Lifted till the solver shows
    // its own, its share damped as `LegIK.update` damps it: let go of as the pose gave them back, they sank 4 cm again)
    this.solved = damp(this.solved, weight, 10, dt);
    const posed = this.solved < 0.999;
    if (posed) groundFeet(j, this.calmLegs?.calm.shoe ?? FOOT_H);
    this.calmLegs?.ease(dt, posed, seat);
  }

  /**
   * Sat, its legs the pose's: its feet stood on the floor and stepped after it as its chair is drawn in, not dragged
   * along (`CalmLegs`; nothing for a figure with none). Call last, its body posed.
   */
  sat(dt: number): void {
    const { j, calmLegs, movedFrom } = this;
    if (!calmLegs) return;
    const moved = Math.hypot(j.root.position.x - movedFrom.x, j.root.position.z - movedFrom.z);
    if (moved > PUT_AT_ONCE * Math.max(dt, 1 / 60)) calmLegs.reset();
    movedFrom.copy(j.root.position);
    // (the solver run at no weight, so it lets go of them, and put here sat there's nothing to settle: left to his first
    // rise, his feet were planted for a standing man's in that frame, 43 degrees at a thigh, `lab scholarday`)
    if (this.replant) this.legs.reset();
    this.replant = false;
    this.legs.update(dt, this.phase, -1, 0);
    this.solved = damp(this.solved, 0, 10, dt);
    calmLegs.sat(dt);
  }

  /** The legs on the feet again once the body has been posed anew after `plant` (a calm figure's). */
  stand(): void {
    this.calmLegs?.stand();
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

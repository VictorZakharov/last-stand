// How a man of the village carries himself as he walks to his work (folkWork.ts: the smith, Odo out of doors), over the
// folk's gait (folkGait.ts): his weight taken over each foot in turn, his shoulders turning against his hips, his arms
// hung loose and swung from the shoulder with the forearm a little after, his head level and turned where he's going.
// The gait's own swing is small (it was cut for Bertram's narrow bar), and with a worker's bent elbows and a head that
// rode square on his chest the smith came on like a machine (from the owner: "He currently walks like a terminator").
import { tunable } from '../../core/tuning';
import { clamp, damp } from '../../util';
import type { FolkGait } from './folkGait';
import { TRUNK, type Joints } from './rig';

/** A big working man's walk. */
export const WORK_WALK = tunable('workWalk', {
  /** 0: as the bare gait has him (the lab's, to look at the one beside the other) */
  on: 1,
  /** his steps' pace against the gait's for the same ground: under 1, fewer and longer */
  tempo: 0.93,
  /** how many times the gait's own he goes over the foot he stands on, turns his hips, and his chest against them */
  sways: 2.1, hips: 1.15, twists: 2,
  /** how far he sinks from over his standing foot into each landing (m), and how much sooner than halfway between two
   *  (rad of his stride): let go of only as the foot was down, he dropped 5 cm in a tenth of a second. How much taller he
   *  goes than he stands at his work (m), his knees bent there */
  sinks: 0.065, sooner: 1.25, rises: 0.045,
  /** how far his trunk tips over that foot (rad), and how much of his work's stoop he straightens out of */
  tips: 0.026, straightens: 0.55,
  /** how far he leans into getting under way and back as he pulls up (rad for each m/s²), at the most (rad) */
  leans: 0.03, leansMost: 0.07,
  /** an arm that carries nothing: how many times the gait's swing it has, how far it hangs off his side, ahead and turned
   *  in (rad), how far its elbow bends at rest and more as it comes forward (rad) */
  swings: 1.75, out: 0.15, ahead: 0.01, turned: 0.1, bent: 0.2, bends: 0.75,
  /** his empty hands: how much further round than at rest their palms are to his thighs (rad), and their fingers' curl */
  palms: 0.65, curl: 0.62,
  /** how quickly the upper arm follows his stride and the forearm the upper arm (1/s): loose, each a little late */
  follows: 26, forearm: 15,
  /** how much of his shoulders' turn and tilt his neck and head take back, how much of his lean */
  level: 0.92, up: 0.75,
  /** how far his head goes round ahead of him to where he turns (a share of the turn left), at the most (rad) */
  leads: 0.55, leadsMost: 0.6,
});

/** How much of the turn of his head is the neck's. */
const NECK = 0.45;
/** how quickly his lean follows how he gathers pace, his head where he's bound (1/s) */
const GATHERS = 6, TURNS_HEAD = 6;
/** the share of the walk he keeps in his shoulders with both hands on what he carries */
const LADEN = 0.35;

/** One arm swung as the gait had it, its share eased. */
interface Swung { upper: number; fore: number }

export class WorkWalk {
  /** how far he turns and tips his shoulders this frame by his walk alone (rad), for his head to take back */
  private turn = 0;
  private roll = 0;
  private pace = 0;
  private gathering = 0;
  private bound = 0;
  private readonly arms: [Swung, Swung] = [{ upper: 0, fore: 0 }, { upper: 0, fore: 0 }];
  private readonly rest: [number, number];

  constructor(private readonly j: Joints, private readonly gait: FolkGait) {
    this.rest = [j.shoulderL.rotation.x, j.shoulderR.rotation.x];
  }

  /** His stride's length: before the gait is moved on. */
  before(): void {
    this.gait.legs.tempo = WORK_WALK.on ? WORK_WALK.tempo : 1;
  }

  /**
   * His hips and trunk over his feet, once the gait has swung them and before his feet are planted. `laden`: how much of
   * him is held by what both his hands are on (0 to 1). Gives how far he leans besides (rad).
   */
  body(dt: number, speed: number, laden: number): number {
    const { j } = this, W = WORK_WALK;
    if (!W.on) return 0;
    // (which foot he's over, from -1 his right to 1 his left, as far as he's walking)
    const over = clamp(j.body.position.x / TRUNK.swayWalk, -1, 1), free = 1 - (1 - LADEN) * laden;
    j.body.position.x *= W.sways;
    const stride = this.gait.legs.bodyPhase(this.gait.stride);
    j.body.position.y = (W.rises + W.sinks * 0.5 * (Math.cos(2 * stride + W.sooner) - 1)) * this.gait.amt;
    j.hips.rotation.y *= W.hips;
    j.chest.rotation.y *= W.twists * free;
    j.chest.rotation.z -= over * W.tips;
    this.turn = j.hips.rotation.y + j.chest.rotation.y;
    this.roll = j.hips.rotation.z + j.spine.rotation.z + j.chest.rotation.z;
    this.gathering = damp(this.gathering, dt > 0 ? (speed - this.pace) / dt : 0, GATHERS, dt);
    this.pace = speed;
    return clamp(this.gathering * W.leans, -W.leansMost, W.leansMost);
  }

  /** How much of his work's `lean` he keeps as he walks. */
  leant(lean: number): number {
    return WORK_WALK.on ? lean * (1 - WORK_WALK.straightens * this.gait.amt) : lean;
  }

  /** An arm that hangs, as the gait swung it: loose by his side as he walks, `rests` where he stands. */
  arm(i: 0 | 1, dt: number, rests: { out: number; ahead: number; turned: number; bent: readonly [number, number] }): void {
    const { j, gait: { amt } } = this, W = WORK_WALK, side = i ? -1 : 1, swung = this.arms[i];
    const shoulder = i ? j.shoulderR : j.shoulderL, elbow = i ? j.elbowR : j.elbowL;
    if (!W.on) {
      shoulder.rotation.x += rests.ahead;
      shoulder.rotation.z += side * rests.out;
      shoulder.rotation.y -= side * rests.turned;
      elbow.rotation.x -= rests.bent[i];
      return;
    }
    const mix = (still: number, walking: number): number => still + (walking - still) * amt;
    swung.upper = damp(swung.upper, (shoulder.rotation.x - this.rest[i]) * W.swings, W.follows, dt);
    swung.fore = damp(swung.fore, swung.upper, W.forearm, dt);
    shoulder.rotation.x = this.rest[i] + swung.upper - mix(-rests.ahead, W.ahead);
    shoulder.rotation.z += side * mix(rests.out, W.out);
    shoulder.rotation.y -= side * mix(rests.turned, W.turned);
    // (+x takes an arm back: the forearm comes up as it goes forward)
    elbow.rotation.x = -mix(rests.bent[i], W.bent) - Math.max(0, -swung.fore) * W.bends;
  }

  /** An empty hand's turn over that at rest (rad), and its fingers' curl from `rests`. */
  hand(rests: number): { turn: number; curl: number } {
    const { on, palms, curl } = WORK_WALK, share = on ? this.gait.amt : 0;
    return { turn: palms * share, curl: rests + (curl - rests) * share };
  }

  /** His neck and head, once they're turned to what he looks at: level over his shoulders, and round to where he turns
   *  (`bound`, rad to his left). `free`: how little he looks at anything (0 to 1). */
  head(dt: number, lean: number, bound: number, free: number): void {
    const { j, gait: { amt } } = this, W = WORK_WALK;
    if (!W.on) return;
    this.bound = damp(this.bound, clamp(bound * W.leads, -W.leadsMost, W.leadsMost), TURNS_HEAD, dt);
    const turn = this.bound * free - this.turn * W.level, roll = -this.roll * W.level, up = -lean * W.up * amt * free;
    j.neck.rotation.x += up * NECK;
    j.neck.rotation.y += turn * NECK;
    j.neck.rotation.z += roll * NECK;
    j.head.rotation.x += up * (1 - NECK);
    j.head.rotation.y += turn * (1 - NECK);
    j.head.rotation.z += roll * (1 - NECK);
  }

  /** put somewhere at once */
  placed(): void {
    this.pace = this.gathering = this.bound = 0;
    for (const arm of this.arms) arm.upper = arm.fore = 0;
  }
}

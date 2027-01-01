// How a running body carries itself: thrown forward as it sets off, sat back as it brakes, and rocking once upright
// again as it stops. The leg IK leans the whole body by its speed and into a turn (`LegIK.leanIntoMotion`: leant there
// by his trunk as well, he swung 23 degrees from side to side as he swerved); this is the trunk answering each change
// of speed. Without it he turned round from a run bolt upright, on legs doing it all.
import { Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { damp, lerp } from '../../util';
import type { Joints } from './rig';
import { swordRunOn } from './swordRun';
import type { StopLoad } from './warriorStop';

const GRAVITY = 9.81;
/** a trunk's share of the lean that would balance the push outright */
const AHEAD = 0.5;
/** the most it leans: into a push, and back in a stop (rad) */
const MOST_AHEAD = 0.32, MOST_BACK = 0.36;
/** how quickly it gets there (rad/s) and how little it is damped: under 1 it goes a little past and comes back */
const QUICK = 21, DAMPED = 0.6;
/** the speed he sits all the way back at (m/s), less the slower he goes: kept to the end of a stop, he stood leaning
 *  back on nothing for a third of a second after it */
const BRAKES_AT = 4;
/** setting off, he dips over the foot he pushes from until he's going this fast (m/s) */
const DIPS_TILL = 4;
/** ...pushing this hard (m/s²) */
const DIPS_AT = 7;
/** ...and is thrown this much further ahead at his first step, coming up to a run's own lean as he gets up to this speed
 *  (m/s). Leant by the push alone he was at 10 degrees as he set off and 17 at full speed: a person's the other way about */
const THROWN = 3.2, THROWN_TILL = 5;
/** how quickly the push is read (1/s): the game's own changes of speed come and go in a frame */
const READ = 30;
/** sent on faster than this he is off at a run (m/s) */
export const SENT_RUNNING = 4;
/** all of it (0: none), and the hips' share of the lean ahead: little, as a pelvis tipped
 *  with it took the planted leg short of its foot, which slid 72 cm over a round of reversals (20 with these). He doesn't sink
 *  into a turn: 5 cm of it had his feet skid as he strafed. Braking, his hips stay back (`sits`) and sink (`sinks`)
 *  over the foot thrown out ahead, and setting off he dips over the one he pushes from (`dips`, m), his hips thrown out
 *  ahead of it (`leads`, m) and tipped with his back (`tips`, their share): kept over his feet, only his chest leant, and
 *  the leg he pushed from never straightened. Out of a brace he's thrown that much less far (`round`, the share taken off): his
 *  feet are still under him, and he hung out ahead of both. And his chest carries on over the foot that stops him (`folds`, rad)
 *  as his hips sit back: held upright, he was let down on a lift. Round out of a brake, his trunk comes over from back to
 *  ahead this quickly (`comes`, rad/s, in place of `QUICK`), and what he's thrown further ahead at a first step (`THROWN`)
 *  is his only as he has slowed for a while (`gathers`, 1/s): both at once as he passed upright, he folded 40 degrees in a
 *  sixth of a second, twice as fast as a man bows. Off from standing at a run he's thrown ahead as quickly as `starts` (36
 *  degrees in 8 frames at `QUICK`: he was bent double before his foot had left the ground); never at a walk: stepping in to
 *  a seat with a two-hander, the late lean opened his hip 13 degrees past its range */
const CARRIAGE = tunable('carriage', {
  on: 1, hipsAhead: 0, sits: 0.22, sinks: 0.11, dips: 0.22, leads: 0.32, tips: 0.68, folds: 0.85, round: 0.4, comes: 9, gathers: 3, starts: 12,
});
/** braking hard, his arms go this far out to his sides, the right on ahead of him and the left back, wide of his scabbard (`case`), bent this much more (rad); how quickly, and how
 *  little damped (slower and looser than his trunk: they settle after it) */
const ARMS_OUT = tunable('armsOut', { out: 0.18, case: 0.42, on: -0.7, back: 0.24, bent: 0.85 });
const ARMS_QUICK = 11, ARMS_DAMPED = 0.6;
/** ...his right after his left: held out alike and let down together, he walked a rope */
const RIGHT_QUICK = 7.5, RIGHT_DAMPED = 0.75;
/** how quickly his hips go out over the foot he drives from: he sinks onto it first (his weight and his hips gone in the same
 *  three frames, he tipped like a plank) */
const DRIVES = 10, DRIVES_DAMPED = 0.9;
/** ...and how slowly his chest follows his braking feet, and settles after them */
const FOLDS = 9, FOLDS_DAMPED = 0.42;
/** ...and how quickly his weight comes down into the knee that stops him, and rises off it: after the foot, not with it */
const SINKS = 9, SINKS_DAMPED = 0.7;
/** The original brace, exposed to the pose studio so a stop can be tried before changing a motion. */
const BRACE = tunable('brace', { back: 1.7 });
// On a key release the hips already travel back and down onto the braking leg. Keep the chest over that
// leg, with a little follow-through as he settles. A reversal still has the full brace for the push back.
const STOP = tunable('swordStop', { back: 0.12, fold: 0.3 });
/** ...and it's thrown forward over the foot that stopped him only once he's this slow (m/s): bowed from the first, he never
 *  leaned against his own run */
const BOWS_TILL = 2.6;
/** braking this hard (a share of `DIPS_AT`) his left hand goes to his scabbard and holds it, till this long after (s); how
 *  quickly it takes it and lets it go (1/s): thrown out wide, that arm folded in across the hilt as he came round, and through it */
const CLASPS = { from: 0.55, for: 0.4, takes: 4.5, leaves: 3.6 };
/** ...and running faster than this (m/s) he pins it all the way, as a man runs with a long case at his hip: swung past it, that
 *  hand went through the hilt at each stride and as he drove off out of a turn */
const PINS_FROM = 1.8;
/** how quickly he sinks onto the foot he sets off from: by the push itself, he dropped 7 cm in a frame */
const DIPS = 13, DIPS_DAMPED = 1;
/** running, his free arm is never straighter than this (rad): it stood out ahead of him at the shoulder's height */
const RUN_BENT = 1.4;
/** his head and shoulders go round first, to the way he's sent, up to this far (rad), how quickly; and each one's share */
const LEADS_ROUND = { most: 1.25, quick: 9, chest: 0.16, neck: 0.3, head: 0.34 };
/** setting off, how far his arms bend for the first step's swing (rad) */
const BENDS_OFF = 0.75;
/** further than this in a frame he was placed, not moved (m) */
const PLACED = 0.8;

/** A value drawn to where it should be as a sprung thing is. */
class Sprung {
  at = 0;
  private speed = 0;

  constructor(private readonly quick = QUICK, private readonly damped = DAMPED) {}

  to(goal: number, dt: number, quick = this.quick): void {
    this.speed += ((goal - this.at) * quick * quick - this.speed * 2 * this.damped * quick) * dt;
    this.at += this.speed * dt;
  }

  still(): void { this.at = this.speed = 0; }
}

const within = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));

const _at = new Vec3(), _way = new Vec3();

export class Carriage {
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private pushX = 0;
  private pushZ = 0;
  /** Acceleration along the chest's forward and left axes (m/s²), read once from the body's travel. */
  ahead = 0;
  across = 0;
  private speed = 0;
  private begun = false;
  private released = 0;
  /** how hard he has been braking (0 to 1): his arms fly out for balance, and he sits low till he's round or stopped */
  private readonly braced = new Sprung(ARMS_QUICK, ARMS_DAMPED);
  private readonly bracedRight = new Sprung(RIGHT_QUICK, RIGHT_DAMPED);
  private readonly driven = new Sprung(DRIVES, DRIVES_DAMPED);
  /** ...and how far his chest has carried on over his feet: after they brake, and a little back past upright as he stands */
  private readonly folded = new Sprung(FOLDS, FOLDS_DAMPED);
  /** ...and how far he has sunk into them */
  private readonly sunk = new Sprung(SINKS, SINKS_DAMPED);
  /** ...and onto the one he sets off from */
  private readonly dipped = new Sprung(DIPS, DIPS_DAMPED);
  /** how lately he braced (1: now), let go of over half a second */
  private bracedLately = 0;
  /** how far his left hand is onto his scabbard (0 to 1), and how long it stays (s) */
  private clasp = 0;
  private claspFor = 0;
  /** how far round his head is ahead of him (rad, to his left) */
  private round = 0;
  private readonly pitch = new Sprung();
  /** how much further than his push leans him he's thrown (its share) */
  private thrownOn = THROWN;

  /** how far his left hand has the scabbard (0 to 1) */
  get clasps(): number { return this.clasp * this.clasp * (3 - 2 * this.clasp); }

  /** how hard he has lately braked (0 to 1) */
  get brakes(): number { return this.bracedLately; }

  /** how far he is into a run (0 to 1) */
  get runs(): number { return within((this.speed - 1) / 2.5, 0, 1); }

  /** how hard he is setting off (0 to 1): thrown forward, and not yet up to speed */
  get setsOff(): number {
    return Math.min(1, Math.max(0, this.pitch.at) / (0.6 * MOST_AHEAD)) * Math.max(0, 1 - (this.speed / 5) ** 4);
  }

  /** Moves the trunk on by `dt`, `weight` of the way: none while a pose has his body for something else. `cased`: a scabbard
   *  hangs at his left hip and that hand is free; `headed`: the velocity he's sent on to. */
  carry(j: Joints, dt: number, weight: number, cased = false, headed: Vec3 | null = null, stop?: StopLoad): void {
    // (in the world: the model's root rides on the hero's, and never moves of itself)
    j.root.updateWorldMatrix(true, false);
    const { x, z } = _at.setFromMatrixPosition(j.root.matrixWorld);
    const way = _way.set(0, 0, 1).transformDirection(j.root.matrixWorld);
    const dx = x - this.x, dz = z - this.z;
    this.x = x;
    this.z = z;
    if (dt <= 0) return this.lean(j, weight, cased, stop);
    if (!this.begun || Math.hypot(dx, dz) > PLACED) {
      this.begun = true;
      this.vx = this.vz = this.pushX = this.pushZ = 0;
      this.ahead = this.across = 0;
      this.released = 0;
      this.pitch.still();
      this.braced.still();
      this.bracedRight.still();
      this.driven.still();
      this.folded.still();
      this.sunk.still();
      this.dipped.still();
      return;
    }
    const vx = dx / dt, vz = dz / dt, k = 1 - Math.exp(-READ * dt);
    this.pushX += ((vx - this.vx) / dt - this.pushX) * k;
    this.pushZ += ((vz - this.vz) / dt - this.pushZ) * k;
    this.vx = vx;
    this.vz = vz;
    const s = way.x, c = way.z;
    const ahead = this.pushX * s + this.pushZ * c;
    this.ahead = ahead;
    this.across = this.pushX * c - this.pushZ * s;
    // (in steps no longer than a 60th: a slow frame's one step threw the spring past where it was going)
    this.speed = Math.hypot(vx, vz);
    const back = MOST_BACK * Math.min(1, this.speed / BRAKES_AT);
    // (against the way he goes, and through the moment he stands between the one way and the other)
    const against = -(this.pushX * vx + this.pushZ * vz) / Math.max(this.speed, 0.6);
    const steps = Math.max(1, Math.ceil(dt * 60));
    this.bracedLately = Math.max(Math.min(1, this.braced.at), this.bracedLately - 2 * dt);
    // A pivot already folds his trunk over the planted leg. Save the extra
    // reach of a standing start for when he's had time to stand up again.
    const thrownOn = THROWN * Math.max(0, 1 - this.speed / THROWN_TILL) * (stop?.pivot ? 1 - this.bracedLately : 1);
    this.thrownOn = Math.min(thrownOn, this.thrownOn + (thrownOn - this.thrownOn) * (1 - Math.exp(-CARRIAGE.gathers * dt)));
    const offAtRun = headed !== null && Math.hypot(headed.x, headed.z) > SENT_RUNNING;
    // Crossfade even a short tap off and on. His trunk may still be braced when the next key goes down.
    const stopping = cased && swordRunOn() && headed !== null && headed.x === 0 && headed.z === 0;
    this.released = damp(this.released, stopping ? 1 : 0, stopping ? 28 : 12, dt);
    const comesOver = this.bracedLately > 0.2 ? CARRIAGE.comes : offAtRun ? CARRIAGE.starts : QUICK;
    for (let i = 0; i < steps; i++) {
      // Out of a pivot he's already loaded. Cap the target before the
      // spring so the end of the turn can't tip him forward in one frame.
      const pitch = within(Math.atan(ahead / GRAVITY) * AHEAD, -back, stop?.pivot ? 0.21 : MOST_AHEAD);
      this.pitch.to(pitch, dt / steps, pitch > this.pitch.at ? comesOver : QUICK);
      this.braced.to(within(against / DIPS_AT, 0, 1), dt / steps);
      this.bracedRight.to(within(against / DIPS_AT, 0, 1), dt / steps);
      this.driven.to(this.setsOff, dt / steps);
      this.folded.to(within(against / DIPS_AT, 0, 1) * Math.max(0, 1 - this.speed / BOWS_TILL), dt / steps);
      this.sunk.to(within(against / DIPS_AT, 0, 1), dt / steps);
      this.dipped.to(Math.min(1, Math.hypot(this.pushX, this.pushZ) / DIPS_AT) * Math.max(0, 1 - this.speed / DIPS_TILL), dt / steps);
    }
    if (against / DIPS_AT > CLASPS.from) this.claspFor = CLASPS.for;
    else this.claspFor -= dt;
    if (this.speed > PINS_FROM) this.claspFor = Math.max(this.claspFor, 0.1);
    const onto = cased && this.claspFor > 0;
    this.clasp = within(this.clasp + (onto ? CLASPS.takes : -CLASPS.leaves) * dt, 0, 1);
    // (only as he brakes from one way for another: strafing, he looks where he aims)
    let to = 0;
    if (headed && this.bracedLately > 0.2 && Math.hypot(headed.x, headed.z) > 0.5) {
      const off = Math.atan2(headed.x * c - headed.z * s, headed.x * s + headed.z * c);
      // (sent straight back, the way he has begun)
      const way = Math.abs(off) > 2.8 && Math.abs(this.round) > 0.02 ? Math.sign(this.round) * Math.abs(off) : off;
      to = within(way, -LEADS_ROUND.most, LEADS_ROUND.most) * Math.min(1, 1.6 * this.bracedLately);
    }
    this.round += (to - this.round) * (1 - Math.exp(-LEADS_ROUND.quick * dt));
    this.lean(j, weight, cased, stop);
  }

  private lean(j: Joints, weight: number, cased: boolean, stop?: StopLoad): void {
    const pivot = stop?.pivot ? this.bracedLately : 0;
    const pitch = this.pitch.at * weight * CARRIAGE.on;
    const braked = Math.min(1, Math.max(0, -pitch) / MOST_BACK);
    const setsOff = Math.max(0, this.driven.at) * weight * CARRIAGE.on * (1 - CARRIAGE.round * this.bracedLately);
    j.body.position.z += CARRIAGE.leads * setsOff + (stop?.lead ?? -CARRIAGE.sits) * braked;
    // (sunk by how hard he pushes whichever way he leans: sent back against his run he passes from the one to the other,
    // and stood up tall over both feet as he came round)
    const low = Math.max(0, this.dipped.at) * weight * CARRIAGE.on;
    const braced = Math.max(0, this.braced.at) * weight * CARRIAGE.on;
    const sunk = Math.max(0, this.sunk.at) * weight * CARRIAGE.on;
    j.body.position.y -= Math.max((stop?.dip ?? CARRIAGE.dips) * low, (stop?.sink ?? CARRIAGE.sinks) * sunk);
    // (thrown out and ahead by the run they were in, bent, the one further than the other, and swinging back in after it:
    // hung at his sides, he came round like a post)
    const right = Math.max(0, this.bracedRight.at) * weight * CARRIAGE.on;
    const arms = stop?.arms ?? ARMS_OUT;
    const { out, on, back, bent } = arms;
    const release = cased ? this.released : 0;
    const fold = stop?.fold ?? lerp(CARRIAGE.folds, STOP.fold, release);
    const folds = fold * this.folded.at * weight * CARRIAGE.on * (1 - Math.min(1, this.driven.at));
    const loose = 1 - this.clasps;
    j.shoulderL.rotation.z += arms.case * braced * loose;
    j.shoulderR.rotation.z -= out * right;
    j.shoulderL.rotation.x += back * braced * loose;
    j.shoulderR.rotation.x -= on * right;
    j.elbowL.rotation.x -= bent * braced * loose + BENDS_OFF * setsOff * loose;
    // (bent at once: as the run's own bend went, the arm it had swung ahead of him stood out straight)
    j.elbowR.rotation.x -= bent * Math.max(right, 1.3 * braced) + BENDS_OFF * setsOff;
    if (cased) j.elbowR.rotation.x -= Math.max(0, j.elbowR.rotation.x + RUN_BENT) * this.runs * weight * CARRIAGE.on;
    const brace = stop ? 0 : lerp(BRACE.back, STOP.back, release);
    const thrown = Math.max(0, pitch) * (1 + this.thrownOn) + Math.min(0, pitch) * brace;
    // (from the hips up through the back; the head held nearer level, as eyes on the way ahead keep it)
    j.body.rotation.x += pitch * CARRIAGE.hipsAhead + Math.max(0, pitch) * CARRIAGE.tips * setsOff;
    j.spine.rotation.x += thrown * 0.4 + folds * 0.6;
    j.chest.rotation.x += thrown * 0.25 + folds * 0.4;
    j.neck.rotation.x -= thrown * 0.4 + folds * 0.7;
    const round = this.round * weight * CARRIAGE.on;
    // Pass more of the look to the shoulders during the loaded step. He
    // winds up across the support before the hips follow it out of the turn.
    j.chest.rotation.y += round * (LEADS_ROUND.chest + 0.14 * pivot);
    j.neck.rotation.y += round * (LEADS_ROUND.neck - 0.09 * pivot);
    j.head.rotation.y += round * LEADS_ROUND.head;
  }
}

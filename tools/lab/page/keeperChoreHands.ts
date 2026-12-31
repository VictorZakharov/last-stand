// What `lab tavern` reads of the keeper's hands at his chores, every frame of his day (Kenneth's notes on him, #704):
// his broom swept as a man sweeps (his hands well apart along its handle, the handle tipped across him) and carried
// one way at all other times (upright at his side in one hand, from its corner to his first stroke and back), each
// fist round its handle; his rag laid on a top by his hand, spread under his palm only while his hand is down on it,
// and seen under it as he waits at the bar; his free hand hanging as he wipes
// the cask (`keeperTasksWhole.ts` sets him to it).
import { Line3, Maths, Node, Quat, Vec3 } from './sceneApi.ts';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { fistAxisLocal } from '../../../src/entities/models/hands';
import { Worst } from './keeperKit';

/** the sweep: his hands at least this far apart (m), the handle tipped at least this far from upright (degrees), and
 *  his top hand and the broom's head at least this far apart across him (m) */
export const SWEEP_APART_LEAST = 0.33, SWEEP_TILT_LEAST = 20, SWEEP_ACROSS_LEAST = 0.15;
/** and never nearer together than this (m) */
export const SWEEP_APART_MOST_CLOSE = 0.2;
/** the carry: the handle within this of upright (degrees), his other hand at least this far off it (m) */
export const CARRY_TILT_MOST = 25, CARRY_OTHER_OFF = 0.1;
/** the most a fist round the broom's handle may be off its line (m: the fist's grip point against the
 *  handle's middle), each hand sweeping and his carrying hand carried (from play: "his upper hand is a fist beside the
 *  handle and his lower hand floats in the air") */
// (half a centimetre now his arms reach for the broom as it's laid; closed round
// it as it was sent, 3 cm, the handle ran out through
// his knuckles, and 4 cm was allowed; sent down the handle past his reach, 10 cm and more)
export const BROOM_GRIP_OFF_MOST = 0.015;
/** the broom's handle's radius as his fists close round it (m: tavernKeeper.ts `sweepHold`) */
const BROOM_HANDLE_R = 0.016;
/** the flat rag spread under his palm: his grip within this of its middle across (m) and over it (m) */
export const PAD_UNDER_HAND = 0.08, PAD_HAND_OVER = 0.06;
/** waiting at the bar, the least share of the frames his rag lies spread under his palm (after his hand's first
 *  `ATTEND_LAY` s there) */
export const ATTEND_SEEN_LEAST = 0.6;
const ATTEND_LAY = 0.6;
/** how long a hand takes from one hold to the next (s: keeper.ts `ARM_BLEND`) */
const CASK_HAND_BLEND = 0.7;
/** wiping the cask, the most his free hand may be over his hips (m): hanging, it's about at them; on the cask's hoop,
 *  as it was, 40 cm over */
export const CASK_HAND_MOST = 0.15;

const RATE = 60;
/** how long a hand takes from one hold to the next (s: keeper.ts `ARM_BLEND` and the grip's slide along the handle) */
const BLEND = 0.7;
const DEG = 180 / Math.PI;

/** What every frame of his day must keep of his hands at his chores. */
export class ChoreHandsWatch {
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  /** each fist's own axis, where a handle runs through it (`fistAxisLocal`) */
  private readonly fists: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly v = new Vec3();
  readonly apart = new Worst();
  private readonly aparts: number[] = [];
  readonly flat = new Worst();
  readonly narrow = new Worst();
  readonly carryTilt = new Worst();
  readonly carryOther = new Worst();
  /** each fist's grip point off the handle's line, sweeping (left, right) and carrying (left) */
  readonly sweepGrip: [Worst, Worst] = [new Worst(), new Worst()];
  readonly carryGrip = new Worst();
  readonly padOff = new Worst();
  readonly caskHand = new Worst();
  sweepFrames = 0;
  carriedFrames = 0;
  sweptEarly = 0;
  padFrames = 0;
  bothShown = 0;
  caskFrames = 0;
  attendFrames = 0;
  attendSpread = 0;
  private stroked = false;
  private attendFor = 0;
  /** how long the sweep's hold has been posed, and how long since it last was (s): his hands' blend between it and his
   *  carry left out (a hand eases from one hold to the other over `BLEND` s) */
  private sweepFor = 0;
  private sinceSweep = Infinity;
  private carriedFor = 0;

  read(tv: TavernKeeper, keeper: Keeper, room: Node, doing: string): void {
    const step = tv.doing().step;
    keeper.hands(this.hands);
    for (const [i, hand] of keeper.handBones.entries())
      hand.vis.localToWorld(fistAxisLocal(hand, BROOM_HANDLE_R, this.fists[i]));
    this.readBroom(tv, keeper, room, step, doing);
    this.readRag(keeper, room, doing);
    // (once his free hand has come from the hold before, as the standing wipe's is read: a hand eases from one hold
    // to the next over `CASK_HAND_BLEND`, and his walk's swing read 17 cm over his hips as the step began, round 8)
    this.caskFor = step === 'check cask' ? this.caskFor + 1 / 60 : 0;
    if (step === 'check cask' && this.caskFor > CASK_HAND_BLEND) this.readCask(keeper, doing);
    this.readAttend(step, room);
  }

  private readBroom(tv: TavernKeeper, keeper: Keeper, room: Node, step: string, doing: string): void {
    const body = room.getObjectByName('broom'), holder = body?.parent;
    const carried = !!holder && holder.parent !== room;
    const posed = tv.doing().sweepPosed;
    this.sweepFor = posed ? this.sweepFor + 1 / RATE : 0;
    this.sinceSweep = posed ? 0 : this.sinceSweep + 1 / RATE;
    this.carriedFor = carried ? this.carriedFor + 1 / RATE : 0;
    if (!carried) {
      this.stroked = false;
      return;
    }
    // (taken into his sweeping hands at the first stroke's place: his sweep begun)
    if (step === 'sweep' || step === 'ready broom') this.stroked = true;
    // (the handle's way, down from his top hand to the bristles: the broom's +y)
    const down = new Vec3(0, 1, 0).applyQuaternion(body!.getWorldQuaternion(new Quat())).normalize();
    const tilt = Math.acos(Maths.clamp(-down.y, -1, 1)) * DEG;
    const top = holder!.getWorldPosition(new Vec3());
    if (posed) {
      if (!this.stroked) this.sweptEarly++;
      if (step !== 'sweep' || this.sweepFor < BLEND) return;
      this.sweepFrames++;
      // (apart along the handle, as a sweeper's hands are told apart: his grips' own points sit at different places
      // on a fist turned palm down and up)
      const along = (hand: Vec3) => this.v.subVectors(hand, top).dot(down);
      // (read at each fist's own axis, round 9: at a point on each fist's back, as before, a fist turned over moved it)
      const apart = Math.abs(along(this.fists[1]) - along(this.fists[0]));
      this.apart.see(-apart, () => `his hands ${(apart * 100).toFixed(0)} cm apart along the handle, ${doing}`);
      this.aparts.push(apart);
      this.flat.see(-tilt, () => `its handle ${tilt.toFixed(0)}° from upright, ${doing}`);
      for (const [i, worst] of this.sweepGrip.entries()) {
        const off = offHandle(top, down, this.fists[i]);
        const since = this.sweepFor.toFixed(1);
        worst.see(
          off,
          () =>
            `his ${i ? 'right' : 'left'} fist ${(off * 100).toFixed(1)} cm off the handle, ${doing}, ${since} s into it`
        );
      }
      const head = top.clone().addScaledVector(down, 1.3);
      const across = Math.abs(keeper.root.worldToLocal(top.clone()).x - keeper.root.worldToLocal(head).x);
      this.narrow.see(
        -across,
        () => `his top hand and its head ${(across * 100).toFixed(0)} cm apart across him, ${doing}`
      );
      return;
    }
    if (this.sinceSweep < BLEND || this.carriedFor < BLEND) return;
    this.carriedFrames++;
    this.carryTilt.see(tilt, () => `its handle ${tilt.toFixed(0)}° from upright, ${doing}`);
    const held = offHandle(top, down, this.fists[0]);
    this.carryGrip.see(held, () => `his left fist ${(held * 100).toFixed(1)} cm off the handle, ${doing}`);
    // (his other hand, the right: off the handle)
    const line = new Line3(top, top.clone().addScaledVector(down, 1.4));
    const off = line.closestPointToPoint(this.hands[1], true, this.v).distanceTo(this.hands[1]);
    this.carryOther.see(-off, () => `his other hand ${(off * 100).toFixed(0)} cm off its handle, ${doing}`);
  }

  private readRag(keeper: Keeper, room: Node, doing: string): void {
    const pad = room.getObjectByName('keeper rag flat');
    const spread = !!pad && pad.scale.x > 0.5;
    if (!spread) return;
    this.padFrames++;
    if (keeper.rag.visible) this.bothShown++;
    const middle = pad!.getWorldPosition(new Vec3()), grip = this.hands[1];
    const across = Math.hypot(grip.x - middle.x, grip.z - middle.z), over = grip.y - middle.y;
    const off = Math.max(across / PAD_UNDER_HAND, over / PAD_HAND_OVER);
    this.padOff.see(
      off,
      () =>
        `his grip ${(across * 100).toFixed(1)} cm across and ${
          (over * 100).toFixed(1)
        } cm over the spread rag's middle, ${
          doing
        }`
    );
  }

  /** how long he's been at the cask (s) */
  private caskFor = 0;

  private readCask(keeper: Keeper, doing: string): void {
    this.caskFrames++;
    const hips = keeper.joints.hips.getWorldPosition(this.v).y, up = this.hands[0].y - hips;
    this.caskHand.see(up, () => `his free hand ${(up * 100).toFixed(0)} cm over his hips, ${doing}`);
  }

  private readAttend(step: string, room: Node): void {
    if (step !== 'attend') {
      this.attendFor = 0;
      return;
    }
    this.attendFor += 1 / RATE;
    if (this.attendFor < ATTEND_LAY) return;
    this.attendFrames++;
    const pad = room.getObjectByName('keeper rag flat');
    if (pad && pad.scale.x > 0.5) this.attendSpread++;
  }

  /** what's wrong with his rag as he waits at the bar (`lab keeperday --parts serve` reads it alone) */
  waitProblems(): string[] {
    if (!this.attendFrames) return ['his chores: he was never read waiting at the bar'];
    const seen = this.attendSpread / this.attendFrames;
    if (seen >= ATTEND_SEEN_LEAST) return [];
    return [
      `his chores: his rag wasn't seen spread as he waited at the bar (${(seen * 100).toFixed(0)}% of the frames)`,
    ];
  }

  /** what's wrong with his broom, swept and carried (`lab tavern --parts sweepoff` reads it alone) */
  sweepProblems(): string[] {
    const out: string[] = [];
    if (!this.sweepFrames) return ['his chores: his sweep was never read'];
    // (most of the stroke well apart, and never together: at the stroke's
    // ends his lower hand comes up the handle a little)
    if (this.apartMedian() < SWEEP_APART_LEAST)
      out.push(
        `his chores: he swept with his hands together: ${
          (this.apartMedian() * 100).toFixed(0)
        } cm apart along the handle at the median`
      );
    if (-this.apart.value < SWEEP_APART_MOST_CLOSE)
      out.push(`his chores: he swept with his hands together: ${this.apart.at}`);
    if (-this.flat.value < SWEEP_TILT_LEAST)
      out.push(`his chores: he swept with the broom upright: ${this.flat.at}`);
    if (-this.narrow.value < SWEEP_ACROSS_LEAST)
      out.push(`his chores: his broom wasn't across him sweeping: ${this.narrow.at}`);
    if (!this.carriedFrames) out.push('his chores: his broom was never read carried');
    if (this.carryTilt.value > CARRY_TILT_MOST)
      out.push(`his chores: his broom was carried tipped: ${this.carryTilt.at}`);
    if (-this.carryOther.value < CARRY_OTHER_OFF)
      out.push(`his chores: his broom was carried in both hands: ${this.carryOther.at}`);
    for (const [i, worst] of this.sweepGrip.entries()) {
      if (worst.value > BROOM_GRIP_OFF_MOST)
        out.push(`his broom: sweeping, his ${i ? 'right' : 'left'} fist wasn't round the handle: ${worst.at}`);
    }
    if (this.carryGrip.value > BROOM_GRIP_OFF_MOST)
      out.push(`his broom: carrying, his fist wasn't round the handle: ${this.carryGrip.at}`);
    if (this.sweptEarly)
      out.push(
        `his chores: his broom was carried in the sweep's hold before his first stroke (${this.sweptEarly} frames)`
      );
    return out;
  }

  problems(): string[] {
    return [...this.taskProblems(), ...this.waitProblems()];
  }

  /** what's wrong with his rag where it lies spread: read of any part of his day */
  padProblems(): string[] {
    const out: string[] = [];
    if (this.padOff.value > 1)
      out.push(`his chores: his rag lay spread with his hand not on it: ${this.padOff.at}`);
    if (this.bothShown)
      out.push(`his chores: his rag in his fist and spread on a top at once (${this.bothShown} frames)`);
    return out;
  }

  /** what's wrong with his broom, his rag and his hand at the cask: his tasks', with no hero at the bar to wait for */
  taskProblems(): string[] {
    const out = this.sweepProblems();
    if (!this.padFrames) out.push('his chores: his rag was never read spread');
    out.push(...this.padProblems());
    if (!this.caskFrames) out.push('his chores: the cask was never read wiped');
    if (this.caskHand.value > CASK_HAND_MOST)
      out.push(`his chores: his free hand was held up as he wiped the cask: ${this.caskHand.at}`);
    return out;
  }

  /** his hands' distance apart along the handle sweeping, at the median (m) */
  private apartMedian(): number {
    const sorted = [...this.aparts].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  }

  /** how far his fists' middles are off the broom's handle at most, sweeping and carrying */
  gripsSaid(): string {
    const off = (worst: Worst) => (worst.value === -Infinity ? '-' : `${(worst.value * 100).toFixed(1)} cm`);
    return `his broom: his fists off the broom's handle at most: sweeping ${off(this.sweepGrip[0])} (left), `
      + `${off(this.sweepGrip[1])} (right); carrying ${off(this.carryGrip)}`;
  }

  said(): string {
    const cm = (w: Worst) => (w.value === -Infinity ? '-' : `${(-w.value * 100).toFixed(0)} cm`);
    const seen = this.attendFrames ? `${((this.attendSpread / this.attendFrames) * 100).toFixed(0)}%` : '-';
    return (
      `${this.gripsSaid()}; his chores: sweeping (${this.sweepFrames} frames) his hands ${
        (this.apartMedian() * 100).toFixed(0)
      } cm apart along the handle at the median, at least ${
        cm(this.apart)
      }, its handle at least ` +
      `${this.flat.value === -Infinity ? '-' : (-this.flat.value).toFixed(0)}° from upright, across him at least ` +
      `${cm(this.narrow)}; ` +
      `carried (${this.carriedFrames} frames) at most ` +
      `${this.carryTilt.value === -Infinity ? '-' : this.carryTilt.value.toFixed(0)}° ` +
      `from upright, his other hand at least ${cm(this.carryOther)} off it, ${
        this.sweptEarly
      } frames in the sweep's hold ` +
      `before a stroke; his rag spread (${this.padFrames} frames) at most ` +
      `${this.padOff.value === -Infinity ? '-' : this.padOff.value.toFixed(2)} ` +
      `of its reach from his hand (${this.padOff.at}), ${this.bothShown} frames shown twice; the cask (` +
      `${this.caskFrames} frames) ` +
      `his free hand at most ${
        this.caskHand.value === -Infinity ? '-' : (this.caskHand.value * 100).toFixed(0)
      } cm over his hips; ` +
      `waiting at the bar his rag spread ${seen} of the frames`
    );
  }
}

/** How far `point` is from the handle's line through `top` along `down` (m). */
function offHandle(top: Vec3, down: Vec3, point: Vec3): number {
  const from = point.clone().sub(top);
  return from.addScaledVector(down, -from.dot(down)).length();
}

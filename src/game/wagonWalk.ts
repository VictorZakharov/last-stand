import { CatmullRom3, Vec3 } from '../engine/api';
import { GATE } from '../data/castlePlan';
import { atGate } from '../data/villageGrown';
import { SET_OUT, THANKS_END, WAGON_LINES } from '../data/wagonSpeech';
import { clamp, damp, smooth } from '../util';

interface Walker {
  pos: { x: number; z: number };
  facing: number;
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (u: number) => smooth(clamp(u, 0, 1));
const hello = WAGON_LINES.find(line => line.take === 'friend')!.at;
const answer = WAGON_LINES.find(line => line.take === 'ask')!.end;
const bye = WAGON_LINES.find(line => line.take === 'leave2')!.at;
const outward = Math.atan2(0.8, -0.6);

/** Height change at the 2.6 m focus distance. Lift the chin a touch,
 * dip once, then settle on Rowan. LookAt damps this over the neck and
 * head, so the lowest focus at 0.38 s puts the nod itself at 0.50 s. */
function nod(t: number) {
  if (t <= 0 || t >= 1.06) return 0;
  if (t < 0.125) return 0.19 * ease(t / 0.125);
  if (t < 0.38) return 0.19 - 1.28 * ease((t - 0.125) / 0.255);
  if (t < 0.78) return -1.09 + 1.15 * ease((t - 0.38) / 0.4);
  return 0.06 * (1 - ease((t - 0.78) / 0.28));
}

/** Follow the next metre of a curve, never a succession of points to stop at.
 * Advance by actual progress, so a collision cannot leave the hero behind a clock. */
class Bend {
  private readonly line: Vec3[];
  private index = 0;

  constructor(hero: Walker, points: number[][]) {
    const start = new Vec3(hero.pos.x, 0, hero.pos.z);
    const path = new CatmullRom3([start, ...points.map(([x, z]) => new Vec3(x, 0, z))], false, 'centripetal');
    this.line = path.getSpacedPoints(Math.max(2, Math.ceil(path.getLength() * 12)));
  }

  follow(hero: Walker, near = 9, far = 22) {
    const { x, z } = hero.pos, last = this.line.length - 1;
    const gap = (i: number) => Math.hypot(this.line[i].x - x, this.line[i].z - z);
    while (this.index < last && gap(this.index + 1) <= gap(this.index)) this.index++;
    const bearing = (steps: number) => {
      const target = this.line[Math.min(last, this.index + steps)];
      return Math.atan2(target.x - x, target.z - z);
    };
    return { heading: bearing(near), ahead: bearing(far), left: gap(last), metres: (last - this.index) / 12 };
  }
}

/** Seized heroes still use the class's own acceleration, gait, foot planting
 * and gaze. The script supplies a velocity, a body turn and a separate focus. */
export class WagonWalk {
  readonly step = new Vec3();
  readonly look = new Vec3();
  readonly side: number;
  private turn = 0;
  private speed = 0;
  private gaze: number;
  private bend?: Bend;
  private settled = false;

  constructor(private hero: Walker, centre = 0) {
    this.gaze = hero.facing;
    this.side = hero.pos.x < centre ? -1 : 1;
  }

  private steer(dt: number, direction: number, pace: number, focus: number, facing = direction) {
    const p = this.hero;
    // A glance precedes the shoulders. Bound the requested neck twist even
    // when the next speaker is directly behind him at the end of a stride.
    const watch = clamp(angle(focus - p.facing), -1.02, 1.02);
    const focusTurn = damp(this.gaze, p.facing + watch, 9, dt) - this.gaze;
    this.gaze += clamp(focusTurn, -3.4 * dt, 3.4 * dt);
    const error = angle(facing - p.facing);
    this.turn = damp(this.turn, clamp(error * 5.1, -2.52, 2.52), 12, dt);
    p.facing += this.turn * dt;
    this.look.set(p.pos.x + 2.6 * Math.sin(this.gaze), 1.57, p.pos.z + 2.6 * Math.cos(this.gaze));
    const wanted = pace * Math.max(0, Math.cos(direction - p.facing));
    this.speed += clamp(wanted - this.speed, -3.4 * dt, 2.65 * dt);
    this.step.set(Math.sin(direction) * this.speed, 0, Math.cos(direction) * this.speed);
  }

  approach(dt: number, across: number, inside: number, axleX: number, axleZ: number, time: number) {
    if (!this.bend) {
      const points: number[][] = [];
      // Enter from either curb. Clear the rear corner before drawing level
      // with the wheel, then take the gap between Odo and the shafts.
      if (across > 0.95 && inside < 9.6 && inside > 5) points.push(atGate(1.75, 9.9));
      if (across > -0.9 && inside > 5) points.push(atGate(-0.54, 10.28));
      if (inside > 9 || points.length) points.push(atGate(-1.47, 9.43));
      if (inside > 7 || points.length) points.push(atGate(-1.68, 7.78));
      if (inside > 5.9 || points.length) points.push(atGate(-1.54, 6.28));
      // Leave room to round the last stride back toward the speakers.
      // A straight walk to the mark left a half-turn on stationary soles.
      if (inside > 4.65 || points.length) {
        points.push(atGate(-1.97, 4.74), atGate(-1.99, 4.03), atGate(-1.78, 3.69),
          atGate(-1.48, 3.65), atGate(-1.28, 3.87));
      }
      if (!points.length && Math.hypot(across + 1.3, inside - 4.21) < 0.65) this.settled = true;
      points.push(atGate(-1.3, 4.21));
      this.bend = new Bend(this.hero, points);
    }
    const { heading, ahead, left, metres } = this.bend.follow(this.hero, 3, 8);
    if (metres < 0.3 && left < 0.13) this.settled = true;
    const p = this.hero.pos;
    const rowan = Math.atan2(axleX + 1.41 - p.x, axleZ - 1.76 - p.z);
    const odo = Math.atan2(axleX - 0.03 - p.x, axleZ - 2.93 - p.z);
    const attend = ease((time - hello + 0.32) / 0.57) * (1 - ease((time - bye + 0.32) / 0.58));
    const listen = odo + angle(rowan - odo) * attend;
    // Settle the feet once between the two speakers. Only a small share
    // of the change of attention reaches the hips.
    const stance = rowan + angle(odo - rowan) * 0.54;
    const turnIn = this.settled ? 1 : ease((0.67 - metres) / 0.47);
    const lead = heading + angle(ahead - heading) * 0.65;
    const facing = lead + angle(stance - lead) * turnIn;
    const pace = this.settled ? 0 : Math.min(0.72 + 1.03 * ease((metres - 1.5) / 1.6), left * 2.8);
    const settingOut = ease((time - SET_OUT + 0.72) / 0.72);
    // Turn past Rowan towards the road. Taking the shortest arc from Odo
    // would turn his head the opposite way to his shoulders.
    const focus = metres < 0.9 || this.settled ? listen + (outward - listen) * settingOut : ahead;
    this.steer(dt, heading, pace, focus, facing + angle(outward - facing) * settingOut * 0.58);
    if (this.settled) this.look.y += nod(time - answer);
    return this.settled || metres < 1.17;
  }

  depart(dt: number, axleX: number, axleZ: number, time: number) {
    const x = this.hero.pos.x - axleX, z = this.hero.pos.z - axleZ;
    const lead = x * 0.8 - z * 0.6, side = x * 0.6 + z * 0.8;
    const heading = outward + clamp((side + 1.69) * 0.64, -0.32, 0.32);
    const pace = clamp(1.225 + (1.46 - lead) * 0.51, 0.92, 1.48);
    const focus = heading - 0.54 * ease((time - 1.6) / 0.65) * (1 - ease((time - 3.4) / 0.8));
    this.steer(dt, heading, pace, focus);
  }

  bridge(dt: number, centre: number, axleZ: number, time: number) {
    const { x, z } = this.hero.pos;
    const cross = centre + 1.37 * this.side - x;
    const heading = Math.PI - clamp(cross * 0.55, -0.58, 0.58);
    const pace = clamp(1.19 + (z - axleZ + 1.46) * 0.52, 0.94, 1.64);
    const glance = ease((time - 0.55) / 0.76) * (1 - ease((time - 2.6) / 0.97));
    this.steer(dt, heading, pace, Math.PI + this.side * 0.82 * glance);
  }

  /** Pass the bridge watch on the donkey's right. Get ahead of its nose
   * before threading between the sheltered guards, then let it draw level
   * again as the lane opens into the ward. */
  passage(dt: number, axleZ: number) {
    const { z } = this.hero.pos;
    const { x, deep } = GATE, arch = GATE.z - deep;
    if (!this.bend) {
      const points: number[][] = [];
      if (z > arch + 12) points.push([x + 1.23, arch + 11.28]);
      points.push([x + 0.97, arch + 8.95], [x + 1.18, arch + 6.6], [x + 1.12, arch + 4.56],
        [x + 0.4, arch + 1.96], [x + 0.25, arch + 0.72], [x + 0.84, arch - 1.35],
        [x + 1.24, arch - 2.95], [x + 1.26, arch - 4.5]);
      this.bend = new Bend(this.hero, points);
    }
    const { heading, ahead } = this.bend.follow(this.hero);
    const lead = 3.72 - 2 * ease((arch + 0.4 - z) / 2.6);
    const pace = clamp(1.25 + (lead - (axleZ - z)) * 0.92, 0.79, 2.02);
    this.steer(dt, heading, pace, ahead);
  }

  thanks(dt: number, time: number) {
    const { x, z } = this.hero.pos;
    if (!this.bend) {
      const points: number[][] = [];
      const lane = 6.65 + this.side * 1.61;
      if (z > 20.5) points.push([lane, 20.14]);
      if (z > 18.8) points.push([lane, 18.4]);
      if (z > 17.15) points.push([lane - 0.22, 16.82]);
      points.push([lane - 1.14, Math.min(14.57, z - 3.3)]);
      this.bend = new Bend(this.hero, points);
    }
    const { heading, ahead, left, metres } = this.bend.follow(this.hero);
    const pace = clamp(metres / Math.max(0.5, THANKS_END + 0.8 - time), 0.74, 1.42);
    const listen = ease((time + 0.8) / 0.8) * (1 - ease((time - 3.36) / 1.26));
    const rowan = clamp(angle(Math.atan2(6.12 - x, 18.61 - z) - heading), -1, 1);
    this.steer(dt, heading, Math.min(pace, left * 2.3), ahead + rowan * listen, heading + rowan * 0.15 * listen);
  }
}

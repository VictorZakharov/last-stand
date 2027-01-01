import { CatmullRom3, Vec3 } from '../engine/api';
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

  follow(hero: Walker) {
    const { x, z } = hero.pos, last = this.line.length - 1;
    const gap = (i: number) => Math.hypot(this.line[i].x - x, this.line[i].z - z);
    while (this.index < last && gap(this.index + 1) <= gap(this.index)) this.index++;
    const bearing = (steps: number) => {
      const target = this.line[Math.min(last, this.index + steps)];
      return Math.atan2(target.x - x, target.z - z);
    };
    return { heading: bearing(9), ahead: bearing(22), left: gap(last), metres: (last - this.index) / 12 };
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
      if (inside > 4.65) points.push(atGate(-1.94, 4.68));
      points.push(atGate(-1.74, 3.81));
      this.bend = new Bend(this.hero, points);
    }
    const { heading, ahead, left } = this.bend.follow(this.hero);
    if (left < 0.31) this.settled = true;
    const p = this.hero.pos;
    const rowan = Math.atan2(axleX + 1.41 - p.x, axleZ - 1.76 - p.z);
    const odo = Math.atan2(axleX - 0.03 - p.x, axleZ - 2.93 - p.z);
    const attend = ease((time - hello + 0.32) / 0.57) * (1 - ease((time - bye + 0.32) / 0.58));
    const listen = odo + angle(rowan - odo) * attend;
    // Settle the feet once between the two speakers. Only a small share
    // of the change of attention reaches the hips.
    const stance = rowan + angle(odo - rowan) * (0.54 - 0.23 * attend);
    const turnIn = this.settled ? 1 : ease((0.55 - left) / 0.34);
    const facing = heading + angle(stance - heading) * turnIn;
    const pace = this.settled ? 0 : Math.min(1.75, left * 2.55);
    const settingOut = ease((time - SET_OUT + 0.72) / 0.72);
    // Turn past Rowan towards the road. Taking the shortest arc from Odo
    // would turn his head the opposite way to his shoulders.
    const focus = left < 1.05 || this.settled ? listen + (outward - listen) * settingOut : ahead;
    this.steer(dt, heading, pace, focus, facing + angle(outward - facing) * settingOut * 0.58);
    if (this.settled) this.look.y += nod(time - answer);
    return this.settled || left < 1.06;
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

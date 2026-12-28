// The two unloaders and the scales clerk sleep inside. They use the same
// door as the watch. Nobody is admitted until the last walker is clear.
import { HERO_RADIUS } from '../../data/balance';
import { KEEP_DOOR, type Stop, type WardSpot } from '../../data/castle';
import { COURT, FRONT, FRONT_FOOT, KEEP_FLOOR, STEP } from '../../data/castlePlan';
import { G } from '../../state';
import { clamp, damp } from '../../util';
import { onStorey } from '../ground';
import { wayTo } from '../walkPath';
import type { PorterMark } from './porter';
import { MILL_POSTS } from './porterMill';
import type { DoorWatch, Passage } from './sentry';
import { stairTurn } from './stairTurn';
import { FOOT_Z } from './wardQueue';

const foot: WardSpot = [0, FOOT_Z];
const landing: Stop = { at: KEEP_DOOR.stand, facing: 0, deed: 'stand', secs: Infinity };
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const crossing = (z: number) => z < FRONT_FOOT + 0.66 && z > FRONT.edge - 0.62;

function route(post: PorterMark): WardSpot[] {
  // Pass behind the writing table. The shortest line across the court
  // cuts straight through Isolde's stop between her desk and the fire.
  return onStorey(false, () => {
    const result: WardSpot[] = [[post.x, post.z]];
    const via: WardSpot[] = [[-12, -13.4], [-6.3, -12.8], foot];
    // Leave the querns by the paved lane. The shortcut past the cook
    // runs straight through the water carrier's trip to the trough.
    if (MILL_POSTS.includes(post)) via.unshift([post.x, -25.05], [-20.76, -25.05], [-20.76, -14.4]);
    for (const [x, z] of via) {
      const [u, v] = result[result.length - 1];
      const path = wayTo(u, v, x, z, HERO_RADIUS, 0);
      if (!path.found) return [];
      result.push(...path.points);
    }
    return [...result, landing.at];
  });
}

class Walker {
  readonly mark: PorterMark;
  private path?: WardSpot[];
  private leg = 0;
  private speed = 0;
  private passage?: Passage;
  private state: 'away' | 'in' | 'out' | 'here';

  constructor(private post: PorterMark, day: boolean) {
    this.mark = { ...post, absent: !day };
    this.state = day ? 'here' : 'away';
  }

  get here() { return this.state === 'here'; }
  get walking() { return this.state === 'in' || this.state === 'out'; }

  walk(dt: number, day: boolean, canStart: boolean, door: DoorWatch, others: Walker[]) {
    const at = this.mark;
    const hero = G.player.pos;
    if (!this.walking) {
      if (!canStart || day === this.here) return;
      const points = this.path ??= route(this.post);
      if (!points.length) return;
      if (day) {
        if (Math.hypot(hero.x, hero.z - landing.at[1]) < 1.08) return;
        const pass = door.admit(landing, true);
        if (!pass) return;
        this.passage = pass;
        this.state = 'in';
        this.leg = points.length - 1;
        at.absent = false;
        at.x = pass.target.at[0];
        at.z = pass.target.at[1];
        at.floor = KEEP_FLOOR;
        at.yaw = 0;
      } else {
        this.state = 'out';
        this.leg = 1;
      }
    }

    const leaving = this.state === 'out';
    if (this.passage?.finished) {
      this.passage = undefined;
      if (leaving) {
        door.stairs.clear(at);
        at.absent = true;
        this.state = 'away';
        return;
      }
      door.stairs.descend(at);
      this.leg--;
    }
    const path = this.path!;
    const target = this.passage?.target.at ?? path[this.leg];
    const dx = target[0] - at.x, dz = target[1] - at.z;
    const left = Math.hypot(dx, dz);
    const final = leaving ? this.leg === path.length - 1 : this.leg === 0;
    const byFoot = this.leg === path.length - 2;
    const queued = !this.passage && (byFoot || leaving && final) &&
      door.stairs.wait(at, byFoot, door.changing, dt);
    const facing = leaving ? Math.PI : this.post.yaw;
    const way = left > 0.0001 ? Math.atan2(dx, dz) : final ? facing : at.yaw;
    const direction = byFoot && !this.passage
      ? stairTurn(way, left, target, path[this.leg + (leaving ? 1 : -1)]) : way;
    const angle = turn(direction - at.yaw);
    at.yaw += clamp(damp(0, angle, 7, dt), -2.8 * dt, 2.8 * dt);
    if (left < 0.0001) {
      if (this.passage) this.passage.arrived = true;
      else if (!final) {
        if (byFoot && !leaving) door.stairs.clear(at);
        this.leg += leaving ? 1 : -1;
      }
      else if (Math.abs(angle) < 0.01) {
        if (leaving) {
          if (!queued) this.passage = door.admit({ ...landing, facing }, false);
        }
        else {
          this.state = 'here';
          Object.assign(at, this.post);
        }
      }
      if (final || this.passage) this.speed = 0;
      return;
    }
    const near = (p: { x: number; z: number }, clearance: number) =>
      Math.hypot(p.x - at.x, p.z - at.z) < clearance &&
      (p.x - at.x) * dx + (p.z - at.z) * dz > 0.1 * left;
    const blocked = queued || near(hero, 1.03) || others.some(w => w !== this && !w.mark.absent && near(w.mark, 0.88));
    const onFlight = Math.abs(at.x) < 0.1 && crossing(at.z);
    const approach = this.passage && !leaving ? 0.8 : final || this.passage ? 0.13 : 0.41;
    const turning = Math.abs(angle) >= 0.62;
    const rounding = this.speed > 0.28 && Math.hypot(at.x, at.z - FOOT_Z) < 0.8;
    const wanted = !blocked && (!turning || rounding) ?
      Math.min(turning ? 0.43 : onFlight ? 0.8 : 0.95, approach + 2.4 * left) : 0;
    this.speed = damp(this.speed, wanted, 7, dt);
    const step = blocked ? 0 : Math.min(left, dt * this.speed);
    at.x += dx * step / left;
    at.z += dz * step / left;
    if (byFoot && !this.passage && step === left) {
      if (!leaving) door.stairs.clear(at);
      this.leg += leaving ? 1 : -1;
    }
    this.passage?.advance(left - step);
    at.stairs = Math.abs(at.x) < 0.1 && crossing(at.z);
    at.floor = Math.abs(at.x) < 0.1 ? clamp(KEEP_FLOOR - STEP.rise *
      ((at.z - FRONT.edge) / FRONT.going + 0.5), COURT, KEEP_FLOOR) : COURT;
  }
}

/** Leave time to walk out before the first cart. A held delivery can cross
 * midnight, so the actual last handover decides when everyone can leave. */
export class YardShift {
  private walkers?: Walker[];
  private elapsed = 0;
  private day = false;
  private settled = false;
  private marks: PorterMark[] = [];

  constructor(private watch: DoorWatch, private posts: PorterMark[]) {}

  get ready() { return !this.walkers || (this.day && this.settled); }
  get moving() { return !this.settled; }

  /** A sleeping crew can spend the whole morning off screen. Rejoin them
   * at their posts on entry, without interrupting anyone using the door. */
  rejoin() {
    if (this.settled && !this.day) this.walkers = undefined;
  }

  update(dt: number, hour: number, closed: number) {
    const day = closed < 0 || (hour >= 5 + 56 / 60 && hour < 6);
    if (!this.walkers) {
      this.day = day;
      this.walkers = this.posts.map(post => new Walker(post, day));
      this.marks = this.walkers.map(w => w.mark);
      this.settled = true;
    }
    if (day !== this.day) {
      this.day = day;
      this.elapsed = 0;
      this.settled = false;
    }
    if (!this.settled && dt > 0) {
      this.elapsed += dt;
      // The inside porter needs to pass the outside one's empty post on
      // the way back. Admit the crew in the reverse of the closing order.
      let clear = true;
      for (let i = 0; i < this.walkers.length; i++) {
        const walker = this.walkers[day ? this.walkers.length - 1 - i : i];
        walker.walk(dt, day, clear && this.elapsed >= 1 + i * 15, this.watch, this.walkers);
        // A shift change can occupy the doorway past all three start
        // times. Keep the queue in order even when the watch runs late.
        clear &&= walker.walking || walker.here === day;
      }
      this.settled = this.walkers.every(w => !w.walking && w.here === day);
    }
    return this.ready ? undefined : this.marks;
  }
}

import type { Stop, WardSpot } from '../../data/castle';
import { WardQueue } from './wardQueue.ts';

/** A quiet watch. Check one side, hold it briefly, then come back more slowly.
 * Stagger both the start and the interval so neighbours don't scan in unison. */
export function watchTurn(seconds: number, offset: number): number {
  const period = 31 + offset % 7;
  const time = (seconds + offset) % period;
  const right = time >= period * 0.56;
  const elapsed = right ? time - period * 0.56 : time;
  if (elapsed >= 2.6) return 0;
  const u = Math.min(1, elapsed / 0.55, (2.6 - elapsed) / 0.95);
  return (right ? -0.25 : 0.31) * u * u * (3 - 2 * u);
}

/** A single walker owns the threshold until the door shuts behind them. */
export class Passage {
  arrived = true;
  finished = false;
  pastSwing = false;
  target: Stop;
  constructor(target: Stop) { this.target = target; }

  go(target: Stop): void {
    this.target = target;
    this.arrived = false;
    this.pastSwing = false;
  }

  /** Both archways leave just over two metres to the far stop. The
   * last 62 cm take the walker away from the swept arcs, even at rest. */
  advance(left: number): void {
    this.pastSwing = left <= 0.62;
    if (left < 0.0001) this.arrived = true;
  }
}

/** The walker reports arrival after the last corner and the turn into place. */
export class Sentry extends Passage {
  route?: readonly WardSpot[];
  awake = true;
  nod = 0;
  partner?: Stop;

  override go(target: Stop, via?: readonly WardSpot[]): void {
    this.route = via;
    this.partner = undefined;
    super.go(target);
  }
}

/** Stay abreast of the landing post until clear of the projecting stone pier. */
function aroundPier(post: Stop): WardSpot[] {
  const [x, z] = post.at;
  return [[Math.sign(x) * 0.95, z]];
}

/** The inner gate relieves one keep post at a time. At night
 * the new watch takes over the occupied side before the old watch stands down.
 * Only the pause is timed. A visitor can delay either man's walk indefinitely. */
export class DoorWatch {
  private phase: 'posted' | 'approach' | 'acknowledge' | 'pass' | 'settle' | 'leave' | 'join' | 'gate' = 'posted';
  private elapsed = 0;
  private first = true;
  private stairsClear = true;
  private incoming!: Sentry;
  private outgoing!: Sentry;
  private post!: Stop;
  private night = false;
  private readonly door: Stop;
  private readonly inside: Stop;
  private crossing?: { walker: Passage; onward?: Stop; stage: 'opening' | 'walking' | 'closing' };
  open = 0;
  readonly stairs = new WardQueue();
  get changing() { return this.phase !== 'posted'; }

  private readonly gatePost: Stop;
  private relieveEast = true;

  private blue: Sentry;
  private red: Sentry;
  private gate: Sentry;
  private readonly route: readonly WardSpot[];

  constructor(blue: Sentry, red: Sentry, wall: number, gate: Sentry, route: readonly WardSpot[]) {
    this.blue = blue;
    this.red = red;
    this.gate = gate;
    this.route = route;
    this.gatePost = gate.target;
    this.door = { at: [0, wall + 0.94], facing: Math.PI, deed: 'stand', secs: Infinity };
    this.inside = { ...this.door, at: [0, wall - 1.65] };
  }

  /** Nobody steps between the two guards during a handoff. Start a morning departure
   * out of sight inside the arch, and finish at the start of the ordinary walking route. */
  admit(landing: Stop, morning: boolean): Passage | undefined {
    if (this.changing || this.crossing || (morning && (!this.stairsClear || !this.stairs.freeToLeave))) return;
    const walker = new Passage(morning ? { ...this.inside, facing: 0 } : landing);
    this.crossing = { walker, onward: morning ? landing : undefined, stage: 'opening' };
    return walker;
  }

  /** Keep the entire body and spear behind the swing until both leaves are open.
   * The walker reports the end of the crossing even when a visitor held him up. */
  private through(dt: number): void {
    const crossing = this.crossing!;
    const { walker, onward } = crossing;
    if (crossing.stage === 'opening') {
      this.open = Math.min(1, this.open + dt / 0.9);
      if (this.open < 1) return;
      walker.go(onward ? (walker instanceof Sentry ? { ...this.door, facing: 0 } : onward) : this.inside);
      crossing.stage = 'walking';
    } else {
      if (crossing.stage === 'walking') {
        if (!walker.arrived && (onward || !walker.pastSwing)) return;
        crossing.stage = 'closing';
        // The door keeps its reservation while it shuts, but somebody
        // already out on the landing can walk on with the same stride.
        if (onward) {
          if (walker instanceof Sentry) {
            const route = this.phase === 'gate' ? [...this.route].reverse() : this.phase === 'join' ? aroundPier(onward) : undefined;
            walker.go(onward, route);
          } else walker.finished = true;
        }
      }
      this.open = Math.max(0, this.open - dt / 1.05);
      if (this.open > 0 || !onward && !walker.arrived) return;
      if (!onward) {
        if (walker instanceof Sentry) walker.awake = false;
        else walker.finished = true;
      }
      this.crossing = undefined;
    }
  }

  private approach(target: Stop): void {
    this.incoming.go({ ...this.inside, facing: 0 });
    this.crossing = { walker: this.incoming, onward: target, stage: 'opening' };
  }

  /** A night handoff comes close to the lip but stays on level stone. */
  usesStairs(who: Sentry): boolean {
    if (this.phase === 'gate') return who === this.gate;
    return !this.night && ((this.phase === 'approach' && who === this.incoming)
      || (this.phase === 'pass' && who === this.outgoing));
  }

  /** The landing is a waypoint for the new sentry, not his destination. */
  leavingArch(who: Sentry): boolean {
    const move = this.crossing;
    return move?.stage === 'walking' && move.walker === who && !!move.onward;
  }

  update(dt: number, blueOn: boolean, redOn: boolean, doorClear: boolean, stairsClear = true): void {
    // A resumed visit can skip straight from midnight to dawn while the
    // patrol is outside. Let him climb and enter before anyone walks out
    // onto his landing, including the receiving crew and the relief.
    this.stairsClear = stairsClear;
    const { blue, red, door } = this;
    if (this.crossing) {
      this.through(dt);
      return;
    }
    if (this.first) {
      this.first = false;
      blue.awake = blueOn;
      red.awake = redOn;
      this.gate.awake = blueOn;
      if (!blueOn) this.gate.target = this.inside;
      if (!blueOn) blue.target = this.inside;
      if (!redOn) red.target = this.inside;
      this.elapsed = 105; // first exchange after 45 s of a daytime visit
    }
    this.elapsed += dt;
    if (this.phase === 'gate') {
      if (!this.gate.arrived) return;
      if (this.gate.target === door) {
        this.crossing = { walker: this.gate, stage: 'opening' };
        return;
      }
      this.phase = 'posted';
    }
    if (this.phase === 'posted') {
      if (this.stairs.busy) return;
      const off = !blueOn ? blue : !redOn ? red : null;
      const asleep = !blue.awake ? blue : !red.awake ? red : null;
      // Change the landing first. At two the ward patrol is still climbing
      // this same flight. Let him enter before the gate guard comes down.
      if (off === asleep && this.gate.awake !== blueOn) {
        if (blueOn && (!doorClear || !stairsClear)) return;
        this.phase = 'gate';
        if (blueOn) {
          this.gate.awake = true;
          this.gate.go({ ...this.inside, facing: 0 });
          this.crossing = { walker: this.gate, onward: this.gatePost, stage: 'opening' };
        } else this.gate.go(door, this.route);
        return;
      }
      if (off === asleep && (off !== null || this.elapsed < 150)) return;
      // The returning patrol owns the landing even before it is close
      // enough to join WardQueue. Leave the current watch in place.
      if (asleep && (!doorClear || !stairsClear)) return;
      if (off && !asleep) {
        this.outgoing = off;
        off.go(door, aroundPier(off.target));
        this.phase = 'leave';
        return;
      }
      const east = blue.target.at[0] > red.target.at[0] ? blue : red;
      const west = east === red ? blue : red;
      this.incoming = asleep ?? this.gate;
      this.outgoing = off ?? (this.relieveEast ? east : west);
      if (asleep && !off) this.outgoing = asleep === blue ? red : blue;
      this.incoming.awake = true;
      const [x, z] = this.outgoing.target.at;
      if (!off && asleep) {
        this.approach({ ...this.outgoing.target, at: [-x, z] });
        this.phase = 'join';
        return;
      }
      this.night = !!off;
      this.post = this.outgoing.target;
      // Stand near the stair lip, clear of the other man's spear as he passes the pier.
      const meet: Stop = { ...this.post, at: [Math.sign(x) * (asleep ? 0.28 : 1.04), z + (asleep ? 0.64 : 0.18)], facing: Math.sign(x) * 1.83 };
      if (asleep) this.approach(meet);
      else this.incoming.go(meet, this.route);
      this.phase = 'approach';
      return;
    }
    const { incoming, outgoing } = this;
    if (outgoing.target === door && outgoing.arrived) {
      this.crossing = { walker: outgoing, stage: 'opening' };
      return;
    }
    if (this.phase === 'approach') {
      if (!incoming.arrived) return;
      outgoing.go({ ...outgoing.target, facing: -Math.sign(outgoing.target.at[0]) * 1.31 });
      incoming.partner = outgoing.target;
      outgoing.partner = incoming.target;
      this.phase = 'acknowledge';
      this.elapsed = 0;
    } else if (this.phase === 'acknowledge') {
      if (!outgoing.arrived) { this.elapsed = 0; return; }
      const dip = (t: number) => t > 0 && t < 0.58 ? 0.14 * Math.sin(t * Math.PI / 0.58) ** 2 : 0;
      incoming.nod = dip(this.elapsed);
      outgoing.nod = dip(this.elapsed - 0.52);
      if (this.elapsed < 1.4) return;
      const [x] = this.post.at;
      if (this.night) outgoing.go(door, aroundPier(this.post));
      // Stay on one line down the flight. The last approach waypoint is on
      // level paving where the outgoing guard can turn towards the gate.
      else outgoing.go({ ...door, at: [Math.sign(x) * 2.2, this.route.at(-1)![1]], facing: 0 });
      incoming.go({ ...incoming.target, facing: 0 });
      this.phase = 'pass';
    } else if (this.phase === 'pass') {
      if (!outgoing.arrived) return;
      incoming.go(this.post);
      if (!this.night) {
        const back = [...this.route].reverse();
        // Both guards descend on the outside. Only the one on the far
        // side needs to cross the centre of the paving to reach the gate.
        const x = outgoing.target.at[0];
        if (back.length > 1 && (back[0][0] - x) * (back[1][0] - x) < 0) back.shift();
        outgoing.go(this.gatePost, back);
      }
      this.phase = 'settle';
    } else {
      if (this.phase !== 'leave' && !incoming.arrived) return;
      if (!outgoing.arrived) return;
      if (this.phase === 'settle' && !this.night) {
        if (this.outgoing === this.blue) this.blue = incoming;
        else this.red = incoming;
        this.gate = outgoing;
        this.relieveEast = !this.relieveEast;
      }
      this.phase = 'posted';
      this.elapsed = 0;
    }
  }
}

/** Hold the visitor at the limit of a comfortable turn while he crosses
 * the front of the post. Only follow people on the same landing. */
export function visitorAngle(dx: number, dz: number, dy: number, facing: number) {
  const d = Math.hypot(dx, dz);
  if (d <= 0.35 || d > 5 || Math.abs(dy) >= 0.65) return null;
  const relative = Math.atan2(dx, dz) - facing;
  const side = Math.atan2(Math.sin(relative), Math.cos(relative));
  if (Math.abs(side) >= Math.PI / 2) return null;
  const limit = 50 * Math.PI / 180;
  return facing + Math.max(-limit, Math.min(limit, side));
}

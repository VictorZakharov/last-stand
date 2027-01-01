// What is wrong with a strike as it's drawn, step by step: a weapon that jumps across the view, a wrist bent too far, a
// trunk that jerks. Read off numbers alone, so it runs with no page (test/strikeFaults.test.ts).

/** a change of a weapon's speed across the view in one step that reads as a jump (1 is half the view) */
const JUMP = 0.22;
/** how far a wrist may bend off its forearm (degrees) */
const BENDS = 45;
/** how far past its range a forearm may turn (degrees) */
const TWISTS = 5;
/** a change of his trunk's turn in one step, as others see him (degrees) */
const JERK = 5;
/** from here to here in the beat a blow is struck and stopped: as sudden as that is meant to be */
const BLOW = [0.7, 1.15];
/** how far past the view's edges a jump is still seen */
const SEEN = 1.1;

/** A place in the view: across and up, 1 its edge. */
export type Point2 = [number, number];
/** A point in the room (m). */
export type Point3 = [number, number, number];

/** Whether a blow is being struck at `beat` (1 it lands). */
const struck = (beat: number): boolean => beat > BLOW[0] && beat < BLOW[1];
const inView = ([across, up]: Point2): boolean => Math.abs(across) < SEEN && Math.abs(up) < SEEN;
const said = (at: Point2): string => at.map((value) => value.toFixed(2)).join(',');

/** One weapon's way across the view. */
export class WeaponWay {
  private at?: Point2;
  private speed?: Point2;

  /** The weapon's head drawn at `at`, `beat` into its strike: what is wrong with how it came there. */
  step(at: Point2, beat: number): string | undefined {
    const { at: was, speed: before } = this;
    const speed: Point2 | undefined = was && [at[0] - was[0], at[1] - was[1]];
    this.at = at;
    this.speed = speed;
    if (!was || !speed || !before || struck(beat)) return undefined;
    const jump = Math.hypot(speed[0] - before[0], speed[1] - before[1]);
    if (jump <= JUMP || !(inView(at) || inView(was))) return undefined;
    return `weapon jumps ${jump.toFixed(2)} (${said(was)} to ${said(at)})`;
  }
}

/** The head in world space at 60 Hz. Keep both samples across cut boundaries to catch a snap at the join.
 * A change of 14 cm in one step's travel is already over 8 m/s gained or lost in a frame. */
export class HeadFlow {
  private at?: Point3;
  private travel?: Point3;

  /** Check the change in direction as well as speed. The blow itself may stop the weapon. */
  step(at: Point3, beat: number): string | undefined {
    const { at: was, travel: before } = this;
    this.at = at;
    if (!was) return;
    const travel: Point3 = [at[0] - was[0], at[1] - was[1], at[2] - was[2]];
    this.travel = travel;
    if (!before || struck(beat)) return;
    const change = Math.hypot(travel[0] - before[0], travel[1] - before[1], travel[2] - before[2]);
    if (change > 0.14) return `weapon head jumps ${Math.round(change * 100)} cm off its path`;
  }
}

/** his trunk is turning from this much a step on (degrees), and as good as still under this */
const TURNS = 1.5;
const STILL = 0.3;
/** for so many steps he may be still as one cut goes into the next */
const RESTS = 1;

/** His trunk from one cut of a chain to the next: it goes on turning. (A crossfade held the last cut's end pose for
 * three
 *  steps as each cut began: he froze between his blows.) */
export class TrunkFlow {
  private before = 0;
  private still = 0;
  private since = 9;
  private beat = 2;

  /** His trunk turned by `by` degrees in this step, `beat` into a cut: what is wrong with it. */
  step(by: number, beat: number): string | undefined {
    const joined = beat < this.beat && this.beat > 1.5 && beat < 0.3;
    if (joined) [this.since, this.still] = [0, 0];
    else this.since++;
    this.beat = beat;
    if (this.since > 5) {
      this.before = by;
      return undefined;
    }
    if (by < STILL) this.still++;
    if (this.before < TURNS || this.still !== RESTS + 1 || by >= STILL) return undefined;
    return `he freezes as the cut ends (turning ${this.before.toFixed(1)} degrees a step before it)`;
  }
}

/** His trunk's turning. */
export class TrunkTurn {
  private last?: number;

  /** His trunk turned by `by` degrees in this step, `beat` into a strike: what is wrong with it. */
  step(by: number, beat: number): string | undefined {
    const jerk = this.last === undefined ? 0 : Math.abs(by - this.last);
    this.last = by;
    return jerk > JERK && !struck(beat) ? `his trunk jerks ${jerk.toFixed(1)} degrees` : undefined;
  }
}

/** A forearm's turn past its range through each blow, said once a blow: its most, and where. */
export class ForearmTurn {
  private most?: { at: number; past: number; beat: number };

  /** Turned `turn` degrees at `at` s, `beat` into a blow. */
  step(at: number, turn: number, [least, most]: readonly [number, number], beat: number): void {
    const past = Math.max(least - turn, turn - most);
    if (past > TWISTS && past > (this.most?.past ?? 0)) this.most = { at, past, beat };
  }

  /** What the blow just over had, and a new one begun. */
  take(): { at: number; said: string } | undefined {
    const { most } = this;
    this.most = undefined;
    if (!most) return undefined;
    return { at: most.at,
      said: `forearm turned ${most.past.toFixed(0)} degrees past its range at beat ${most.beat.toFixed(2)}` };
  }
}

/** What is wrong with a wrist bent by `flexion` and `radial` (degrees), `beat` into a strike. (A blow landed follows
 *  through as far as his joints go: `lab range` holds those.) */
export function wristFault(flexion: number, radial: number, beat: number): string | undefined {
  const bent = Math.hypot(flexion, radial);
  return beat <= 1 && bent > BENDS ? `wrist bent ${bent.toFixed(0)} degrees` : undefined;
}

/** how far a head held ready may be turned from the way it's to strike (degrees) */
const FACES = 35;

/** How far a two-hander's head is rolled about its haft from facing the foe (degrees; either face will do), from the
 * way
 *  its haft runs, the way its face looks and the way to the foe. Leaning the haft back isn't a turn. */
export function turnedFrom(haft: Point3, face: Point3, foe: Point3): number {
  const along = dot(haft, foe);
  const square: Point3 = [foe[0] - haft[0] * along, foe[1] - haft[1] * along, foe[2] - haft[2] * along];
  const size = Math.hypot(...square) * Math.hypot(...face);
  return size < 1e-6 ? 0 : Math.acos(Math.min(1, Math.abs(dot(square, face)) / size)) * 180 / Math.PI;
}

/** What's wrong with a head held ready for `strike`, `turned` this far from the foe. */
export function facingFault(strike: string, turned: number): string | undefined {
  return turned > FACES ? `${strike} held with its head turned ${turned.toFixed(0)} degrees from the foe` : undefined;
}

const dot = (a: Point3, b: Point3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The village tour's camera as it is drawn: one sample a frame on the fixed clock (its place, where it looks, its lens, whether
// the screen is black), and what they say of the motion: how fast the view turns, how fast that changes, how fast that
// changes in turn (jerk), how fast the camera travels and its lens changes. A hard cut is allowed only under black, so a
// pair of frames either of which is black is left out; a jump anywhere else shows as a spike. Pure: no game state.

/** One frame of the camera. */
export interface FlightSample {
  /** the tour's time (s), negative before it begins and past its end after it */
  t: number;
  pos: [number, number, number];
  /** the unit vector the camera looks along */
  dir: [number, number, number];
  /** the vertical lens (degrees) */
  fov: number;
  /** the screen is fully black here (a cut may jump) */
  black: boolean;
  /** which stop's time this is */
  stop: string;
}

/** The worst of each reading over a stretch of frames, and where. */
export interface FlightReading {
  /** turn of the view (degrees a second) */
  turn: number;
  /** its change (degrees a second squared) */
  accel: number;
  /** the change of that (degrees a second cubed) */
  jerk: number;
  /** the camera's speed (metres a second) */
  speed: number;
  /** the lens's change (degrees a second) */
  lens: number;
  /** the time of the worst turn and of the worst jerk */
  turnAt: number;
  jerkAt: number;
}

const DEG = 180 / Math.PI;

/** The angle between two unit vectors (degrees). */
function between(a: readonly number[], b: readonly number[]): number {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.min(1, Math.max(-1, dot))) * DEG;
}

/** The readings over `samples` (taken every `dt` s), kept for each stop and for the whole flight (`all`). */
export function readFlight(samples: readonly FlightSample[], dt: number): Map<string, FlightReading> {
  const readings = new Map<string, FlightReading>();
  const reading = (stop: string): FlightReading => {
    let found = readings.get(stop);
    if (!found) {
      found = { turn: 0, accel: 0, jerk: 0, speed: 0, lens: 0, turnAt: 0, jerkAt: 0 };
      readings.set(stop, found);
    }
    return found;
  };
  const turns: (number | null)[] = [];
  for (let i = 0; i + 1 < samples.length; i++) {
    const a = samples[i], b = samples[i + 1];
    if (a.black || b.black) { turns.push(null); continue; }
    const turn = between(a.dir, b.dir) / dt;
    turns.push(turn);
    const speed = Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]) / dt;
    const lens = Math.abs(b.fov - a.fov) / dt;
    for (const key of [b.stop, 'all']) {
      const r = reading(key);
      if (turn > r.turn) { r.turn = turn; r.turnAt = b.t; }
      r.speed = Math.max(r.speed, speed);
      r.lens = Math.max(r.lens, lens);
    }
  }
  const accels: (number | null)[] = [];
  for (let i = 0; i + 1 < turns.length; i++) {
    const a = turns[i], b = turns[i + 1];
    if (a === null || b === null) { accels.push(null); continue; }
    const accel = Math.abs(b - a) / dt;
    accels.push(accel);
    for (const key of [samples[i + 2].stop, 'all']) reading(key).accel = Math.max(reading(key).accel, accel);
  }
  for (let i = 0; i + 1 < accels.length; i++) {
    const a = accels[i], b = accels[i + 1];
    if (a === null || b === null) continue;
    const jerk = Math.abs(b - a) / dt;
    for (const key of [samples[i + 3].stop, 'all']) {
      const r = reading(key);
      if (jerk > r.jerk) { r.jerk = jerk; r.jerkAt = samples[i + 3].t; }
    }
  }
  return readings;
}

/** The limits a smooth flight keeps (degrees, metres and seconds). */
export const FLIGHT_LIMITS = { turn: 45, accel: 120, jerk: 1500, speed: 6, lens: 20, glideSpeed: 12 };

/** What a reading says is too abrupt, in words. */
export function flightProblems(readings: ReadonlyMap<string, FlightReading>): string[] {
  const problems: string[] = [];
  for (const [stop, r] of readings) {
    if (stop === 'all') continue;
    if (r.turn > FLIGHT_LIMITS.turn) problems.push(`${stop}: the view turns ${r.turn.toFixed(0)} deg/s at ${r.turnAt.toFixed(2)} s (most ${FLIGHT_LIMITS.turn})`);
    if (r.accel > FLIGHT_LIMITS.accel) problems.push(`${stop}: the turn changes ${r.accel.toFixed(0)} deg/s^2 (most ${FLIGHT_LIMITS.accel})`);
    if (r.jerk > FLIGHT_LIMITS.jerk) problems.push(`${stop}: jerk ${r.jerk.toFixed(0)} deg/s^3 at ${r.jerkAt.toFixed(2)} s (most ${FLIGHT_LIMITS.jerk})`);
    // (a glide crosses the distance between the game's view and the tour's, so it is allowed more)
    const fastest = stop.startsWith('glide') ? FLIGHT_LIMITS.glideSpeed : FLIGHT_LIMITS.speed;
    if (r.speed > fastest) problems.push(`${stop}: the camera moves ${r.speed.toFixed(1)} m/s (most ${fastest})`);
    if (r.lens > FLIGHT_LIMITS.lens) problems.push(`${stop}: the lens changes ${r.lens.toFixed(0)} deg/s (most ${FLIGHT_LIMITS.lens})`);
  }
  return problems;
}

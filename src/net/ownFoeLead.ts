// A possessed foe shown on its own player's game ahead of the simulator's reports (net/versus.ts): there it is a copy
// the reports move (`sync.ts`'s `playWorld`), and his keys reached it only after their way to the simulator and its
// reports' way back and their play-out's wait, a round trip and more late. Now it walks as he steers from the frame
// he steers it, and is eased onto where the reports have it plus the walk they haven't shown yet (his steering over
// the lag measured, `OWN_LEAD.lag`, or as long as he has steered, if shorter: led a whole lag ahead from his first
// frame, it rushed there at twice its pace): steady, it stands where the simulator will have it; let go, the reports
// catch it up where it stopped. What it does (a swing, a blink, its life) is still the simulator's alone, as each game judges
// its own hero: only where it stands and faces is led. `lab coop --scenarios versus` holds it.
import { G } from '../state';
import { resolveWorld } from '../world/collision';
import type { Enemy } from '../entities/enemy';
import type { Pose } from './timeline';

/** how fast the led copy is eased onto the reports' place ahead (s) */
const EASE = 0.25;
/** Catch up at most a tenth faster than the foe walks. At a stop the last steering is still in flight. */
const CATCH_UP = 1.1;
/** the lag before any is measured (s), and the most taken as one (a stall's isn't the link's) */
const LAG = { first: 0.3, most: 1.5 };
/** how much of a new measure of the lag is taken */
const LAG_TAKEN = 0.3;
/** the least steering that walks it, and the share of its pace at which the reports are taken to have it walking */
const STEERS = 0.05;
const WALKING = 0.5;
/** how long the player's controls last unheard before the copy is left to its reports (s) */
const HEARD = 0.25;
/** how far off its aim a foe must aim for it to turn to it (m², as the simulator's `drive` has it) */
const AIM_NEAR2 = 0.04;

/** This game's own foe's controls as its player steers it, and the lead's state. `on`: a harness turns it off. */
export const OWN_LEAD = {
  on: true,
  /** the foe this game's player plays (-1 none), his steering (unit, the world's x and z) and aim, when last heard */
  id: -1, mx: 0, mz: 0, ax: 0, az: 0, heard: -Infinity,
  /** the lag between his steering and the reports showing it (s) */
  lag: LAG.first as number,
};

/** where the led copy stands, when steering began unshown by the reports (the lag's measure, -1 none), and how
 *  long he has steered, up to the lag (s) */
const led = { id: -1, x: 0, z: 0, steering: false, since: -1, held: 0 };

/** This game's player steers foe `id` so (net/versus.ts's `sendControls`, every frame he plays it). */
export function steerOwn(id: number, mx: number, mz: number, ax: number, az: number): void {
  Object.assign(OWN_LEAD, { id, mx, mz, ax, az, heard: G.time });
}

/** No foe of this game's player's to lead (let go, or the run's end). */
export function leadNone(): void {
  OWN_LEAD.id = -1;
  led.id = -1;
}

/** Whether copy `e` is this game's player's own foe, led here. */
export const ledHere = (e: Enemy): boolean =>
  OWN_LEAD.on && e.id === OWN_LEAD.id && G.time - OWN_LEAD.heard < HEARD;

/** The lag measured: steering begun with the reports showing it still, and the time till they show it walking. */
function measureLag(e: Enemy, shown: Pose, steers: boolean): void {
  const walking = Math.hypot(shown.vx, shown.vz) > e.speed * WALKING;
  if (steers && !led.steering && !walking) led.since = G.time;
  led.steering = steers;
  if (!steers) led.since = -1;
  if (led.since < 0 || !walking) return;
  const lag = Math.min(LAG.most, G.time - led.since);
  OWN_LEAD.lag += (lag - OWN_LEAD.lag) * LAG_TAKEN;
  led.since = -1;
}

/**
 * Copy `e`, this game's player's own foe, `dt` s after the last frame: `shown` (its place as the reports play it out,
 * written there by `sync.ts`) moved to where it's led.
 */
export function leadOwn(e: Enemy, shown: Pose, dt: number): void {
  if (led.id !== e.id) Object.assign(led, { id: e.id, x: shown.x, z: shown.z, steering: false, since: -1, held: 0 });
  const steer = Math.hypot(OWN_LEAD.mx, OWN_LEAD.mz);
  const steers = steer > STEERS;
  measureLag(e, shown, steers);
  // (his steering as the simulator's `drive` takes it: at most the foe's pace)
  const pace = steers ? (Math.min(1, steer) / steer) * e.speed : 0;
  const vx = OWN_LEAD.mx * pace;
  const vz = OWN_LEAD.mz * pace;
  led.held = steers ? Math.min(OWN_LEAD.lag, led.held + dt) : 0;
  const keep = Math.exp(-dt / EASE);
  const [aheadX, aheadZ] = [shown.x + vx * led.held, shown.z + vz * led.held];
  const dx = vx * dt * keep + (aheadX - led.x) * (1 - keep);
  const dz = vz * dt * keep + (aheadZ - led.z) * (1 - keep);
  const distance = Math.hypot(dx, dz);
  const limit = e.speed * CATCH_UP * dt;
  // Leave a foe's own actions (a rush or blink) and immobile foes to the reports.
  const share = !e.action && limit > 0 && distance > limit ? limit / distance : 1;
  led.x += dx * share;
  led.z += dz * share;
  resolveWorld(led, e.radius);
  shown.x = led.x;
  shown.z = led.z;
  if (steers) {
    shown.vx = vx;
    shown.vz = vz;
  }
  // (turned to his aim at once, as the simulator will turn it, unless an action of its own holds it)
  const ax = OWN_LEAD.ax - led.x;
  const az = OWN_LEAD.az - led.z;
  if (!e.action && ax * ax + az * az > AIM_NEAR2) shown.f = Math.atan2(ax, az);
}

// Shots in village coordinates. The voice clock drives both the captions and the camera.
import voice from '../audio/tour/tour-voice.json';
import { TOUR_SCRIPT, type TourStopId } from './tourScript';
import { CAMPFIRE, COTTAGES, HALL, TERRACE, YARD_DUMMIES, portalPlace, type Spot } from './village';

export const TOUR = {
  /** the cookie that says the tour was seen (a first visit's: a player already seen never gets it unasked) */
  cookie: 'last-stand-tour',
  /** the voice's level (before the master's) */
  voiceGain: 1,
  /** how long the audio fades out as the tour is skipped (s) */
  skipFade: 0.5,
  /** how long the closing picture holds after the last word (s) */
  endHold: 4,
  /** the wind takes the title this long after the recording finishes (s) */
  windAfter: 1.05,
  /** how long after the closing clip begins the title card comes in (s), and how long it takes to */
  titleAfter: 0.45, titleIn: 0.38,
  /** the lens (vertical degrees) */
  fov: 50,
  /** the camera's least height over the ground (m) */
  lowest: 0.9,
  /** the fastest the camera may fly (m/s: the lab holds it) */
  fastest: 6,
  /** the least width of the view (deg) the lens is widened to on an upright window, and the tallest it may then be */
  widest: 55,
  uprightFov: 78,
  /** the glide between the game's view and the tour's, in or out: it turns at most about this fast at its peak (deg/s), and lasts between these (s) */
  glideTurn: 32, glideSpeed: 10, glideLens: 14, glideLeast: 1.2, glideMost: 7,
};

/** The stops' clips, each from the file's own places: where it begins and how long it runs (s). */
export const CLIPS = TOUR_SCRIPT.map(line => {
  const clip = voice.clips.find(c => c.id === line.id)!;
  return { ...clip, ...line };
});

/** The tour's whole length with the voice (s). */
export const TOUR_LENGTH = (() => { const last = CLIPS[CLIPS.length - 1]; return last.start + last.length; })();

/** Keep the full spoken line over its portal. */
function gate(id: 'forest' | 'crypt', line: TourStopId) {
  const { x, z, facing } = portalPlace(id);
  const { start, length } = CLIPS.find(c => c.id === line)!;
  // The Crypt can move from the east wall to the south. Look along the approach on either plan.
  const c = Math.cos(facing), s = Math.sin(facing);
  const approach = (out: number, across: number): Spot => [x + out * s + across * c, z + out * c - across * s];
  return { start, end: Number((start + length).toFixed(2)), at: [x, z] as Spot, approach };
}
const GATES = [gate('forest', 'thornwood'), gate('crypt', 'crypt')];

// Keep the same framing when the west green moves or the palisade grows.
const beside = ([x, z]: Spot, dx: number, dz: number): Spot => [x + dx, z + dz];

/** The villagers gather by the west road, looking back towards the square. */
export const GREETING: Spot = [-10.8, 2.9];
const cottage = COTTAGES[0];
const home: Spot = [cottage.x, cottage.z];
/** A spot by the Homestead's front: `out` from its middle the way its door faces, `across` to the door's left (m). */
const byDoor = (out: number, across: number): Spot => {
  const s = Math.sin(cottage.facing), c = Math.cos(cottage.facing);
  return [home[0] + out * s + across * c, home[1] + out * c - across * s];
};
const dais: Spot = [TERRACE.x, HALL.plinthZ];
const square: Spot = [-1.5, -1];
const yard = YARD_DUMMIES[1];
const aisle = (z: number): Spot => [TERRACE.x, z];

/** Heights are over terrain. Each target height is measured at its own position. */
interface View { t: number; eye: Spot; up: number; target: Spot; height: number; lens: number; narrow?: Spot }
function view(t: number, eye: Spot, up: number, target: Spot, height: number, lens = TOUR.fov, narrow?: Spot): View {
  return { t, eye, up, target, height, lens, narrow };
}

// Each shot gets its own camera and lens curves. Endpoints meet in time only.
export const stashAt = 7.95;
export const hallAt = 12.1;
export const insideHome = (t: number): boolean => t >= stashAt && t < hallAt;
export const villagersAt = 16.55;
export const campfireAt = 22.8;
export const yardAt = 28.95;
// On the river bank the north side of the orbit grazes Madder House.
// Ease along its east side when a roof actually occupies that approach.
const northRoof = COTTAGES.some(c => Math.hypot(c.x - CAMPFIRE[0], c.z - (CAMPFIRE[1] - 4.6)) < 4);
export const SHOTS: readonly View[][] = [
  [
    view(0, [1, 20], 12, square, 2),
    view(3.1, [-3, 13], 9, [-6, -2], 2),
    // Come round to the door and its sign. Seen from the square, whatever stands beside the house hides it.
    view(5.8, byDoor(10.8, 7.2), 5.6, home, 2.4),
    view(stashAt, byDoor(9.6, 4.6), 4.7, byDoor(1, 0.6), 2.3),
  ],
  [
    // From the foot of the stairs, open the view across the table towards the hearth.
    view(stashAt, [-0.48, 3.24], 2.05, [0.45, -1.1], 1.4),
    view(10.3, [-1.22, 3.12], 2.22, [1.36, -0.5], 1.36),
    view(hallAt, [-1.55, 3.01], 2.25, [1.95, -0.08], 1.33),
  ],
  [
    view(hallAt, aisle(-15), 1.9, dais, 1.1, 45),
    view(15.1, aisle(-22.8), 1.8, dais, 1.1, 39, [0, 4.8]),
    view(villagersAt, aisle(-24.1), 1.7, dais, 1.1, 39, [0, 4.8]),
  ],
  [
    view(villagersAt, [-3.9, 2.6], 5, GREETING, 1.15),
    view(19.4, [-6, 2.7], 2.3, GREETING, 1.1, 38, [1.35, 0]),
    view(campfireAt, [-6.4, 3.5], 2.05, GREETING, 1.1, 40, [1.35, 0]),
  ],
  [
    view(campfireAt, northRoof ? beside(CAMPFIRE, 2.05, -4.22) : beside(CAMPFIRE, 1.275, -4.6), 2.9, CAMPFIRE, 1.2),
    view(25.5, beside(CAMPFIRE, northRoof ? 2.34 : 1.875, -4), 2.7, CAMPFIRE, 1.2),
    view(yardAt, beside(CAMPFIRE, 2.675, -3.3), 2.55, CAMPFIRE, 1.3),
  ],
  [
    view(yardAt, [2.4, 15.1], 5.1, yard, 1.3, 43),
    view(30.9, [4.5, 15.8], 4.1, yard, 1.3, 43),
    view(GATES[0].start, [5.8, 16.2], 3.6, [11, 21.8], 1.2, 44),
  ],
  [
    view(GATES[0].start, GATES[0].approach(18.33, -0.14), 5.6, GATES[0].at, 2.2, 30),
    // Hold the grove through the breath before “And here is the portal to the Crypt.”
    view(GATES[1].start, GATES[0].approach(14.04, 0.53), 3.9, GATES[0].at, 2, 30),
  ],
  [
    view(GATES[1].start, GATES[1].approach(18.74, 1.70), 6.8, GATES[1].at, 2.2, 32),
    view(GATES[1].end, GATES[1].approach(12.30, 0.06), 3.9, GATES[1].at, 2.5, 39),
  ],
  [
    view(GATES[1].end, [3.8, 2], 9.5, [13, -12], 1.2),
    view(40.45, [1.5, 5.5], 10, [4, -6], 2),
    view(43.05, [0, 9], 10, square, 2),
  ],
];

export const CUTS = SHOTS.slice(1).map(shot => shot[0].t);

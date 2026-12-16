// Shots in village coordinates. The voice clock drives both the captions and the camera.
import { BIOMES, type BiomeId } from './biomes';
import voice from '../audio/tour/tour-voice.json';
import { TOUR_SCRIPT, type TourStopId } from './tourScript';
import { CAMPFIRE, CHEST, COTTAGES, HALL, TERRACE, YARD_DUMMIES, portalPlace, type Spot } from './village';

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
const starts: Partial<Record<TourStopId, number>> = { villagers: 16.9, yard: 28.1, close: 33.1 };
export const CLIPS: readonly { id: TourStopId; recorded: number; start: number; length: number; text: string;
  /** where each sentence is said within the clip (s), when the file has them */ parts?: { start: number; length: number }[] }[] =
  TOUR_SCRIPT.map((line) => {
    const clip = voice.clips.find((c) => c.id === line.id)!;
    return { ...line, recorded: clip.start, start: starts[line.id] ?? clip.start, length: clip.length, parts: (clip as { parts?: { start: number; length: number }[] }).parts };
  });

/** The tour's whole length with the voice (s). */
export const TOUR_LENGTH = (() => { const last = CLIPS[CLIPS.length - 1]; return last.start + last.length; })();

/** Give each gateway a name during the instrumental part of the approach. */
function gate(id: BiomeId, start: number, end: number) {
  const { x, z } = portalPlace(id);
  return { id, start, end, at: [x, z] as Spot, text: 'Portal to the ' + BIOMES[id].title };
}
export const GATES = [gate('forest', 22.85, 25.15), gate('crypt', 30.4, 32.95)];

/** The villagers gather by the west road, looking back towards the square. */
export const GREETING: Spot = [-10.8, 2.9];
const cottage = COTTAGES[0];
const home: Spot = [cottage.x, cottage.z];
const stash: Spot = [CHEST.x, CHEST.z];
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
// The hall is already visible behind the stash. Light it before the porch cut.
export const porchAt = 7.95;
export const villagersAt = 16.55;
export const SHOTS: readonly View[][] = [
  [
    view(0, [1, 20], 12, square, 2),
    view(3.5, [-3, 13], 9, [-5, -2], 2),
    view(6.2, [-7, 5.5], 5.2, home, 2.4),
    view(porchAt, [-6.8, 2.1], 4.6, [home[0] + 1, home[1] - 1.5], 2.4),
  ],
  [
    view(porchAt, [-2.5, -6.7], 4.2, stash, 0.6, 40),
    view(10.3, [-1.9, -8.7], 3.4, stash, 0.6, 36),
    view(12.1, [-1.5, -9.8], 2.8, stash, 0.6, 35),
  ],
  [
    view(12.1, aisle(-15), 1.9, dais, 1.1, 45),
    view(15.1, aisle(-22.8), 1.8, dais, 1.1, 39, [0, 4.8]),
    view(villagersAt, aisle(-24.1), 1.7, dais, 1.1, 39, [0, 4.8]),
  ],
  [
    view(villagersAt, [-3.9, 2.6], 5, GREETING, 1.15),
    view(19.4, [-6, 2.7], 2.3, GREETING, 1.1, 38, [1.35, 0]),
    view(GATES[0].start, [-6.4, 3.5], 2.05, GREETING, 1.1, 40, [1.35, 0]),
  ],
  [
    view(GATES[0].start, [-18.5, 9.4], 5.6, GATES[0].at, 2.2, 30),
    view(GATES[0].end, [-22.5, 11.1], 3.9, GATES[0].at, 2, 30),
  ],
  [
    view(GATES[0].end, [-8.9, 6.9], 2.9, CAMPFIRE, 1.2),
    view(26.3, [-8.3, 7.5], 2.7, CAMPFIRE, 1.2),
    view(27.8, [-7.5, 8.2], 2.55, [-9.65, 11.6], 1.3),
  ],
  [
    view(27.8, [2.4, 15.1], 5.1, yard, 1.3, 43),
    view(29.4, [4.5, 15.8], 4.1, yard, 1.3, 43),
    view(GATES[1].start, [5.8, 16.2], 3.6, [11, 21.8], 1.2, 44),
  ],
  [
    view(GATES[1].start, [18.3, -7.9], 6.8, GATES[1].at, 2.2, 32),
    view(GATES[1].end, [22.9, -12.7], 3.9, GATES[1].at, 2.5, 39),
  ],
  [
    view(GATES[1].end, [3.8, 2], 9.5, [13, -12], 1.2),
    view(35.4, [1.5, 5.5], 10, [4, -6], 2),
    view(38, [0, 9], 10, square, 2),
  ],
];

export const CUTS = SHOTS.slice(1).map(shot => shot[0].t);

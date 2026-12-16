// One route in village coordinates. The voice clock drives both the captions and the camera.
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
const travel: Partial<Record<TourStopId, number>> = { villagers: 5, campfire: 12, yard: 13, close: 24 };
export const CLIPS: readonly { id: TourStopId; recorded: number; start: number; length: number; text: string;
  /** where each sentence is said within the clip (s), when the file has them */ parts?: { start: number; length: number }[] }[] =
  TOUR_SCRIPT.map((line) => {
    const clip = voice.clips.find((c) => c.id === line.id)!;
    return { ...line, recorded: clip.start, start: clip.start + (travel[line.id] ?? 0), length: clip.length, parts: (clip as { parts?: { start: number; length: number }[] }).parts };
  });

/** The tour's whole length with the voice (s). */
export const TOUR_LENGTH = (() => { const last = CLIPS[CLIPS.length - 1]; return last.start + last.length; })();

/** Give each gateway a name during the instrumental part of the approach. */
function gate(id: BiomeId, start: number) {
  const { x, z } = portalPlace(id);
  return { id, start, end: start + 2.8, at: [x, z] as Spot, text: 'Portal to the ' + BIOMES[id].title };
}
export const GATES = [gate('forest', 30.7), gate('crypt', 51.4)];

/** The villagers gather by the west road, looking back towards the square. */
export const GREETING: Spot = [-10.8, 2.9];
const cottage = COTTAGES[0];
const home: Spot = [cottage.x, cottage.z];
const stash: Spot = [CHEST.x, CHEST.z];
const dais: Spot = [TERRACE.x, HALL.plinthZ];
const square: Spot = [-1.5, -1];
const yard = YARD_DUMMIES[1];
const aisle = (z: number): Spot => [TERRACE.x, z];

/** Heights are over terrain. Keep the lens below the lintel in both directions. */
interface View { t: number; eye: Spot; up: number; target: Spot; height: number; lens: number; narrow?: Spot }
function view(t: number, eye: Spot, up: number, target: Spot, height: number, lens = TOUR.fov, narrow?: Spot): View {
  return { t, eye, up, target, height, lens, narrow };
}

export const FLIGHT: readonly View[] = [
  view(0, [1, 20], 12, square, 2),
  view(3.5, [-3, 13], 9, [-5, -2], 2),
  view(6.2, [-7, 5.5], 5.2, home, 2.4),
  view(7.1, [-6.8, 2.1], 4.6, [home[0] + 1, home[1] - 1.5], 2.4),
  view(9.9, [-1.9, -7.7], 4.1, stash, 0.6, 36),
  view(10.9, [-1.5, -9.8], 2.8, stash, 0.6, 35),
  view(12.9, aisle(-13.9), 1.9, dais, 1.1, 45),
  view(15.1, aisle(-22.8), 1.8, dais, 1.1, 39, [0, 4.8]),
  view(16.5, aisle(-24.1), 1.7, dais, 1.1, 39, [0, 4.8]),
  view(18.9, aisle(-15), 1.9, dais, 1.1),
  view(20.5, aisle(-7.5), 4.7, [-3.4, -15], 2.1),
  view(22.5, [-2, 1.1], 7.4, [-8.6, -2.2], 1.2),
  view(23.7, [-3.9, 2.6], 5, GREETING, 1.15),
  view(25.1, [-6, 2.7], 2.3, GREETING, 1.1, 38, [1.35, 0]),
  view(27.1, [-6.4, 3.5], 2.05, GREETING, 1.1, 40, [1.35, 0]),
  view(28.9, [-9.7, 7.2], 7.2, [-18.6, 8.5], 1.4),
  view(31.2, [-18.5, 9.4], 5.6, GATES[0].at, 2.2, 30),
  view(32.9, [-22.5, 11.1], 3.9, GATES[0].at, 2, 30),
  view(34, [-20.9, 10.9], 4.6, GATES[0].at, 2.2, 34),
  view(37.3, [-8.9, 6.9], 2.9, CAMPFIRE, 1.2),
  view(39.1, [-7.5, 8.2], 2.55, [-9.65, 11.6], 1.3),
  view(41.5, [-2, 11], 6.4, [2, 18], 1.4),
  view(43.4, [2.4, 15.1], 5.1, yard, 1.3, 43),
  view(45.2, [5.8, 16.2], 3.6, [11, 21.8], 1.2, 44),
  view(47.3, [9.2, 9.3], 7.8, [16, 11.1], 1.5),
  view(49.6, [12.5, -0.4], 8.6, [27, -13], 1.2),
  view(51.4, [18.3, -7.9], 6.8, GATES[1].at, 2.2, 32),
  view(53.3, [22.9, -12.7], 3.9, GATES[1].at, 2.5, 39),
  // Retrace the Crypt road. Keep the arch in sight until the title takes over.
  view(55.6, [16.9, -8.2], 6.6, GATES[1].at, 2.4, 36),
  view(57.8, [8.6, -3.4], 8.7, [26, -14], 1.2, 42),
  view(59.6, [3.8, 2], 9.5, [13, -12], 1.2),
  view(62, [0, 9], 10, square, 2),
];

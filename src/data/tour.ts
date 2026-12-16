// One route in village coordinates. The voice clock drives both the captions and the camera.
import voice from '../audio/tour/tour-voice.json';
import { TOUR_SCRIPT, type TourStopId } from './tourScript';
import { CAMPFIRE, COTTAGES, TERRACE, YARD_DUMMIES, type Spot } from './village';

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
export const CLIPS: readonly { id: TourStopId; start: number; length: number; text: string;
  /** where each sentence is said within the clip (s), when the file has them */ parts?: { start: number; length: number }[] }[] =
  TOUR_SCRIPT.map((line) => {
    const clip = voice.clips.find((c) => c.id === line.id)!;
    return { ...line, start: clip.start, length: clip.length, parts: (clip as { parts?: { start: number; length: number }[] }).parts };
  });

/** The tour's whole length with the voice (s). */
export const TOUR_LENGTH = (() => { const last = CLIPS[CLIPS.length - 1]; return last.start + last.length; })();

/** Camera position, height over terrain, and a landmark to frame, timed from its spoken cue. */
interface View { id: TourStopId; offset: number; eye: Spot; up: number; target: Spot; height: number }
const house = (i: number): Spot => [COTTAGES[i].x, COTTAGES[i].z];
const hall: Spot = [TERRACE.x, -14.5];
const square: Spot = [-1.5, -1];
const yard = YARD_DUMMIES[1];

export const FLIGHT: readonly View[] = [
  { id: 'open', offset: 0, eye: [1, 20], up: 12, target: square, height: 2 },
  { id: 'open', offset: 4, eye: [-2, 15], up: 9, target: [-5, -1], height: 2 },
  { id: 'home', offset: 1.3, eye: [-8, 10], up: 6, target: house(0), height: 2.4 },
  { id: 'home', offset: 3.7, eye: [-11, 7], up: 4.8, target: house(0), height: 2.3 },
  { id: 'hall', offset: 0.6, eye: [-5, 2], up: 6.5, target: hall, height: 2.8 },
  { id: 'hall', offset: 3, eye: [-1.5, -3], up: 5, target: hall, height: 2.6 },
  // Pan along the west road, following the line of roofs down to the shop and library.
  { id: 'villagers', offset: 0.6, eye: [1, -5], up: 7, target: [-16, -12], height: 2 },
  { id: 'villagers', offset: 3, eye: [0, -3], up: 9, target: house(3), height: 2.4 },
  { id: 'villagers', offset: 5, eye: [-3, 1], up: 8, target: house(4), height: 2.4 },
  { id: 'campfire', offset: 1.1, eye: [-8, 5], up: 4.7, target: CAMPFIRE, height: 1.35 },
  // Climb past the fire and round the south fence, keeping the dummies in sight through the turn.
  { id: 'campfire', offset: 2.6, eye: [-8, 10], up: 7, target: [-4, 19], height: 2 },
  { id: 'yard', offset: 0, eye: [-4, 19], up: 10, target: yard, height: 1.2 },
  { id: 'yard', offset: 1.7, eye: [2, 25], up: 8, target: yard, height: 1.4 },
  { id: 'close', offset: -0.8, eye: [8, 27], up: 8, target: [10, 17], height: 2 },
  { id: 'close', offset: 1.3, eye: [9, 21], up: 11, target: square, height: 2.3 },
  { id: 'close', offset: 4, eye: [4, 14], up: 10, target: square, height: 2 },
];

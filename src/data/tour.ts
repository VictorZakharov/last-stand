// The village tour (game/tour.ts plays it; the words are data/tourScript.ts, the voice's places audio/tour/tour-voice.json):
// a string of short cut scenes, each its own camera drifting a little over a few seconds and cut to the next, shown as
// the narrator says what it shows. Pure data over the village's own places, so a house moved or a place added moves the
// shots with it. Every height is over the ground under it, whatever the terrace or a stair makes of it.
import voice from '../audio/tour/tour-voice.json';
import { TOUR_SCRIPT, type TourStopId } from './tourScript';
import { roomAt, sceneBounds, type RoomId } from './houses';
import { CAMPFIRE, COTTAGES, HALL, TERRACE, YARD_DUMMIES, YARD, type Spot } from './village';

export const TOUR = {
  /** the cookie that says the tour was seen (a first visit's: a player already seen never gets it unasked) */
  cookie: 'last-stand-tour',
  /** the voice's level (before the master's) */
  voiceGain: 1,
  /** how long the audio fades out as the tour is skipped (s) */
  skipFade: 0.5,
  /** how long the closing picture holds after the last word (s) */
  endHold: 4,
  /** how long after the closing clip begins the title card comes in (s), and how long it takes to */
  titleAfter: 0.8, titleIn: 2.2,
  /** the lens (vertical degrees) */
  fov: 50,
  /** how far a view's own drift is cut with reduced motion (a share) */
  calmer: 0.4,
  /** the camera's least height over the ground (m) */
  lowest: 0.9,
  /** the fastest a cut's camera may drift (m/s: the lab holds it) */
  fastest: 6,
  /** the least width of the view (deg) the lens is widened to on an upright window, and the tallest it may then be */
  widest: 55,
  /** how near a lamp post, a tree or a prop a view's camera may stand (m from its edge): a view is moved the least that gets it clear */
  clear: 2,
  uprightFov: 78,
  /** a cut into or out of a room: the screen goes dark this long before it (s) and comes back this long after */
  /** a cut into a room is judged this long (s) before its fade begins: ready then, or given up for the exterior held */
  judgeAhead: 0.6,
  /** a line's last word is clear of the screen going dark for this long (s) after it ends: the sound comes out of the device later than the element's clock says */
  lineClear: 0.3,
  fadeIn: 0.22, fadeOut: 0.22, fadeHoldBefore: 0.02, fadeHoldAfter: 0.2,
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

/** A view out of doors: the camera stands `dist` m from `at` on the side `yaw` (rad: 0 stands on the +z side), `up` m over
 *  the ground there, looking at the point `look` m over the ground at `at`. */
export interface View { at: Spot; look: number; yaw: number; dist: number; up: number }

/** A view inside a room: where the camera stands and what it looks at, as shares of the room's floor and its height (x and
 *  z across the floor, the door on the +z side; the camera's height a share of the ceiling's, what it looks at a height in
 *  m), or with `rel` in metres from the room's own middle. */
export interface InteriorView { at: [number, number, number]; look: [number, number, number]; rel?: boolean }

/** A cut scene: from a share `from` of the stop's clip to `to` (1: its end, held till the next cut), its camera drifting
 *  from the first view to the second, out of doors or in a `room` (the hero is taken in under a fade). */
export type Cut = { id: TourStopId; from: number; to: number; /** the hero stands on his own plinth for the cut, so all three heroes show (game/tour.ts) */ stand?: true }
  & ({ room?: undefined; views: [View, View] } | { room: RoomId; views: [InteriorView, InteriorView] });

const view = (at: Spot, look: number, yaw: number, dist: number, up: number): View => ({ at, look, yaw, dist, up });

/** The shots of a house's front: its door's side, from further out and higher then nearer. */
function house(cottage: number, dist: number, swing: number): [View, View] {
  const c = COTTAGES[cottage];
  const at: Spot = [c.x, c.z];
  return [view(at, 2.4, c.facing - swing, dist, 4.2), view(at, 2.2, c.facing + swing * 0.4, dist * 0.82, 3.2)];
}

const hall: Spot = [TERRACE.x, -14.5];
/** the hall's dais, seen from just inside its door: the heroes stand on its plinths */
const dais: Spot = [TERRACE.x, HALL.plinthZ];

/** A room's shot: the camera at `from` drifting part of the way (`part`) to `to`, both as shares of the room. */
function drift(from: InteriorView, to: InteriorView, part: number): [InteriorView, InteriorView] {
  const mix = (p: number[], q: number[]): [number, number, number] => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * part) as [number, number, number];
  return [from, { at: mix(from.at, to.at), look: mix(from.look, to.look), rel: from.rel }];
}

/** The cuts, in order: each stop's, one after another as its clip is said. */
export const CUTS: readonly Cut[] = [
  // "Welcome to Wardenhollow. It's peaceful here..."
  // (one cut: the glide in from the player's view is its first seconds, then the camera settles toward the fountain)
  { id: 'open', from: 0, to: 1, views: [view([-1.5, -2], 3, 0.15, 30, 14), view([-0.5, -1], 2.2, 0.4, 17, 6)] },
  // "This is your home. Keep your gear in the stash, and decorate it however you like."
  { id: 'home', from: 0, to: 0.3, views: house(0, 13, 0.4) },
  // (the chest, then the whole room: the curios, the bench, the hearth)
  { id: 'home', from: 0.3, to: 1, room: 'home', views: [
    { at: [2.6, 1.7, 1.4], look: [0, 0.7, -1.55], rel: true }, { at: [3.4, 2.3, 2.8], look: [0.2, 1.0, -1.2], rel: true }] },
  // "Next, the hall of heroes. Three to choose from: the Warrior, the Archer, and the Mage."
  { id: 'hall', from: 0, to: 0.36, views: [view(hall, 3.2, 0.3, 21, 6), view(hall, 3.4, 0.0, 15, 4.5)] },
  { id: 'hall', from: 0.36, to: 1, stand: true, views: [view(dais, 1.6, 0, 14, 2.2), view(dais, 1.7, 0, 11, 2)] },
  // "Explore the village. There are plenty of villagers to talk to, and they might help you along the way."
  { id: 'villagers', from: 0, to: 0.21, views: house(4, 16, 0.5) },
  { id: 'villagers', from: 0.21, to: 0.48, room: 'library', views: drift(
    { at: [0.1, 0.72, 0.9], look: [0.72, 1.3, 0.15] }, { at: [0.9, 0.7, 0.88], look: [0.25, 1.3, 0.2] }, 0.5) },
  { id: 'villagers', from: 0.48, to: 0.74, room: 'tavern', views: drift(
    { at: [0.9, 0.72, 0.9], look: [0.28, 1.2, 0.15] }, { at: [0.1, 0.7, 0.88], look: [0.75, 1.2, 0.2] }, 0.5) },
  { id: 'villagers', from: 0.74, to: 1, room: 'merchant', views: drift(
    { at: [0.1, 0.72, 0.9], look: [0.7, 1.2, 0.15] }, { at: [0.9, 0.7, 0.88], look: [0.3, 1.2, 0.2] }, 0.5) },
  // "Play with your friends at the campfire."
  { id: 'campfire', from: 0, to: 1, views: [view(CAMPFIRE, 1.0, 2.2, 8, 3), view(CAMPFIRE, 1.2, 2.9, 6, 2.4)] },
  // "And train in the training yard."
  { id: 'yard', from: 0, to: 1, views: [view(YARD_DUMMIES[1], 1.2, YARD.turn + 0.4, 12, 4), view(YARD_DUMMIES[1], 1.3, YARD.turn + 0.9, 9, 3.2)] },
  // "Your last stand begins here." (its views are the hero's: game/tour.ts)
  { id: 'close', from: 0, to: 1, views: [view([0, 0], 1.5, 0, 7.5, 2.4), view([0, 0], 1.9, 0.12, 11, 3.6)] },
];

/** A room view as a place in the room's frame (m), the floor at 0. */
export function roomPoint(room: RoomId, [fx, fy, fz]: [number, number, number], high: boolean, rel = false): [number, number, number] {
  if (rel) return [fx, fy, roomAt(room) + fz];
  const b = sceneBounds(room);
  return [b.x0 + (b.x1 - b.x0) * fx, high ? b.high * fy : fy, b.z0 + (b.z1 - b.z0) * fz];
}

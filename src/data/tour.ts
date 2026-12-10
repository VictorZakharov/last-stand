// The village tour (game/tour.ts plays it; the words are data/tourScript.ts, the voice's places audio/tour/tour-voice.json):
// a camera flight through authored views, a view or more at each stop, arriving as the stop's clip begins. Pure data
// over the village's own places, so a house moved or a place added moves the shots with it. Every height is over the
// ground under it, whatever the terrace or a stair makes of it.
import voice from '../audio/tour/tour-voice.json';
import { TOUR_SCRIPT, type TourStopId } from './tourScript';
import { roomAt, sceneBounds, type RoomId } from './houses';
import { CAMPFIRE, CHEST, CHRONICLE, COTTAGES, ENTRANCES, GHOST, NOTICE, TERRACE, VILLAGE_OBJECTS, YARD_DUMMIES,
  YARD, portalPlace, type Spot } from './village';

export const TOUR = {
  /** the cookie that says the tour was seen (a first visit's: a player already seen never gets it unasked) */
  cookie: 'last-stand-tour',
  /** the music's level against the voice's (a gain: 0.24 is 10 dB under it, the files' loudness measured) and its fades (s) */
  musicGain: 0.24, musicIn: 2, musicOut: 2,
  /** the tour is longer than the music: a second playing of it comes in over the first, this long (s), so its ending lands on the close */
  musicCross: 6,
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
  /** the camera's least height over the ground (m), and the highest speed a flight may have (m/s: the lab holds it) */
  lowest: 0.9, fastest: 22,
  /** how high a flight between two stops rises over the line between their views (m) */
  rise: 4, riseMost: 9, risePerMetre: 0.15,
  /** the share of its clip a stop's later views are spread over (the rest is the flight to the next stop) */
  settle: 0.6,
  /** the least width of the view (deg) the lens is widened to on an upright window, and the tallest it may then be */
  widest: 55,
  /** how near a lamp post, a tree or a prop a view's camera may stand (m from its edge): a view is moved the least that gets it clear */
  clear: 2,
  uprightFov: 78,
  /** a cut into or out of a room: the screen goes dark this long before it (s) and comes back this long after */
  fadeBefore: 0.4, fadeAfter: 0.2,
};

/** The stops' clips, each from the file's own places: where it begins and how long it runs (s). */
export const CLIPS: readonly { id: TourStopId; start: number; length: number; text: string; needs?: 'ruins';
  /** where each sentence is said within the clip (s), when the file has them */ parts?: { start: number; length: number }[] }[] =
  TOUR_SCRIPT.map((line) => {
    const clip = voice.clips.find((c) => c.id === line.id)!;
    return { ...line, start: clip.start, length: clip.length, parts: (clip as { parts?: { start: number; length: number }[] }).parts };
  });

/** The tour's whole length with the voice (s). */
export const TOUR_LENGTH = (() => { const last = CLIPS[CLIPS.length - 1]; return last.start + last.length; })();

/** A view: the camera stands `dist` m from `at` on the side `yaw` (rad: 0 stands on the +z side), `up` m over the ground
 *  there, looking at the point `look` m over the ground at `at`. */
export interface View { at: Spot; look: number; yaw: number; dist: number; up: number }

/** A stop's views, each at a share `u` of its clip. The first is at 0 (the camera arrives as the clip begins). */
export interface StopShot { id: TourStopId; views: { u: number; v: View }[]; settle?: number }

const view = (at: Spot, look: number, yaw: number, dist: number, up: number): View => ({ at, look, yaw, dist, up });

/** The shots of a house's front: its door's side, from further out and higher then in nearer. */
function house(cottage: number, dist: number, swing: number): StopShot['views'] {
  const c = COTTAGES[cottage];
  const at: Spot = [c.x, c.z];
  return [
    { u: 0, v: view(at, 2.4, c.facing - swing, dist, 4.2) },
    { u: 0.8, v: view(at, 2.2, c.facing + swing, dist * 0.78, 3.0) },
  ];
}

/** The way out `id`'s gap opens, seen from inside the village: a hero's view of its gap in the palisade. */
const gapView = (id: 'crypt' | 'forest', swing: number, dist: number, up: number): View => {
  const e = ENTRANCES[id];
  return view(e.gap, 2.2, Math.atan2(-e.out[0], -e.out[1]) + swing, dist, up);
};

const portalView = (id: 'crypt' | 'forest', swing: number, dist: number, up: number): View => {
  const p = portalPlace(id);
  return view([p.x, p.z], 2.6, p.facing + swing, dist, up);
};

const hall: Spot = [TERRACE.x, -14.5];
const ruins = VILLAGE_OBJECTS.find((o) => o.id === 'ruins');

/** Whether this build has the old ruins behind the hall (the Trials' build does: a place `ruins` in data/places/). */
export const hasRuins = (): boolean => !!ruins;

/** The stops' shots, in the order of the script. A stop this build lacks (`needs`) has its clip left out. */
export const SHOTS: readonly StopShot[] = [
  { id: 'open', views: [
    { u: 0, v: view([-1.5, -2], 3, 0.15, 40, 17) },
    { u: 0.85, v: view([-1.5, -4], 3, 0.55, 27, 9) },
  ] },
  { id: 'gate', views: [
    { u: 0, v: gapView('forest', 0.7, 11, 3.6) },
    { u: 0.8, v: gapView('forest', 0.15, 8, 4.6) },
  ] },
  { id: 'fountain', views: [
    { u: 0, v: view([0, 0], 1.3, -0.1, 13, 4.5) },
    { u: 0.8, v: view([0, 0], 1.5, 0.85, 9, 3.4) },
  ] },
  { id: 'hall', views: [
    { u: 0, v: view(hall, 3.2, 0.3, 21, 6) },
    { u: 0.8, v: view(hall, 3.4, -0.1, 13, 4) },
  ] },
  // (the three houses are shown from outside as the clip begins, then from inside: `INTERIORS`)
  { id: 'library', settle: 0.3, views: house(4, 13, 0.3) },
  { id: 'tavern', settle: 0.3, views: house(5, 13, 0.3) },
  { id: 'shop', settle: 0.3, views: house(3, 12, 0.3) },
  // (the stash is shown inside the Homestead, where it stands: the hall's porch has none now)
  { id: 'stash', settle: 0.6, views: [
    { u: 0, v: view([COTTAGES[0].x, COTTAGES[0].z], 2.2, COTTAGES[0].facing - 0.25, 13, 4) },
    { u: 0.8, v: view([COTTAGES[0].x, COTTAGES[0].z], 2.1, COTTAGES[0].facing - 1.0, 10, 3.4) },
  ] },
  { id: 'campfire', settle: 0.85, views: [
    { u: 0, v: view(CAMPFIRE, 1.0, 2.2, 9, 3.2) },
    { u: 0.25, v: view(CAMPFIRE, 1.2, 2.9, 7, 2.4) },
    { u: 0.74, v: view([CHRONICLE.x, CHRONICLE.z], 1.2, 0.3, 7, 2.6) },
  ] },
  { id: 'yard', settle: 0.85, views: [
    { u: 0, v: view(YARD_DUMMIES[1], 1.2, YARD.turn + 0.4, 12, 4.2) },
    { u: 0.45, v: view([GHOST.x, GHOST.z], 1.2, 0.9, 7, 2.6) },
    { u: 0.78, v: view([NOTICE.x, NOTICE.z], 1.5, NOTICE.facing + 0.2, 7, 2.6) },
  ] },
  ...(ruins ? [{ id: 'ruins' as const, views: [
    { u: 0, v: view(ruins.at, 2.2, 0.4, 16, 6.5) },
    { u: 0.8, v: view(ruins.at, 2.0, -0.2, 11, 4.5) },
  ] }] : []),
  // (the portals stand 54 m apart: its views keep their own shares, the flight between them taking most of the clip)
  { id: 'portals', settle: 1, views: [
    { u: 0, v: portalView('crypt', 0.3, 11, 3.8) },
    { u: 0.12, v: portalView('crypt', -0.2, 8, 3.0) },
    { u: 0.5, v: portalView('forest', 0.3, 10, 3.6) },
    { u: 0.66, v: portalView('forest', 0.6, 8, 3.2) },
  ] },
  { id: 'close', views: [] },
];

/** A view inside a room: where the camera stands and what it looks at, each as shares of the room's floor and its
 *  height (x and z across the floor, the door on the +z side; the camera's height a share of the ceiling's, what it looks
 *  at a height in m). */
export interface InteriorView { u: number; at: [number, number, number]; look: [number, number, number]; /** x and z are metres from the room's own middle, not shares of the scene's floor */ rel?: boolean }

/** The cuts into a room: a stop's clip from `from` to `to` (shares of it) is shown inside `room`, the camera crossing it
 *  corner to corner under the ceiling, looking at the far side. */
export const INTERIORS: readonly { id: TourStopId; room: RoomId; from: number; to: number; views: InteriorView[] }[] = [
  { id: 'library', room: 'library', from: 0.4, to: 0.96, views: [
    { u: 0.4, at: [0.1, 0.72, 0.9], look: [0.72, 1.3, 0.15] },
    { u: 0.96, at: [0.9, 0.7, 0.88], look: [0.25, 1.3, 0.2] },
  ] },
  { id: 'tavern', room: 'tavern', from: 0.4, to: 0.96, views: [
    { u: 0.4, at: [0.9, 0.72, 0.9], look: [0.28, 1.2, 0.15] },
    { u: 0.96, at: [0.1, 0.7, 0.88], look: [0.75, 1.2, 0.2] },
  ] },
  { id: 'stash', room: 'home', from: 0.74, to: 0.97, views: [
    { u: 0.74, at: [2.6, 1.7, 1.4], look: [0, 0.7, -1.55], rel: true },
    { u: 0.97, at: [1.4, 2.0, 2.5], look: [0, 0.8, -1.55], rel: true },
  ] },
  { id: 'shop', room: 'merchant', from: 0.35, to: 0.94, views: [
    { u: 0.35, at: [0.1, 0.72, 0.9], look: [0.7, 1.2, 0.15] },
    { u: 0.94, at: [0.9, 0.7, 0.88], look: [0.3, 1.2, 0.2] },
  ] },
];

/** A room view as a place in the room's frame (m), the floor at 0. */
export function roomPoint(room: RoomId, [fx, fy, fz]: [number, number, number], high: boolean, rel = false): [number, number, number] {
  if (rel) return [fx, high ? fy : fy, roomAt(room) + fz];
  const b = sceneBounds(room);
  return [b.x0 + (b.x1 - b.x0) * fx, high ? b.high * fy : fy, b.z0 + (b.z1 - b.z0) * fz];
}

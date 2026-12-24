// The ruins woken by the Sunken Key (round 20, Kenneth: "when you go to Hollis and you use the key, small cutscene of
// the ruins starting to form... magical music, should be very cool looking"; "First key to door... make the key float
// on its own, almost like some sort of forcefield/magnetic thing from the hand. Then everything alives itself: stones
// build back up, door opens, some large magical storm of sorts unlocks the door's portal, blue magical effect thing...
// the ruins' signs also glow up one by one. Make sure the cutscene has lots of cuts as well").
// E at the sunken stair with the key in hand (game/trialsQuest.ts's lock turns it here): the door is opened for good at
// once (saved: a cutscene cut short or a page closed leaves it open), every partner told (`ruinsWoke`), and the
// cutscene plays, cut to "The First Light Below" (data/music.ts `WAKE_MUSIC.ruins`, 39.85 s) and timed by the music's
// own clock while it plays, smoothed (`SceneClock`: read raw, its chunks juddered every stone), else the game's:
// twelve shots, none longer than 4 s, each on a section of the song (`SHOTS`), what wakes as `lookAt` says (the
// stair's wake, world/trials/stairWake.ts, read by the ruins' updater through `RUINS_WAKE`). Space, Enter or a click
// skips it to its end; with less motion asked for, four still shots and no storm's sparks. The page's panels and the
// world's labels go as it begins and come back as control returns (trialRise.ts's `showUi`). The key is kept, a
// keepsake: what it opened stays open, and nothing else asks for it (data/trials.ts `RUINS_KEY`).
// Round 22 (Kenneth: "pretty good, but not great animation... a much bigger uplift"): he stands near still, his head
// turned to what happens (`LOOK_AT`, entities/scenePose.ts); the key taken from his belt and shown on his palm by a
// small turn of his forearm, then lifted off it in a ring of motes and carried to the lock as by a field (`KEY`);
// each stone lifted, hovering, flown home and settled (`FLIGHT`); the lanterns lit one by one from the stair out; the
// rubble floated aside to hang by the walls (round 25); the ruins' light rising from a gloom to past its own after
// the portal (`LIGHT_ARC`);
// and no village tune after it by the open ruins (round 22: back at once it broke the spell), their own waiting song
// there instead (round 24, `RUINS_WAIT_AT`) until he goes down or walks away.
// Co-op: the turn is judged by the turning hero's own game alone (its hero, `dealsDamage`'s rule: his key, his door);
// a partner's game hears it and, its hero in the village near the ruins and free, plays the same cutscene round the
// partner's hero, and wakes its ruins for the visit (`openRuinsForPage`: its own hero's quest is his own).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { on } from '../events';
import { CRACK, CRACK_OUT, RUINS_KEY } from '../data/sunkenTrials';
import { RUINS_WAIT, WAKE_MUSIC, type TrackId } from '../data/music';
import { inHall, VILLAGE_OBJECTS } from '../data/village';
import { CHAMBER } from '../data/sunkenTrials';
import { liftScene, type Shot } from '../core/renderer';
import { heldLook } from './shotsHeld';
import { FOLLOW, SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { cueMusic, musicClock, musicReady, type MusicWanted } from '../core/music';
import { stoneSounds } from '../core/sounds/stone';
import { burst, col, debris, particles, smokePuff } from '../fx/particles';
import { tunable } from '../core/tuning';
import { flash, release, type LightSlot } from '../fx/lights';
import { onMessages } from '../net/messages';
import { sendTavern } from '../net/session';
import { isCoop } from '../net/role';
import type { Player } from '../entities/player';
import type { PoseName, PoseNow } from '../entities/scenePose';
import { FLIGHT, LOST_STONES, RUINS_WAKE, STORM_AT, type WakeLook } from '../world/trials/stairWake';
import { flightOf } from '../world/trials/stairRubble';
import { STAIR_BACK, STAIR_FOOT } from '../world/trials/stair';
import { SceneClock } from './sceneClock';
import { showUi } from './trialRise';
import { hasRuinsKey, onKeyTurned, openRuins, openRuinsForPage, ruinsOpen } from './trialsQuest';
import { discover, discovered } from './discovered';

/** the cutscene's length (s: the song's) and how long the views take to glide back at its end (s) */
export const WAKE = { for: 39.85, back: 1.8 } as const;
/** how near the ruins a partner's hero must stand for this game to play a partner's waking (m), and the fade of the
 *  music into the cutscene and out of it after (s) */
const PARTY_NEAR = 40, FADE = { in: 0.05, out: 1.2 } as const;
/** by the open ruins, their waiting song (round 24, Glass-Bedded Ruins, data/music.ts `RUINS_WAIT`), where round 22
 *  had silence (Kenneth: "do NOT go back to the village music, it ruins the vibe... until the hero enters the
 *  ruins"): from the waking's end, and whenever he comes back to them open, within `near` m of the stair's head in
 *  the village, let go past `leave` (the margin keeps a walk along the edge from swapping the tunes back and forth),
 *  the village's tune silent while it plays. In over `fade.in` s, out over `fade.out` as he goes down (the cave's
 *  track coming in over its own second meanwhile: game/caveMusic.ts) or walks off; held silent where it was while the
 *  game is paused, and never cued, so nothing (a quest's state changed, the pause let go) starts it again from its
 *  top. Kept decoded within `ready` m, and while the key's in his hand. `off` is a harness's (round 22's silence). */
export const RUINS_WAIT_AT = { near: 28, leave: 32, ready: 64, fade: { in: 2, out: 1 }, off: false };

/** A point of the world in the stair's frame (`world`'s inverse). */
const inStair = (at: Vec3, into: Vec3): Vec3 => {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing), dx = at.x - CRACK.x, dz = at.z - CRACK.z;
  return into.set(c * dx - s * dz, at.y, s * dx + c * dz);
};

/** A point in the stair's frame (x across, y up from the ground, z up the court: world/trials/stair.ts) in the world. */
const world = (x: number, y: number, z: number, into = new Vec3()): Vec3 => {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
  return into.set(CRACK.x + c * x + s * z, y, CRACK.z - s * x + c * z);
};

/** One shot: when it starts on the song (s), where the camera stands and what it looks at as it starts and as it ends
 *  (the stair's frame; a dolly between, eased), its lens, and what the song does there. */
interface ShotDef {
  at: number;
  from: readonly [number, number, number]; to: readonly [number, number, number];
  look: readonly [number, number, number]; lookTo?: readonly [number, number, number];
  fov: number; song: string; what: string;
  /** what the camera looks at instead of `look`: the key, as it flies */
  track?: 'key';
  /** how many times as strong the fill (`FILL`) lights it, for a shot of what stands dark (once as strong) */
  fill?: number;
  /** what the shot is of, which must show in it (`lab ruinswake`'s shot frames): him, the key, or the place */
  sees?: 'hero' | 'key';
}
/** the key on his palm (round 23, Kenneth: "the way he holds key is still wrong"): its middle laid this share of the
 *  way from his wrist to his knuckles, this far off the palm's middle toward its face (m: half the palm's depth and
 *  half the key's ring), lying flat (`flat`, a quarter turn about its shaft); round 22 set it 6 cm over his hand's
 *  joint, standing on its edge in the air over the back of a hand turned down */
const PALM = { along: 0.55, off: 0.022, flat: Math.PI / 2 } as const;
/** the landing's floor and the back wall's face, the door's lock (the stair's frame), for the shots */
const FOOT = STAIR_FOOT, BACK = STAIR_BACK;
/** The shots, each on the song's sections as measured (ebur128 loudness: a quiet opening to 6.0 s, a swell to 7.0,
 *  sustained to a dip at 26.5 to 27.2, a build from 27.3 to its peak at 28.3 to 32.9, its fade from 33.1, silence from
 *  39.0). None longer than 4 s. */
export const SHOTS: readonly ShotDef[] = [
  { at: 0, from: [3.6, 3.7, 4.6], to: [3.0, 3.3, 4.0], look: [0, 0.4, -0.6], lookTo: [0, 0.6, -0.4], fov: 48,
    sees: 'hero', song: 'quiet opening', what: 'high behind him: the dead ruins in their gloom, him at the stair\'s head taking out the key' },
  { at: 3, from: [1.3, 1.55, 0.2], to: [1.1, 1.5, 0.35], look: [0.25, 1.2, 0.9], lookTo: [0.25, 1.5, 0.85], fov: 34,
    sees: 'key', song: 'quiet opening', what: 'close on his palm: the key shown, lifting off it in a ring of motes' },
  { at: 6, from: [1.7, 3.3, 2.4], to: [1.0, 1.3, -1.7], look: [0, 0, -2.4],
    lookTo: [0, FOOT + 1.1, BACK], track: 'key', fov: 34, fill: 2.5, sees: 'key', song: 'the swell',
    what: 'high over the stair, following the key carried down it to the door' },
  { at: 9, from: [1.25, FOOT + 1.35, BACK + 0.85], to: [1.0, FOOT + 1.2, BACK + 0.6], look: [0, FOOT + 0.97, BACK - 0.05],
    fov: 38, sees: 'key', song: 'sustained', what: 'close on the lock: the key goes in and turns, the seal\'s rune lights' },
  { at: 12, from: [-2.6, 2.7, 3.9], to: [-2.2, 2.4, 3.4], look: [0, -1.2, -3.5], fov: 50,
    sees: 'hero', song: 'sustained', what: 'wide from behind him: the seal breaks in a burst of light, his weight shifts back' },
  { at: 15.5, from: [8.4, 2.4, 4.6], to: [7.8, 2.6, 3.9], look: [1.0, 1.4, 0.0], lookTo: [0.4, 2.0, 0.2], fov: 50,
    song: 'sustained', what: 'off the east pillar: the fallen blocks lift, hover and fly home, the arch rebuilt' },
  { at: 19.5, from: [7.2, 7.8, 2.6], to: [-7.2, 7.8, 2.6], look: [0, -1.4, -3.0], fov: 50,
    song: 'sustained', what: 'high orbit: the last blocks landing in dust, the runes and the lanterns lighting outward' },
  // (round 23, Kenneth: the rocks shaking at the entrance "too close/confusing": from up the stair, the door whole;
  // round 25: the rubble's whole drift aside in this shot, no cut across it)
  { at: 23.5, from: [0.7, FOOT + 4.0, BACK + 4.8], to: [0.5, FOOT + 3.7, BACK + 4.3], look: [0, FOOT + 1.1, BACK - 0.2],
    fov: 46, song: 'sustained to the dip', what: 'from up the stair: the rubble floating out of the stair, the door grinding open' },
  { at: 27.3, from: [3.0, 1.1, 3.9], to: [2.4, 1.3, 3.2], look: [0, 1.6, -3.2], lookTo: [0, 2.2, -3.2], fov: 60,
    sees: 'hero', song: 'the build', what: 'low from the court: the storm gathering over the stair, turning, sparking' },
  { at: 30.5, from: [0.5, -0.4, -1.2], to: [0.3, -0.9, -2.1], look: [0, FOOT + 1.3, BACK - 0.3], fov: 50,
    song: 'the peak', what: 'down the stair: the portal blooming blue in the doorway, the light at its height' },
  { at: 33.5, from: [0.6, 1.8, 2.5], to: [0.5, 1.7, 2.2], look: [0, -1.2, -4.8], fov: 50,
    sees: 'hero', song: 'the fade', what: 'over his shoulder: him watching the ruins alive below' },
  { at: 36.5, from: [-7.6, 4.6, 3.0], to: [-8.6, 5.6, 3.8], look: [0, -1.0, -2.6], fov: 50,
    song: 'the fade to silence', what: 'final wide: the ruins awake and lit; the views glide back to him' },
];
/** the shots with less motion asked for: four, still */
export const STILL_SHOTS = [0, 4, 6, 11] as const;

/** the hero's poses through it: each from when (s), eased in over how long (s) from the one before */
const POSE_KEYS: readonly (readonly [number, PoseName, number])[] = [
  [0, 'stand', 0.6], [1.7, 'belt', 0.7], [2.5, 'present', 1.0], [6.0, 'stand', 1.6], [12.9, 'shift', 0.5],
  [15.5, 'stand', 1.2], [27.3, 'brace', 1.0], [33.5, 'stand', 1.5],
];
/** his step back from the breaking seal: when, for how long (s), how far up the court (m) */
const STEP_BACK = { at: 13.0, for: 0.7, far: 0.25 } as const;

/** The key: taken out at his belt as his hand gets there (s), shown on his palm, lifted off it (s, m), hung there in
 *  its field, carried to before the lock along a slow arc (s, its middle raised, m, and how far before the lock it
 *  stops, m), into it, turned (rad), its glow let go. */
const KEY = {
  out: 2.15, shown: 3.4, lift: { at: 3.8, until: 5.4, rise: 0.32 }, fly: { at: 6.2, until: 10.4, arc: 1.2, before: 0.35 },
  inserted: 10.8, turn: { until: 11.6, by: Math.PI / 2 }, gone: { from: 11.8, at: 12.6 },
} as const;
/** the key's field: motes in a ring round it (m, turns a second) and drawn up to it from his palm as it lifts */
const FIELD = { ring: 0.16, spin: 1.3, motes: 26 } as const;
/** what wakes when (s on the song): the seal's rune, its breaking, the stones (each `step` after the one before, each
 *  `flies` s), the runes lit and the ruins' life, the lanterns, the rubble, the door, the storm's rise, hold and fade,
 *  the portal */
const WHEN = {
  seal: [10.9, 11.6], breaks: 13.0, stones: { at: 15.4, step: 0.3, flies: 2.6 }, runes: [19.5, 23.0],
  life: [19.5, 23.5], lanterns: [20.0, 23.4], rubble: [23.7, 26.3], open: [24.0, 27.0], storm: [27.3, 28.3, 33.0, 35.5],
  portal: [30.6, 32.4],
} as const;
/** when the seal's last light is gone (s on the song) */
const SEAL_GONE = WHEN.breaks + 0.6;
/** The seal's light on the door round it: how far before the lock (m), its strength at the rune's full glow, its reach
 *  (m), and whether it comes up with the rune (`eased` 0, the lab's: at once). Half a metre off at 9, on at once, it
 *  turned the whole door flat teal in one frame, its carving gone and the rune lost in it (from the owner, of a clip:
 *  "is this a bug ?"). Close to the stone it grazes the carving, which keeps its shadows */
export const SEAL_LIGHT = tunable('sealLight', { off: 0.16, intensity: 0.6, reach: 4, eased: 1 });
/** the burst's light as the seal breaks: how far before the lock (m), its strength and its reach (m) */
const BREAK_LIGHT = { off: 0.5, intensity: 9, reach: 6 } as const;
/** The seal's sparks and chips: the floor they fall to (m: the stair's landing; at the village's ground, 3 m over it,
 *  every one was held up there, a flat row of dots above the door) and how far before the lock its smoke is let go
 *  (m: at the door itself each puff was cut by it along a hard line) */
export const SEAL_BREAK = tunable('sealBreak', { ground: FOOT, smokeOff: 0.9 });
/** when the rubble floats aside (s on the song: `lab ruinswake` reads it frame by frame) */
export const RUBBLE_SPAN = WHEN.rubble;
/** the ruins' light through it (the frame's exposure, `liftScene`): each (s, k), eased between, from the dead ruins'
 *  gloom up as they wake to past their own at the portal, settling after */
const LIGHT_ARC: readonly (readonly [number, number])[] = [
  [0, 0.95], [11, 0.98], [13.2, 1.02], [19.5, 1.04], [23.5, 1.08], [30.6, 1.1], [32.6, 1.18], [36, 1.12],
  [39.85, 1.05],
];
/** where his head turns through it (s, what), each eased onto as it comes (`LOOK_EASE` a second) */
const LOOK_AT: readonly (readonly [number, LookTarget])[] = [
  [0, 'lock'], [1.6, 'hand'], [2.4, 'key'], [10.8, 'lock'], [15.3, 'stone'], [22.2, 'gate'], [23.6, 'door'],
  [27.3, 'storm'], [30.5, 'door'],
];
type LookTarget = 'lock' | 'hand' | 'key' | 'stone' | 'gate' | 'door' | 'storm';
const LOOK_EASE = 5;

/** smooth 0 to 1 over [a, b] */
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** softer still at both ends (0 to 1 over [a, b]) */
const softly = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** a waking under way: whose hero it's round, its clock (smoothed off the song's), whether the music carries it, its
 *  shot, where he stands, its one-off moments and lights, his head's look */
interface Waking {
  hero: Player; clock: SceneClock; t: number; music: boolean; still: boolean; shot: number; staged: Shot;
  /** the camera, following `staged` */
  cam: SceneCamera;
  stand: { x: number; z: number }; facing: number;
  /** what's been done of its one-off moments (a burst, a light), by name */
  done: Set<string>; lights: LightSlot[];
  /** the seal's light on the door while its rune glows, let go as that's gone (the pool's again, so not in `lights`) */
  sealLight: LightSlot | null;
  /** the lab's: its clock held at this time (s), none: it runs */
  held: number | null;
  /** the lab's: the song's clock stood in for (`lab ruinswake`'s smoothness, its clock stepped as the browser steps
   *  the AudioContext's) */
  fed: (() => number) | null;
  /** the turning hero's own game (it seized him) */
  own: boolean;
  /** where his head looks now (the world), eased onto what it's turned to */
  look: Vec3 | null;
}
let waking: Waking | null = null;
/** whether he's by the open ruins, their waiting song wanted (`RUINS_WAIT_AT`) */
let waiting = false;

/** Whether the waking plays now (for the lab and the village, which keep the object's use off meanwhile). */
export const wakingNow = (): boolean => waking !== null;

/** Whether the player asked for less motion. */
const lessMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The cutscene's clock moved on a frame (s): the lab's held time, else the song's (or the lab's stand-in for it)
 *  smoothed, else the frames' own. */
function stepClock(w: Waking, dt: number): number {
  if (w.held !== null) return (w.t = w.held);
  const source = w.fed ? w.fed() : w.music ? musicClock(WAKE_MUSIC.ruins) : null;
  return (w.t = w.clock.step(dt, source));
}

/** The waking begun round `hero` (`own`: this game's hero turned the key; else a partner's, watched). */
function begin(hero: Player, own: boolean): void {
  if (waking) return;
  const still = lessMotion(), music = musicReady(WAKE_MUSIC.ruins);
  if (music) cueMusic(WAKE_MUSIC.ruins);
  const at = world(0, 0, CRACK_OUT);
  G.player.seize(WAKE.for + 2);
  G.player.inScene = true;
  if (own) {
    G.player.pos.x = at.x;
    G.player.pos.z = at.z;
    G.player.facing = CRACK.facing + Math.PI;
  }
  waking = {
    hero, clock: new SceneClock(), t: 0, music, still, shot: -1,
    staged: { pos: new Vec3(), look: new Vec3(), fov: 50, glide: 6 }, cam: new SceneCamera(), stand: { x: at.x, z: at.z }, facing: hero.facing,
    done: new Set(), lights: [], sealLight: null, held: null, fed: null, own, look: null,
  };
  waking.cam.begin();
  // The arena ticks after the camera and arms. Have the opening shot ready for their first frame.
  stage(waking, shotAt(0, still), 0, 0);
  showUi(false);
  skipShown(true);
}

/** The waking ended: the views given back with a glide, the hero let go, the panels back, the ruins awake, and the
 *  music held off till he goes down or walks away. */
function finish(): void {
  const w = waking;
  if (!w) return;
  waking = null;
  RUINS_WAKE.look = null;
  w.hero.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  for (const light of w.lights) release(light);
  release(w.sealLight);
  w.cam.end(WAKE.back);
  showUi(true);
  waiting = true;
}

/** The shot playing at `t` (its index in `SHOTS`). */
function shotAt(t: number, still: boolean): number {
  const order = still ? STILL_SHOTS.map((k) => k) : SHOTS.map((_s, k) => k);
  let at = order[0];
  for (const k of order) if (SHOTS[k].at <= t) at = k;
  return at;
}

/** where the shot after `k` starts (the song's end after the last) */
function shotEnd(k: number, still: boolean): number {
  const order: number[] = still ? [...STILL_SHOTS] : SHOTS.map((_s, i) => i);
  const next = order[order.indexOf(k) + 1];
  return next === undefined ? WAKE.for : SHOTS[next].at;
}

const _a = new Vec3(), _b = new Vec3();
/** how far ahead of the key a shot that follows it looks (s): the look follows on two springs (sceneCamera.ts), each
 *  standing behind a steady motion by 2 / its rate, and looking at the key itself it trailed it down the stair to
 *  the frame's edge (`lab ruinswake --film`) */
export const KEY_FOLLOW = { lead: 4 / FOLLOW.look };
/** where the key was at the last frame a shot followed it, for its speed (null: none followed) */
let keyBefore: Vec3 | null = null;
const _lead = new Vec3();
/** The point a shot that follows the key looks at: the key, led by its speed over the springs' lag while the camera
 *  follows (a held shot is put in place, and looks at the key itself). */
function keyLookAt(w: Waking, dt: number, into: Vec3): Vec3 {
  into.copy(_key);
  if (w.held === null && keyBefore && dt > 0) into.addScaledVector(_lead.copy(_key).sub(keyBefore), KEY_FOLLOW.lead / dt);
  keyBefore = (keyBefore ?? new Vec3()).copy(_key);
  return into;
}

/** The camera on shot `k` at `t`: dollied from its start to its end over its span (still: held at its start). */
function stage(w: Waking, k: number, t: number, dt: number): void {
  const s = SHOTS[k], end = shotEnd(k, w.still), u = w.still ? 0 : ease(t, s.at, end) * 0.85 + (t - s.at) / (end - s.at) * 0.15;
  world(...s.from, _a);
  world(...s.to, _b);
  w.staged.pos.copy(_a).lerp(_b, Math.min(1, u));
  world(...s.look, _a);
  world(...(s.lookTo ?? s.look), _b);
  w.staged.look.copy(_a).lerp(_b, Math.min(1, u));
  // (a shot that follows the key looks at it where it was last placed, once it's out: its flight down the stair)
  if (s.track === 'key' && w.done.has('hung')) keyLookAt(w, dt, w.staged.look);
  else keyBefore = null;
  heldLook(w.staged.pos, w.staged.look);
  w.staged.fov = s.fov;
  // (the camera follows the shot on its springs, cutting directly to each new shot: sceneCamera.ts; a harness's held
  // clock puts it on at once)
  if (w.held !== null) w.cam.put(k, w.staged.pos, w.staged.look, w.staged.fov);
  else w.cam.follow(k, w.staged.pos, w.staged.look, w.staged.fov, dt);
  w.shot = k;
}

/** The pose he holds at `t`, his head turned to `look`. */
function poseAt(t: number, look: Vec3 | null, dt: number): PoseNow {
  let k = 0;
  while (k + 1 < POSE_KEYS.length && POSE_KEYS[k + 1][0] <= t) k++;
  const [at, to, over] = POSE_KEYS[k], from = k > 0 ? POSE_KEYS[k - 1][1] : to;
  const weight = Math.min(ease(t, 0, 0.8), 1 - ease(t, WAKE.for - 1.2, WAKE.for));
  return { from, to, mix: softly(t, at, at + over), weight, look, dt };
}

/** His right hand's place as last drawn (none: no hand). */
function handOf(hero: Player, into: Vec3): Vec3 | null {
  const hand = hero.model.joints?.handR;
  return hand ? hand.getWorldPosition(into) : null;
}

const _wrist = new Vec3(), _knuckles = new Vec3(), _joint = new Vec3(), _face = new Vec3(), _fingers = new Vec3();
/** the way his fingers point from his wrist, as the stair's yaw (rad), as `palmOf` last read it */
let palmYaw = Math.PI / 2;

/** The yaw in the stair's frame of a way in the world (rad: 0 along the stair's +x, a quarter turn down it), as the
 *  key's node turns. */
function yawInStair(way: Vec3): number {
  const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
  const x = c * way.x - s * way.z, z = s * way.x + c * way.z;
  return Math.atan2(-z, x);
}

/** Where the key's middle lies on his right palm as last drawn (the world): between his wrist and his knuckles, off
 *  the palm's face (a hand's +y runs down it to the fingers, its +z out of its back: models/hands.ts), the way his
 *  fingers point kept in `palmYaw`; a point before him if his model has no hands. */
function palmOf(hero: Player, into: Vec3): Vec3 {
  const hand = hero.model.hands?.R;
  if (hand) {
    hand.vis.updateWorldMatrix(true, false);
    hand.vis.getWorldPosition(_wrist);
    _knuckles.set(0, 0, 0);
    for (const finger of hand.f) _knuckles.add(finger.j[0].getWorldPosition(_joint));
    _knuckles.divideScalar(hand.f.length);
    _face.set(0, 0, -1).transformDirection(hand.vis.matrixWorld);
    palmYaw = yawInStair(_fingers.copy(_knuckles).sub(_wrist));
    return into.copy(_wrist).lerp(_knuckles, PALM.along).addScaledVector(_face, PALM.off);
  }
  if (handOf(hero, into)) return into;
  const f = hero.facing, fx = Math.sin(f), fz = Math.cos(f);
  return into.set(hero.pos.x + fx * 0.4 - fz * 0.2, 1.15, hero.pos.z + fz * 0.4 + fx * 0.2);
}

/** `from` turned `share` of the shortest way to `to` (rad). */
function turnToward(from: number, to: number, share: number): number {
  const way = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + way * share;
}

/** `off` m before the lock, toward the court, in the world */
const beforeLock = (off: number, into = new Vec3()): Vec3 =>
  world(0, FOOT + 1.55 * 0.62, BACK - 0.25 + 0.08 + 0.02 + off, into);
/** the lock as the stair's wake has it, in the world */
const lockAt = (into: Vec3): Vec3 => beforeLock(0, into);

const _palm = new Vec3(), _lock = new Vec3(), _mid = new Vec3(), _key = new Vec3(), _keyWorld = new Vec3();
/** where the key hangs off his palm once lifted (the world), kept as he lowers his hand, and its yaw there */
const _hung = new Vec3();
let hungYaw = Math.PI / 2;
/** the key's yaw down the stair, its tip toward the lock */
const INTO_LOCK = Math.PI / 2;
/** how fast the lifted key turns round the upright (rad/s) */
const KEY_SPIN = 0.9;
/** The key placed in the stair's frame, where its node is (keyAt's `at` is a world point, kept for its light). */
const _keyHere = new Vec3();
const keyInStair = (key: WakeLook['key']): WakeLook['key'] => key && { ...key, at: inStair(key.at, _keyHere) };

/** how far the key's light stands off it toward the camera (m) */
const KEY_LIGHT_OFF = 0.6;
const _toEye = new Vec3();
/** Where the key's light stands: off the key toward the camera (at the key with no camera). */
function keyLightAt(into: Vec3): Vec3 {
  into.copy(_key);
  const eye = G.camera?.position;
  if (!eye) return into;
  _toEye.copy(eye).sub(_key);
  const far = _toEye.length();
  return far > 1e-3 ? into.addScaledVector(_toEye, Math.min(KEY_LIGHT_OFF, far * 0.5) / far) : into;
}

/** the cutscene's fill: how far from the camera toward what it looks at (a share), how far over that (m), its reach
 *  (m) and its strength (by day, and more by night) */
const FILL = { toward: 0.55, over: 1.4, reach: 18, day: 4, night: 22 } as const;
const _fill = new Vec3();
/** The fill's strength at `t` in shot `k`: by the night, rising with the ruins' light, times the shot's own. */
const fillPeak = (t: number, k: number): number =>
  (FILL.day + FILL.night * (G.arena?.village?.night ?? 0)) * (0.6 + 0.4 * lightAt(t)) * (SHOTS[k].fill ?? 1);
/** Where the fill stands: between the shot's camera and what it looks at, raised. */
function fillAt(w: Waking, into: Vec3): Vec3 {
  into.copy(w.staged.pos).lerp(w.staged.look, FILL.toward);
  into.y += FILL.over;
  return into;
}

/** The key at `t`, in the world (null: not taken out yet, or gone). */
function keyAt(w: Waking, t: number): WakeLook['key'] {
  if (t < KEY.out || t >= KEY.gone.at) return null;
  lockAt(_lock);
  const glow = Math.min(0.25 + 0.75 * ease(t, KEY.shown - 0.4, KEY.lift.at), 1 - ease(t, KEY.gone.from, KEY.gone.at));
  // (in his hand as he brings it up from his belt, lying on his palm as he shows it)
  if (t < KEY.lift.at) {
    palmOf(w.hero, _palm);
    return { at: _key.copy(_palm), yaw: palmYaw, roll: PALM.flat, glow };
  }
  // (lifted off his palm in its field, turning slowly, hung there over where his hand was as he lowers it)
  if (t < KEY.fly.at) {
    if (t < KEY.lift.until || !w.done.has('hung')) palmOf(w.hero, _palm);
    const up = softly(t, KEY.lift.at, KEY.lift.until) * KEY.lift.rise;
    _key.copy(_palm).setY(_palm.y + up + Math.sin(t * 2.1) * 0.015);
    if (t >= KEY.lift.until && !w.done.has('hung')) {
      w.done.add('hung');
      _hung.copy(_key);
      hungYaw = palmYaw;
    }
    if (w.done.has('hung')) _key.copy(_hung).setY(_hung.y + Math.sin(t * 2.1) * 0.015);
    // (lying flat in its field, it turns slowly round the upright like a needle finding its north)
    const yaw = (w.done.has('hung') ? hungYaw : palmYaw) + (t - KEY.lift.at) * KEY_SPIN;
    return { at: _key, yaw, roll: PALM.flat, glow };
  }
  // (carried to before the lock as by a field: a slow arc, eased at both ends, swaying a little in it)
  const front = _mid.copy(_lock).setZ(_lock.z).add(world(0, 0, KEY.fly.before, _b).sub(world(0, 0, 0, _a)));
  if (!w.done.has('hung')) {
    palmOf(w.hero, _hung);
    _hung.y += KEY.lift.rise;
    hungYaw = palmYaw;
    w.done.add('hung');
  }
  const spun = hungYaw + (KEY.fly.at - KEY.lift.at) * KEY_SPIN;
  if (t < KEY.fly.until) {
    const u = softly(t, KEY.fly.at, KEY.fly.until), from = _hung;
    const cx = (from.x + front.x) / 2, cy = Math.max(from.y, front.y) + KEY.fly.arc, cz = (from.z + front.z) / 2;
    const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    _key.set(a * from.x + b * cx + c * front.x, a * from.y + b * cy + c * front.y, a * from.z + b * cz + c * front.z);
    const sway = Math.sin(Math.PI * u);
    _key.y += Math.sin(t * 2.6) * 0.04 * sway;
    // (carried, it turns its tip to the lock and rights itself, its bit hanging, as it comes)
    return { at: _key, yaw: turnToward(spun, INTO_LOCK, u), roll: PALM.flat * (1 - u), glow };
  }
  const into = softly(t, KEY.fly.until, KEY.inserted);
  _key.copy(front).lerp(_lock, into);
  return { at: _key, yaw: INTO_LOCK, roll: ease(t, KEY.inserted, KEY.turn.until) * KEY.turn.by, glow };
}

/** Each lost stone's share of its flight at `t` (0 lying, 1 home), one after another, overlapping. */
function stonesAt(t: number): number[] {
  return Array.from({ length: LOST_STONES }, (_s, i) => {
    const at = WHEN.stones.at + i * WHEN.stones.step;
    return Math.max(0, Math.min(1, (t - at) / WHEN.stones.flies));
  });
}

/** How far the seal's rune is lit at `t` (0 to 1): up as the key turns, out as it breaks. */
const sealAt = (t: number): number =>
  ease(t, WHEN.seal[0], WHEN.seal[1]) * (1 - ease(t, WHEN.breaks, SEAL_GONE));

/** What wakes at `t`, as the stair's wake reads it. */
export function lookAt(t: number, still: boolean, w: Waking | null = waking): WakeLook {
  const [s0, s1, s2, s3] = WHEN.storm;
  const storm = Math.min(ease(t, s0, s1), 1 - ease(t, s2, s3)) * (still ? 0.5 : 1);
  const share = (span: readonly [number, number]): number => Math.max(0, Math.min(1, (t - span[0]) / (span[1] - span[0])));
  return {
    life: ease(t, WHEN.life[0], WHEN.life[1]),
    runes: share(WHEN.runes),
    rubble: share(WHEN.rubble),
    lanterns: share(WHEN.lanterns),
    stones: stonesAt(t),
    seal: sealAt(t),
    open: ease(t, WHEN.open[0], WHEN.open[1]),
    portal: ease(t, WHEN.portal[0], WHEN.portal[1]),
    storm,
    key: w ? keyInStair(keyAt(w, t)) : null,
  };
}

/** The ruins' light at `t` (the frame's exposure). */
export function lightAt(t: number): number {
  let k = 0;
  while (k + 1 < LIGHT_ARC.length && LIGHT_ARC[k + 1][0] <= t) k++;
  const [a, ka] = LIGHT_ARC[k], [b, kb] = LIGHT_ARC[Math.min(k + 1, LIGHT_ARC.length - 1)];
  return b > a ? ka + (kb - ka) * ease(t, a, b) : ka;
}

const _target = new Vec3();
/** The point his head turns to at `t` (the world), or null where there's nothing to look at. */
function lookTargetAt(w: Waking, t: number, look: WakeLook): Vec3 | null {
  let k = 0;
  while (k + 1 < LOOK_AT.length && LOOK_AT[k + 1][0] <= t) k++;
  const what = LOOK_AT[k][1], stair = RUINS_WAKE.stair;
  switch (what) {
    case 'lock': return lockAt(_target);
    case 'hand': return handOf(w.hero, _target);
    case 'key': return look.key ? world(look.key.at.x, look.key.at.y, look.key.at.z, _target) : handOf(w.hero, _target);
    case 'stone': {
      // (the stone in flight latest begun; between two, the next to fly)
      const stones = look.stones as number[];
      let at = 0;
      for (let i = 0; i < stones.length; i++) if (stones[i] > 0 && stones[i] < 1) at = i;
      const mesh = stair?.wake.lost[at]?.mesh;
      return mesh ? world(mesh.position.x, mesh.position.y, mesh.position.z, _target) : lockAt(_target);
    }
    case 'gate': return world(0, 2.6, 0.5, _target);
    case 'door': return world(0, FOOT + 1.5, BACK, _target);
    case 'storm': return world(0, STORM_AT.up + 2.6, BACK + STORM_AT.out, _target);
  }
}

/** His look eased onto what he's turned to (a frame's step, `dt` s; held by the lab, it's there at once). */
function lookOn(w: Waking, t: number, dt: number, look: WakeLook): Vec3 | null {
  const target = lookTargetAt(w, t, look);
  if (!target) return w.look;
  if (!w.look) return (w.look = target.clone());
  const k = w.held !== null && dt <= 0 ? 1 : 1 - Math.exp(-LOOK_EASE * Math.max(dt, 1 / 120));
  return w.look.lerp(target, k);
}

/** The key's field: motes going round it in a ring, and drawn up to it from his palm as it lifts. */
function field(w: Waking, t: number, dt: number, key: Vec3): void {
  if (w.still) return;
  const lifting = t >= KEY.lift.at - 0.2 && t < KEY.lift.until + 0.4;
  const count = Math.min(6, Math.round(FIELD.motes * dt * (lifting ? 2 : 1) + Math.random() * 0.5));
  for (let n = 0; n < count; n++) {
    const a = t * FIELD.spin * Math.PI * 2 + Math.random() * Math.PI * 2, tilt = Math.random() - 0.5;
    const r = FIELD.ring * (0.8 + Math.random() * 0.4);
    particles.glow.spawn({
      x: key.x + Math.cos(a) * r, y: key.y + tilt * 0.06, z: key.z + Math.sin(a) * r,
      vx: -Math.sin(a) * 0.35, vy: 0.02, vz: Math.cos(a) * 0.35,
      life: 0.45 + Math.random() * 0.3, size: 0.03, sizeEnd: 0.005,
      color: col(0xffe7b0, 0.9), colorEnd: col(CHAMBER.vein, 0.1), gravity: 0, drag: 1.5,
    });
  }
  if (!lifting) return;
  // (threads of light drawn up from his palm into it)
  palmOf(w.hero, _palm);
  for (let n = 0; n < 2; n++) {
    const u = Math.random();
    particles.glow.spawn({
      x: _palm.x + (key.x - _palm.x) * u, y: _palm.y + (key.y - _palm.y) * u, z: _palm.z + (key.z - _palm.z) * u,
      vx: (key.x - _palm.x) * 0.8, vy: (key.y - _palm.y) * 0.8 + 0.05, vz: (key.z - _palm.z) * 0.8,
      life: 0.35, size: 0.022, sizeEnd: 0.004, color: col(0xbfefff, 0.9), colorEnd: col(0xffe7b0, 0.05), gravity: 0, drag: 0.5,
    });
  }
}

/** One-off moments, each once as the clock passes it: the key's light, the seal's break, each stone's lift and
 *  landing in dust and light, each lantern catching, the rubble floating aside, the door's dust, the lights held at the
 *  lock and the portal (pooled), the storm's sparks (none with less motion). */
function moments(w: Waking, t: number, dt: number): void {
  const once = (name: string, at: number, act: () => void): void => {
    if (t >= at && !w.done.has(name)) {
      w.done.add(name);
      act();
    }
  };
  lockAt(_lock);
  // (a soft cold fill the whole way, so the night's shots aren't black: its strength by the night, rising with the
  // ruins' light; round 23: it stands between each shot's camera and what it looks at, raised (`FILL`), as a set's
  // fill follows its shots: over the stair's head alone, the shots down the stair and on the lock stood near black)
  const shot = shotAt(t, w.still);
  once('fill', 0, () => {
    w.lights.push(flash({ color: 0xa9c4e8, intensity: fillPeak(t, shot), distance: FILL.reach, life: 1, hold: WAKE.for,
      follow: () => fillAt(w, _fill) }));
  });
  const fill = w.lights[0];
  if (fill && fill.life > 0) fill.peak = fillPeak(t, shot);
  // (the key lit as it's shown and carried down to the lock: the landing is dark till the runes light; the light stood
  // `KEY_LIGHT_OFF` m off it toward the camera, so its metal is lit from where it's seen: at its middle it lit the
  // key from inside, its faces to the eye dark)
  once('keyLight', KEY.shown, () => {
    w.lights.push(flash({ color: 0xffd9a0, intensity: 0.45, distance: 2, life: 0.4, hold: KEY.gone.at - KEY.shown,
      follow: () => keyLightAt(_keyWorld) }));
  });
  once('sealLight', WHEN.seal[0], () => {
    w.sealLight = flash({ color: CHAMBER.vein, intensity: 0, distance: SEAL_LIGHT.reach, life: 1, hold: WAKE.for,
      pos: beforeLock(SEAL_LIGHT.off) });
  });
  if (w.sealLight) {
    w.sealLight.peak = SEAL_LIGHT.intensity * (SEAL_LIGHT.eased ? sealAt(t) : 1);
    if (t >= SEAL_GONE) {
      release(w.sealLight);
      w.sealLight = null;
    }
  }
  once('break', WHEN.breaks, () => {
    w.lights.push(flash({ color: CHAMBER.vein, intensity: BREAK_LIGHT.intensity, distance: BREAK_LIGHT.reach,
      life: SEAL_GONE - WHEN.breaks, pos: beforeLock(BREAK_LIGHT.off) }));
    burst(_lock, { count: 60, color: 0xbfefff, intensity: 3, speed: 4, up: 1.4, life: 1.0, size: 0.13, gravity: 2,
      ground: SEAL_BREAK.ground });
    smokePuff(beforeLock(SEAL_BREAK.smokeOff), { count: 8, color: 0x8a8a90, alpha: 0.35, size: 0.8, sizeEnd: 2.2,
      life: 1.6, rise: 0.5 });
    debris(_lock, { count: 10, color: 0x6c6a64, speed: 3, ground: SEAL_BREAK.ground });
    stoneSounds.wake();
  });
  const lost = RUINS_WAKE.stair?.wake.lost;
  for (let i = 0; i < LOST_STONES; i++) {
    const at = WHEN.stones.at + i * WHEN.stones.step;
    once(`stone${i}`, at, () => {
      const from = RUINS_WAKE.fallen?.[i];
      if (!from) return;
      smokePuff(from, { count: 6, color: 0x6a655c, alpha: 0.45, size: 0.7, sizeEnd: 1.8, life: 1.4, rise: 0.4 });
      burst(from, { count: 14, color: 0xbfefff, intensity: 2, speed: 1.6, up: 1.6, life: 0.9, size: 0.09, gravity: 0 });
    });
    // (landing home: a puff of dust off its joints and a ring of light)
    once(`home${i}`, at + WHEN.stones.flies * FLIGHT.lands, () => {
      const home = lost?.[i]?.home.at;
      if (!home) return;
      const p = world(home.x, home.y, home.z);
      smokePuff(p, { count: 5, color: 0x8a857c, alpha: 0.4, size: 0.5, sizeEnd: 1.4, life: 1.1, rise: 0.2 });
      burst(p, { count: 12, color: 0xd8f6ff, colorEnd: 0x58c8ff, intensity: 2.5, speed: 2.2, up: 0.4, life: 0.6,
        size: 0.07, gravity: 0 });
    });
  }
  // (each lantern catching as the share of them lit passes it: a puff of warm light at its glass)
  const lamps = RUINS_WAKE.lamps ?? [];
  const look = RUINS_WAKE.look;
  const lit = look ? Math.round(look.lanterns * lamps.length) : 0;
  for (let i = 0; i < lit; i++) {
    once(`lamp${i}`, 0, () => {
      const p = lamps[i].getWorldPosition(new Vec3());
      burst(p, { count: 16, color: 0xffd9a0, colorEnd: 0xff9a40, intensity: 3, speed: 1.2, up: 0.6, life: 0.7,
        size: 0.08, gravity: 0 });
    });
  }
  // (round 25: the rubble floats aside, the door's nearest first: a soft dust as it lifts, the stone's grind, and
  // each piece trailing cold motes while it flies, `stairRubble.ts`; it burst to dust in a frame before)
  once('rubble', WHEN.rubble[0], () => {
    smokePuff(world(0, FOOT + 0.3, BACK + 0.9), { count: 8, color: 0x6a655c, alpha: 0.35, size: 0.9, sizeEnd: 2.2,
      life: 2.2, speed: 0.5, rise: 0.4 });
    stoneSounds.wake();
  });
  const pieces = RUINS_WAKE.stair?.rubbleAside ?? [];
  const share = Math.max(0, Math.min(1, (t - WHEN.rubble[0]) / (WHEN.rubble[1] - WHEN.rubble[0])));
  if (!w.still && share > 0 && share < 1) {
    for (const piece of pieces) {
      const k = flightOf(piece, share);
      if (k <= 0 || k >= 1 || Math.random() > dt * 10) continue;
      burst(piece.mesh.getWorldPosition(new Vec3()), { count: 2, color: 0xbfefff, colorEnd: 0x58c8ff, intensity: 1.6,
        speed: 0.35, up: 0.25, life: 0.9, size: 0.05, gravity: -0.2, spread: 0.25 });
    }
  }
  once('door', WHEN.open[0], () => stoneSounds.wake());
  if (t > WHEN.open[0] && t < WHEN.open[1] && Math.random() < dt * 4) {
    smokePuff(world((Math.random() - 0.5) * 2, FOOT + 0.2, BACK + 0.15), { count: 2, color: 0x6a655c, alpha: 0.35, size: 0.5, sizeEnd: 1.2 });
  }
  once('portalLight', WHEN.portal[0], () => {
    w.lights.push(flash({ color: CHAMBER.vein, intensity: 12, distance: 9, life: 1.2, hold: WAKE.for - WHEN.portal[0],
      pos: world(0, FOOT + 1.4, BACK + 0.8) }));
  });
  // (the storm's sparks: small, here and there round its bands, never a flash of the whole)
  const [s0, , s2] = WHEN.storm;
  if (!w.still && t > s0 + 0.5 && t < s2 && Math.random() < dt * 9) {
    const a = Math.random() * Math.PI * 2, r = 1.1 + Math.random() * 1.1, h = STORM_AT.up + 1.4 + Math.random() * 2.4;
    burst(world(Math.cos(a) * r, h, BACK + STORM_AT.out + Math.sin(a) * r), {
      count: 6, color: 0xe8fbff, colorEnd: 0x58c8ff, intensity: 3, speed: 2.4, up: 0.2, life: 0.35, size: 0.06, gravity: 0,
    });
  }
}

/** Each frame the village's ruins are drawn (their updater, `RUINS_WAKE.tick`): the waking stepped on its clock. */
function tick(dt: number): void {
  RUINS_WAKE.eye = G.camera?.position ?? null;
  labelDoor();
  const w = waking;
  if (!w) return;
  if (w.held === null && skipHeld()) {
    finish();
    return;
  }
  const t = stepClock(w, dt);
  if (t >= WAKE.for && w.held === null) {
    finish();
    return;
  }
  stage(w, shotAt(t, w.still), t, dt);
  const look = RUINS_WAKE.look = lookAt(t, w.still, w);
  w.hero.scenePose = poseAt(t, lookOn(w, t, dt, look), dt);
  liftScene(lightAt(t));
  if (w.own) {
    // (held where he stood, facing the door; a short step back from the seal as it breaks)
    const back = softly(t, STEP_BACK.at, STEP_BACK.at + STEP_BACK.for) * STEP_BACK.far;
    const at = world(0, 0, CRACK_OUT + back, _a);
    G.player.pos.x = at.x;
    G.player.pos.z = at.z;
    G.player.facing = CRACK.facing + Math.PI;
  }
  if (look.key && t >= KEY.shown) field(w, t, dt, world(look.key.at.x, look.key.at.y, look.key.at.z, _b));
  // (held by a harness too: each moment comes as its time is passed, so a held frame shows what a played one does)
  moments(w, t, dt);
}
RUINS_WAKE.tick = tick;
/** The ruins shown awake: this hero's door opened, or the ruins discovered with any hero (round 25, Kenneth's
 *  choice: "you only discover it once"); the way down is still this hero's own (`trialsLock`). */
const ruinsShown = (): boolean => ruinsOpen() || discovered('ruins');
RUINS_WAKE.isOpen = ruinsShown;

/** the stair's object, its name and verb as data has them, put back once the key has turned */
const crack = VILLAGE_OBJECTS.find((o) => o.id === 'crack');
const plain = crack && { name: crack.name, verb: crack.verb, at: crack.at, stand: crack.stand, reach: crack.reach, label: crack.label };
const door = world(0, 0, STAIR_BACK), landing = world(0, 0, STAIR_BACK + 1);
const portal = { at: [door.x, door.z] as [number, number], stand: [landing.x, landing.z] as [number, number], reach: 1.55, label: 1.96 };
on('trialsChanged', labelDoor);
/** The stair's object named for the key while it's in his hand and the door shut. */
function labelDoor(): void {
  if (!crack || !plain) return;
  // (sealed it's a door to try, not a stair to go down: its line then sends him to Hollis)
  // (shown awake, discovered with another hero, and shut to this one: the way down, its use saying why)
  const shut = !ruinsOpen(), keyed = shut && hasRuinsKey(), seen = shut && !keyed && discovered('ruins');
  // Move the actual interaction, including its click target and walk destination, with the prompt.
  const where = ruinsShown() ? portal : plain;
  crack.at = where.at;
  crack.stand = where.stand;
  crack.reach = where.reach;
  crack.label = where.label;
  crack.name = seen ? RUINS_KEY.way : shut ? RUINS_KEY.door : plain.name;
  crack.verb = keyed ? RUINS_KEY.verb : shut && !seen ? RUINS_KEY.tryIt : plain.verb;
  crack.verbOnly = keyed;
}

// (the key turned in the door by this game's hero: opened for good, the party told, the cutscene begun, once for the
// player: seen with another hero, the door opens at once and he goes down, round 25's game/discovered.ts)
onKeyTurned(() => {
  if (waking) return false;
  const seen = discovered('ruins');
  openRuins();
  if (isCoop()) sendTavern({ t: 'ruinsWoke' });
  if (seen) return true;
  discover('ruins');
  begin(G.player, true);
  return false;
});

// (a partner's hero turned his key: played round him if this game's hero is near and free, the ruins woken here for
// the visit either way)
onMessages(['ruinsWoke'], (_m, _from, by) => {
  if (G.mode !== 'menu' || G.arena?.room) return;
  const wasOpen = ruinsOpen();
  openRuinsForPage();
  const p = G.player, at = world(0, 0, 0);
  if (wasOpen || !by || waking || p.seized || G.arena.hallShown || inHall(p.pos.x, p.pos.z)
    || Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > PARTY_NEAR) return;
  // (seen once by this player, as his own waking: never again for him)
  if (discovered('ruins')) return;
  discover('ruins');
  begin(by, false);
});

/** How far his hero stands from the stair's head in the village (m), or null where he isn't in it (a room, a run). */
function fromStair(): number | null {
  const p = G.player?.pos;
  if (!p || G.mode !== 'menu' || G.arena?.room) return null;
  const head = world(0, 0, 0, _a);
  return Math.hypot(p.x - head.x, p.z - head.z);
}

/** Whether the ruins' waiting song is wanted now (`RUINS_WAIT_AT`): taken up within `near`, let go past `leave`. */
function waitingNow(): boolean {
  const away = fromStair();
  if (RUINS_WAIT_AT.off || waking || !ruinsShown() || away === null) return (waiting = false);
  // The plinths are only seven metres from the stair through the back wall. Keep the
  // track ready for the path outside, but clear the distance latch inside both halls.
  const { x, z } = G.player.pos;
  if (G.arena.hallShown || inHall(x, z)) return (waiting = false);
  if (away <= RUINS_WAIT_AT.near) waiting = true;
  else if (away > RUINS_WAIT_AT.leave) waiting = false;
  return waiting;
}

/** The music while the waking plays (its song, played once from its top), the ruins' waiting song by them open (none
 *  while paused), else none of its own. */
export function wakeMusic(): MusicWanted | null {
  if (waitingNow()) return { track: G.paused ? null : RUINS_WAIT, fade: RUINS_WAIT_AT.fade, ready: [RUINS_WAIT] };
  if (!waking || !waking.music) return null;
  return { track: WAKE_MUSIC.ruins, fade: FADE, ready: [WAKE_MUSIC.ruins, RUINS_WAIT] };
}

/** Whether the ruins' waiting song is wanted (for a harness: `lab ruinswake`, `lab cavemusic`). */
export const ruinsWaiting = (): boolean => waiting;

/** The tracks to keep decoded in the village: the waking's song while the key's in his hand and the door shut, so it
 *  starts with the cutscene, and the waiting song with it, or near the ruins open. */
export function wakeReady(): TrackId[] {
  if (hasRuinsKey() && !ruinsOpen() && !discovered('ruins')) return [WAKE_MUSIC.ruins, RUINS_WAIT];
  const away = fromStair();
  return ruinsShown() && away !== null && away < RUINS_WAIT_AT.ready ? [RUINS_WAIT] : [];
}

/** For a harness (`lab ruinswake`): the waking begun round this game's hero with its clock held at `t` (s), or moved
 *  on to `t`; null ends it. Nothing is saved (the door's state is the harness's to set). */
export function holdWake(t: number | null): void {
  if (t === null) {
    finish();
    return;
  }
  if (!waking) begin(G.player, true);
  if (waking) waking.held = t;
}

/** For a harness: the waking begun (if it isn't) running on its own clock, with `song` standing in for the music's
 *  clock (null: the frames' own); `lab ruinswake` steps it as the browser steps the AudioContext's. */
export function feedWake(song: (() => number) | null): void {
  if (!waking) begin(G.player, true);
  if (!waking) return;
  waking.held = null;
  waking.fed = song;
  waking.clock.reset();
}

/** For a harness: the shot the waking shows now (its index), its clock, what wakes, and where his head looks. */
export function wakeShown(): { shot: number; t: number; look: WakeLook | null; lookAt: Vec3 | null } | null {
  return waking && { shot: waking.shot, t: waking.t, look: RUINS_WAKE.look, lookAt: waking.look };
}

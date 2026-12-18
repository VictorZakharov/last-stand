// The Stone Chamber's waking (round 21, Kenneth: an arrival cutscene, the hero peeking out of the tunnel then walking
// out, and the chamber assembling to its song): it plays once, on his first way down, as he comes to the tunnel's
// mouth (not on every visit: each trial brings him back before the stone, and a scene of the way in at every entry
// would stand between him and the trial he came for; the chamber is woken for good as it begins, saved, so a
// cutscene cut short or a page closed leaves it awake). Cut to "chamber-awakening" (data/music.ts
// `WAKE_MUSIC.chamber`, 55.49 s) and timed by the music's own clock while it plays (`musicClock`), else the game's:
// sixteen shots, none longer than 4 s, the hero posed through all of it (entities/scenePose.ts) but for his walk
// out, walked by his own legs (`Player.sceneStep`). The chamber assembles as `LOOK` says (world/trials/chamberWake.ts):
// the towers and the Wardens rise out of the water, the kerb and the flagstones settle, the fall runs, the seam
// lights, the roof cracks; at the song's hit (`BEAM`, its onset measured at 34.011 s: `npm run music -- onsets
// src/audio/music/chamber-awakening.mp3 --near 34`) the beam strikes the stone, which rises off its altar, its
// shards waking one by one into their orbit with trails, its rings forming, a shockwave spreading over the altar;
// then all settles with the song's end. Space, Enter or a click skips it; with less motion asked for, four still
// shots, no shockwave. The page's panels and the world's labels go as it begins and come back as control returns.
// Round 22 (Kenneth: "not great animation... much bigger uplift"): its clock smoothed off the song's (`SceneClock`:
// the AudioContext's moves in chunks, and read raw every flying thing juddered); he stands near still, his head
// turned to what wakes (`LOOK_AT`); the crystals and the rim's lantern light where the kerb settled an inch; the
// shards leave their heap all at once in a burst and dance (world/trials/stone.ts `DANCE`: round the stone like a
// gyroscope, a vortex, a helix round him, a burst, home); and the chamber's light rises from its sleeping dark to
// past its own after the beam and settles (`LIGHT_ARC`).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { STONE } from '../data/houses/trials';
import { CAVE, WAKE_MUSIC, type TrackId } from '../data/music';
import { liftScene, type Shot } from '../core/renderer';
import { SceneCamera } from './sceneCamera';
import { heldLook } from './shotsHeld';
import { skipHeld, skipShown } from './sceneSkip';
import { cueMusic, musicClock, musicReady, type MusicWanted } from '../core/music';
import { stoneSounds } from '../core/sounds/stone';
import { burst, debris } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import { RIM_CRYSTALS, RIM_ORDER } from '../data/sunkenTrials';
import type { PoseName, PoseNow } from '../entities/scenePose';
import { CHAMBER_WAKE, type ChamberLook } from '../world/trials/chamberWake';
import { SceneClock } from './sceneClock';
import { SHARD_MIDDLE } from '../world/trials/stone';
import { guardReach, TUNNEL } from '../world/trials/shape';
import { CHAMBER } from '../data/sunkenTrials';
import { showUi } from './trialRise';
import { chamberAwake, wakeChamber } from './trialsQuest';

/** the cutscene's length (s: the song's) and how long the views take to glide back at its end (s) */
export const CHAMBER_WAKING = { for: 55.49, back: 1.8 } as const;
/** the beam's strike on the song (s: its onset there, measured) and how long it takes to reach its full (s); a
 *  harness's canary moves it (`lab chamberwake --canary beam`) */
export const BEAM = { at: 34.011, rise: 0.35 };
/** where it begins: within `near` m of the tunnel's mouth up its steps, and across it within `across` m */
const AT_MOUTH = { near: 1.2, across: 3 } as const;
/** where he peeks from (just inside the mouth), facing (rad: π faces the stone), and his walk out in legs, each from
 *  `at` to `end` (s) to `to` (z), a pause between: round 23 (Kenneth: "a few slow careful steps... not a stroll"),
 *  1.6 m/s, a quarter of his pace, 4.4 m out where it was 7 at 2.1 m/s, 14.5 m short of the stone */
const WALK = {
  from: TUNNEL.mouth + 0.3,
  facing: Math.PI,
  legs: [{ at: 6.2, end: 7.6, to: 14.3 }, { at: 8.5, end: 9.6, to: 12.5 }],
} as const;
/** when his walk begins and ends (s), and where he stands at its end (z) */
const WALKED = { at: WALK.legs[0].at, end: WALK.legs[WALK.legs.length - 1].end, to: WALK.legs[WALK.legs.length - 1].to };

/** The leg of his walk he's on at `t` and where it set off from, or null between legs and outside the walk. */
function legAt(t: number): { from: number; to: number; at: number; end: number } | null {
  let from: number = WALK.from;
  for (const leg of WALK.legs) {
    if (t >= leg.at && t < leg.end) return { from, ...leg };
    from = leg.to;
  }
  return null;
}

/** Where his walk has him at `t` (z), each leg eased along a straight line. */
function walkedTo(t: number): number {
  let z: number = WALK.from;
  for (const leg of WALK.legs) {
    if (t >= leg.end) z = leg.to;
    else if (t > leg.at) return z + (leg.to - z) * ((t - leg.at) / (leg.end - leg.at));
  }
  return z;
}
/** where the crystals' shot looks along the rim (rad round the island, the west) */
const KERB_AT = 0.9;

/** the song's last swell (s: its onset as `npm run music -- onsets` finds it), where the high shot over the floor
 *  cuts in and the floor answers the stone (round 23, Kenneth: "needs an event synced to the song") */
export const ANSWER = 51.072;
/** the floor's answer: how long its ripple of light runs out (s), and the rim's lantern where it hangs (the way round
 *  the island, rad: houses/trials.ts's lit one) */
const FLOOR_ANSWER = { runs: 2.2, lamp: Math.PI - 0.55 } as const;

/** the low shot on the water (round 23): when it cuts in (s, the song's onset), and the cold light on the water at the
 *  camera's back for its length (there the island's lights reach nothing: held at its full, let go as it cuts away;
 *  before it, its glow stood in the frame) */
const LOW_ON_WATER = { at: 27.301, light: [-19, -47, 13], strength: 240, reach: 60, held: 1.4, goes: 0.5 } as const;

/** the fall's shot (`SHOTS`' seventh): a cold light at the camera's shoulder on the chute and the wall round it for
 *  its length, cut in with the shot and let go as it cuts away (the fill alone left the far west wall at 0.049 of
 *  white on a phone, under `lab chamberwake`'s near black, the fall a thin line in the dark) */
const FALL_LIT = { at: 22, light: [-26, 7, -14], strength: 60, reach: 34, held: 3, goes: 0.5 } as const;

/** One shot: when it starts on the song (s), where the camera stands and what it looks at as it starts and as it ends
 *  (the chamber's frame, the stone at (0, 0, -2) and the tunnel's mouth at z 16.2; a dolly between, eased), its lens,
 *  and what the song does there. */
interface ShotDef {
  at: number;
  from: readonly [number, number, number]; to: readonly [number, number, number];
  look: readonly [number, number, number]; lookTo?: readonly [number, number, number];
  fov: number; song: string; what: string;
  /** what the shot is of, which must show in it (`lab chamberwake`'s shot frames): him, or the place */
  sees?: 'hero' | 'star';
  /** how far its look is drawn toward the dancing shards' middle (a share; round 23, Kenneth: "the camera follows a
   *  beat" of their journey) */
  track?: number;
}

/** what the star's shot looks at as it starts and as it ends: up the shaft toward the crack in the roof's cleft
 *  (`lightCrack` in world/trials/cavern.ts, at most 58 m up over the stone) */
const STAR_LOOK = { from: [0, 30, -2], to: [0, 52, -2] } as const;

/** the shots (round 21: many angles, none over about 5 s), each on its section of the song */
export const SHOTS: readonly ShotDef[] = [
  { at: 0, from: [0.7, 2.3, 19.6], to: [0.5, 2.1, 18.8], look: [0, 1.3, 12], fov: 50,
    sees: 'hero', song: 'the dark opening', what: 'behind him in the tunnel: the mouth ahead, the chamber dark beyond' },
  { at: 3.5, from: [2.6, 1.5, 11.6], to: [2.1, 1.45, 12.4], look: [0, 1.5, 16.4], fov: 42,
    sees: 'hero', song: 'the dark opening', what: 'from the island: him peeking out round the mouth' },
  { at: 7, from: [0.5, 2.4, 18.8], to: [0.4, 2.6, 14.6], look: [0, 0.8, 4], fov: 52,
    sees: 'hero', song: 'the first swell', what: 'behind him as he walks out, the sleeping chamber before him' },
  { at: 10.5, from: [3.0, 2.3, 13.4], to: [2.6, 2.4, 13.0], look: [-34, -6, 4], lookTo: [-34, 3, 4], fov: 52,
    sees: 'hero', song: 'the first swell', what: 'over his shoulder out over the drop: the towers rising out of the water' },
  { at: 14.5, from: [11, 3, -30], to: [11.4, 3.6, -31], look: [15, 5, -42], lookTo: [15, 13, -42], fov: 52,
    song: 'the build', what: 'from the rim: a Warden rising out of the water, his hood first' },
  { at: 18.5, from: [8.4, -7.8, -30], to: [14, -8.1, -31], look: [13, -9.5, -39.5],
    lookTo: [16.2, -9.5, -39.5], fov: 40,
    song: 'the build', what: 'the five carved signs on the Warden’s plinth kindle in sequence' },
  { at: 22, from: [-22, 3, -11], to: [-23.5, 4, -12], look: [-38, 6, -24], lookTo: [-38, 2, -24], fov: 48,
    song: 'the build', what: 'the fall beginning down its chute in the west wall' },
  { at: 25.5, from: [-34, 2.5, 5], to: [-35, 5.5, 4.5], look: [-44, 3, 3], lookTo: [-44, 10, 3], fov: 52,
    song: 'the climb', what: 'the seam lighting up the west wall, a crystal at a time' },
  // (round 23, Kenneth: "a short low-angle shot looking UP from near the water: the cliffs, the waterfall, the towers,
  // the light shaft, a bit of the water with its reflections", on the song's onset at 27.301 s)
  { at: LOW_ON_WATER.at, from: [-21, -55.4, 9], to: [-21.8, -54.9, 8.2], look: [-38, -46, -24], lookTo: [-38, -40, -24],
    fov: 66,
    song: 'the climb (its onset at 27.3 s)', what: 'low on the water, looking up: the towers out of it, their crystals, the cliffs' },
  { at: 29, from: [0.9, 1.1, 13.9], to: [0.8, 1.1, 13.7], look: [0, 7, -2], lookTo: [0, 9, -2], fov: 66,
    sees: 'hero', song: 'the climb (its hit at 29.8 s)', what: 'low past him, braced: the roof cracking open high over the stone' },
  // (round 28, Kenneth: the star at the top of the shaft shown before its light fires: looked at from the altar's
  // foot nearly straight up the shaft, it opens over the shot, and the beam strikes on the wide shot after it)
  { at: 32, from: [2.4, 1.0, 1.6], to: [2.0, 1.15, 1.0], look: STAR_LOOK.from, lookTo: STAR_LOOK.to, fov: 34,
    sees: 'star', song: 'the held breath', what: 'up the shaft from the altar\'s foot: the star in the roof opening, light gathering' },
  { at: BEAM.at, from: [9, 5, 9], to: [8, 4.6, 8], look: [0, 3, -2], fov: 55,
    track: 0.35, song: 'the hit (34.011 s)', what: 'wide: the beam striking, every shard lifting off its heap on its arc' },
  { at: 37.5, from: [3.2, 2.6, 2.4], to: [2.6, 3.4, 1.6], look: [0, 2.4, -2], lookTo: [0, 3.4, -2], fov: 52,
    track: 0.5, song: 'the release', what: 'close on the stone: the shards spun up into a vortex over it, trails behind' },
  { at: 41.5, from: [3.4, 2.6, 15.4], to: [3.0, 2.8, 14.8], look: [0, 1.5, 12.5], fov: 58, track: 0.4,
    sees: 'hero', song: 'the release', what: 'beside him: the shards flown to him, circling him in a helix, then out' },
  { at: 45, from: [-6, 3, 4], to: [-4.5, 3.6, 2.6], look: [0, 2.6, -1], fov: 58,
    track: 0.5, song: 'the release', what: 'round the stone: the shards spiralling home to their orbits, its rings forming' },
  { at: 49, from: [0.6, 1.8, 10.4], to: [0.5, 1.75, 10.7], look: [0, 1.6, 12.5], fov: 40,
    sees: 'hero', song: 'the settling', what: 'his face, the stone\'s light on it' },
  { at: ANSWER, from: [10, 14, 16], to: [12, 16, 20], look: [0, 2, -2], fov: 55, song: 'the fade to silence (its swell at '
    + '51.072 s)', what: 'final wide: the floor answering, light running out over its flagstones; the views glide back' },
];
/** the shots kept with less motion asked for: fewer cuts, each held still */
export const STILL_SHOTS = [2, 7, 11, 16] as const;

/** the hero's poses through it, all but still (round 22): each from when (s), eased in over `POSE_EASE` */
const POSE_KEYS: readonly (readonly [number, PoseName])[] = [
  [0, 'peek'], [9.7, 'stand'], [29.4, 'brace'], [36, 'stand'], [44, 'shift'], [45.5, 'stand'],
];
const POSE_EASE = 1.0;
/** where his head turns through it (s, a point of the chamber, or 'shards': where the dance's shards are), eased onto
 *  each as it comes (`LOOK_EASE` a second) */
const LOOK_AT: readonly (readonly [number, readonly [number, number, number] | 'shards'])[] = [
  [0, [0, 1.6, -2]], [9.8, [-34, 0, 4]], [14.5, [15, 10, -42]], [18.5, [15, -9.5, -39.5]], [22, [-38, 6, -24]],
  [25.5, [-44, 6, 3]], [29, [0, 14, -2]], [33, [0, 20, -2]], [34.4, [0, 2.4, -2]], [38.6, 'shards'], [44.3, 'shards'],
  [45.5, [0, 2.6, -2]],
];
const LOOK_EASE = 3.5;
/** the chamber's light (the frame's exposure, `liftScene`) through it: each (s, k), eased between: its sleeping dark,
 *  lifting with the crystals and the seam, at its fullest after the beam, settling to its own */
const LIGHT_ARC: readonly (readonly [number, number])[] = [
  [0, 0.86], [10, 0.9], [18.5, 0.95], [22, 1.0], [29, 1.07], [34.0, 1.1], [35.4, 1.2], [40, 1.2], [48, 1.08],
  [55.49, 1.0],
];

/** When each part wakes (s, from and to): the towers, the Wardens, the crystals (from the island's rim out), the
 *  rim's lantern, the fall, the seam, the roof's crack; the stone's veins and rise after the beam, every shard off its
 *  heap at once (`shards`) and its dance (from `dance`, world/trials/stone.ts's `DANCE`), its rings, the shockwave. */
const WHEN = {
  towers: [7, 13.5], statues: [10, 17], crystals: [19.1, 21.6], lantern: [20.4, 21.4], fall: [21, 25], seam: [24, 29],
  crack: [29.82, 33.4], veins: [BEAM.at, 36], afloat: [34.3, 38], shards: [34.3, 36.0], dance: 34.3, rings: [44, 48],
  shock: [34.4, 36.4],
} as const;
/** For a harness (`lab chamberwake --canary dance`): the shards woken as round 21 woke them, one by one every 1.4 s
 *  with no dance. */
export const OLD_SHARDS = { on: false };
/** when the dance flings its shards out from round him (s), for its burst of light */
const FLUNG = WHEN.dance + 9.7;

const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** A share rising linearly from `a` to `b` (0 before, 1 after). */
const along = (t: number, a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)));

/** a waking under way: when it began, whether the music carries its clock, its shot, its one-off moments and lights,
 *  the lab's held clock */
interface Waking {
  clock: SceneClock; t: number; music: boolean; still: boolean; shot: number; staged: Shot;
  /** the camera, following `staged` */
  cam: SceneCamera;
  done: Set<string>; lights: LightSlot[]; held: number | null;
  /** the lab's stand-in for the song's clock (`lab chamberwake`'s smoothness), none: the song's */
  fed: (() => number) | null;
  /** where his head looks now (the world), eased onto what it's turned to */
  look: Vec3 | null;
}
let waking: Waking | null = null;

/** Whether the waking plays now. */
export const chamberWakingNow = (): boolean => waking !== null;

/** Whether the player asked for less motion. */
const lessMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The cutscene's clock moved on a frame (s): the lab's held time, else the song's (or the lab's stand-in for it)
 *  smoothed, else the frames' own. */
function stepClock(w: Waking, dt: number): number {
  if (w.held !== null) return (w.t = w.held);
  const source = w.fed ? w.fed() : w.music ? musicClock(WAKE_MUSIC.chamber) : null;
  return (w.t = w.clock.step(dt, source));
}

/** The waking begun: the chamber woken for good (saved), the hero seized at the tunnel's mouth, the music cued. */
function begin(saved: boolean): void {
  if (waking) return;
  if (saved) wakeChamber();
  const still = lessMotion(), music = musicReady(WAKE_MUSIC.chamber);
  if (music) cueMusic(WAKE_MUSIC.chamber);
  G.player.seize(CHAMBER_WAKING.for + 2);
  G.player.inScene = true;
  G.player.pos.x = 0;
  G.player.pos.z = WALK.from;
  G.player.facing = WALK.facing;
  waking = {
    clock: new SceneClock(), t: 0, music, still, shot: -1, staged: { pos: new Vec3(), look: new Vec3(), fov: 50, glide: 6 },
    cam: new SceneCamera(),
    done: new Set(), lights: [], held: null, fed: null, look: null,
  };
  waking.cam.begin();
  _tracked.copy(SHARD_MIDDLE);
  // The room ticks after the camera and arms. Have the opening shot ready for their first frame.
  stage(waking, shotAt(0, still), 0, 0);
  showUi(false);
  skipShown(true);
}

/** The waking ended: the views given back with a glide, the hero let go where he stands, the panels back. */
function finish(): void {
  const w = waking;
  if (!w) return;
  waking = null;
  CHAMBER_WAKE.look = null;
  G.player.scenePose = null;
  G.player.sceneStep = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  for (const light of w.lights) release(light);
  w.cam.end(CHAMBER_WAKING.back);
  showUi(true);
}

/** The shot order played (still: the few kept). */
const orderOf = (still: boolean): number[] => (still ? [...STILL_SHOTS] : SHOTS.map((_s, k) => k));

/** The shot playing at `t` (its index in `SHOTS`). */
function shotAt(t: number, still: boolean): number {
  const order = orderOf(still);
  let at = order[0];
  for (const k of order) if (SHOTS[k].at <= t) at = k;
  return at;
}

/** Where the shot after `k` starts (the song's end after the last). */
export function shotEnd(k: number, still: boolean): number {
  const order = orderOf(still);
  const next = order[order.indexOf(k) + 1];
  return next === undefined ? CHAMBER_WAKING.for : SHOTS[next].at;
}

const _a = new Vec3(), _b = new Vec3();
/** the shards' middle as a shot that tracks it looks at, and how fast that follows it (1/s) */
const _tracked = new Vec3(), TRACK = { rate: 0.8, most: 0.8 };
const _toward = new Vec3();
/** The tracked middle moved on toward the shards' (at once where the clock is held): eased, never faster than
 *  `TRACK.most` m/s. */
function trackShards(held: boolean, dt: number): void {
  if (held) {
    _tracked.copy(SHARD_MIDDLE);
    return;
  }
  _toward.copy(SHARD_MIDDLE).sub(_tracked).multiplyScalar(1 - Math.exp(-TRACK.rate * dt));
  const step = _toward.length(), most = TRACK.most * dt;
  _tracked.add(step > most ? _toward.multiplyScalar(most / step) : _toward);
}
/** The camera on shot `k` at `t`: dollied from its start to its end over its span (still: held at its start). */
function stage(w: Waking, k: number, t: number, dt: number): void {
  const s = SHOTS[k], end = shotEnd(k, w.still);
  const u = w.still ? 0 : Math.min(1, ease(t, s.at, end) * 0.85 + ((t - s.at) / (end - s.at)) * 0.15);
  w.staged.pos.copy(_a.set(...s.from)).lerp(_b.set(...s.to), u);
  w.staged.look.copy(_a.set(...s.look)).lerp(_b.set(...(s.lookTo ?? s.look)), u);
  // (the shards' middle followed slowly: as they dance it swings round metres a second, and looked at up close the
  // camera turned 141 degrees a second, round 28)
  trackShards(w.held !== null, dt);
  if (s.track) w.staged.look.lerp(_tracked, s.track);
  heldLook(w.staged.pos, w.staged.look);
  w.staged.fov = s.fov;
  // (the camera follows the shot on its springs, cutting directly between shots: sceneCamera.ts; a harness's held
  // clock puts it on at once)
  if (w.held !== null) w.cam.put(k, w.staged.pos, w.staged.look, w.staged.fov);
  else w.cam.follow(k, w.staged.pos, w.staged.look, w.staged.fov, dt);
  w.shot = k;
}

/** The pose he holds at `t`, his head turned to `look`: none while he walks out on his own legs, eased off at the
 *  end. */
function poseAt(t: number, look: Vec3 | null, dt: number): PoseNow {
  let k = 0;
  while (k + 1 < POSE_KEYS.length && POSE_KEYS[k + 1][0] <= t) k++;
  const [at, to] = POSE_KEYS[k], from = k > 0 ? POSE_KEYS[k - 1][1] : to;
  const walking = Math.min(ease(t, WALKED.at - 0.4, WALKED.at), 1 - ease(t, WALKED.end, WALKED.end + 0.5));
  const arms = ease(t, 0, 0.8);
  const weight = Math.min(arms, 1 - walking);
  // (his legs his own through the walk, his arms still at ease: round 24, let go they took the weapon's carry)
  // Follow the tower with a small turn from the chest. Ease back before looking across to the Warden.
  const shoulderTurn = 0.21 * ease(t, 10, 11.8) * (1 - ease(t, 13.6, 15.4));
  return { from, to, mix: ease(t, at, at + POSE_EASE), weight, arms, look, dt, shoulderTurn, gazeWeight: arms };
}

const _target = new Vec3();
/** The point his head turns to at `t` (the chamber's frame is the world's). */
function lookTargetAt(t: number): Vec3 {
  let k = 0;
  while (k + 1 < LOOK_AT.length && LOOK_AT[k + 1][0] <= t) k++;
  const what = LOOK_AT[k][1];
  if (k === 1) return _target.set(-34, -1 + 9 * ease(t, 10.5, 13.8), 4);
  if (what !== 'shards') return _target.set(...what);
  // (the middle of the dancing shards, as last drawn)
  return _target.copy(SHARD_MIDDLE);
}

/** His look eased onto what he's turned to (a frame's step, `dt` s; held by the lab, it's there at once). */
function lookOn(w: Waking, t: number, dt: number): Vec3 {
  const target = lookTargetAt(t);
  if (!w.look) return (w.look = target.clone());
  const k = w.held !== null && dt <= 0 ? 1 : 1 - Math.exp(-LOOK_EASE * Math.max(dt, 1 / 120));
  return w.look.lerp(target, k);
}

/** The chamber's light at `t` (the frame's exposure). */
export function chamberLightAt(t: number): number {
  let k = 0;
  while (k + 1 < LIGHT_ARC.length && LIGHT_ARC[k + 1][0] <= t) k++;
  const [a, ka] = LIGHT_ARC[k], [b, kb] = LIGHT_ARC[Math.min(k + 1, LIGHT_ARC.length - 1)];
  return b > a ? ka + (kb - ka) * ease(t, a, b) : ka;
}

/** What wakes at `t` (`still`: no shockwave). */
export function lookAt(t: number, still: boolean): ChamberLook {
  const span = (w: readonly [number, number]): number => along(t, w[0], w[1]);
  return {
    towers: span(WHEN.towers), statues: span(WHEN.statues), crystals: span(WHEN.crystals), lantern: span(WHEN.lantern),
    fall: span(WHEN.fall), seam: span(WHEN.seam), crack: span(WHEN.crack),
    stone: {
      // (the beam none before its strike, to the frame: `lab chamberwake` holds its first frame to the song's hit)
      beam: t < BEAM.at ? 0 : Math.max(0.02, along(t, BEAM.at, BEAM.at + BEAM.rise)),
      // (every shard off its heap at once, in a burst: round 22, "not rock by rock")
      veins: span(WHEN.veins), afloat: span(WHEN.afloat), rings: span(WHEN.rings),
      shards: OLD_SHARDS.on ? Array.from({ length: 9 }, (_v, k) => along(t, 35 + k * 1.4, 36.6 + k * 1.4)) : span(WHEN.shards),
      shock: still ? 0 : t < WHEN.shock[0] ? 0 : span(WHEN.shock),
      ripple: t < ANSWER ? 0 : along(t, ANSWER, ANSWER + FLOOR_ANSWER.runs),
      dance: still || OLD_SHARDS.on || t < WHEN.dance ? -1 : t - WHEN.dance,
    },
  };
}

/** Its one-off moments, each once as its time is passed: motes off each crystal cluster as it lights, grit off the
 *  cracking roof, the strike's light swelling on the stone (pooled, a single rise and fall: nothing flashes), the
 *  shards' burst off the heap and their flinging out from round him, the stone's grind. */
/** the cutscene's fill: how far from the camera toward what it looks at (a share, at most `most` m), how far over
 *  that (m), its reach (m) and its strength */
const FILL = { toward: 0.5, most: 9, over: 1.4, reach: 18, strength: 18 } as const;
const _fill = new Vec3();
/** The light gathering in the held breath: from `from` s it swells to `most` times the fill by the beam, and is let
 *  go over `after` s once the beam has struck (its own light takes over). */
const GATHER = { from: 31.5, most: 1.8, after: 1.5 } as const;
/** How far the held breath's light has gathered at `t` (0 to 1). */
const gathered = (t: number): number => t < BEAM.at ? ease(t, GATHER.from, BEAM.at) : 1 - ease(t, BEAM.at, BEAM.at + GATHER.after);
/** The fill's strength at `t`, rising with the chamber's light and with the held breath's gathering. */
const fillPeak = (t: number): number =>
  FILL.strength * (0.6 + 0.4 * chamberLightAt(t)) * (1 + (GATHER.most - 1) * gathered(t));
/** Where the fill stands: between the shot's camera and what it looks at (no further than `FILL.most`), raised. */
function fillAt(w: Waking, into: Vec3): Vec3 {
  into.copy(w.staged.look).sub(w.staged.pos);
  const far = into.length();
  into.multiplyScalar(far > 0 ? Math.min(far * FILL.toward, FILL.most) / far : 0).add(w.staged.pos);
  into.y += FILL.over;
  return into;
}

function moments(w: Waking, t: number): void {
  const once = (name: string, at: number, run: () => void): void => {
    if (t >= at && !w.done.has(name)) {
      w.done.add(name);
      run();
    }
  };
  // (round 23: a soft cold fill the whole way, between each shot's camera and what it looks at and raised (`FILL`),
  // as a set's fill follows its shots: the sleeping chamber's shots out over the drop and on him stood near black)
  once('fill', 0, () => {
    w.lights.push(flash({ color: 0xa9c4e8, intensity: fillPeak(t), distance: FILL.reach, life: 1,
      hold: CHAMBER_WAKING.for, follow: () => fillAt(w, _fill) }));
  });
  const fill = w.lights[0];
  if (fill && fill.life > 0 && w.done.has('fill')) fill.peak = fillPeak(t);
  // (the crystals among the rocks catching, round the rim one after another: a soft burst of their light at each)
  for (const [k, index] of RIM_ORDER.entries()) {
    once(`crystal${k}`, WHEN.crystals[0] + 0.6 + k * 0.5, () => {
      const a = RIM_CRYSTALS[index], r = guardReach(a) - 1.2;
      burst({ x: Math.sin(a) * r, y: 0.9, z: Math.cos(a) * r }, { count: 22, color: CHAMBER.core, colorEnd: CHAMBER.vein,
        intensity: 2.5, speed: 1.6, up: 1.4, life: 1.1, size: 0.09, gravity: -0.4 });
    });
  }
  once('water', LOW_ON_WATER.at, () => {
    const [x, y, z] = LOW_ON_WATER.light;
    w.lights.push(flash({ color: 0x9fcfff, intensity: LOW_ON_WATER.strength, distance: LOW_ON_WATER.reach,
      life: LOW_ON_WATER.goes, hold: LOW_ON_WATER.held, pos: { x, y, z } }));
  });
  once('fallLit', FALL_LIT.at, () => {
    const [x, y, z] = FALL_LIT.light;
    w.lights.push(flash({ color: 0xa9c4e8, intensity: FALL_LIT.strength, distance: FALL_LIT.reach,
      life: FALL_LIT.goes, hold: FALL_LIT.held, pos: { x, y, z } }));
  });
  once('roof', WHEN.crack[0], () => debris({ x: STONE.x, y: 30, z: STONE.z }, { color: 0x6e6a66, count: 18 }));
  once('strike', BEAM.at, () => {
    // (one swell and fall over 3 s: nothing flashes)
    w.lights.push(flash({ color: 0xb8dcff, intensity: 40, distance: 16, life: 3, hold: 0.4,
      pos: { x: STONE.x, y: 3, z: STONE.z } }));
    stoneSounds.wake();
  });
  once('rise', WHEN.afloat[0], () => {
    stoneSounds.stir();
    // (every shard off its heap at once: a burst of light and grit from the altar)
    burst({ x: STONE.x, y: 1.4, z: STONE.z }, { count: 70, color: 0xdff6ff, colorEnd: CHAMBER.vein, intensity: 3,
      speed: 5, up: 2.4, life: 1.0, size: 0.11, gravity: 1.5 });
    debris({ x: STONE.x, y: 1.2, z: STONE.z }, { color: 0x6e6a66, count: 14, speed: 4 });
  });
  // (the floor answering at the song's last swell: motes rising off the flagstones in a ring round the stone, every
  // rim crystal's cluster flaring, the lantern swelling once and settling: nothing flashes)
  once('answer', ANSWER, () => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, r = 4 + (k % 3) * 2.5;
      burst({ x: Math.sin(a) * r, y: 0.15, z: STONE.z + Math.cos(a) * r }, { count: 10, color: CHAMBER.core,
        colorEnd: CHAMBER.vein, intensity: 2, speed: 0.6, up: 1.6, life: 1.8, size: 0.07, gravity: -0.5 });
    }
    for (let k = 0; k < 6; k++) {
      const a = KERB_AT + 0.4 - k * 0.55, r = guardReach(a) - 1.2;
      burst({ x: Math.sin(a) * r, y: 0.9, z: Math.cos(a) * r }, { count: 16, color: CHAMBER.core, colorEnd: CHAMBER.vein,
        intensity: 2.5, speed: 1.2, up: 1.6, life: 1.4, size: 0.08, gravity: -0.4 });
    }
    const lamp = FLOOR_ANSWER.lamp, reach = guardReach(lamp) - 0.92;
    w.lights.push(flash({ color: 0xffa850, intensity: 30, distance: 12, life: 2.4, hold: 0.3,
      pos: { x: Math.sin(lamp) * reach, y: 2.05, z: Math.cos(lamp) * reach } }));
  });
  once('flung', FLUNG, () => {
    const p = G.player.pos;
    burst({ x: p.x, y: 1.4, z: p.z }, { count: 60, color: 0xdff6ff, colorEnd: CHAMBER.vein, intensity: 2.6, speed: 6,
      up: 1.2, life: 0.8, size: 0.09, gravity: 0 });
    stoneSounds.stir();
  });
}

/** Each frame the chamber's room is drawn (its updater, `CHAMBER_WAKE.tick`): begun at the mouth while it sleeps, and
 *  stepped on its clock. */
function tick(dt: number): void {
  const p = G.player;
  if (!waking && !chamberAwake() && G.arena?.room === 'trials' && !p.seized) {
    if (p.pos.z < TUNNEL.mouth + AT_MOUTH.near && p.pos.z > TUNNEL.mouth - 1 && Math.abs(p.pos.x) < AT_MOUTH.across) {
      begin(true);
    }
  }
  const w = waking;
  if (!w) return;
  if (G.arena?.room !== 'trials') {
    finish();
    return;
  }
  if (w.held === null && skipHeld()) {
    finish();
    return;
  }
  const t = stepClock(w, dt);
  if (t >= CHAMBER_WAKING.for && w.held === null) {
    finish();
    p.readyAfterScene(CHAMBER_WAKING.back);
    return;
  }
  stage(w, shotAt(t, w.still), t, dt);
  CHAMBER_WAKE.look = lookAt(t, w.still);
  p.scenePose = poseAt(t, lookOn(w, t, dt), dt);
  liftScene(chamberLightAt(t));
  // (held at the mouth peeking, walked out on his own legs a leg at a time, then held where he stopped, facing the
  // stone; each leg's step aimed at where its line has him, so he ends each where it ends)
  const leg = legAt(t);
  const behind = walkedTo(t) - p.pos.z;
  p.sceneStep = leg ? _walk.set(0, 0, (leg.to - leg.from) / (leg.end - leg.at) + behind * LEG_CATCH) : null;
  // (off a leg, or held by the lab, he stands where the walk has him)
  if (w.held !== null || !leg) p.pos.z = walkedTo(t);
  p.pos.x = 0;
  p.facing = WALK.facing;
  moments(w, t);
}
const _walk = new Vec3();
/** how hard a leg's step pulls him back onto its line (1/s): his own steering lags the step a little */
const LEG_CATCH = 2;
CHAMBER_WAKE.tick = tick;
CHAMBER_WAKE.isAwake = chamberAwake;

/** The music while the waking plays (its song, played once from its top), else none of its own. */
export function chamberWakeMusic(): MusicWanted | null {
  if (!waking || !waking.music) return null;
  return { track: WAKE_MUSIC.chamber, fade: { in: 0.05, out: 1.2 }, ready: [WAKE_MUSIC.chamber, CAVE.chamber] };
}

/** The tracks to keep decoded below: the waking's song while the chamber sleeps, so it starts with the cutscene. */
export function chamberWakeReady(): TrackId[] {
  return chamberAwake() ? [] : [WAKE_MUSIC.chamber];
}

/** For a harness (`lab chamberwake`): the waking begun with its clock held at `t` (s), or moved on to `t`; null ends
 *  it. Nothing is saved (the chamber's state is the harness's to set). */
export function holdChamberWake(t: number | null): void {
  if (t === null) {
    finish();
    return;
  }
  if (!waking) begin(false);
  if (waking) waking.held = t;
}

/** For a harness: the waking begun (if it isn't) running on its own clock, with `song` standing in for the music's
 *  clock (null: the frames' own); `lab chamberwake` steps it as the browser steps the AudioContext's. */
export function feedChamberWake(song: (() => number) | null): void {
  if (!waking) begin(false);
  if (!waking) return;
  waking.held = null;
  waking.fed = song;
  waking.clock.reset();
}

/** For a harness: the shot the waking shows now (its index), its clock, whether the music carries it, what wakes,
 *  and where his head looks. */
export function chamberWakeShown(): {
  shot: number; t: number; music: boolean; look: ChamberLook | null; lookAt: Vec3 | null;
} | null {
  return waking && { shot: waking.shot, t: waking.t, music: waking.music, look: CHAMBER_WAKE.look, lookAt: waking.look };
}

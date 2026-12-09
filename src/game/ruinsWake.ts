// The ruins woken by the Sunken Key (round 20, Kenneth: "when you go to Hollis and you use the key, small cutscene of
// the ruins starting to form... magical music, should be very cool looking"; "First key to door... make the key float
// on its own, almost like some sort of forcefield/magnetic thing from the hand. Then everything alives itself: stones
// build back up, door opens, some large magical storm of sorts unlocks the door's portal, blue magical effect thing...
// the ruins' signs also glow up one by one. Make sure the cutscene has lots of cuts as well... Make sure the character
// is also posing during all of this").
// E at the sunken stair with the key in hand (game/trialsQuest.ts's lock turns it here): the door is opened for good at
// once (saved: a cutscene cut short or a page closed leaves it open), every partner told (`ruinsWoke`), and the
// cutscene plays, cut to "The First Light Below" (data/music.ts `WAKE_MUSIC.ruins`, 39.85 s) and timed by the music's
// own clock while it plays (`musicClock`), else the game's: twelve shots, none longer than 4 s, each on a section of
// the song (`SHOTS`), the hero posed through it (entities/scenePose.ts), what wakes as `LOOK` says (the stair's wake,
// world/trials/stairWake.ts, read by the ruins' updater through `RUINS_WAKE`). Space, Enter or a click skips it to its
// end; with less motion asked for, four still shots and no storm's sparks. The page's panels and the world's labels go
// as it begins and come back as control returns (trialRise.ts's `showUi`). The key is kept, a keepsake: what it opened
// stays open, and nothing else asks for it (data/trials.ts `RUINS_KEY`).
// Co-op: the turn is judged by the turning hero's own game alone (its hero, `dealsDamage`'s rule: his key, his door);
// a partner's game hears it and, its hero in the village near the ruins and free, plays the same cutscene round the
// partner's hero, and wakes its ruins for the visit (`openRuinsForPage`: its own hero's quest is his own).
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { CRACK, CRACK_OUT, RUINS_KEY } from '../data/trials';
import { WAKE_MUSIC, type TrackId } from '../data/music';
import { VILLAGE_OBJECTS } from '../data/village';
import { CHAMBER } from '../data/trials';
import { stageCamera, type Shot } from '../core/renderer';
import { spendPress, wasPressed } from '../core/input';
import { cueMusic, musicClock, musicReady, type MusicWanted } from '../core/music';
import { stoneSounds } from '../core/sounds/stone';
import { burst, debris, smokePuff } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import { onMessages } from '../net/messages';
import { sendTavern } from '../net/session';
import { isCoop } from '../net/role';
import type { Player } from '../entities/player';
import type { PoseName } from '../entities/scenePose';
import { RUINS_WAKE, STORM_AT, type WakeLook } from '../world/trials/stairWake';
import { STAIR_BACK, STAIR_FOOT } from '../world/trials/stair';
import { showUi } from './trialRise';
import { hasRuinsKey, onKeyTurned, openRuins, openRuinsForPage, ruinsOpen } from './trialsQuest';

/** the cutscene's length (s: the song's) and how long the views take to glide back at its end (s) */
export const WAKE = { for: 39.85, back: 1.8 } as const;
/** how near the ruins a partner's hero must stand for this game to play a partner's waking (m), and the fade of the
 *  music into the cutscene and out of it after (s) */
const PARTY_NEAR = 40, FADE = { in: 0.05, out: 1.2 } as const;
/** keys that skip it */
const SKIP_KEYS = ['space', 'enter', 'mouse0'] as const;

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
}
/** how far over his hand's joint the key rides on his palm (m) */
const PALM_OVER = 0.07;
/** the landing's floor and the back wall's face, the door's lock (the stair's frame), for the shots */
const FOOT = STAIR_FOOT, BACK = STAIR_BACK;
/** The shots, each on the song's sections as measured (ebur128 loudness: a quiet opening to 6.0 s, a swell to 7.0,
 *  sustained to a dip at 26.5 to 27.2, a build from 27.3 to its peak at 28.3 to 32.9, its fade from 33.1, silence from
 *  39.0). None longer than 4 s. */
export const SHOTS: readonly ShotDef[] = [
  { at: 0, from: [8.6, 7.2, 4.2], to: [7.6, 6.4, 3.4], look: [0, -1, -2], fov: 50,
    song: 'quiet opening', what: 'high wide: the dead ruins, the stair dark, him at its head' },
  { at: 3, from: [1.35, 1.6, 0.15], to: [1.15, 1.55, 0.3], look: [0.28, 1.25, 0.85], lookTo: [0.28, 1.45, 0.8], fov: 42,
    song: 'quiet opening', what: 'close on his palm: the key rising off it in its glow' },
  { at: 6, from: [0.9, 1.9, 1.9], to: [0.55, 0.7, -0.9], look: [0, 0, -2.4],
    lookTo: [0, FOOT + 1.1, BACK], fov: 52, song: 'the swell', what: 'up the stair: the key floating down to the door' },
  { at: 9, from: [1.25, FOOT + 1.35, BACK + 0.85], to: [1.0, FOOT + 1.2, BACK + 0.6], look: [0, FOOT + 0.97, BACK - 0.05],
    fov: 38, song: 'sustained', what: 'close on the lock: the key goes in and turns, the seal\'s rune lights' },
  { at: 12, from: [-2.6, 2.7, 3.9], to: [-2.2, 2.4, 3.4], look: [0, -1.2, -3.5], fov: 50,
    song: 'sustained', what: 'wide from behind him: he steps back, the seal breaks' },
  { at: 15.5, from: [5.4, 0.9, 2.6], to: [5.0, 1.0, 1.9], look: [1.6, 1.6, 0.2], lookTo: [0.6, 2.2, 0.4], fov: 56,
    song: 'sustained', what: 'low by the east pillar: the fallen stones lift and fly home, the arch rebuilt' },
  { at: 19.5, from: [7.2, 7.8, 2.6], to: [-7.2, 7.8, 2.6], look: [0, -1.4, -3.0], fov: 50,
    song: 'sustained', what: 'high orbit: the runes lighting one by one, the lanterns, the mist' },
  { at: 23.5, from: [0.9, FOOT + 0.8, BACK + 2.9], to: [0.6, FOOT + 1.0, BACK + 2.2], look: [0, FOOT + 1.4, BACK - 0.2],
    fov: 50, song: 'sustained to the dip', what: 'on the landing: the door grinding open, dust off it' },
  { at: 27.3, from: [3.0, 1.1, 3.9], to: [2.4, 1.3, 3.2], look: [0, 1.6, -3.2], lookTo: [0, 2.2, -3.2], fov: 60,
    song: 'the build', what: 'low from the court: the storm gathering over the stair, turning, sparking' },
  { at: 30.5, from: [0.5, -0.4, -1.2], to: [0.3, -0.9, -2.1], look: [0, FOOT + 1.3, BACK - 0.3], fov: 50,
    song: 'the peak', what: 'down the stair: the portal blooming blue in the doorway' },
  { at: 33.5, from: [0.6, 1.8, 2.5], to: [0.5, 1.7, 2.2], look: [0, -1.2, -4.8], fov: 50,
    song: 'the fade', what: 'over his shoulder: his reaction, the ruins alive below' },
  { at: 36.5, from: [-7.6, 4.6, 3.0], to: [-8.6, 5.6, 3.8], look: [0, -1.0, -2.6], fov: 50,
    song: 'the fade to silence', what: 'final wide: the ruins awake; the views glide back to him' },
];
/** the shots with less motion asked for: four, still */
export const STILL_SHOTS = [0, 4, 6, 11] as const;

/** the hero's poses through it: each from when (s), eased in over `POSE_EASE` from the one before */
const POSE_KEYS: readonly (readonly [number, PoseName])[] = [
  [0, 'reach'], [5.4, 'hold'], [12.2, 'brace'], [13.6, 'back'], [16, 'brace'], [19.5, 'awe'], [24, 'back'],
  [27.3, 'brace'], [30.5, 'low'], [33.5, 'awe'], [36.5, 'low'],
];
const POSE_EASE = 0.6;
/** his step back from the breaking seal: when, for how long (s), how far up the court (m) */
const STEP_BACK = { at: 13.6, for: 0.8, far: 0.5 } as const;

/** The key's flight: on his palm rising (s, m), off it to the lock along an arc (s, how high over the line its middle
 *  rises, m, and how far before the lock it stops, m), into it, turned (rad), its glow let go. */
const KEY = {
  palm: { at: 3, rise: 0.3, until: 5.6 }, fly: { until: 10.4, arc: 1.5, before: 0.35 }, inserted: 10.8,
  turn: { until: 11.6, by: Math.PI / 2 }, gone: { from: 11.8, at: 12.6 },
} as const;
/** what wakes when (s on the song): the seal's rune, its breaking, the stones (each `step` after the one before, each
 *  `flies` s), the runes lit and the ruins' life, the rubble cleared, the door, the storm's rise, hold and fade, the
 *  portal */
const WHEN = {
  seal: [11.0, 12.0], breaks: 13.0, stones: { at: 15.6, step: 0.22, flies: 1.6 }, runes: [19.5, 23.0],
  life: [19.5, 23.5], rubble: 23.5, open: [24.0, 27.0], storm: [27.3, 28.3, 33.0, 35.5], portal: [30.6, 32.4],
} as const;

/** smooth 0 to 1 over [a, b] */
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** a waking under way: whose hero it's round, when it began, whether the music carries its clock, its shot */
interface Waking {
  hero: Player; began: number; music: boolean; still: boolean; shot: number; staged: Shot;
  stand: { x: number; z: number }; facing: number;
  /** what's been done of its one-off moments (a burst, a light), by name */
  done: Set<string>; lights: LightSlot[];
  /** the lab's: its clock held at this time (s), none: it runs */
  held: number | null;
  /** the turning hero's own game (it seized him) */
  own: boolean;
}
let waking: Waking | null = null;

/** Whether the waking plays now (for the lab and the village, which keep the object's use off meanwhile). */
export const wakingNow = (): boolean => waking !== null;

/** Whether the player asked for less motion. */
const lessMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The cutscene's clock now (s): the music's while it carries it, else the game's since it began (or the lab's). */
function clockOf(w: Waking): number {
  if (w.held !== null) return w.held;
  const music = w.music ? musicClock(WAKE_MUSIC.ruins) : null;
  return music ?? G.time - w.began;
}

/** The waking begun round `hero` (`own`: this game's hero turned the key; else a partner's, watched). */
function begin(hero: Player, own: boolean): void {
  if (waking) return;
  const still = lessMotion(), music = musicReady(WAKE_MUSIC.ruins);
  if (music) cueMusic(WAKE_MUSIC.ruins);
  const stand = own ? { x: 0, z: CRACK_OUT } : { x: 0, z: CRACK_OUT };
  const at = world(stand.x, 0, stand.z);
  if (own) {
    G.player.seize(WAKE.for + 2);
    G.player.pos.x = at.x;
    G.player.pos.z = at.z;
    G.player.facing = CRACK.facing + Math.PI;
  } else {
    G.player.seize(WAKE.for + 2);
  }
  waking = {
    hero, began: G.time, music, still, shot: -1, staged: { pos: new Vec3(), look: new Vec3(), fov: 50, glide: 6 },
    stand: { x: at.x, z: at.z }, facing: hero.facing, done: new Set(), lights: [], held: null, own,
  };
  showUi(false);
}

/** The waking ended: the views given back with a glide, the hero let go, the panels back, the ruins awake. */
function finish(): void {
  const w = waking;
  if (!w) return;
  waking = null;
  RUINS_WAKE.look = null;
  w.hero.scenePose = null;
  G.player.seizedUntil = -1;
  for (const light of w.lights) release(light);
  stageCamera(null, false, WAKE.back);
  showUi(true);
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
/** The camera on shot `k` at `t`: dollied from its start to its end over its span (still: held at its start). */
function stage(w: Waking, k: number, t: number): void {
  const s = SHOTS[k], end = shotEnd(k, w.still), u = w.still ? 0 : ease(t, s.at, end) * 0.85 + (t - s.at) / (end - s.at) * 0.15;
  world(...s.from, _a);
  world(...s.to, _b);
  w.staged.pos.copy(_a).lerp(_b, Math.min(1, u));
  world(...s.look, _a);
  world(...(s.lookTo ?? s.look), _b);
  w.staged.look.copy(_a).lerp(_b, Math.min(1, u));
  w.staged.fov = s.fov;
  if (w.shot !== k) {
    w.shot = k;
    stageCamera(w.staged, true);
  }
}

/** The pose he holds at `t`. */
function poseAt(t: number): { from: PoseName; to: PoseName; mix: number; weight: number } {
  let k = 0;
  while (k + 1 < POSE_KEYS.length && POSE_KEYS[k + 1][0] <= t) k++;
  const [at, to] = POSE_KEYS[k], from = k > 0 ? POSE_KEYS[k - 1][1] : to;
  const weight = Math.min(ease(t, 0, 1.0), 1 - ease(t, WAKE.for - 1.2, WAKE.for));
  return { from, to, mix: ease(t, at, at + POSE_EASE), weight };
}

/** His palm's place: his right hand out before him (his facing; right is +x for one facing -z). */
function palmOf(hero: Player, into: Vec3): Vec3 {
  // (his right hand as last drawn, the key a little over its palm: a point guessed before him stood at his face)
  const hand = hero.model.joints?.handR;
  if (hand) return hand.getWorldPosition(into).setY(into.y + PALM_OVER);
  const f = hero.facing, fx = Math.sin(f), fz = Math.cos(f);
  return into.set(hero.pos.x + fx * 0.48 - fz * 0.27, 1.2, hero.pos.z + fz * 0.48 + fx * 0.27);
}

/** the lock as the stair's wake has it, in the world */
const lockAt = (into: Vec3): Vec3 => world(0, FOOT + 1.55 * 0.62, BACK - 0.25 + 0.08 + 0.02, into);

const _palm = new Vec3(), _lock = new Vec3(), _mid = new Vec3(), _key = new Vec3(), _keyWorld = new Vec3();
/** The key placed in the stair's frame, where its node is (keyAt's `at` is a world point, kept for its light). */
const _keyHere = new Vec3();
const keyInStair = (key: WakeLook['key']): WakeLook['key'] => key && { ...key, at: inStair(key.at, _keyHere) };

/** The key at `t`, in the world (null: on no one's hand, or gone). */
function keyAt(w: Waking, t: number): WakeLook['key'] {
  if (t < KEY.palm.at || t >= KEY.gone.at) return null;
  palmOf(w.hero, _palm);
  lockAt(_lock);
  const glow = Math.min(ease(t, KEY.palm.at, KEY.palm.at + 1), 1 - ease(t, KEY.gone.from, KEY.gone.at));
  if (t < KEY.palm.until) {
    const up = ease(t, KEY.palm.at, KEY.palm.until) * KEY.palm.rise;
    return { at: _key.copy(_palm).setY(_palm.y + up + Math.sin(t * 2.2) * 0.02), turn: t * 0.8, glow };
  }
  const front = _mid.copy(_lock).setZ(_lock.z + KEY.fly.before);
  if (t < KEY.fly.until) {
    const u = ease(t, KEY.palm.until, KEY.fly.until), from = _palm.setY(_palm.y + KEY.palm.rise);
    // (a quadratic arc from over his palm to before the lock, its middle raised)
    const cx = (from.x + front.x) / 2, cy = (from.y + front.y) / 2 + KEY.fly.arc, cz = (from.z + front.z) / 2;
    const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    _key.set(a * from.x + b * cx + c * front.x, a * from.y + b * cy + c * front.y, a * from.z + b * cz + c * front.z);
    return { at: _key, turn: t * 0.8 * (1 - u), glow };
  }
  const into = ease(t, KEY.fly.until, KEY.inserted);
  _key.copy(front).lerp(_lock, into);
  return { at: _key, turn: ease(t, KEY.inserted, KEY.turn.until) * KEY.turn.by, glow };
}

/** What wakes at `t`, as the stair's wake reads it. */
export function lookAt(t: number, still: boolean, w: Waking | null = waking): WakeLook {
  const stones = Array.from({ length: 14 }, (_s, i) => {
    const at = WHEN.stones.at + i * WHEN.stones.step;
    return ease(t, at, at + WHEN.stones.flies);
  });
  const [s0, s1, s2, s3] = WHEN.storm;
  const storm = Math.min(ease(t, s0, s1), 1 - ease(t, s2, s3)) * (still ? 0.5 : 1);
  return {
    life: ease(t, WHEN.life[0], WHEN.life[1]),
    runes: Math.max(0, Math.min(1, (t - WHEN.runes[0]) / (WHEN.runes[1] - WHEN.runes[0]))),
    rubble: t >= WHEN.rubble ? 1 : 0,
    stones,
    seal: ease(t, WHEN.seal[0], WHEN.seal[1]) * (1 - ease(t, WHEN.breaks, WHEN.breaks + 0.6)),
    open: ease(t, WHEN.open[0], WHEN.open[1]),
    portal: ease(t, WHEN.portal[0], WHEN.portal[1]),
    storm,
    key: w ? keyInStair(keyAt(w, t)) : null,
  };
}

/** One-off moments, each once as the clock passes it: dust where a stone lifts, the seal's break, the door's dust,
 *  the lights held at the lock and the portal (pooled), the storm's sparks (none with less motion). */
function moments(w: Waking, t: number, dt: number): void {
  const once = (name: string, at: number, act: () => void): void => {
    if (t >= at && !w.done.has(name)) {
      w.done.add(name);
      act();
    }
  };
  lockAt(_lock);
  // (a soft cold fill over the court the whole way, so the night's shots aren't black: its strength by the night)
  once('fill', 0, () => {
    const night = G.arena?.village?.night ?? 0;
    w.lights.push(flash({ color: 0xa9c4e8, intensity: 3 + 9 * night, distance: 18, life: 1, hold: WAKE.for,
      pos: world(0, 4.5, -0.5) }));
  });
  // (the key lit as it rises off his palm and flies down to the lock: the landing is dark till the runes light)
  once('keyLight', KEY.palm.at, () => {
    w.lights.push(flash({ color: 0xffd9a0, intensity: 3, distance: 4, life: 0.4, hold: KEY.gone.at - KEY.palm.at,
      follow: () => _keyWorld.copy(_key) }));
  });
  once('lockLight', WHEN.seal[0], () => {
    w.lights.push(flash({ color: CHAMBER.vein, intensity: 9, distance: 6, life: 0.6, hold: WHEN.breaks + 0.6 - WHEN.seal[0],
      pos: _lock.clone().setZ(_lock.z + 0.5) }));
  });
  once('break', WHEN.breaks, () => {
    burst(_lock, { count: 40, color: 0xbfefff, intensity: 3, speed: 3.5, up: 1.2, life: 0.9, size: 0.12, gravity: 2 });
    debris(_lock, { count: 8, color: 0x6c6a64, speed: 3 });
    stoneSounds.wake();
  });
  for (let i = 0; i < 14; i++) {
    once(`stone${i}`, WHEN.stones.at + i * WHEN.stones.step, () => {
      const from = RUINS_WAKE.fallen?.[i];
      if (!from) return;
      smokePuff(from, { count: 4, color: 0x6a655c, alpha: 0.4, size: 0.6, sizeEnd: 1.4, life: 1.2, rise: 0.4 });
      burst(from, { count: 10, color: 0xbfefff, intensity: 2, speed: 1.5, up: 1.5, life: 0.8, size: 0.08, gravity: 0 });
    });
  }
  once('rubble', WHEN.rubble, () => {
    smokePuff(world(0, FOOT + 0.3, BACK + 1.0), { count: 10, color: 0x6a655c, alpha: 0.5, size: 1.2, sizeEnd: 2.6, life: 1.6 });
  });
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
  const key = SKIP_KEYS.find((k) => wasPressed(k));
  if (key && w.held === null) {
    spendPress(key);
    finish();
    return;
  }
  const t = clockOf(w);
  if (t >= WAKE.for && w.held === null) {
    finish();
    return;
  }
  stage(w, shotAt(t, w.still), t);
  RUINS_WAKE.look = lookAt(t, w.still, w);
  w.hero.scenePose = poseAt(t);
  if (w.own) {
    // (held where he stood, facing the door; stepped back from the seal as it breaks)
    const back = ease(t, STEP_BACK.at, STEP_BACK.at + STEP_BACK.for) * STEP_BACK.far;
    const at = world(0, 0, CRACK_OUT + back, _a);
    G.player.pos.x = at.x;
    G.player.pos.z = at.z;
    G.player.facing = CRACK.facing + Math.PI;
  }
  // (held by a harness too: each moment comes as its time is passed, so a held frame shows what a played one does)
  moments(w, t, dt);
}
RUINS_WAKE.tick = tick;
RUINS_WAKE.isOpen = ruinsOpen;

/** the stair's object, its name and verb as data has them, put back once the key has turned */
const crack = VILLAGE_OBJECTS.find((o) => o.id === 'crack');
const plain = crack && { name: crack.name, verb: crack.verb };
/** The stair's object named for the key while it's in his hand and the door shut ("Unlock with the Sunken Key"). */
function labelDoor(): void {
  if (!crack || !plain) return;
  // (sealed it's a door to try, not a stair to go down: its line then sends him to Hollis)
  const shut = !ruinsOpen(), keyed = shut && hasRuinsKey();
  crack.name = shut ? RUINS_KEY.door : plain.name;
  crack.verb = keyed ? RUINS_KEY.verb : shut ? RUINS_KEY.tryIt : plain.verb;
}

// (the key turned in the door by this game's hero: opened for good, the party told, the cutscene begun)
onKeyTurned(() => {
  if (waking) return;
  openRuins();
  if (isCoop()) sendTavern({ t: 'ruinsWoke' });
  begin(G.player, true);
});

// (a partner's hero turned his key: played round him if this game's hero is near and free, the ruins woken here for
// the visit either way)
onMessages(['ruinsWoke'], (_m, _from, by) => {
  if (G.mode !== 'menu' || G.arena?.room) return;
  const wasOpen = ruinsOpen();
  openRuinsForPage();
  const p = G.player, at = world(0, 0, 0);
  if (wasOpen || !by || waking || p.seized || Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > PARTY_NEAR) return;
  begin(by, false);
});

/** The music while the waking plays (its song, played once from its top), else none of its own. */
export function wakeMusic(): MusicWanted | null {
  if (!waking || !waking.music) return null;
  return { track: WAKE_MUSIC.ruins, fade: FADE, ready: [WAKE_MUSIC.ruins] };
}

/** The tracks to keep decoded in the village: the waking's song while the key's in his hand and the door shut, so it
 *  starts with the cutscene. */
export function wakeReady(): TrackId[] {
  return hasRuinsKey() && !ruinsOpen() ? [WAKE_MUSIC.ruins] : [];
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

/** For a harness: the shot the waking shows now (its index), its clock, and what wakes. */
export function wakeShown(): { shot: number; t: number; look: WakeLook | null } | null {
  return waking && { shot: waking.shot, t: clockOf(waking), look: RUINS_WAKE.look };
}

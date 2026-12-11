// The key handed over (Kenneth: "Where are the Hollis cutscenes?" -> "Build the Hollis cutscenes"): when Hollis gives
// the hero the Sunken Key (his reply "I'll go down and see", `acceptTrials`), a short scene in the library: the card
// closes, the camera draws back over the two of them, Hollis says the key's few lines (captions in the village tour's
// lettering, `sceneCaptions.ts`), the key rises glowing off his table in a ring of motes, turns, drifts to the hero's
// open palm, lies there, and is put away at his belt. About 17 s, E held skips it (`sceneSkip.ts`, the one Hold to
// skip label of every cutscene), the camera moves by the Trials' one follower (`sceneCamera.ts`: smooth, no sudden
// turn, hard cuts only through a dip), its sounds air and weight (`core/sounds/trialScenes.ts`), the village's music
// playing on under it, nothing flashing. With less motion its shots are still.
// Once for the player, not each hero (round 25's `discovered.ts`, `'key'`): a second hero is handed the key with no
// scene, by the talk as before. The quest is taken up as it begins, so a scene cut short or a page closed leaves it
// taken. `lab keyscene` reads it frame by frame.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { HOUSE_OBJECTS } from '../data/houses';
import { CHAMBER } from '../data/trials';
import { heldLook } from './shotsHeld';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { showUi } from './trialRise';
import { discover, discovered } from './discovered';
import { acceptTrials } from './trialsQuest';
import { buildKeyProp, placeKey, type KeyProp } from '../world/trials/keyProp';
import { scholarTalk } from '../world/houses/library';
import { trialSceneSounds } from '../core/sounds/trialScenes';
import { burst, col, particles } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import type { Player } from '../entities/player';
import type { PoseName, PoseNow } from '../entities/scenePose';

/** how long it plays (s) and how long the views take to glide back (s) */
export const KEY_SCENE = { for: 16.8, back: 1.6 };

/** a point in the scene's frame, from Hollis: along the line to the hero (m), across it (m, to the hero's left), up (m) */
type Local = readonly [along: number, side: number, up: number];

/** A shot: when it starts (s), the eye from and to, what it looks at from and to, its lens, and whether it follows the
 *  key (its look drawn most of the way to the key). */
interface KeyShot { at: number; from: Local; to: Local; look: Local; lookTo?: Local; fov: number; track?: boolean; what: string }

/** The five shots: wide on the two of them, over the hero's shoulder at Hollis, close on the key rising, close on the
 *  key coming to his palm, wide again as it's put away. Each a slow drift. */
export const SHOTS: readonly KeyShot[] = [
  { at: 0, from: [3.1, 2.1, 2.1], to: [2.8, 1.8, 2.0], look: [0.7, 0, 1.2], fov: 46, what: 'wide: Hollis at his table, the hero before him' },
  { at: 3.4, from: [2.7, 0.55, 1.75], to: [2.4, 0.45, 1.7], look: [0, 0, 1.3], fov: 40, what: 'over the hero\'s shoulder: Hollis speaks' },
  { at: 6.6, from: [1.9, 1.4, 1.45], to: [1.7, 1.2, 1.5], look: [0.5, 0, 1.15], lookTo: [0.75, 0, 1.45], fov: 36, track: true,
    what: 'close: the key rises off the table in its ring of motes' },
  { at: 10.0, from: [0.7, -1.3, 1.55], to: [0.9, -1.1, 1.5], look: [1.2, 0, 1.3], fov: 34, track: true,
    what: 'close: the key drifts to the hero\'s open palm' },
  { at: 13.4, from: [3.2, -2.3, 2.3], to: [3.3, -2.5, 2.4], look: [0.7, 0, 1.2], fov: 46, what: 'wide: the key put away, the two of them' },
];
/** the shots with less motion asked for: three, still */
export const STILL_SHOTS = [0, 2, 4] as const;

/** Hollis's lines (and the narrator's last), each from when to when (s) */
export const CAPTIONS: readonly Caption[] = [
  { at: 0.4, until: 3.2, text: '“Take it, then.”' },
  { at: 3.6, until: 6.4, text: '“The Sunken Key. It has slept beneath the ruins longer than the village has stood.”' },
  { at: 6.8, until: 9.8, text: '“Turn it in the door behind the hall, and see what wakes.”' },
  { at: 10.2, until: 13.2, text: '“Go carefully. The stone below remembers everyone who comes.”' },
  { at: 13.7, until: 16.4, text: 'The Sunken Key is yours.' },
];

/** The hero's poses (from when, which, eased in over how long) and the key's times: it shows, rises, drifts to his
 *  palm, rests there, is put away (s) */
const POSES: readonly (readonly [number, PoseName, number])[] = [[0, 'stand', 0.5], [8.6, 'present', 1.4], [13.6, 'belt', 0.9], [15.6, 'stand', 0.8]];
export const KEY_AT = { shows: 4.2, glows: 6.4, rises: [6.6, 9.8], drifts: [10.0, 12.4], goes: [13.8, 14.5], hunt: 6.6 } as const;
/** the key's rest above the table, and where it rises to (the frame's Local) */
const KEY_FROM: Local = [0.45, 0, 0.95], KEY_UP: Local = [0.75, 0, 1.45];

/** smooth 0 to 1 over [a, b] */
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** a scene under way */
interface Playing {
  began: number; shot: number; still: boolean; cam: SceneCamera; key: KeyProp; look: Vec3;
  staged: { pos: Vec3; look: Vec3; fov: number }; said: string | null; lights: LightSlot[]; done: Set<string>;
  /** the frame: Hollis's place, the unit way to the hero, and across it */
  origin: Vec3; along: Vec3; across: Vec3;
  /** a harness's: the clock held at this time (s) */
  held: number | null;
}
let playing: Playing | null = null;

/** Whether the scene plays now. */
export const keyScenePlaying = (): boolean => playing !== null;
/** How far into it (s), or null (for a harness). */
export const keySceneAt = (): number | null => (playing ? playing.held ?? G.time - playing.began : null);
/** Whether the key is drawn now (for a harness). */
export const keyShown = (): boolean => playing?.key.node.visible ?? false;
/** The shot showing now (a dip's old one till its black), or null. */
export const keySceneShot = (): number | null => playing?.cam.showing ?? null;

const _wrist = new Vec3(), _knuckles = new Vec3(), _joint = new Vec3(), _face = new Vec3(), _fingers = new Vec3();
/** the way his fingers point from his wrist (the key's yaw, as the stair's wake turns it), as `palmOf` last read it */
let palmYaw = Math.PI / 2;
const palmYawNow = (): number => palmYaw;

/** Where the key's middle lies on his right palm as last drawn (the world): between his wrist and his knuckles, off the
 *  palm's face, as the ruins' waking has it (game/ruinsWake.ts, which this stands apart from so the talk can load the
 *  scene without loading the ruins); a point before him if his model has no hands. */
function palmOf(hero: Player, into: Vec3): Vec3 {
  const hand = hero.model.hands?.R;
  if (hand) {
    hand.vis.updateWorldMatrix(true, false);
    hand.vis.getWorldPosition(_wrist);
    _knuckles.set(0, 0, 0);
    for (const finger of hand.f) _knuckles.add(finger.j[0].getWorldPosition(_joint));
    _knuckles.divideScalar(hand.f.length);
    _face.set(0, 0, -1).transformDirection(hand.vis.matrixWorld);
    _fingers.copy(_knuckles).sub(_wrist);
    palmYaw = Math.atan2(-_fingers.z, _fingers.x);
    return into.copy(_wrist).lerp(_knuckles, 0.55).addScaledVector(_face, 0.022);
  }
  const f = hero.facing, fx = Math.sin(f), fz = Math.cos(f);
  return into.set(hero.pos.x + fx * 0.4 - fz * 0.2, 1.15, hero.pos.z + fz * 0.4 + fx * 0.2);
}

const lessMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const _a = new Vec3(), _b = new Vec3(), _palm = new Vec3(), _key = new Vec3();
/** A point of the scene's frame in the world. */
function at(p: Playing, [along, side, up]: Local, into: Vec3): Vec3 {
  return into.copy(p.origin).addScaledVector(p.along, along).addScaledVector(p.across, side).setY(up);
}

/** Whether the key scene should be played for the hero taking the quest now (once for the player). */
export const keySceneWanted = (): boolean => !discovered('key') && G.arena?.room === 'library' && playing === null;

/** The quest taken up with the scene: Hollis's key handed over and the scene begun in the library. */
export function playKeyScene(): boolean {
  if (!keySceneWanted()) return false;
  const hollis = HOUSE_OBJECTS.find((o) => o.id === 'scholar');
  if (!hollis) return false;
  acceptTrials();
  discover('key');
  const hero = G.player;
  const stand = hollis.stand ?? [hollis.at[0], hollis.at[1] + 1.4];
  const origin = new Vec3(hollis.at[0], 0, hollis.at[1]);
  const along = new Vec3(stand[0] - origin.x, 0, stand[1] - origin.z).normalize();
  const across = new Vec3(along.z, 0, -along.x);
  const key = buildKeyProp();
  G.scene.add(key.node);
  hero.seize(KEY_SCENE.for + 1);
  hero.inScene = true;
  hero.pos.x = stand[0];
  hero.pos.z = stand[1];
  hero.facing = Math.atan2(-along.x, -along.z);
  playing = {
    began: G.time, shot: -1, still: lessMotion(), cam: new SceneCamera(), key, look: new Vec3(),
    staged: { pos: new Vec3(), look: new Vec3(), fov: 46 }, said: null, lights: [], done: new Set(), origin, along, across, held: null,
  };
  playing.cam.begin();
  scholarTalk.talking = true;
  showUi(false);
  skipShown(true);
  return true;
}

/** The scene's clock held at `t` (a harness; none: it runs). */
export function holdKeyScene(t: number | null): void { if (playing) playing.held = t; }

/** The shot playing at `t` (its index). */
function shotAt(t: number, still: boolean): number {
  const order = still ? [...STILL_SHOTS] : SHOTS.map((_s, k) => k);
  let k = order[0];
  for (const o of order) if (SHOTS[o].at <= t) k = o;
  return k;
}

function shotEnd(k: number, still: boolean): number {
  const order: number[] = still ? [...STILL_SHOTS] : SHOTS.map((_s, i) => i);
  const next = order[order.indexOf(k) + 1];
  return next === undefined ? KEY_SCENE.for : SHOTS[next].at;
}

/** The camera on shot `k` at `t`. */
function stage(p: Playing, k: number, t: number, dt: number, key: Vec3 | null): void {
  const s = SHOTS[k], end = shotEnd(k, p.still);
  const u = p.still ? 0.5 : ease(t, s.at, end);
  at(p, s.from, _a); at(p, s.to, _b);
  p.staged.pos.copy(_a).lerp(_b, u);
  at(p, s.look, _a); at(p, s.lookTo ?? s.look, _b);
  p.staged.look.copy(_a).lerp(_b, u);
  // (a shot that follows the key looks mostly at it)
  if (s.track && key) p.staged.look.lerp(key, 0.8);
  heldLook(p.staged.pos, p.staged.look);
  p.staged.fov = s.fov;
  if (p.held !== null) p.cam.put(k, p.staged.pos, p.staged.look, p.staged.fov);
  else p.cam.follow(k, p.staged.pos, p.staged.look, p.staged.fov, dt);
  p.shot = k;
}

/** The pose at `t`, his head turned to `look`. */
function poseAt(t: number, look: Vec3 | null, dt: number): PoseNow {
  let k = 0;
  while (k + 1 < POSES.length && POSES[k + 1][0] <= t) k++;
  const [from0, to, over] = [POSES[k][0], POSES[k][1], POSES[k][2]];
  const from = k > 0 ? POSES[k - 1][1] : to;
  const u = Math.max(0, Math.min(1, (t - from0) / over));
  const weight = Math.min(ease(t, 0, 0.8), 1 - ease(t, KEY_SCENE.for - 1.2, KEY_SCENE.for));
  return { from, to, mix: u * u * (3 - 2 * u), weight, look, dt };
}

/** Where the key is at `t` (the world) and how it lies, or null where it isn't there. */
function keyAt(p: Playing, t: number, yaw: { v: number }, glow: { v: number }): Vec3 | null {
  if (t < KEY_AT.shows || t >= KEY_AT.goes[1]) return null;
  glow.v = Math.min(ease(t, KEY_AT.shows, KEY_AT.glows + 0.6), 1 - ease(t, KEY_AT.goes[0], KEY_AT.goes[1]));
  const spin = (t - KEY_AT.shows) * 0.9;
  yaw.v = spin;
  if (t < KEY_AT.rises[0]) {
    at(p, KEY_FROM, _key);
    _key.y += ease(t, KEY_AT.shows, KEY_AT.rises[0]) * 0.08 + Math.sin(t * 2.1) * 0.01;
    return _key;
  }
  at(p, KEY_FROM, _a); _a.y += 0.08;
  at(p, KEY_UP, _b);
  if (t < KEY_AT.drifts[0]) {
    _key.copy(_a).lerp(_b, ease(t, KEY_AT.rises[0], KEY_AT.rises[1]));
    _key.y += Math.sin(t * 2.1) * 0.015;
    return _key;
  }
  palmOf(G.player, _palm);
  const u = ease(t, KEY_AT.drifts[0], KEY_AT.drifts[1]);
  _key.copy(_b).lerp(_palm, u);
  _key.y += Math.sin(t * 2.1) * 0.015 * (1 - u);
  const way = palmYawNow(), turn = Math.atan2(Math.sin(way - spin), Math.cos(way - spin));
  yaw.v = spin + turn * u;
  return _key;
}

const _eye = new Vec3();
/** Each frame while it plays (called from `updateTrial`): the shot staged, the hero posed, the key moved, a skip or the
 *  end taken. */
export function updateKeyScene(dt: number): void {
  const p = playing;
  if (!p) return;
  if (p.held === null && skipHeld()) { finish(p); return; }
  const t = p.held ?? G.time - p.began;
  if (t >= KEY_SCENE.for && p.held === null) { finish(p); return; }
  const yaw = { v: 0 }, glow = { v: 0 };
  const keyWhere = keyAt(p, t, yaw, glow);
  // (the shot, the hero's pose and his head's look: at the key where it is, else at Hollis's face)
  stage(p, shotAt(t, p.still), t, dt, keyWhere);
  at(p, [0, 0, 1.25], _a);
  p.look.copy(keyWhere ?? _a);
  G.player.scenePose = poseAt(t, p.look, dt);
  // (the key's node, its light and its motes)
  p.key.node.visible = keyWhere !== null;
  if (keyWhere) {
    placeKey(p.key, keyWhere, yaw.v, Math.PI / 2, glow.v, G.camera?.position ?? _eye);
    if (!p.still) field(keyWhere, t, dt);
  }
  moments(p, t, keyWhere);
  const line = showLine(p, t);
  if (line !== p.said) { p.said = line; if (line) scholarTalk.lines++; }
}

/** The caption for `t` shown. */
function showLine(p: Playing, t: number): string | null {
  showCaptions(CAPTIONS, t);
  return CAPTIONS.find((c) => t >= c.at && t < c.until)?.text ?? null;
}

/** The key's field: motes round it in a ring while it shows. */
function field(key: Vec3, t: number, dt: number): void {
  const count = Math.min(5, Math.round(26 * dt + Math.random() * 0.5));
  for (let n = 0; n < count; n++) {
    const a = t * 1.3 * Math.PI * 2 + Math.random() * Math.PI * 2, r = 0.16 * (0.8 + Math.random() * 0.4);
    particles.glow.spawn({
      x: key.x + Math.cos(a) * r, y: key.y + (Math.random() - 0.5) * 0.06, z: key.z + Math.sin(a) * r,
      vx: -Math.sin(a) * 0.35, vy: 0.02, vz: Math.cos(a) * 0.35,
      life: 0.45 + Math.random() * 0.3, size: 0.03, sizeEnd: 0.005,
      color: col(0xffe7b0, 0.9), colorEnd: col(CHAMBER.vein, 0.1), gravity: 0, drag: 1.5,
    });
  }
}

/** One-off moments, each once as the clock passes it: the fill and the key's lights, its sounds, its burst. */
function moments(p: Playing, t: number, key: Vec3 | null): void {
  const once = (name: string, from: number, act: () => void): void => {
    if (t >= from && !p.done.has(name)) { p.done.add(name); act(); }
  };
  // (a soft warm fill between the camera and what it looks at, so the library's shots aren't dim)
  once('fill', 0, () => {
    p.lights.push(flash({ color: 0xffe2b8, intensity: 5, distance: 9, life: 1, hold: KEY_SCENE.for,
      follow: () => _fill.copy(p.staged.pos).lerp(p.staged.look, 0.5).setY(Math.max(p.staged.pos.y, 1.6) + 0.5) }));
  });
  once('keyLight', KEY_AT.shows, () => {
    p.lights.push(flash({ color: 0xbfefff, intensity: 3.2, distance: 3.5, life: 0.4, hold: KEY_AT.goes[1] - KEY_AT.shows,
      follow: () => _keyLight.copy(key ?? p.look).setY((key ?? p.look).y + 0.1) }));
  });
  once('rise', KEY_AT.shows, () => trialSceneSounds.keyRise());
  once('settle', KEY_AT.drifts[1] - 0.4, () => trialSceneSounds.keySettle());
  once('away', KEY_AT.goes[1] - 0.2, () => {
    if (key) burst(key, { count: 36, color: 0xbfefff, intensity: 3, speed: 1.4, up: 0.8, life: 0.9, size: 0.06, gravity: -0.2 });
  });
}
const _fill = new Vec3(), _keyLight = new Vec3();

/** The scene ended or skipped: the key put away, the hero let go, the views glide back, the panels return. */
function finish(p: Playing): void {
  playing = null;
  p.key.node.visible = false;
  G.scene.remove(p.key.node);
  for (const l of p.lights) release(l);
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  scholarTalk.talking = false;
  hideCaptions();
  p.cam.end(KEY_SCENE.back);
  showUi(true);
}

/** The scene let go as the room is left under it (a run begun): nothing of it done. */
export function endKeyScene(): void {
  if (playing) finish(playing);
}

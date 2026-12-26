// Hollis draws a plain key, lets the hero mistake it for the Sunken Key, then
// opens the fireplace cache and passes the real key to the hero. Hold E skips.
// Once for the player, not each hero (round 25's `discovered.ts`, `'key'`): a second hero is handed the key with no
// scene, by the talk as before. The quest is taken up as it begins, so a scene cut short or a page closed leaves it
// taken. `lab trialscenes --key` reads it frame by frame.
import { Quat, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { wordsOf } from '../data/moods';
import type { Staged } from '../entities/models/person/worn';
import { HOLLIS_LINES, KEY_PART } from './hollisVoice';
import { hollisScore, readyHollis } from '../core/hollisScore';
import { on } from '../events';
import { HOUSE_OBJECTS, sceneBounds } from '../data/houses';
import { CHAMBER } from '../data/sunkenTrials';
import { heldLook } from './shotsHeld';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { showUi } from './trialRise';
import { discover, discovered } from './discovered';
import { acceptTrials } from './trialsQuest';
import { buildKeyProp, placeKey, type KeyProp } from '../world/trials/keyProp';
import { libraryHearths, scholarTalk } from '../world/houses/library';
import { atHearth, HANDOFF, HEARTH, KEY_REST } from './hearthHandoff';
import { reachForKey } from './hearthReach';
import { rubbleSounds } from '../core/sounds/rubble';
import { trialSceneSounds } from '../core/sounds/trialScenes';
import { burst, col, particles } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import type { Player } from '../entities/player';
import type { PoseName, PoseNow } from '../entities/scenePose';

/** how long it plays (s) and how long the views take to glide back (s) */
export const KEY_SCENE = { for: 22.4, back: 1.6 };

/** a point in the scene's frame, from Hollis: along the line to the hero (m), across it (m, to the hero's left), up (m) */
type Local = readonly [along: number, side: number, up: number];

/** A shot: when it starts (s), the eye from and to, what it looks at from and to, its lens, and whether it follows the
 *  key (its look drawn most of the way to the key). */
interface KeyShot { at: number; from: Local; to: Local; look: Local; lookTo?: Local; fov: number; track?: boolean; what: string }

/** The fire shots use [across, out from wall, height]. The opening camera's
 * heights are offsets from the selected hero's standing eye level. The last two shots
 * return to the line between Hollis and the hero for the handoff. */
export const SHOTS: readonly KeyShot[] = [
  { at: 0, from: [-0.36, 2.95, 0], to: [-0.57, 2.73, 0.04], look: [-0.98, 1.64, 1.36],
    lookTo: [-0.87, 1.84, 1.5], fov: 41, what: 'Hollis draws a little iron key' },
  { at: 1.75, from: [-0.31, 2.76, 1.64], to: [-0.16, 2.64, 1.68], look: [-0.87, 1.54, 1.55],
    fov: 30, what: 'Hollis catches the hero looking at the wrong key' },
  { at: 5.5, from: [0.69, 3.34, 1.42], to: [0.61, 3.19, 1.41], look: [-0.37, 0.86, 0.99],
    fov: 41, what: 'he turns to the library fireplace' },
  { at: 7.29, from: [0.22, 1.55, 1.41], to: [0.13, 1.44, 1.32], look: [-0.64, 1.04, 1.17],
    lookTo: [-0.58, 0.93, 1.17], fov: 25, what: 'the little key turns in the mantel' },
  { at: 8.86, from: [-0.03, 1.93, 1.22], to: [-0.19, 1.62, 1.2], look: [-0.29, 0.78, 1.17],
    fov: 23, what: 'the lintel opens onto the Sunken Key' },
  { at: 12.21, from: [0.35, 1.84, 1.63], to: [-0.04, 2.22, 1.72], look: [-0.32, 0.98, 1.19],
    lookTo: [-0.43, 1.6, 1.34], fov: 29, track: true, what: 'Hollis draws it into his palm' },
  { at: HANDOFF, from: [0.45, 1.15, 1.87], to: [0.54, 1.04, 1.74], look: [1.2, 0, 1.3], fov: 34, track: true,
    what: 'close: the key drifts to the hero\'s open palm' },
  { at: 18.85, from: [0.94, 2.0, 1.85], to: [1.25, 2.35, 2.0], look: [0.7, 0, 1.2], fov: 46, what: 'wide: the key put away, the two of them' },
];
/** The narrowest screen (width over height) the shots are framed for as they stand: on a narrower one, a phone held
 *  upright, the lens widens to hold as much across (half of Hollis was off a phone's in the last shot). */
export const KEY_WIDE = { least: 1.05 };
/** Reduced motion keeps each story beat with a stationary camera. */
export const STILL_SHOTS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** Only spoken lines. Leave the final handoff and wide shot clear. */
export const CAPTIONS: readonly Caption[] = HOLLIS_LINES.map(({ at, until, text }) => ({ at, until, text: `“${wordsOf(text)}”` }));

/** The hero's poses (from when, which, eased in over how long) and the key's times: it shows, rises, drifts to his
 *  palm, rests there, is put away (s) */
const POSES: readonly (readonly [number, PoseName, number])[] = [[0, 'stand', 0.5], [12.8, 'present', 1.4], [19.1, 'belt', 1.1], [21.0, 'stand', 0.9]];
export const KEY_AT = { shows: HEARTH.opens, glows: HEARTH.open, drifts: [HANDOFF, 17.6], goes: [19.2, 20.05] } as const;
const KEY_UP: Local = [0.75, 0, 1.45];

/** smooth 0 to 1 over [a, b] */
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** a scene under way */
interface Playing {
  fire: ReturnType<typeof atHearth>;
  score: ReturnType<typeof hollisScore>; face: Staged;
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
/** The shot showing now, or null. */
export const keySceneShot = (): number | null => playing?.cam.showing ?? null;
/** Only the opening shot is through the hero's eyes, whatever view they play in. */
export function poseKeyReach(): void {
  const t = keySceneAt();
  if (playing?.shot === 0 && t !== null) reachForKey(t);
}

const _wrist = new Vec3(), _knuckles = new Vec3(), _joint = new Vec3(), _face = new Vec3(), _fingers = new Vec3();
/** the way his fingers point from his wrist (the key's yaw, as the stair's wake turns it), as `palmOf` last read it */
let palmYaw = Math.PI / 2;
const palmYawNow = (): number => palmYaw;

/** Seat the bow over his palm, with the shaft pointing along the fingers. */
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
    return into.copy(_wrist).addScaledVector(_fingers.normalize(), KEY_REST).addScaledVector(_face, 0.034);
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

/** Hollis also stops to talk among the shelves. Check both ends of each dolly and the path
 * between them against the library walls, cases and ladder. Keep all shots on one side. */
function chooseSide(origin: Vec3, along: Vec3, across: Vec3): void {
  const room = sceneBounds('library');
  const clearance = (side: number): number => {
    let space = 0.3;
    for (const shot of SHOTS) {
      if (shot.at < HANDOFF) continue;
      for (const t of [0, 0.5, 1]) {
        const forward = shot.from[0] + t * (shot.to[0] - shot.from[0]);
        const offset = side * (shot.from[1] + t * (shot.to[1] - shot.from[1]));
        const y = shot.from[2] + t * (shot.to[2] - shot.from[2]);
        const x = origin.x + along.x * forward + across.x * offset;
        const z = origin.z + along.z * forward + across.z * offset;
        space = Math.min(space, x - room.x0, room.x1 - x, z - room.z0, room.z1 - z);
        for (const o of G.arena.obstacles) {
          if (!o.moves && o.h > y - 0.15) space = Math.min(space, Math.hypot(o.x - x, o.z - z) - o.r);
        }
      }
    }
    return space;
  };
  const preferred = clearance(1);
  if (preferred < 0.3 && clearance(-1) > preferred) across.multiplyScalar(-1);
}

/** Whether the key scene should be played for the hero taking the quest now (once for the player). */
export const keySceneWanted = (): boolean => !discovered('key') && G.arena?.room === 'library' && playing === null;
on('roomEntered', id => { if (id === 'library' && keySceneWanted()) readyHollis(); });

/** The quest taken up with the scene: Hollis's key handed over and the scene begun in the library. */
export function playKeyScene(): boolean {
  if (!keySceneWanted()) return false;
  const hollis = HOUSE_OBJECTS.find((o) => o.id === 'scholar');
  const room = G.arena.rooms?.library, scholar = room?.folk?.();
  const cache = room && libraryHearths.get(room.group);
  if (!hollis || !scholar || !cache) return false;
  acceptTrials();
  discover('key');
  const hero = G.player;
  const stand = hollis.stand ?? [hollis.at[0], hollis.at[1] + 1.4];
  const origin = new Vec3(hollis.at[0], 0, hollis.at[1]);
  const along = new Vec3(stand[0] - origin.x, 0, stand[1] - origin.z).normalize();
  const across = new Vec3(along.z, 0, -along.x);
  chooseSide(origin, along, across);
  const key = buildKeyProp();
  G.scene.add(key.node);
  hero.seize(KEY_SCENE.for + 1);
  hero.inScene = true;
  hero.pos.x = stand[0];
  hero.pos.z = stand[1];
  hero.facing = Math.atan2(-along.x, -along.z);
  playing = {
    fire: atHearth(scholar, cache), score: hollisScore(), face: scholar.worn.scene(),
    began: G.time, shot: -1, still: lessMotion(), cam: new SceneCamera(), key, look: new Vec3(),
    staged: { pos: new Vec3(), look: new Vec3(), fov: 46 }, said: null, lights: [], done: new Set(), origin, along, across, held: null,
  };
  playing.cam.staged.worldArms = true;
  playing.cam.begin();
  scholarTalk.talking = true;
  showUi(false);
  skipShown(true);
  // Set the camera and Hollis together before the first draw. At zero dt the
  // scholar takes the hearth pose immediately, clearing his desk animation.
  poseScene(playing, 0, 0);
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
  const point = (coords: Local, into: Vec3) => s.at < HANDOFF
    ? p.fire.world(into.set(coords[0], coords[2], coords[1])) : at(p, coords, into);
  point(s.from, _a); point(s.to, _b);
  p.staged.pos.copy(_a).lerp(_b, u);
  // Match the standing first-person camera in core/renderer.ts.
  if (k === 0) p.staged.pos.y += G.player.model.height * 0.9;
  point(s.look, _a); point(s.lookTo ?? s.look, _b);
  p.staged.look.copy(_a).lerp(_b, u);
  // (a shot that follows the key looks mostly at it)
  if (!p.still && s.track && key) p.staged.look.lerp(key, 0.8);
  heldLook(p.staged.pos, p.staged.look);
  const wider = Math.max(1, KEY_WIDE.least / G.camera.aspect);
  p.staged.fov = wider > 1 ? 360 / Math.PI * Math.atan(Math.tan(s.fov * Math.PI / 360) * wider) : s.fov;
  // Keep the near plane clear of the forearms entering from below.
  p.cam.staged.near = k === 0 ? 0.16 : undefined;
  // The merged sleeves are culled at the hero's usual mark. Draw the rig's
  // own pieces together for the reach, including when scrubbing into the shot.
  if (k === 0 && p.shot !== 0) G.player.heroAsOne.pause();
  if (k !== 0 && p.shot === 0) G.player.heroAsOne.resume();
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
  if (t < HANDOFF) {
    yaw.v = -Math.PI / 2 + 0.28 * ease(t, HEARTH.lifts, HEARTH.seated);
    return p.fire.relic(t, _key);
  }
  const spin = 0.32;
  at(p, KEY_UP, _b);
  palmOf(G.player, _palm);
  const u = ease(t, KEY_AT.drifts[0], KEY_AT.drifts[1]);
  _key.copy(_b).lerp(_palm, u);
  _key.y += Math.sin(t * 2.1) * 0.015 * (1 - u) + 0.08 * Math.sin(Math.PI * u);
  const way = palmYawNow(), turn = Math.atan2(Math.sin(way - spin), Math.cos(way - spin));
  yaw.v = spin + turn * u;
  return _key;
}

const _eye = new Vec3(), _handTurn = new Quat();
const alongHand = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), -Math.PI / 2);
/** Each frame while it plays (called from `updateTrial`): the shot staged, the hero posed, the key moved, a skip or the
 *  end taken. */
export function updateKeyScene(dt: number): void {
  const p = playing;
  if (!p) return;
  if (p.held === null && skipHeld()) { finish(p); return; }
  const t = p.held ?? G.time - p.began;
  if (t >= KEY_SCENE.for && p.held === null) { finish(p); return; }
  poseScene(p, t, dt);
}

function poseScene(p: Playing, t: number, dt: number): void {
  p.fire.step(t, dt);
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
    // Follow the palm's pitch and roll as well as its position. Otherwise the
    // shaft cuts through his fingers when his arm lowers to his belt.
    const hand = G.player.model.hands?.R;
    const palm = t < HANDOFF ? p.fire.resting : hand?.vis.getWorldQuaternion(_handTurn).multiply(alongHand);
    const contact = t < HANDOFF ? ease(t, 12.27, HEARTH.seated) : ease(t, HANDOFF + 0.6, KEY_AT.drifts[1]);
    placeKey(p.key, keyWhere, yaw.v, Math.PI / 2 * ease(t, HEARTH.lifts, HEARTH.seated), glow.v,
      G.camera?.position ?? _eye, palm, contact);
    if (!p.still && t > HEARTH.open) field(keyWhere, t, dt);
  }
  p.score.step(t, p.held !== null);
  p.face.pose(KEY_PART.pose(t), KEY_PART.mood(t));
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
  const count = Math.min(5, Math.round(15 * dt + Math.random() * 0.5));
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
    p.lights.push(flash({ color: 0xffe2b8, intensity: 2.1, distance: 6, life: 1, hold: KEY_SCENE.for,
      follow: () => _fill.copy(p.staged.pos).lerp(p.staged.look, 0.5).setY(Math.max(p.staged.pos.y, 1.6) + 0.5) }));
  });
  once('keyLight', KEY_AT.shows, () => {
    p.lights.push(flash({ color: 0xbfefff, intensity: 0.15, distance: 1.5, life: 0.4, hold: KEY_AT.goes[1] - KEY_AT.shows,
      follow: () => _keyLight.copy(key ?? p.look).setY((key ?? p.look).y + 0.38) }));
  });
  once('click', HEARTH.click, () => trialSceneSounds.latch());
  once('slide', HEARTH.opens, () => rubbleSounds.shut());
  once('rise', HEARTH.lifts, () => trialSceneSounds.keyRise());
  once('settle', KEY_AT.drifts[1], () => trialSceneSounds.keySettle());
  once('away', KEY_AT.goes[1] - 0.2, () => {
    if (key) burst(key, { count: 14, color: 0xbfefff, intensity: 1.2, speed: 1.4, up: 0.8, life: 0.9, size: 0.06, gravity: -0.2 });
  });
}
const _fill = new Vec3(), _keyLight = new Vec3();

/** The scene ended or skipped: the key put away, the hero let go, the views glide back, the panels return. */
function finish(p: Playing): void {
  playing = null;
  if (p.shot === 0) G.player.heroAsOne.resume();
  p.fire.stop();
  p.score.stop();
  p.face.stop();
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

// The gift of the Deep. The camera cuts to the hero on the altar as the music starts.
import { skillGift } from './skillGift';
import { Vec3, Mesh, UnlitMaterial, Color } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { DEEP } from '../data/houses/trialsDeep';
import { STONE } from '../data/houses/trials';
import { HOUSE_OBJECTS } from '../data/houses';
import { heldLook } from './shotsHeld';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { showUi } from './trialRise';
import { darkenFrame } from '../core/renderer';
import { TRIAL_REWARDS } from '../data/trialRewards';
import { REWARD } from './trialReward';
import { coldGlow, haloPicture } from '../world/trials/stairWake';
import { cueMusic } from '../core/music';
import { PEDESTAL, fadePicture, shaftGeometry } from '../world/trials/stone';
import { SUNK } from '../world/trials/altar';
import { burst, col, particles } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import type { PoseName, PoseNow } from '../entities/scenePose';

/** how long it plays (s) and how long the views take to glide back (s) */
export const VICTORY = { for: 10.2, back: 1.6, ring: 0.5 };

/** a point in the scene's frame: along (m, from the hero toward the stone), across (m), up (m) */
type Local = readonly [along: number, side: number, up: number];
interface VictoryShot { at: number; from: Local; to: Local; look: Local; lookTo?: Local; fov: number; what: string }

/** The four shots (each a slow drift). */
export const SHOTS: readonly VictoryShot[] = [
  { at: 0, from: [5.8, -3.3, 4.8], to: [4, -2.3, 2.4], look: [0, 0, 1.1], lookTo: [0, 0, 1.9], fov: 48, what: 'light finds the hero on the altar' },
  { at: 2.6, from: [3.1, 1.3, 0.85], to: [2.4, 1.2, 1.1], look: [0, 0, 2.3], lookTo: [0.14, 0, 1.45], fov: 48, what: 'a star descends into the open palm' },
  { at: 4.95, from: [2.25, 1.2, 1.56], to: [1.82, 0.68, 1.51], look: [0.2, -0.1, 1.4], fov: 37, what: 'the gift passes from palm to heart' },
  { at: 6.85, from: [3.7, 1.4, 1.42], to: [5.6, 3, 2.7], look: [0, 0, 1.15], fov: 43, what: 'the circle releases its light' },
];
/** the shots with less motion asked for, held still */
export const STILL_SHOTS = [0, 1, 2, 3] as const;

/** The captions: the skill's own line is made as the scene begins (`captions`). */
/** The line said while the skill is granted, from when to when (s) */
const GRANT: readonly [number, number] = [5.55, 8.32];

/** the poses (from when, which, eased in over how long) */
const POSES: readonly (readonly [number, PoseName, number])[] = [
  [0, 'recover', 0.42], [1.05, 'receive', 1.85], [5.12, 'claim', 1.05], [7.22, 'stand', 1.58],
];

/** a scene under way */
interface Playing {
  began: number; still: boolean; cam: SceneCamera; held: number | null; done: Set<string>; lights: LightSlot[];
  beam: Mesh; beamLight: UnlitMaterial; seal: Mesh; sealLight: UnlitMaterial; gift: ReturnType<typeof skillGift>;
  origin: Vec3; along: Vec3; across: Vec3; captions: Caption[]; ring: Mesh; finished: () => void;
  staged: { pos: Vec3; look: Vec3; fov: number }; look: Vec3; color: number;
}
let playing: Playing | null = null;

/** Whether it plays now. */
export const victoryPlaying = (): boolean => playing !== null;
/** How far into it (s), or null. */
export const victoryAt = (): number | null => (playing ? playing.held ?? G.time - playing.began : null);
/** The shot showing now, or null. */
export const victoryShot = (): number | null => playing?.cam.showing ?? null;
/** The caption lines of the scene playing (a harness). */
export const victoryCaptions = (): readonly Caption[] => playing?.captions ?? [];

const lessMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number, a: number, b: number): number => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** What the skill's line says: the skill earned, or the Trial won again. */
function grantLine(): string {
  const r = REWARD.last;
  if (r && 'earned' in r) return `${r.earned.def.name} awakened.`;
  return 'The Deep remembers your strength.';
}

const _joint = new Vec3(), _knuckles = new Vec3();
const _a = new Vec3(), _b = new Vec3(), _ring = new Vec3();
/** A point of the scene's frame in the world, kept inside the Deep's ring (so a camera never stands in its wall). */
function at(p: Playing, [along, side, up]: Local, into: Vec3, camera = false): Vec3 {
  into.copy(p.origin).addScaledVector(p.along, along).addScaledVector(p.across, side).setY(p.origin.y + up);
  if (camera) {
    const dx = into.x, dz = into.z, far = Math.hypot(dx, dz), most = DEEP.reach;
    if (far > most) { into.x *= most / far; into.z *= most / far; }
  }
  return into;
}

/** The scene begun over the hero, `finished` called as it ends or is skipped (the way back follows). */
export function playVictory(finished: () => void): void {
  if (playing) return;
  const hero = G.player;
  const along = new Vec3(0, 0, 1), across = new Vec3(1, 0, 0);
  const origin = new Vec3(STONE.x, PEDESTAL.high - SUNK.deep, STONE.z);
  cueMusic('gift-from-above');
  const skill = TRIAL_REWARDS[hero.cls.id];
  const color = skill === 'crimsonFlight' ? 0xff2445 : skill === 'colossusForm' ? 0xff881b
    : skill === 'hollowStar' ? 0xb169ff : new Color(hero.cls.accent).getHex();
  const gift = skillGift(skill, color), ring = gift.root;
  gift.sparks.group.position.copy(origin);
  G.scene.add(ring, gift.sparks.group);
  const captions = [{ at: GRANT[0], until: GRANT[1], text: grantLine() }];
  const beamLight = coldGlow(fadePicture(true), 0xffefca);
  const beam = new Mesh(shaftGeometry(), beamLight);
  const sealLight = coldGlow(haloPicture(), color);
  const seal = new Mesh(shapes.plane(1, 1).rotateX(-Math.PI / 2), sealLight);
  seal.position.copy(origin).y += 0.028;
  G.scene.add(beam, seal);
  playing = {
    began: G.time, still: lessMotion(), cam: new SceneCamera(), held: null, done: new Set(), lights: [], captions, ring, finished, color,
    beam, beamLight, seal, sealLight, gift, origin, along, across, staged: { pos: new Vec3(), look: new Vec3(), fov: 48 }, look: new Vec3(),
  };
  // Keep the actor and the bounds of the merged hero together for the close shots.
  hero.place(origin, 0);
  hero.seize(VICTORY.for + 1);
  hero.inScene = true;
  hero.lift = origin.y - hero.obj.position.y;
  hero.facing = 0;
  hero.scenePose = { from: 'recover', to: 'recover', weight: 0, mix: 0 };
  playing.cam.begin();
  showUi(false);
  skipShown(true);
  // (the way out reads Ascend from here: the trial is won)
  const out = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (out) (out as { verb: string }).verb = 'Ascend';
  // Stage the first shot on the same frame that moves the hero to the altar.
  updateVictory(0);
}

/** The clock held at `t` (a harness). */
export function holdVictory(t: number | null): void { if (playing) playing.held = t; }

function shotAt(t: number, still: boolean): number {
  const order = still ? [...STILL_SHOTS] : SHOTS.map((_s, k) => k);
  let k = order[0];
  for (const o of order) if (SHOTS[o].at <= t) k = o;
  return k;
}
function shotEnd(k: number, still: boolean): number {
  const order: number[] = still ? [...STILL_SHOTS] : SHOTS.map((_s, i) => i);
  const next = order[order.indexOf(k) + 1];
  return next === undefined ? VICTORY.for : SHOTS[next].at;
}

/** Each frame while it plays (from `updateTrial`). */
export function updateVictory(dt: number): void {
  const p = playing;
  if (!p) return;
  if (p.held === null && skipHeld()) { finish(p); return; }
  const t = p.held ?? G.time - p.began;
  if (t >= VICTORY.for && p.held === null) { finish(p); return; }
  const k = shotAt(t, p.still), s = SHOTS[k], end = shotEnd(k, p.still), u = p.still ? 0.5 : ease(t, s.at, end);
  at(p, s.from, _a, true); at(p, s.to, _b, true);
  p.staged.pos.copy(_a).lerp(_b, u);
  at(p, s.look, _a); at(p, s.lookTo ?? s.look, _b);
  p.staged.look.copy(_a).lerp(_b, u);
  heldLook(p.staged.pos, p.staged.look);
  p.staged.fov = s.fov;
  if (p.held !== null) p.cam.put(k, p.staged.pos, p.staged.look, p.staged.fov);
  else p.cam.follow(k, p.staged.pos, p.staged.look, p.staged.fov, dt);
  // Settle toward the stone during the wide shot. The palm is read from the
  // last posed frame, including each hero's actual wrist and finger lengths.
  const hero = G.player;
  hero.facing = 0;
  hero.lift = p.origin.y - hero.obj.position.y;
  const close = ease(t, 5.24, 6.13);
  const show = ease(t, 2.22, 2.95) * (1 - close);
  const beam = ease(t, 0.24, 1.86) * (1 - ease(t, 5.2, 7.06));
  const receive = ease(t, 4.56, 5.77);
  p.beam.position.copy(p.origin).y += p.still ? 0 : 5 * (1 - ease(t, 0.18, 1.78));
  const width = 0.62 - 0.36 * receive;
  p.beam.scale.set(width, 0.66, width);
  p.beamLight.opacity = beam * 0.19;
  p.beamLight.color.setHex(0xffefca).lerp(new Color(p.color), receive);
  p.seal.scale.setScalar(1.2 + (p.still ? 1 : 3.3 * ease(t, 5.55, 7.2)));
  p.sealLight.opacity = 0.68 * ease(t, 1.2, 2.1) * (1 - ease(t, 6.1, 7.65));
  const hand = hero.model.hands?.R;
  if (hand && hand.f.length && t > 1.6) {
    hand.vis.getWorldPosition(_ring);
    _knuckles.set(0, 0, 0);
    for (const finger of hand.f) _knuckles.add(finger.j[0].getWorldPosition(_joint));
    _ring.lerp(_knuckles.divideScalar(hand.f.length), 0.88);
    _ring.y += (0.21 + (p.still ? 0 : 0.018 * Math.sin(t * 4))) * (1 - close);
  } else at(p, [0.56, -0.3, 1.55], _ring);
  const descent = 1 - ease(t, 2.41, 4.48);
  _ring.y += 3.9 * descent;
  _ring.x += 0.48 * descent;
  at(p, [2.7, 0, 0.4 + 3.9 * ease(t, 0.4, 2.25)], p.look);
  p.look.lerp(_ring, ease(t, 2.9, 4.68) * (1 - ease(t, 5.8, 6.95)));
  let i = 0;
  while (i + 1 < POSES.length && POSES[i + 1][0] <= t) i++;
  const [from0, to, over] = POSES[i], from = i > 0 ? POSES[i - 1][1] : to, m = Math.max(0, Math.min(1, (t - from0) / over));
  const pose: PoseNow = { from, to, mix: m * m * (3 - 2 * m), weight: 1, look: p.look, dt };
  G.player.scenePose = pose;
  p.ring.visible = show > 0.001;
  if (p.ring.visible) {
    const eye = G.camera?.position;
    p.ring.position.copy(_ring);
    if (eye) p.ring.lookAt(eye);
    p.gift.update(t, show, p.still);
    p.ring.updateMatrix();
    if (!p.still) spiral(p, t, dt, show);
  }
  p.gift.sparks.update(t, _ring, p.staged.pos, p.still);
  moments(p, t);
  showCaptions(p.captions, t);
}

/** Fine sparks converge on the gift, leaving the face clear. */
function spiral(p: Playing, t: number, dt: number, show: number): void {
  const n = Math.min(6, Math.floor(72 * dt * show + Math.random()));
  for (let i = 0; i < n; i++) {
    const a = t * 6 + Math.random() * Math.PI, r = 0.28 + Math.random() * 0.19;
    const x = Math.cos(a) * r, y = (Math.random() - 0.65) * 0.68, z = Math.sin(a) * r;
    particles.glow.spawn({
      x: _ring.x + x, y: _ring.y + y, z: _ring.z + z,
      vx: -2.5 * x, vy: -2.5 * y, vz: -2.5 * z, life: 0.4, size: 0.016, sizeEnd: 0.048,
      color: col(p.color, 1.3), colorEnd: col(0xffe7b0, 2), gravity: 0, drag: 0,
    });
  }
}

/** One-off moments: the Deep's fill, the ring's light, the swell's sound, the grant's burst. */
function moments(p: Playing, t: number): void {
  const once = (name: string, from: number, act: () => void): void => {
    if (t >= from && !p.done.has(name)) { p.done.add(name); act(); }
  };
  once('fill', 0, () => {
    p.lights.push(flash({ color: 0xbdd6ff, intensity: 7.5, distance: 12, life: 1, hold: VICTORY.for,
      follow: () => _fill.copy(p.staged.pos).lerp(p.staged.look, 0.5).setY(p.staged.pos.y + 1.4) }));
  });
  once('swell', 1.13, () => {
    p.lights.push(flash({ color: 0xffedc7, intensity: 5, distance: 5, life: 1.6, hold: 3.7,
      pos: { x: p.origin.x, y: p.origin.y + 3.35, z: p.origin.z + 0.4 } }));
  });
  once('ringLight', 2.6, () => {
    p.lights.push(flash({ color: p.color, intensity: 0.8, distance: 2.8, life: 0.65, hold: 3.2,
      follow: () => _ring }));
  });
  once('grant', 5.76, () => {
    p.lights.push(flash({ color: p.color, intensity: 3, distance: 5.5, life: 1.7,
      pos: { x: p.origin.x, y: p.origin.y + 1.26, z: p.origin.z + 0.56 } }));
    if (p.still) return;
    burst(_ring, { count: 36, color: p.color, intensity: 2.3, speed: 1.16, up: 0.56, life: 0.68, size: 0.042, gravity: -0.3 });
  });
}
const _fill = new Vec3();

function putAway(p: Playing): void {
  G.scene.remove(p.ring, p.beam, p.seal, p.gift.sparks.group);
  p.beam.geometry.dispose();
  p.seal.geometry.dispose();
  for (const mat of [p.beamLight, p.sealLight]) {
    mat.map?.dispose();
    mat.dispose();
  }
  p.gift.dispose();
}

/** The scene's end, played out or skipped: the ring and lights put away, the hero let go, the views glide back. */
function finish(p: Playing): void {
  playing = null;
  putAway(p);
  for (const l of p.lights) release(l);
  // Keep the final pose through the short veil. The return clears it under cover.
  hideCaptions();
  p.cam.end(0.2);
  darkenFrame(0);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
  p.finished();
}

/** The scene let go as the trial ends under it (called off, a run begun): nothing of it done. */
export function endVictory(): void {
  const p = playing;
  if (!p) return;
  playing = null;
  putAway(p);
  for (const l of p.lights) release(l);
  G.player.lift = 0;
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  hideCaptions();
  p.cam.end(0.2);
  showUi(true);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
}

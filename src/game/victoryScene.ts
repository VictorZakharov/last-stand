// The Trial won (Kenneth: "The Trials victory scene ... do it"): as the last guardian of the Deep falls, a scene where
// the fight's ending used to just stop: the camera draws wide over the fallen Guardian, comes low before the hero as
// the Deep goes quiet, then rises past him as the stone grants the skill the Trial earns (a ring of light and motes
// swelling over his raised hand in his class's colour, its name said: `trialReward.ts`'s `REWARD.last`), and draws away.
// About 13 s, E held skips it (the one Hold to skip label, `sceneSkip.ts`), captions in the village tour's lettering
// (`sceneCaptions.ts`), the camera by the Trials' one follower (`sceneCamera.ts`), the Deep's music playing on under
// it, its sounds air and weight (`core/sounds/trialScenes.ts`), nothing flashing. Then the way back begins by itself
// (`trialFight.ts`'s `comeBack`) and the skill's card is shown once he stands before the stone (`screens/skillEarned`);
// the Deep's way out reads Ascend from the win on. With less motion its shots are still. The scene is each win's, not
// once for the player. Framed round the hero, so wherever he stood as it fell it reads the same; the camera is kept
// inside the Deep's ring. `lab victoryscene` reads it frame by frame.
import { Vec3, Mesh, UnlitMaterial, Color } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { STONE } from '../data/houses/trials';
import { HOUSE_OBJECTS } from '../data/houses';
import { heldLook } from './shotsHeld';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { showUi } from './trialRise';
import { darkenFrame } from '../core/renderer';
import { REWARD } from './trialReward';
import { coldGlow, haloPicture } from '../world/trials/stairWake';
import { trialSceneSounds } from '../core/sounds/trialScenes';
import { burst, col, particles } from '../fx/particles';
import { flash, release, type LightSlot } from '../fx/lights';
import type { PoseName, PoseNow } from '../entities/scenePose';

/** how long it plays (s) and how long the views take to glide back (s) */
export const VICTORY = { for: 13.4, back: 1.6, ring: 0.5 };

/** a point in the scene's frame: along (m, from the hero toward the stone), across (m), up (m) */
type Local = readonly [along: number, side: number, up: number];
interface VictoryShot { at: number; from: Local; to: Local; look: Local; lookTo?: Local; fov: number; what: string }

/** The four shots (each a slow drift). */
export const SHOTS: readonly VictoryShot[] = [
  { at: 0, from: [-4.6, 3.8, 4.2], to: [-5.0, 3.4, 4.5], look: [3.5, 0, 1.2], fov: 48, what: 'wide and high: the Guardian fallen before the stone, the hero small' },
  { at: 3.4, from: [3.4, -1.7, 1.05], to: [3.1, -1.5, 1.25], look: [0, 0, 1.45], fov: 40, what: 'low before him: the Deep goes quiet, his head rising' },
  { at: 6.8, from: [2.9, 2.3, 2.3], to: [2.6, 2.7, 2.6], look: [0, 0, 2.0], lookTo: [0, 0, 2.5], fov: 42, what: 'beside and above: the ring of light grows over his hand, the skill named' },
  { at: 10.4, from: [-3.4, -3.2, 3.6], to: [-4.2, -3.8, 4.2], look: [0.6, 0, 1.6], fov: 48, what: 'drawing away: the hero in the Deep\'s hush' },
];
/** the shots with less motion asked for: three, still */
export const STILL_SHOTS = [0, 1, 2] as const;

/** The captions: the skill's own line is made as the scene begins (`captions`). */
const FIXED: readonly [number, number, string][] = [[0.5, 3.2, 'The Guardian falls still.'], [3.8, 6.6, 'The Deep goes quiet.'], [10.8, 13.0, 'The way up is open.']];
/** The line said while the skill is granted, from when to when (s) */
const GRANT: readonly [number, number] = [7.2, 10.4];

/** the poses (from when, which, eased in over how long) */
const POSES: readonly (readonly [number, PoseName, number])[] = [[0, 'stand', 0.5], [7.0, 'present', 1.4], [11.0, 'stand', 1.2]];

/** a scene under way */
interface Playing {
  began: number; still: boolean; cam: SceneCamera; held: number | null; done: Set<string>; lights: LightSlot[];
  origin: Vec3; along: Vec3; across: Vec3; captions: Caption[]; ring: Mesh; ringMaterial: UnlitMaterial; finished: () => void;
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
  if (r && 'earned' in r) return `The stone grants you ${r.earned.def.name}.`;
  return 'The stone knows you, and lets you pass.';
}

const _a = new Vec3(), _b = new Vec3(), _ring = new Vec3();
/** A point of the scene's frame in the world, kept inside the Deep's ring (so a camera never stands in its wall). */
function at(p: Playing, [along, side, up]: Local, into: Vec3, camera = false): Vec3 {
  into.copy(p.origin).addScaledVector(p.along, along).addScaledVector(p.across, side).setY(p.origin.y + up);
  if (camera) {
    const dx = into.x - STONE.x, dz = into.z - STONE.z, far = Math.hypot(dx, dz), most = 16;
    if (far > most) { into.x = STONE.x + (dx / far) * most; into.z = STONE.z + (dz / far) * most; }
  }
  return into;
}

/** The scene begun over the hero, `finished` called as it ends or is skipped (the way back follows). */
export function playVictory(finished: () => void): void {
  if (playing) return;
  const hero = G.player;
  const toStone = new Vec3(STONE.x - hero.pos.x, 0, STONE.z - hero.pos.z);
  const along = toStone.length() > 2 ? toStone.normalize() : new Vec3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const across = new Vec3(along.z, 0, -along.x);
  const color = new Color(hero.cls.accent).getHex();
  const ringMaterial = coldGlow(haloPicture(), color);
  const ring = new Mesh(shapes.plane(1.9, 1.9), ringMaterial);
  ring.userData.noBake = ring.userData.noMerge = true;
  ring.visible = false;
  G.scene.add(ring);
  const captions: Caption[] = [...FIXED.map(([a, b, text]) => ({ at: a, until: b, text })), { at: GRANT[0], until: GRANT[1], text: grantLine() }];
  playing = {
    began: G.time, still: lessMotion(), cam: new SceneCamera(), held: null, done: new Set(), lights: [], captions, ring, ringMaterial, finished, color,
    origin: hero.pos.clone(), along, across, staged: { pos: new Vec3(), look: new Vec3(), fov: 48 }, look: new Vec3(),
  };
  hero.seize(VICTORY.for + 1);
  hero.inScene = true;
  playing.cam.begin();
  showUi(false);
  skipShown(true);
  // (the way out reads Ascend from here: the trial is won)
  const out = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (out) (out as { verb: string }).verb = 'Ascend';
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
  // (his pose and his head: up at the ring once it grows, else toward the stone)
  const show = ease(t, GRANT[0] - 0.6, GRANT[0] + 1.6) * (1 - ease(t, GRANT[1] + 0.6, GRANT[1] + 2));
  at(p, [0, 0, 2.3], _ring);
  const lookAt = t >= GRANT[0] - 0.4 && t < GRANT[1] + 1 ? _ring : at(p, [4, 0, 1.4], _a);
  p.look.copy(lookAt);
  let i = 0;
  while (i + 1 < POSES.length && POSES[i + 1][0] <= t) i++;
  const [from0, to, over] = POSES[i], from = i > 0 ? POSES[i - 1][1] : to, m = Math.max(0, Math.min(1, (t - from0) / over));
  const pose: PoseNow = { from, to, mix: m * m * (3 - 2 * m), weight: Math.min(ease(t, 0, 0.8), 1 - ease(t, VICTORY.for - 1.2, VICTORY.for)), look: p.look, dt };
  G.player.scenePose = pose;
  // (the ring: a soft disc of the class's colour swelling over his raised hand, turning slowly, motes spiralling in it)
  p.ring.visible = show > 0.001;
  p.ringMaterial.opacity = 0.75 * show;
  if (p.ring.visible) {
    const eye = G.camera?.position;
    p.ring.position.copy(_ring);
    if (eye) p.ring.lookAt(eye);
    const sc = 0.5 + 0.7 * show + (p.still ? 0 : Math.sin(t * 1.7) * 0.03);
    p.ring.scale.set(sc, sc, 1);
    p.ring.updateMatrix();
    if (!p.still) spiral(p, t, dt, show);
  }
  moments(p, t);
  showCaptions(p.captions, t);
}

/** Motes drawn up the column round the ring, as light gathers. */
function spiral(p: Playing, t: number, dt: number, show: number): void {
  const n = Math.min(4, Math.round(22 * dt * show + Math.random() * 0.5));
  for (let i = 0; i < n; i++) {
    const a = t * 1.1 * Math.PI * 2 + Math.random() * Math.PI * 2, r = 0.5 * (0.7 + Math.random() * 0.6);
    particles.glow.spawn({
      x: _ring.x + Math.cos(a) * r, y: p.origin.y + 0.2 + Math.random() * 2.2, z: _ring.z + Math.sin(a) * r,
      vx: -Math.sin(a) * 0.3, vy: 0.5, vz: Math.cos(a) * 0.3, life: 0.9, size: 0.05, sizeEnd: 0.01,
      color: col(p.color, 1.4), colorEnd: col(0xffe7b0, 0.1), gravity: 0, drag: 1,
    });
  }
}

/** One-off moments: the Deep's fill, the ring's light, the swell's sound, the grant's burst. */
function moments(p: Playing, t: number): void {
  const once = (name: string, from: number, act: () => void): void => {
    if (t >= from && !p.done.has(name)) { p.done.add(name); act(); }
  };
  once('fill', 0, () => {
    p.lights.push(flash({ color: 0xa9c4e8, intensity: 7, distance: 16, life: 1, hold: VICTORY.for,
      follow: () => _fill.copy(p.staged.pos).lerp(p.staged.look, 0.5).setY(p.staged.pos.y + 1.4) }));
  });
  once('swell', 3.6, () => trialSceneSounds.victory());
  once('ringLight', GRANT[0] - 0.4, () => {
    p.lights.push(flash({ color: p.color, intensity: 8, distance: 8, life: 0.8, hold: GRANT[1] - GRANT[0] + 1.4,
      follow: () => _ring }));
  });
  once('grant', GRANT[0] + 1.4, () => {
    burst(_ring, { count: 60, color: p.color, intensity: 3, speed: 2.6, up: 1.2, life: 1.2, size: 0.09, gravity: -0.3 });
  });
}
const _fill = new Vec3();

/** The scene's end, played out or skipped: the ring and lights put away, the hero let go, the views glide back. */
function finish(p: Playing): void {
  playing = null;
  p.ring.visible = false;
  G.scene.remove(p.ring);
  for (const l of p.lights) release(l);
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  hideCaptions();
  p.cam.end(0.2);
  darkenFrame(0);
  showUi(true);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
  p.finished();
}

/** The scene let go as the trial ends under it (called off, a run begun): nothing of it done. */
export function endVictory(): void {
  const p = playing;
  if (!p) return;
  playing = null;
  p.ring.visible = false;
  G.scene.remove(p.ring);
  for (const l of p.lights) release(l);
  G.player.scenePose = null;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  hideCaptions();
  p.cam.end(0.2);
  showUi(true);
  const way = HOUSE_OBJECTS.find((o) => o.id === 'trialsDeepOut');
  if (way) (way as { verb: string }).verb = 'Leave the trial';
}

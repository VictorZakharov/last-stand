// The Deep's boss intro (round 23, Kenneth: "a boss intro when Begin starts the fight in the Deep... 6 to 8 s,
// skippable, reduced-motion safe, over the four kneeling Sentinels and the Deepstone Guardian: slow camera, runes
// igniting, eyes lighting, all finished before they wake; fight and AI held, no damage, until it ends").
//
// Played by game/trialFight.ts once he stands in the Deep and the screen is lit, the guardians stood kneeling and
// asleep (struck-proof, nothing of their AI under way): three slow shots (`SHOTS`), the near pair of Sentinels, the far
// pair, then low under the Guardian behind the stone, each guardian's eyes and runes kindled in its turn as the camera
// is on it (`KINDLE`: `brain.kindle`, which its model's slit reads, entities/models/deepstone.ts), the last done before
// the last shot ends. Then the fight's clock begins (its first wake `TRIAL_FIGHT.firstWake` later), the views have the
// camera back by a glide and the panels are back. Space, Enter or a click skips it: every guardian lit at once and the
// fight begun. With less motion its shots are still, each cut to, and the kindling the same slow fade. Its music is
// the Deep's (`TRIAL.intro`, game/caveMusic.ts). The camera is this game's own: in co-op each player watches his own
// trial's. `lab trialintro` reads it frame by frame.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { STONE } from '../data/houses/trials';
import { TRIAL_ARENA } from '../data/trials';
import { DEEPSTONE_LIGHT } from '../data/foes/deepstone';
import type { Enemy } from '../entities/enemy';
import { darkenFrame, stageCamera, type Shot } from '../core/renderer';
import { SceneCamera } from './sceneCamera';
import { skipHeld, skipShown } from './sceneSkip';
import { flash } from '../fx/lights';
import { TRIAL } from './trialState';
import { showUi } from './trialRise';

/** how long it plays (s), and how long the views take the camera back (s); E held skips it (`sceneSkip.ts`) */
export const INTRO = { for: 7.2, back: 1.6, fadeIn: 1.0 };

/** A shot: when it starts (s), the eye moved from and to and what it looks at from and to, each as a place round the
 *  stone (rad from the way in, m out, m up), and its lens. */
interface IntroShot {
  at: number;
  from: Round; to: Round;
  look: Round; lookTo: Round;
  fov: number;
}
type Round = readonly [angle: number, reach: number, up: number];

/** the Guardian's place round the stone (rad) */
const GUARD = TRIAL_ARENA.deepstone;
/** the middle between a side's pair of Sentinels (rad; the other side's its negative) */
const PAIR = (TRIAL_ARENA.sentinels[0] + TRIAL_ARENA.sentinels[2]) / 2;

/** The three shots, each a slow drift: high inside the columns' ring over one side, looking down past the columns
 *  (3.6 m at most) at that side's pair of Sentinels (from the ring's height between them every eye had a column in
 *  the way), the other side the same, then low under the Guardian. */
export const SHOTS: readonly IntroShot[] = [
  { at: 0, from: [0.6, 9.5, 8.2], to: [0.66, 8.8, 7.4], look: [PAIR, 13.6, 1.1], lookTo: [PAIR, 13.6, 1.5], fov: 46 },
  { at: 2.4, from: [-0.6, 9.5, 8.2], to: [-0.66, 8.8, 7.4], look: [-PAIR, 13.6, 1.1], lookTo: [-PAIR, 13.6, 1.5], fov: 46 },
  { at: 4.8, from: [GUARD + 0.22, 6, 1.1], to: [GUARD + 0.12, 7.4, 0.9], look: [GUARD, 15, 2.6], lookTo: [GUARD, 15, 3.6], fov: 50 },
];

/** When each guardian kindles (s) and how long it takes (s): the near pair's in the first shot, the far pair's in the
 *  second, the Guardian's in the last, all lit before it ends. The order is the Sentinels' (`TRIAL_ARENA.sentinels`)
 *  then the Guardian. */
export const KINDLE = { at: [0.6, 1.3, 3.0, 3.7, 5.4], over: 1.0 };

/** The intro under way: its guardians, its start, its shot and what's done when it ends. */
interface Playing {
  sentinels: Enemy[]; deepstone: Enemy; began: number; shot: number; staged: Shot; done: () => void;
  /** the camera, following `staged`; and the game's time at the last frame */
  cam: SceneCamera; last: number;
  lit: Set<number>; still: boolean;
  /** lit from black over its first `INTRO.fadeIn` s (the way down left the screen dark for it) */
  fades: boolean;
}
let playing: Playing | null = null;

/** Whether the intro plays now. */
export const introOn = (): boolean => playing !== null;
/** How far into it (s), or null (for a harness). */
export const introAt = (): number | null => (playing ? G.time - playing.began : null);

/** Whether the player asked for less motion. */
const lessMotion = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** smooth from 0 to 1 */
const smooth = (u: number): number => {
  const t = Math.min(1, Math.max(0, u));
  return t * t * (3 - 2 * t);
};

/** A place round the stone. */
function placeOf([angle, reach, up]: Round, into: Vec3): Vec3 {
  return into.set(STONE.x + Math.sin(angle) * reach, up, STONE.z + Math.cos(angle) * reach);
}

/** The guardians in their kindling order. */
const guardiansOf = (p: Playing): Enemy[] => [...p.sentinels, p.deepstone];

/** The intro begun over the guardians stood kneeling (`sentinels` in `TRIAL_ARENA.sentinels`' order); `done` once
 *  it's over or skipped; `fades`: the screen is black as it begins (the way down left it so), and lit on its first
 *  shot, so no other view shows between the dark and the intro. */
export function playIntro(sentinels: Enemy[], deepstone: Enemy, done: () => void, fades = false): void {
  const staged: Shot = { pos: new Vec3(), look: new Vec3(), fov: SHOTS[0].fov, glide: 30 };
  playing = {
    sentinels, deepstone, began: G.time, shot: -1, staged, done, lit: new Set(), still: lessMotion(), fades,
    cam: new SceneCamera(), last: G.time,
  };
  // (lit from black, its first shot is put on in the dark; else glided onto from his view)
  if (!fades) playing.cam.begin();
  for (const e of guardiansOf(playing)) e.brain.kindle = 0;
  TRIAL.intro = true;
  G.player.seize(INTRO.for + 1);
  G.player.inScene = true;
  showUi(false);
  skipShown(true);
  updateIntro();
}

/** Each frame while it plays: its shot staged, the guardians kindled, its end or a skip taken. */
export function updateIntro(): void {
  const p = playing;
  if (!p) return;
  const skip = skipHeld();
  const t = G.time - p.began;
  if (skip || t >= INTRO.for) {
    finish(p);
    return;
  }
  const dt = G.time - p.last;
  p.last = G.time;
  stage(p, t, dt, p.fades ? 1 - smooth(t / INTRO.fadeIn) : 0);
  kindle(p, t);
}

/** The shot at `t` staged: the camera following it (`sceneCamera.ts`: a far cut through a dip), moved slowly along it
 *  (held still with less motion), the frame `under` dark as the scene lights from black. */
function stage(p: Playing, t: number, dt: number, under: number): void {
  let k = SHOTS.length - 1;
  while (k > 0 && t < SHOTS[k].at) k--;
  const shot = SHOTS[k], end = SHOTS[k + 1]?.at ?? INTRO.for;
  const u = p.still ? 0.5 : smooth((t - shot.at) / (end - shot.at));
  const from = placeOf(shot.from, new Vec3()), to = placeOf(shot.to, new Vec3());
  const look = placeOf(shot.look, new Vec3()), lookTo = placeOf(shot.lookTo, new Vec3());
  p.staged.pos.copy(from).lerp(to, u);
  p.staged.look.copy(look).lerp(lookTo, u);
  p.staged.fov = shot.fov;
  if (p.shot < 0 && p.fades) p.cam.put(k, p.staged.pos, p.staged.look, p.staged.fov);
  p.cam.follow(k, p.staged.pos, p.staged.look, p.staged.fov, dt, under);
  p.shot = k;
}

/** Each guardian's eyes and runes kindled in its turn, a soft light swelling on it as they catch. */
function kindle(p: Playing, t: number): void {
  guardiansOf(p).forEach((e, i) => {
    const share = smooth((t - KINDLE.at[i]) / KINDLE.over);
    e.brain.kindle = share;
    if (share <= 0 || p.lit.has(i)) return;
    p.lit.add(i);
    const big = e === p.deepstone;
    flash({
      color: DEEPSTONE_LIGHT, intensity: big ? 10 : 6, distance: big ? 9 : 6, life: KINDLE.over * 1.4,
      pos: { x: e.pos.x, y: e.height * 0.75, z: e.pos.z },
    });
  });
}

/** The shot the intro's camera shows (a dip's old one till its black), or null with no intro on. */
export const introShowing = (): number | null => playing?.cam.showing ?? null;

/** Its end (or a skip): every guardian lit, the views given back by a glide, the panels back, the fight begun. */
function finish(p: Playing): void {
  playing = null;
  for (const e of guardiansOf(p)) e.brain.kindle = 1;
  TRIAL.intro = false;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  p.cam.end(INTRO.back);
  darkenFrame(0);
  showUi(true);
  p.done();
}

/** The intro let go as the trial ends under it (called off, a run begun): nothing of it done. */
export function endIntro(): void {
  if (!playing) return;
  if (playing.fades) darkenFrame(0);
  playing = null;
  TRIAL.intro = false;
  G.player.seizedUntil = -1;
  G.player.inScene = false;
  stageCamera(null, true);
  showUi(true);
}

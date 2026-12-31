// The scene Odo's quest comes to: he lifts the cloth off the horn; the night the wall fell comes back to him
// (game/hornFilm.ts); then, with the hero beside him, he blows it for the first time in forty years; and it hangs over
// the gate, sounding as the two stand under it. The shots move slowly and nothing cuts but between them; the frame is
// dark only as one place takes another's. E held skips to its end, wherever it is, with everything it does done.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { roomAt } from '../data/houses';
import { DEN } from '../data/houses/attic';
import { atGate, GATE_HORN, gateFacing } from '../data/places/gatehorn';
import { reducedMotion } from '../core/reducedMotion';
import { darkenFrame } from '../core/renderer';
import { atticSounds } from '../core/sounds/shutters';
import { hornSounds } from '../core/sounds/hornCall';
import { col, particles } from '../fx/particles';
import { groundHeight } from '../world/ground';
import { atticMoves } from '../world/atticMoves';
import { gateHornShown } from '../world/places/gatehorn';
import { clamp, smooth } from '../util';
import type { TrackId } from '../data/music';
import type { HornShot } from '../data/hornFilm';
import { cueMusic, type MusicWanted } from '../core/music';
import { endHornFilm, hornFilmPlaying, hornFilmReady, hornFilmShot, playHornFilm, readyHornFilm, updateHornFilm } from './hornFilm';
import { odoOut, odoToGate } from './odoLead';
import { leaveRoom, placeHero } from './rooms';
import { SceneCamera } from './sceneCamera';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { skipHeld, skipShown } from './sceneSkip';
import { showUi } from './trialRise';

type Step = 'lift' | 'film' | 'blow' | 'gate';
type P3 = readonly [number, number, number];
interface Shot { for: number; from: P3; to: P3; aim: P3; aimTo: P3; fov: readonly [number, number]; says: readonly Caption[] }
/** The attic's two shots, in its frame, and the gate's, in the gate's (across, up, toward the village). */
export const HORN_SCENE: Record<Exclude<Step, 'film'>, Shot> = {
  lift: { for: 6.6, from: [1.8, 1.1, -5.8], to: [1.55, 1.12, -5.74], aim: [-0.02, 1.14, -4.85], aimTo: [-0.04, 1.14, -4.9], fov: [55, 49],
    says: [{ at: 4.0, until: 6.3, text: 'There you are.' }] },
  blow: { for: 8.2, from: [1.85, 1.3, -3.95], to: [1.62, 1.36, -4.1], aim: [0.3, 1.36, -4.12], aimTo: [0.36, 1.5, -4.25], fov: [58, 50],
    says: [{ at: 0.7, until: 3.7, text: 'You come home every night. Somebody ought to tell them.' }] },
  gate: { for: 9, from: [1.4, 1.5, 7.4], to: [0.4, 3.7, 7.9], aim: [0, 2.3, 0.4], aimTo: [-0.1, 3.65, 0], fov: [44, 34],
    says: [{ at: 5.4, until: 8.4, text: 'High over the gate, Dad. So they can all hear it.' }] },
};
/** how long the frame takes to go dark and to light again between places (s) */
const DARK = 0.7;

interface Playing { step: Step; at: number; cam: SceneCamera; calm: boolean; done: Set<string>; finished: () => void; held: boolean }
let playing: Playing | null = null;
export const hornScenePlaying = (): boolean => playing !== null;
export const hornSceneStep = (): Step | null => playing?.step ?? null;
/** How far into its step it is (s; a harness). */
export const hornSceneAt = (): number => playing?.at ?? 0;
/** The clock stood still at `at` of its step, or let go (a harness). */
export function holdHornScene(at: number | null): void {
  if (!playing) return;
  playing.held = at !== null;
  if (at !== null) playing.at = at;
}

/** Whether all it needs is ready: Odo by the chest and the old wall built. */
export function readyHornScene(): boolean {
  readyHornFilm();
  return hornFilmReady() && !!odoOut();
}

/** What's heard under each of its places: the raid's dark, then nothing at all but the horn, then the battle's tune as
 *  the doors open, the dawn's, and the gate's, which ends as the shot does. (The game's own tracks, till it has a
 *  piece of its own cut to it.) */
const SCORE: Record<'lift' | 'blow' | 'gate' | HornShot['id'], TrackId | null> = {
  lift: null, father: 'crypt-motif', torches: 'crypt-motif', breach: 'crypt-motif', cart: 'crypt-motif', mud: 'crypt-motif',
  blows: null, windows: 'sunlit-battle', line: 'sunlit-battle', charge: 'sunlit-battle', dawn: 'quiet-beginnings', blow: 'quiet-beginnings',
  gate: 'gift-from-above',
};
let scored: TrackId | null = null;
/** The music while the scene plays, or null: the place's own. */
export function hornMusic(): MusicWanted | null {
  if (!playing) { scored = null; return null; }
  const at = playing.step === 'film' ? hornFilmShot() ?? 'father' : playing.step, track = SCORE[at];
  if (track !== scored) {
    scored = track;
    if (track === 'gift-from-above' || track === 'sunlit-battle') cueMusic(track);
  }
  return { track, fade: { in: track === 'crypt-motif' ? 1.5 : 0.7, out: at === 'blows' ? 0.25 : 1.1 },
    ready: ['crypt-motif', 'sunlit-battle', 'quiet-beginnings', 'gift-from-above'] };
}

/** Begun, with the hero in the den and Odo beside the chest; `finished` once it has all been done. */
export function playHornScene(finished: () => void): void {
  if (playing || !readyHornScene()) return;
  playing = { step: 'lift', at: 0, cam: new SceneCamera(), calm: reducedMotion(), done: new Set(), finished, held: false };
  showUi(false);
  takeUp(playing);
  standInDen(0);
  updateHornScene(0);
}

function takeUp(p: Playing): void {
  const hero = G.player;
  hero.walkTo = null;
  hero.seize(120);
  hero.inScene = true;
  p.cam.begin();
  skipShown(true);
}

const z0 = (): number => roomAt('attic');
/** Where they stand in the den: Odo before the chest (`turned` 0) or round from it to the window (1), seen from
 *  his side, the hero in the gap before him. */
function standInDen(turned: number): void {
  const odo = odoOut()!;
  odo.put(turned ? 0.4 : -0.12, DEN.chest.z + (turned ? 0.66 : 0.72) + z0(), turned ? 0.12 : Math.PI);
  odo.gaze = null;
  placeHero({ x: turned ? 0.16 : -0.5, z: DEN.wall + z0() + (turned ? -0.34 : -0.05), facing: Math.PI });
}

const _pos = new Vec3(), _look = new Vec3(), _to = new Vec3(), _hand = new Vec3(), _over = new Vec3(), _seen = new Vec3();
const ACROSS = new Vec3(1, 0, 0);

/** Each frame while it plays: Odo and the hero, then the camera. */
export function updateHornScene(dt: number): void {
  const p = playing;
  if (!p) return;
  if (hornFilmPlaying()) return updateHornFilm(dt);
  if (!p.held && skipHeld()) return skipOn(p);
  if (!p.held) p.at += dt;
  if (p.step === 'film') return;
  const s = HORN_SCENE[p.step], t = p.at;
  if (t >= s.for && !p.held) return next(p);
  if (p.step === 'lift') lift(p, t, dt);
  else if (p.step === 'blow') blow(p, t);
  else gate(p, t);
  const u = p.calm ? 0.5 : smooth(clamp(t / s.for, 0, 1));
  const place = ([x, y, z]: P3, into: Vec3): Vec3 => {
    if (p.step !== 'gate') return into.set(x, y, z + z0());
    const [gx, gy, gz] = atGate(x, y, z + GATE_HORN.in);
    return into.set(gx, gy + groundHeight(...gapOf()), gz);
  };
  place(s.from, _pos).lerp(place(s.to, _to), u);
  place(s.aim, _look).lerp(place(s.aimTo, _to), u);
  const last = p.step === 'gate';
  const under = Math.max(p.step === 'lift' ? 0 : 1 - t / DARK, last ? 0 : 1 - (s.for - t) / DARK, 0);
  p.cam.put(p.step === 'lift' ? 0 : p.step === 'blow' ? 1 : 2, _pos, _look, s.fov[0] + (s.fov[1] - s.fov[0]) * u, p.held ? 0 : under);
  showCaptions(s.says, t);
}
const gapOf = (): [number, number] => { const [x, , z] = atGate(0, 0, GATE_HORN.in); return [x, z]; };

function once(p: Playing, name: string, when: boolean, act: () => void): void {
  if (!when || p.done.has(name)) return;
  p.done.add(name);
  act();
}

/** Odo's hand to the cloth's corner; the cloth drawn up and off; his other hand stopped over the horn. */
function lift(p: Playing, t: number, dt: number): void {
  const odo = odoOut()!, moves = atticMoves()!, z = DEN.chest.z + z0(), drawn = smooth(clamp((t - 1.35) / 1.9, 0, 1));
  const takes = smooth(clamp(t / 1.2, 0, 1));
  _hand.set(0.52 + 0.1 * drawn, 0.62 + 0.62 * drawn, z + 0.27 + 0.16 * drawn);
  moves.cloth(drawn, _to.set(_hand.x, _hand.y, _hand.z - z0()));
  // (facing the chest, his right hand is on the attic's east)
  odo.grips.R = { at: _hand, axis: ACROSS, radius: 0.02, reach: takes, curl: 0.55 + 0.45 * takes };
  const over = smooth(clamp((t - 3.1) / 1.3, 0, 1));
  _over.set(0.04, 0.86 - 0.12 * over, z + 0.2);
  odo.grips.L = { at: _over, axis: ACROSS, radius: 0.05, reach: over, curl: 0.05 };
  odo.gaze = _seen.set(DEN.chest.x, 0.6, z);
  odo.mood = t < 2.4 ? 'worried' : 'wistful';
  moves.found(smooth(clamp((t - 2) / 1.8, 0, 1)));
  once(p, 'cloth', t > 1.3, atticSounds.cloth);
  if (!p.calm && dt > 0 && drawn > 0.05 && drawn < 0.95 && Math.random() < dt * 40) {
    particles.glow.spawn({ x: 0.1 + (Math.random() - 0.5) * 0.8, y: 0.65 + Math.random() * 0.4, z: z + (Math.random() - 0.5) * 0.4, vx: 0, vy: 0.06 + Math.random() * 0.1,
      vz: 0.05, life: 2.2, size: 0.008, sizeEnd: 0.004, color: col(0xffe0a8, 0.9), colorEnd: col(0xffd090, 0), gravity: 0, drag: 0.4 });
  }
}

/** Up to his lips, a breath, and the note; then lowered, and a look at the hero. */
function blow(p: Playing, t: number): void {
  const odo = odoOut()!, up = smooth(clamp((t - 2.6) / 1.3, 0, 1)) * (1 - smooth(clamp((t - 7.3) / 0.8, 0, 1)));
  odo.bears = up;
  const { x, z } = G.player.pos;
  odo.gaze = t < 2.5 ? _hand.set(x, 1.55, z) : _hand.set(0.1, 1.9, 6 + z0());
  odo.mood = t < 2.5 ? 'wistful' : 'proud';
  atticMoves()!.found(1);
  once(p, 'call', t > 4.05, () => hornSounds.call('full'));
}

function gate(p: Playing, t: number): void {
  const odo = odoOut();
  if (odo) {
    odo.mood = 'proud';
    odo.gaze = _hand.set(...atGate(0, GATE_HORN.high, GATE_HORN.in));
  }
  once(p, 'call', t > 0.9, () => hornSounds.call('full'));
}

/** The next of its places, the frame dark. */
function next(p: Playing): void {
  hideCaptions();
  p.at = 0;
  p.done.clear();
  if (p.step === 'lift') {
    p.step = 'film';
    odoOut()!.grips.L = odoOut()!.grips.R = null;
    playHornFilm(() => {
      p.step = 'blow';
      p.at = 0;
      atticMoves()?.hornThere(false);
      showUi(false);
      takeUp(p);
      standInDen(1);
      updateHornScene(0);
    });
  } else if (p.step === 'blow') toGate(p);
  else finish(p);
}

/** Down in the village, under the gate, the horn hung. */
function toGate(p: Playing): void {
  p.step = 'gate';
  p.at = 0;
  const odo = odoOut();
  if (odo) odo.bears = null;
  atticMoves()?.found(0);
  gateHornShown(true);
  leaveRoom(true, true);
  const [x, , z] = atGate(-0.5, 0, GATE_HORN.in + 2.9), [ox, , oz] = atGate(0.55, 0, GATE_HORN.in + 2.7);
  placeHero({ x, z, facing: gateFacing() + Math.PI });
  odoToGate(ox, oz, gateFacing() + Math.PI);
  takeUp(p);
  updateHornScene(0);
}

/** E held: straight to its end, under the gate. */
function skipOn(p: Playing): void {
  if (p.step !== 'gate') {
    odoOut()!.grips.L = odoOut()!.grips.R = null;
    toGate(p);
  }
  finish(p);
}

function letGo(p: Playing): void {
  playing = null;
  const hero = G.player, odo = odoOut();
  hero.seizedUntil = -1;
  hero.inScene = false;
  if (odo) { odo.grips.L = odo.grips.R = null; odo.bears = null; odo.gaze = null; }
  hideCaptions();
  darkenFrame(0);
  showUi(true);
  p.cam.end(1.4);
}

function finish(p: Playing): void {
  letGo(p);
  p.finished();
}

/** Let go unfinished (a run begun, a hero changed): the horn still lies where it did. */
export function endHornScene(): void {
  const p = playing;
  if (!p) return;
  endHornFilm();
  letGo(p);
}

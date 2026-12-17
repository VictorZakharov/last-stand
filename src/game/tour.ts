// The village tour (from the owner: a first visit's guided camera flight round Wardenhollow, a narrator's voice (the
// village's own music under it), skippable, and offered again from the pause menu). The camera is a path through authored views
// (data/tour.ts, game/tourPath.ts), a stop's views reached as its voice clip begins; the owner's recording streamed like the village music
// in overlapping Opus chunks. The clip times in audio/tour/tour-voice.json stay independent of those joins.
// The tour is the player's own. Nothing is sent to the others, who see him stand still.
import { Maths, PerspectiveCamera, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { DAY } from '../data/village';
import { readCookie, writeCookie } from '../core/cookies';
import { input, wasPressed } from '../core/input';
import { holdToSkip } from '../ui/holdToSkip';
import { standsForAt } from '../ui/kit/press';
import { audioContext, voiceOutput } from '../core/audio';
import { cameraSettled, saveCamera, showOverlays } from '../core/renderer';
import { setGrassFarSeen } from '../world/meadow';
import { SIGHT, holdSightOff } from '../core/sight';
import { setWholeView } from '../core/wholeView';
import { sortBlendedFrom, updateSeeThrough } from '../core/seeThrough';
import { viewArms } from '../entities/viewModel';
import { CLIPS, GATES, SHOTS, TOUR, TOUR_LENGTH, porchAt, villagersAt } from '../data/tour';
import { isCoop } from '../net/role';
import { seededTour } from './pr1333Tour'; // PR 1333
import { buildHallAhead, showTourRow, tourRowReady } from './hall';
import { roomComing } from './rooms';
import { roomReady } from './roomsAhead';
import { painted } from '../world/arena';
import { isWarm, readyingWhile, whenWarm } from './warm';
import { gatherVillagers } from './tourFolk';
import { Curve, Path, type PathKey } from './tourPath';
import { musicStreamed } from '../core/music';
import { ChunkPlayer, type Chunks } from '../core/musicStream';
import type { ChunkLayout } from '../data/music';
import layout from '../audio/tour/tour-voice/chunks.json';
import voiceUrl from '../audio/tour/tour-voice.mp3?url';

declare const __DEV_TOOLS__: boolean;

/** What the tour is doing: not at all, presenting its first view, waiting for sound or flying. */
type Phase = 'off' | 'opening' | 'ready' | 'blocked' | 'loading' | 'between' | 'flying';

const state = {
  phase: 'off' as Phase,
  preparing: false,
  /** the tour's time (s) */
  t: 0,
  /** how it was begun: a first visit's, or asked for */
  first: false,
  manual: false,
  skipped: false,
  loadingFor: 0,
  phrase: 0,
  voice: null as ChunkPlayer | null,
  voiceGain: null as GainNode | null,
  onEnd: null as (() => void) | null,
  shots: [] as Path[],
  folk: null as ReturnType<typeof gatherVillagers> | null,
  heroShown: true,
  kept: null as { sight: number; menuOpen: boolean; camera: { fov: number; near: number } } | null,
  /** the game's own camera as the tour began (where the glide in begins and the glide out ends) and the two glides' lengths (s) */
  view: null as { pos: [number, number, number]; yaw: number; pitch: number; fov: number } | null,
  glideIn: 0,
  glideOut: 0,
  /** puts the game's camera rig back as it was when the tour began */
  restoreCamera: null as (() => void) | null,
  /** the tour's yaw as the last frame had it, unwrapped (a turn through the back of the compass never flips the way round), and where the glide out turns to */
  yawBefore: null as number | null,
  yawHome: null as number | null,
};

/** The lengths of the glide in and the glide out (s), for a harness. */
export const tourGlides = (): { in: number; out: number } => ({ in: state.glideIn, out: state.glideOut });

/** A yaw and a pitch (rad) of a direction. */
function anglesOf(dx: number, dy: number, dz: number): { yaw: number; pitch: number } {
  return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** The angle between two views' directions (rad), the way the glide turns. */
function turnBetween(a: { yaw: number; pitch: number }, b: { yaw: number; pitch: number }): number {
  const yaw = Math.abs(((b.yaw - a.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return Math.hypot(yaw * Math.cos((a.pitch + b.pitch) / 2), b.pitch - a.pitch);
}

/** Smootherstep: 0 to 1 with no speed or acceleration at either end. */
const smootherstep = (x: number): number => { const c = Maths.clamp(x, 0, 1); return c * c * c * (c * (c * 6 - 15) + 10); };

/** the tour's whole length with its closing hold (s) */
export const tourLength = (): number => TOUR_LENGTH + TOUR.endHold;

/** how long the sound may take to be ready before the tour goes on without it (s) */
const LOAD_PATIENCE = 6;

let far: PerspectiveCamera | null = null;
const _look = new Vec3();
const _dir = new Vec3();

/** Whether the tour is on (the game's own camera, keys and panels give way to it). */
export const tourOn = (): boolean => state.phase !== 'off';

/** The tour's time (s). */
export const tourTime = (): number => state.t;

// Ease the light back to the local hour under the title. Leave the party clock alone.
const greeting = CLIPS.find(c => c.id === 'villagers')!.start;
const evening = CLIPS.find(c => c.id === 'campfire')!.start + 0.3;
const practice = CLIPS.find(c => c.id === 'yard')!.start - 1.3;
const homecoming = CLIPS.find(c => c.id === 'close')!.start;
export function tourHour(hour: number): number {
  if (!tourOn() || isCoop()) return hour;
  const morning = DAY.dawn + 2;
  // Let the lanterns light up at the fire, then bring the unlit yard back into sunlight.
  const dusk = DAY.dusk - 0.34;
  const afternoon = DAY.dusk - 3.5;
  if (state.t >= homecoming) {
    const delta = (hour - afternoon + 36) % 24 - 12;
    return (afternoon + delta * smootherstep((state.t - homecoming) / (tourLength() - homecoming)) + 24) % 24;
  }
  if (state.t > evening) return dusk + (afternoon - dusk) * smootherstep((state.t - evening) / (practice - evening));
  return morning + (dusk - morning) * smootherstep(state.t / evening);
}

// The normal screen step precedes the camera, sometimes by several simulation steps in a slow frame.
let skip: ReturnType<typeof holdToSkip> | undefined;
export const tourPrompt = () => skip;
let updateScreen = (): void => {};
export function onTourFrame(update: () => void): void { updateScreen = update; }

/** Whether the tour was seen (a first visit's, or any asked for). */
export const tourSeen = (): boolean => readCookie(TOUR.cookie) === '1';

/** The tour marked seen. */
const markSeen = (): void => writeCookie(TOUR.cookie, '1');

/** Whether the tour can begin now: the village, out of doors, nothing over it, not in the middle of another. */
export const tourAllowed = (): boolean =>
  state.phase === 'off' && G.mode === 'menu' && G.arena.place === 'village' && !G.arena.room && !G.arena.hallShown && cameraSettled();

/** The first visit's tour still to show (set at boot by `tourOnFirstVisit`). */
let pending = false;
/** whether the first visit's tour waits for the hero to be chosen (a tester's `?tour=1` doesn't) */
let afterHero = false;
/** the tour's time a tester's link begins at (PR 1333's seed: `?tour=hall`) */
let startAt = 0;

/** Called at boot: a first visit (no hero chosen yet) with no tour seen has it once the hero is chosen; a dev build's
 *  or a preview's `?tour=1` shows it to a tester once the village is up, whoever he is. */
export function tourOnFirstVisit(firstVisit: boolean): void {
  pending = firstVisit && !tourSeen();
  afterHero = pending;
  const asked = new URLSearchParams(location.search).get('tour');
  if (asked !== null && (import.meta.env.DEV || __DEV_TOOLS__)) pending = asked !== '0';
  const seed = seededTour(); // PR 1333
  if (seed) { pending = true; afterHero = false; startAt = seed.at; } // PR 1333
}

/** Whether the first visit's tour waits to be shown. */
export const tourPending = (): boolean => pending;

/** The first visit's tour begun, if it waits and the village is up (called as the hero selection closes). */
export function tourIfPending(fromHero: boolean, onEnd?: () => void): boolean {
  if (!pending || (afterHero && !fromHero) || !tourAllowed()) return false;
  pending = false;
  return startTour({ first: true, onEnd, at: startAt });
}

/** Interpolate within each shot, never through the space between scenes. */
export function flightKeys(): PathKey[][] {
  const upright = Maths.clamp((1.15 - G.camera.aspect) / 0.7, 0, 1);
  return SHOTS.map(shot => shot.map(({ t, eye, up, target, height, narrow }) => {
    // Back away from groups in portrait so everyone stays in frame.
    const x = eye[0] + (narrow?.[0] ?? 0) * upright;
    const z = eye[1] + (narrow?.[1] ?? 0) * upright;
    return { t, pos: [x, G.arena.groundHeight(x, z) + up, z],
      look: [target[0], G.arena.groundHeight(...target) + height, target[1]] };
  }));
}

/** The tour's captions: the sentence of the clip being said, split by the characters each takes of its clip. */
export interface Caption { text: string; title: number }

const SENTENCES = CLIPS.map((c) => c.text.split(/(?<=[.!?])\s+/));

/** The caption at `t` (s): the sentence being said, and the title card's share shown (0 to 1). */
export function captionAt(t: number): Caption {
  const close = CLIPS[CLIPS.length - 1];
  const title = Maths.clamp((t - close.start - TOUR.titleAfter) / TOUR.titleIn, 0, 1);
  for (let i = 0; i < CLIPS.length; i++) {
    const c = CLIPS[i];
    if (t < c.start || t >= c.start + c.length + 0.1) continue;
    const parts = SENTENCES[i];
    if (c.parts && c.parts.length === parts.length) {
      // (each sentence shown from where it is said till the next begins: the narrator's pauses between hold the last)
      let k = 0;
      while (k + 1 < parts.length && t >= c.start + c.parts[k + 1].start) k++;
      return { text: parts[k], title };
    }
    const total = parts.reduce((a, s) => a + s.length, 0);
    let from = c.start;
    for (const s of parts) {
      const to = from + (s.length / total) * c.length;
      if (t < to) return { text: s, title };
      from = to;
    }
    return { text: parts[parts.length - 1], title };
  }
  const gate = GATES.find(g => t >= g.start && t < g.end);
  return { text: gate?.text ?? '', title };
}

const files = import.meta.glob<string>('../audio/tour/tour-voice/*.webm', { eager: true, query: '?url', import: 'default' });
export const tourChunks: Chunks<ChunkLayout> = {
  manifest: layout as ChunkLayout,
  urls: layout.chunks.map((_, i) => files[`../audio/tour/tour-voice/tour-voice.${String(i).padStart(2, '0')}.webm`]),
};
// A browser without Opus plays the same timeline from the MP3 as a single span.
const whole: Chunks<ChunkLayout> = {
  manifest: { ...tourChunks.manifest, pad: 0, chunks: [[0, layout.chunks.at(-1)![1]]] },
  urls: [voiceUrl],
};

// Pause in the recorded silence, leaving the village music playing. Each new phrase
// re-anchors the camera to the actual voice sample, including after a slow download.
const offsetOf = (i: number): number => CLIPS[i].start - CLIPS[i].recorded;
const recordedAt = (): number => Math.max(CLIPS[state.phrase].recorded - 0.15, state.t - offsetOf(state.phrase));

/** Start with the requested shot's chunk. A decode failure switches just this voice to the fallback,
 *  retaining its gain, clock position and any pending request for a user gesture. */
function readySound(): void {
  const ctx = audioContext();
  const out = voiceOutput();
  if (!ctx || !out) return;
  const gain = state.voiceGain = ctx.createGain();
  gain.gain.value = TOUR.voiceGain;
  gain.connect(out);
  const load = (chunks: Chunks<ChunkLayout>): void => {
    const player = new ChunkPlayer(chunks, () => {
      if (state.voice !== player) return;
      if (chunks === whole) {
        endSound(0);
        state.phase = 'flying';
        return;
      }
      player.release();
      if (state.phase === 'flying') state.phase = 'loading';
      state.loadingFor = 0;
      load(whole);
    });
    state.voice = player;
    if (!state.manual) player.load(ctx, recordedAt());
  };
  load(musicStreamed() && tourChunks.urls.every(Boolean) ? tourChunks : whole);
}

/** A blocked autoplay needs a press before the first word, even when the first chunk is already cached. */
export const tourNeedsPlay = (): boolean => state.phase === 'blocked';
export const tourPlaying = (): boolean => state.phase === 'flying' || state.phase === 'between';

/** The narrator alone, before the master volume (the lab listens here). */
export const tourVoiceGain = (): GainNode | null => state.voiceGain;

/** Resume on the press itself. The opening holds until the first buffer and the audio clock are ready. */
export function playTourVoice(): void {
  if (state.phase !== 'ready' && !tourNeedsPlay()) return;
  const ctx = audioContext();
  if (!ctx || !state.voice) { state.phase = 'flying'; return; }
  if (state.phase === 'ready' && ctx.state !== 'running') { state.phase = 'blocked'; return; }
  state.phase = 'loading';
  state.loadingFor = 0;
  const gain = state.voiceGain;
  if (ctx.state !== 'running') void ctx.resume().catch(() => {
    if (gain === state.voiceGain) state.phase = 'blocked';
  });
}

/** Detach the player immediately so a late decode cannot start sound on a skipped or repeated tour. */
function endSound(fade: number): void {
  const { voice, voiceGain } = state;
  state.voice = state.voiceGain = null;
  if (!voice || !voiceGain) return;
  const release = (): void => { voice.release(); voiceGain.disconnect(); };
  if (!voice.playing || !fade) { release(); return; }
  const now = voiceGain.context.currentTime;
  voiceGain.gain.setValueAtTime(voiceGain.gain.value, now);
  voiceGain.gain.linearRampToValueAtTime(0, now + fade);
  setTimeout(release, fade * 1000 + 60);
}

/** What the tour begins with. */
export interface TourOptions {
  /** a first visit's (its end marks the tour seen) */
  first?: boolean;
  /** no sound, the clock the lab's alone */
  silent?: boolean;
  /** the tour's time moved by `tourAdvance` alone (the lab's) */
  manual?: boolean;
  /** the tour's time to begin at (a tester's link: PR 1333's seed) */
  at?: number;
  /** called when the tour has ended, however */
  onEnd?: () => void;
}

// Only these houses supply the greeting. Their actors survive normal room cleanup.
const greetingRooms = ['tavern', 'merchant', 'library'] as const;

// A cold preview can reach the hall before the background queue has posed all three heroes.
const prepare = whenWarm(['heroes', 'rooms'], (options: TourOptions) => {
  void readyingWhile('Readying the tour', async () => {
    if (!tourRowReady()) await buildHallAhead(painted);
    await Promise.all(greetingRooms.map(id => roomComing(id, false)));
  }).then(() => begin(options)).finally(() => { state.preparing = false; });
}, 'Readying the tour');

/** Fly from the player's settled view without entering a room or moving the hero. */
export function startTour(options: TourOptions = {}): boolean {
  if (!tourAllowed() || state.preparing) return false;
  if (!isWarm('heroes') || !isWarm('rooms') || !tourRowReady() || !greetingRooms.every(roomReady)) {
    state.preparing = true;
    prepare(options);
  } else begin(options);
  return true;
}

function begin(options: TourOptions): void {
  if (!tourAllowed()) return;
  markSeen();
  const keys = flightKeys();
  state.shots = keys.map(shot => new Path(shot));
  G.camera.updateMatrixWorld();
  G.camera.getWorldDirection(_dir);
  const mine = anglesOf(_dir.x, _dir.y, _dir.z);
  state.restoreCamera = saveCamera();
  setGrassFarSeen(true);
  state.yawHome = null;
  state.view = { pos: [G.camera.position.x, G.camera.position.y, G.camera.position.z], ...mine, fov: G.camera.fov };
  // (long enough that its peak turn and its peak speed (1.875 times the mean, smootherstep) stay under their limits)
  const glideFor = (key: { pos: number[]; look: number[] }): number => {
    const there = anglesOf(key.look[0] - key.pos[0], key.look[1] - key.pos[1], key.look[2] - key.pos[2]);
    const far = Math.hypot(key.pos[0] - state.view!.pos[0], key.pos[1] - state.view!.pos[1], key.pos[2] - state.view!.pos[2]);
    const byTurn = turnBetween(mine, there) * (180 / Math.PI) * 1.875 / TOUR.glideTurn;
    const byLens = Math.abs(fovFor(G.camera.aspect) - state.view!.fov) * 1.875 / TOUR.glideLens;
    return Maths.clamp(Math.max(byTurn, byLens, far * 1.875 / TOUR.glideSpeed), TOUR.glideLeast, TOUR.glideMost);
  };
  const first = keys[0][0], last = keys.at(-1)!.at(-1)!;
  state.yawBefore = mine.yaw;
  state.glideIn = glideFor(first);
  state.glideOut = Math.min(glideFor(last), tourLength() - state.shots.at(-1)!.start);
  state.heroShown = G.player.obj.visible;
  state.phase = 'opening';
  state.t = options.at ?? 0;
  state.phrase = Math.max(0, CLIPS.findLastIndex(c => c.start <= state.t));
  state.first = !!options.first;
  state.manual = !!options.manual;
  state.skipped = false;
  state.onEnd = options.onEnd ?? null;
  state.kept = { sight: SIGHT.uSightOn.value, menuOpen: G.menuOpen, camera: { fov: G.camera.fov, near: G.camera.near } };
  // (his hero stands idle, the panels hidden, the world going on: solo as in co-op, the village is the village's)
  G.menuOpen = true;
  G.player.idle = true;
  if (!far) { far = new PerspectiveCamera(); far.position.set(1e4, 1e4, 1e4); }
  viewArms(G.player.model, false, far);
  holdSightOff(true);
  setWholeView(true);
  SIGHT.uSightOn.value = 0;
  showOverlays(false);
  document.body.classList.add('tour');
  // Let Start receive a tap if the browser requires a gesture for narration.
  skip = holdToSkip(undefined, e => tourNeedsPlay() && !!standsForAt(e.clientX, e.clientY)?.closest('.tour-play'));
  if (!options.silent) readySound();
  if (state.manual) state.phase = 'flying';
}

/** The tour ended at once (the audio fading over `fade` s), the game as it was. */
function end(fade: number): void {
  if (state.phase === 'off') return;
  const done = state.onEnd;
  showTourRow(false);
  state.folk?.restore();
  state.folk = null;
  state.restoreCamera?.();
  state.restoreCamera = null;
  setGrassFarSeen(false);
  G.player.show(state.heroShown);
  state.phase = 'off';
  skip?.close();
  skip = undefined;
  endSound(fade);
  const kept = state.kept;
  state.kept = null;
  state.shots = [];
  holdSightOff(false);
  setWholeView(false);
  if (kept) {
    SIGHT.uSightOn.value = kept.sight;
    G.menuOpen = kept.menuOpen;
    G.camera.fov = kept.camera.fov;
    G.camera.near = kept.camera.near;
    G.camera.updateProjectionMatrix();
  }
  showOverlays(true);
  document.body.classList.remove('tour');
  updateScreen();
  done?.();
}

/** The tour skipped: the sound out in half a second, the camera back at once. */
export function skipTour(): void {
  if (state.phase === 'off') return;
  state.skipped = true;
  end(TOUR.skipFade);
}

/** Whether the tour was skipped (the lab reads it). */
export const tourSkipped = (): boolean => state.skipped;

/** The Start shortcut is available only while narration awaits a gesture. */
export function tourKeys(): void {
  if (tourNeedsPlay() && (wasPressed('space') || wasPressed('enter') || wasPressed('numpadenter'))) playTourVoice();
  input.pressed.clear();
}

/** The time moved by `dt` s: by the audio clock through the recording, then by the frame for the title. */
export function tourAdvance(dt: number): void {
  if (state.phase === 'off') return;
  // Present the first view before starting even a cached voice.
  if (state.phase === 'opening') { state.phase = 'ready'; return; }
  if (state.phase === 'ready') { playTourVoice(); return; }
  if (state.phase === 'blocked') return;
  const { voice, voiceGain } = state;
  const ctx = voiceGain?.context;
  if (state.phase === 'loading' && voice && voiceGain && ctx) {
    if (ctx.state === 'running' && voice.ready(recordedAt())) {
      voice.play(ctx, recordedAt(), voiceGain);
      state.phase = 'flying';
      state.loadingFor = 0;
    } else if ((state.loadingFor += dt) > LOAD_PATIENCE) {
      if (ctx.state !== 'running') state.phase = 'blocked';
      else { endSound(0); state.phase = 'flying'; }
    }
    return;
  }
  if (voice?.playing && ctx) {
    state.t = voice.position(ctx) + offsetOf(state.phrase);
    const line = CLIPS[state.phrase];
    const next = state.phrase + 1;
    if (next < CLIPS.length && state.t >= line.start + line.length + 0.12) {
      if (offsetOf(next) !== offsetOf(state.phrase)) {
        state.phase = 'between';
        voice.stop();
        voice.load(ctx, CLIPS[next].recorded - 0.15);
      }
      state.phrase = next;
    }
    // Hold the picture on a late join. If offline without the rest, finish with captions.
    state.loadingFor = voice.stalled ? state.loadingFor + dt : 0;
    if (state.loadingFor > LOAD_PATIENCE) endSound(0);
  } else {
    state.t += dt;
    if (state.phase === 'between' && voice && state.t >= CLIPS[state.phrase].start - 0.15) {
      // Don't backtrack over a cut or miss the next line after a slow frame.
      state.t = Math.min(state.t, CLIPS[state.phrase].start);
      state.phase = 'loading';
    }
  }
  if (state.t >= tourLength()) end(0.4);
}

/** The tour's time set to `t` (the lab's: a tour begun `manual` is moved by this and `tourAdvance` alone). */
export function tourSeek(t: number): void {
  if (state.phase === 'off') return;
  state.t = t;
}

/** Whether the tour still holds a voice player or gain. */
export const tourSoundHeld = (): boolean => !!(state.voice || state.voiceGain);

const lenses = SHOTS.map(shot => new Curve(shot.map(k => k.t), shot.map(k => k.lens)));

/** The lens for a window's shape: the tour's own on a wide one, wider on an upright one so a house still fits its width
 *  (a phone held upright is a third as wide as it is tall: the same lens showed a door and nothing round it). */
function fovFor(aspect: number, lens = TOUR.fov): number {
  const wide = 2 * Math.atan(Math.tan((TOUR.widest * Math.PI) / 360) / Math.max(0.2, aspect)) * (180 / Math.PI);
  const base = Maths.clamp(wide, TOUR.fov, TOUR.uprightFov);
  const zoom = (TOUR.fov - lens) * (1 - Maths.clamp((1 - aspect) / 0.54, 0, 1));
  // Both gates are single subjects. Tighten the lens in portrait too, keeping the whole arch.
  return base - Math.max(zoom, Math.max(0, 39 - lens) * 1.3);
}

/** The game's camera put where the tour's path has it, after the game placed its own. */
function placeCamera(): void {
  const index = state.shots.findLastIndex(shot => shot.start <= state.t);
  if (index < 0) return;
  const at = state.shots[index].at(state.t);
  const cam = G.camera;
  if (cam.view) cam.clearViewOffset();
  let [px, py, pz] = at.pos;
  const ground = G.arena.groundHeight(px, pz);
  py = Math.max(py, ground + TOUR.lowest);
  let { yaw, pitch } = anglesOf(at.look[0] - px, at.look[1] - py, at.look[2] - pz);
  if (state.yawBefore !== null) yaw += Math.PI * 2 * Math.round((state.yawBefore - yaw) / (Math.PI * 2));
  state.yawBefore = yaw;
  let fov = fovFor(cam.aspect, lenses[index].at(state.t));
  const home = state.view;
  const toward = index === 0 ? smootherstep(state.t / state.glideIn)
    : index === state.shots.length - 1 ? smootherstep((tourLength() - state.t) / state.glideOut)
    : 1;
  if (home && toward < 1) {
    const mix = (a: number, b: number): number => a + (b - a) * toward;
    // (the way round fixed once: to the tour's yaw as the glide in began, and to the game's nearest the tour's as the glide out does)
    if (state.t > tourLength() / 2 && state.yawHome === null) {
      state.yawHome = home.yaw + 2 * Math.PI * Math.round((yaw - home.yaw) / (2 * Math.PI));
    }
    const yawHome = state.t > tourLength() / 2 ? state.yawHome ?? home.yaw : home.yaw;
    px = mix(home.pos[0], px); py = mix(home.pos[1], py); pz = mix(home.pos[2], pz);
    yaw = mix(yawHome, yaw); pitch = mix(home.pitch, pitch); fov = mix(home.fov, fov);
  }
  cam.position.set(px, py, pz);
  cam.up.set(0, 1, 0);
  cam.lookAt(_look.set(px + Math.sin(yaw) * Math.cos(pitch) * 10, py + Math.sin(pitch) * 10, pz + Math.cos(yaw) * Math.cos(pitch) * 10));
  if (cam.fov !== fov || cam.near !== 0.1) {
    cam.fov = fov;
    cam.near = 0.1;
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  const p = G.player.pos;
  updateSeeThrough(p.x, G.player.obj.position.y + G.player.model.height * 0.6, p.z, 0, 0);
  sortBlendedFrom(cam.position, cam.getWorldDirection(_dir));
}

/** A frame of the tour, after the game's own (`dt`: the browser's). */
export function tourFrame(dt: number): void {
  if (state.phase === 'off') return;
  // (a run begun by a party's host, or any way out of the village: the tour has no place there)
  if (G.mode !== 'menu' || G.arena.place !== 'village' || G.arena.room) { end(0.3); return; }
  G.player.idle = true;
  // Keep the hold independent of the narration clock, even while buffering.
  if (skip?.update(dt)) { skipTour(); return; }
  if (!state.manual) tourAdvance(dt);
  if ((state.phase as Phase) === 'off') return;
  G.player.show(false);
  showTourRow(state.t >= porchAt - 0.5 && state.t < villagersAt);
  if (state.t >= villagersAt && state.t < GATES[0].start) {
    state.folk ??= gatherVillagers();
    state.folk?.pose(dt, state.t - greeting);
  } else if (state.folk) {
    state.folk.restore();
    state.folk = null;
  }
  placeCamera();
  updateScreen();
}

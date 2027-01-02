// The village tour (from the owner: a first visit's guided camera flight round Wardenhollow, a narrator's voice (the
// village's own music under it), skippable, and offered again from the pause menu). The camera is a path through authored views
// (data/tour.ts, game/tourPath.ts), a stop's views reached as its voice clip begins; the owner's recording streamed like the village music
// in overlapping Opus chunks. The clip times in audio/tour/tour-voice.json stay independent of those joins.
// The tour is the player's own. Nothing is sent to the others, who see him stand still.
import { Maths, PerspectiveCamera, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { flashFree, release, type LightSlot } from '../fx/lights';
import { HOME_CHEST } from '../data/houses/home';
import { CAMPFIRE, COTTAGES, DAY, YARD_DUMMIES } from '../data/village';
import { hourNow } from './clock';
import { readCookie, writeCookie } from '../core/cookies';
import { input, wasPressed } from '../core/input';
import { holdToSkip } from '../ui/holdToSkip';
import { standsForAt } from '../ui/kit/press';
import { audioContext, setTourMusic, voiceOutput } from '../core/audio';
import { cameraSettled, saveCamera, showOverlays } from '../core/renderer';
import { setGrassFarSeen } from '../world/meadow';
import { SIGHT, holdSightOff } from '../core/sight';
import { setWholeView } from '../core/wholeView';
import { sortBlendedFrom, updateSeeThrough } from '../core/seeThrough';
import { viewArms } from '../entities/viewModel';
import { CLIPS, GREETING, SHOTS, TOUR, TOUR_LENGTH, campfireAt, hallAt, insideHome, stashAt, villagersAt, yardAt } from '../data/tour';
import { isCoop } from '../net/role';
import { seededTour } from './pr1333Tour'; // PR 1333
import { buildTourRow, hallOpen, hallReady, showTourRow, tourRowReady } from './hall';
import { residentsReady, roomComing } from './rooms';
import { keepHallLevel, levelForTour, tourLanded, tourLevelHeld, tourLevelHolds, tourRead, tourReads, watchForTour } from '../core/quality';
import { beginRoomWorkers, buildRoomsBehind, reserveCameraRoom, roomReady } from './roomsAhead';
import { painted } from '../world/arena';
import { isWarm, needShare, readyingWhile, urgeHeroes, warmed, want, type Progress } from './warm';
import { battleShadersWait } from './battleShaders';
import { gatherVillagers, keepClear } from './tourFolk';
import { Curve, Path, type PathKey } from './tourPath';
import { sureWithin } from './tourLeave';
import { musicStreamed } from '../core/music';
import { musicBytes } from '../core/musicBytes';
import { ChunkPlayer, type Chunks } from '../core/musicStream';
import type { ChunkLayout } from '../data/music';
import layout from '../audio/tour/tour-voice/chunks.json';
import voiceUrl from '../audio/tour/tour-voice.mp3?url';

declare const __DEV_TOOLS__: boolean;

/** What the tour is doing: not at all, presenting its first view, waiting for sound or flying. */
type Phase = 'off' | 'opening' | 'ready' | 'blocked' | 'loading' | 'flying';

const state = {
  phase: 'off' as Phase,
  /** whether a flight waits for what it shows to be built */
  preparing: false,
  /** the building going on, whoever waits for it: behind a flight too, which leaves before it's done (`canLeave`) */
  building: null as Promise<void> | null,
  /** the tour's time (s) */
  t: 0,
  /** how it was begun: a first visit's, or asked for */
  first: false,
  manual: false,
  skipped: false,
  loadingFor: 0,
  voice: null as ChunkPlayer | null,
  voiceGain: null as GainNode | null,
  onEnd: null as (() => void) | null,
  shots: [] as Path[],
  night: false,
  shotLight: null as LightSlot | null,
  lit: null as keyof typeof shotLights | null,
  folk: null as ReturnType<typeof gatherVillagers> | null,
  /** who's kept out of the shot's picture, and the shot */
  clear: null as { shot: number } & ReturnType<typeof keepClear> | null,
  heroShown: true,
  kept: null as { sight: number; menuOpen: boolean; idle: boolean; camera: { fov: number; near: number } } | null,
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
/** Whether the flight's later stops are still being built (the lab waits them out before a flight of its own). */
export const tourPreparing = (): boolean => state.preparing || state.building !== null;

/** The tour's time (s). */
export const tourTime = (): number => state.t;

const greeting = CLIPS.find(c => c.id === 'villagers')!.start;
const forestAt = CLIPS.find(c => c.id === 'thornwood')!.start;
let skip: ReturnType<typeof holdToSkip> | undefined;
export const tourPrompt = () => skip;
let updateScreen = (_manual: boolean): void => {};
let screenReady = (): boolean => true;
/** The tour's screen: its update each frame, and whether it has made what it shows later (the flight waits on the
 *  still first view for it, at most `OPENING_MOST`: made mid-flight, the closing title held a frame 100 to 280 ms). */
export function onTourFrame(update: (manual: boolean) => void, ready: () => boolean): void {
  updateScreen = update;
  screenReady = ready;
}
/** how long the first view waits for the screen at most (s) */
const OPENING_MOST = 1;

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
  if (seed) { pending = true; afterHero = firstVisit; startAt = seed.at; } // PR 1333
  // The flight waits for its interiors: their workers build alongside the lobby's warm-up when one is scheduled.
  if (pending) beginRoomWorkers(tourRooms);
}

/** Whether the first visit's tour waits to be shown. */
export const tourPending = (): boolean => pending;

/** The first visit's tour begun, if it waits and the village is up (called as the hero selection closes). */
export function tourIfPending(fromHero: boolean, onEnd?: () => void): boolean {
  // The selection screen can close before the camera settles. Let the ordinary frame retry.
  if (fromHero) afterHero = false;
  if (!pending || afterHero || !tourAllowed()) return false;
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
    const indoors = insideHome(shot[0].t);
    return { t, pos: [x, indoors ? up : G.arena.groundHeight(x, z) + up, z],
      look: [target[0], indoors ? height : G.arena.groundHeight(...target) + height, target[1]] };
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
      // The narrator pauses at the comma 2.4 s into the long villagers line.
      if (c.id === 'villagers' && k === 1) {
        const line = parts[k], pause = line.indexOf(', ');
        const elapsed = t - c.start - c.parts[k].start;
        if (pause >= 0) return { text: elapsed < 2.4 ? line.slice(0, pause + 1) : line.slice(pause + 2), title };
      }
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
  return { text: '', title };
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
    if (!state.manual) player.load(ctx, state.t);
  };
  load(musicStreamed() && tourChunks.urls.every(Boolean) ? tourChunks : whole);
}

/** A blocked autoplay needs a press before the first word, even when the first chunk is already cached. */
export const tourNeedsPlay = (): boolean => state.phase === 'blocked';
export const tourPlaying = (): boolean => state.phase === 'flying';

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

// The camera visits the living room. The other houses supply the greeting.
const tourRooms = ['home', 'tavern', 'merchant', 'library'] as const;
/** A step of the tour's preparation and playback, in the browser's own trace and for `lab villagetour --load`. */
const mark = (what: string): void => { performance.mark('tour: ' + what); };
const tourRoomReady = (id: typeof tourRooms[number]): boolean =>
  roomReady(id) || (id !== 'home' && residentsReady(id));

/** the longest frames are read for the tour's level (ms) */
const LEVEL_READ_MS = 1500;
/** how long a frame works at the rooms (ms): under the loading bar, and behind the hero selection as a held door does */
const sliceMs = (): number => (state.preparing ? 10 : 4);

// The flight leaves once the rest is sure to be built by its first stop indoors (`canLeave`): held at a cut for a stop
// still loading, the tour stopped half way (from a review). Its workers start with the lobby's warm-up.
const allReady = (): boolean => tourRooms.every(tourRoomReady) && needShare('partners') >= 1 && tourRowReady();

/** The graphics level chosen by the view as it stands, before anything is handed over at it: Auto is held from takeoff
 *  to landing (main.ts). A device that doesn't time its GPU keeps the level it has. */
async function chooseLevel(): Promise<void> {
  if (tourOn() || !tourReads()) return;
  watchForTour();
  const until = performance.now() + LEVEL_READ_MS;
  while (!tourRead() && performance.now() < until) await new Promise(done => setTimeout(done, 50));
  const chosen = levelForTour();
  if (chosen) mark(chosen);
}

/** how many times at most the tour is made ready, each at the level the last one's frames said */
const LEVELS_TRIED = 3;

/** The tour readied whole: its level first, the rooms put together on the page meanwhile (no level changes them), then
 *  the rest built at it. Its frames read as that is built, a level they say is wrong for the flight is left before the
 *  camera is. */
async function ready(progress: Progress): Promise<void> {
  pace = null;
  const built = buildRoomsBehind(tourRooms, painted, sliceMs);
  await chooseLevel();
  for (let tries = 1; ; tries++) {
    const began = pace = { at: performance.now(), from: -1, share: 0 };
    await prepare((share, glide) => {
      if (began.from < 0) began.from = share;
      began.share = share;
      progress(share, glide);
    }, built);
    // (in flight the level stays: it was read before the camera left)
    if (tourOn() || tourLevelHeld() || tries === LEVELS_TRIED) return;
    mark('another level');
  }
}

/** how the building under way has gone since its level was chosen: when it began (ms), and its share then and now */
let pace: { at: number; from: number; share: number } | null = null;

/** Whether a flight may leave with the rest built behind it: its level held by its own frames, and what's left sure to
 *  be done by the cut into the Homestead. */
function canLeave(): boolean {
  // (the hall's reading left in doubt is read again in the village first)
  if (!pace || pace.from < 0 || (ahead && tourReads()) || !tourLevelHolds()) return false;
  return sureWithin(stashAt, (performance.now() - pace.at) / 1000, pace.from, pace.share) && tourLevelHeld();
}

/** The living room and the heroes built side by side, then the residents' rooms, each begun as the last is handed to
 *  the engine: its pipelines compile off the page while the next is unpacked. `progress` fills the bar of a tour that
 *  waits for all of it. */
async function prepare(progress: Progress, built: Promise<void>[]): Promise<void> {
  battleShadersWait(true);
  urgeHeroes(true);
  want('heroes');
  want('rooms');
  const rooms = tourRooms.map(() => 0);
  let row = 0, last = -1, frame = 0;
  const report = (glide?: number): void => {
    const share = (2 * needShare('partners') + row + rooms.reduce((sum, r) => sum + r, 0)) / (3 + rooms.length);
    if (share > last) {
      last = share;
      progress(share, glide);
    }
  };
  // Warm-up only notifies its own bar. Sample its share while this combined bar owns the wait.
  const watch = (): void => { report(); frame = requestAnimationFrame(watch); };
  watch();
  try {
    // (the heroes' pipelines, then the hall's copies, which their warm-up builds next: never the playable spares it
    // builds after those, the selection screen's own, which the flight left to trickle)
    const heroes = warmed('partners').then(async () => {
      mark('heroes warm');
      while (!tourRowReady() && !isWarm('heroes')) await new Promise(done => setTimeout(done, 100));
      if (!tourRowReady()) await buildTourRow(painted, share => { row = share; report(); });
      row = 1;
      urgeHeroes(false);
      mark('hall built');
      report();
    });
    await warmed('rooms');
    mark('rooms warm');
    // (twice at most: a flight skipped lets its living room go, and one asked for again while this runs would wait for
    // it for good)
    for (let pass = 0; pass < 2 && !tourRooms.every(tourRoomReady); pass++) {
      await readyRooms(rooms, report, built);
    }
    rooms.fill(1);
    await heroes;
  } finally {
    battleShadersWait(false);
    urgeHeroes(false);
    cancelAnimationFrame(frame);
  }
}

/** The tour's rooms not ready yet made ready as each is `built`, `rooms` told how far each is. */
async function readyRooms(rooms: number[], report: (glide?: number) => void, built: Promise<void>[]): Promise<void> {
  const compiling: Promise<void>[] = [];
  for (const [i, id] of tourRooms.entries()) {
    if (tourRoomReady(id)) { rooms[i] = 1; continue; }
    await built[i];
    let handOn = (): void => {};
    const handed = new Promise<void>(done => { handOn = done; });
    const coming = roomComing(id, false, (share, glide) => { rooms[i] = share; report(glide); },
      { use: id === 'home' ? 'visit' : 'greeting', handed: handOn, sliceMs: sliceMs() }) ?? Promise.resolve();
    compiling.push(coming.then(() => {
      rooms[i] = 1;
      mark(id + ' ready');
      report();
    }));
    await Promise.race([handed, coming]);
  }
  await Promise.all(compiling);
}

/** the first visit's tour being readied behind the hero selection, and who its progress is told to */
let ahead: Promise<void> | null = null;
let aheadTold: Progress | null = null;

/** A first visit's tour readied while its hero is being chosen, so little is left to wait for (from a review: 20 s of
 *  loading). Called each frame the hero selection is open. */
export function readyTourAhead(): void {
  if (!pending || !afterHero || ahead || state.preparing || !hallOpen() || !hallReady()) return;
  mark('readying ahead');
  keepHallLevel();
  reserveCameraRoom('home');
  ahead = ready((share, glide) => aheadTold?.(share, glide))
    .catch((error: unknown) => { console.error('the tour could not be readied ahead', error); });
}

/** Fly from the player's settled view without entering a room or moving the hero. */
export function startTour(options: TourOptions = {}): boolean {
  if (!tourAllowed() || (options.manual && tourPreparing())) return false;
  mark('asked');
  reserveCameraRoom('home');
  // (its level still to be read where Auto hasn't settled at the top: a new player's is at Low)
  if (state.preparing) return true;
  // The last room can finish before the hall's quality check. Never fly while it can still change the level.
  if (!ahead && !state.building && allReady() && !tourReads()) { begin(options); return true; }
  state.preparing = true;
  // Fetch the first words meanwhile, so the camera doesn't wait for them.
  if (!options.silent && musicStreamed()) void musicBytes(tourChunks.urls[0]).catch(() => undefined);
  void readyingWhile('Readying the tour', async (progress) => {
    // (twice at most: the building a skipped flight left may have ended with its living room let go)
    for (let pass = 0; pass < 2; pass++) {
      let done = false;
      const building = build(progress);
      void building.catch(() => undefined).finally(() => { done = true; });
      // A tester's link can begin at any stop, and the lab's clock is its own: each waits for everything.
      while (!done && (options.at || options.manual || !canLeave())) await painted();
      if (!done) return;
      await building;
      if (allReady()) return;
    }
  }).then(() => begin(options)).catch(tourFailed).finally(() => {
    state.preparing = false;
    if (!tourOn()) reserveCameraRoom(null);
  });
  return true;
}

function tourFailed(error: unknown): void {
  console.error('the tour could not be readied', error);
  skipTour();
}

/** Everything the flight shows built, one building at a time: a flight skipped and asked for again takes up the one it
 *  left behind. */
function build(progress: Progress): Promise<void> {
  aheadTold = progress;
  state.building ??= (async () => {
    const tell: Progress = (share, glide) => aheadTold?.(share, glide);
    if (ahead) {
      await ahead;
      ahead = null;
    }
    // The hall may have finished while we waited. Recheck a tentative level in the village
    // and rebuild anything the hero choice changed, but don't repeat a completed warm-up.
    if (!allReady() || (!tourOn() && tourReads())) await ready(tell);
  })().finally(() => {
    state.building = null;
    aheadTold = pace = null;
  });
  // (behind a flight nothing else hears it fail)
  state.building.catch((error: unknown) => { if (!state.preparing) tourFailed(error); });
  return state.building;
}

function begin(options: TourOptions): void {
  if (!tourAllowed()) return;
  markSeen();
  mark('begun');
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
  // Keep a night visit under the stars. Decide once so crossing dawn can't jump to midday mid-shot.
  const hour = hourNow();
  state.night = hour < DAY.dawn || hour >= DAY.dusk;
  state.loadingFor = 0;
  state.phase = 'opening';
  state.t = options.at ?? 0;
  state.first = !!options.first;
  state.manual = !!options.manual;
  state.skipped = false;
  state.onEnd = options.onEnd ?? null;
  state.kept = { sight: SIGHT.uSightOn.value, menuOpen: G.menuOpen, idle: G.player.idle,
    camera: { fov: G.camera.fov, near: G.camera.near } };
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
  setTourMusic(true);
  // Let Start receive a tap if the browser requires a gesture for narration.
  skip = holdToSkip(undefined, e => tourNeedsPlay() && !!standsForAt(e.clientX, e.clientY)?.closest('.tour-play'));
  if (!options.silent) readySound();
  if (state.manual) state.phase = 'flying';
}

/** The tour ended at once (the audio fading over `fade` s), the game as it was. */
function end(fade: number): void {
  if (state.phase === 'off') return;
  const done = state.onEnd;
  G.arena.viewRoom(null);
  lightShot(null);
  reserveCameraRoom(null);
  showTourRow(false);
  state.folk?.restore();
  state.folk = null;
  state.clear?.restore();
  state.clear = null;
  state.restoreCamera?.();
  state.restoreCamera = null;
  setGrassFarSeen(false);
  G.player.show(state.heroShown);
  state.phase = 'off';
  skip?.close();
  skip = undefined;
  endSound(fade);
  setTourMusic(false);
  tourLanded();
  const kept = state.kept;
  state.kept = null;
  state.shots = [];
  holdSightOff(false);
  setWholeView(false);
  if (kept) {
    SIGHT.uSightOn.value = kept.sight;
    G.menuOpen = kept.menuOpen;
    G.player.idle = kept.idle;
    G.camera.fov = kept.camera.fov;
    G.camera.near = kept.camera.near;
    G.camera.updateProjectionMatrix();
  }
  showOverlays(true);
  document.body.classList.remove('tour');
  updateScreen(state.manual);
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
  if (state.phase === 'opening') {
    // (`loadingFor` counts the wait here, as it does for the sound after)
    if (screenReady() || (state.loadingFor += dt) > OPENING_MOST) state.phase = 'ready';
    return;
  }
  if (state.phase === 'ready') { playTourVoice(); return; }
  if (state.phase === 'blocked') return;
  const { voice, voiceGain } = state;
  const ctx = voiceGain?.context;
  if (state.phase === 'loading' && voice && voiceGain && ctx) {
    if (state.building && state.t >= stashAt - 0.02 && state.t < stashAt && !allReady()) return;
    if (ctx.state === 'running' && voice.ready(state.t)) {
      voice.play(ctx, state.t, voiceGain);
      mark('flying');
      state.phase = 'flying';
      state.loadingFor = 0;
    } else if ((state.loadingFor += dt) > LOAD_PATIENCE) {
      if (ctx.state !== 'running') state.phase = 'blocked';
      else { endSound(0); state.phase = 'flying'; }
    }
    return;
  }
  if (voice?.playing && ctx) {
    const before = state.t;
    state.t = voice.position(ctx);
    // (never into a stop that isn't built: held on the last picture out of doors, its words with it)
    if (state.building && before < stashAt && state.t >= stashAt && !allReady()) {
      voice.stop();
      state.t = stashAt - 0.01;
      voice.load(ctx, state.t);
      state.phase = 'loading';
      mark('held for a stop');
      return;
    }
    // Hold the picture on a late join. If offline without the rest, finish with captions.
    state.loadingFor = voice.stalled ? state.loadingFor + dt : 0;
    if (state.loadingFor > LOAD_PATIENCE) endSound(0);
  } else if (!state.building || state.t >= stashAt || state.t + dt < stashAt || allReady()) {
    state.t += dt;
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
  const ground = insideHome(state.t) ? 0 : G.arena.groundHeight(px, pz);
  py = Math.max(py, ground + TOUR.lowest);
  let { yaw, pitch } = anglesOf(at.look[0] - px, at.look[1] - py, at.look[2] - pz);
  if (state.yawBefore !== null) yaw += Math.PI * 2 * Math.round((state.yawBefore - yaw) / (Math.PI * 2));
  state.yawBefore = yaw;
  let fov = fovFor(cam.aspect, lenses[index].at(state.t));
  // Leave space for the two co-op views while keeping the flame visible below or beside them.
  if (state.shots[index].start === campfireAt) {
    if (cam.aspect >= 1.1) {
      yaw -= Math.atan(Math.min(2, cam.aspect) * 0.2);
      pitch -= 0.11;
    } else pitch += 0.1;
  }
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
  // Use the village camera's depth precision on long views. Keep the player's
  // near plane at either end of the glide, including first person.
  const startNear = state.kept?.camera.near ?? cam.near;
  const near = startNear + (0.5 - startNear) * toward;
  if (cam.fov !== fov || cam.near !== near) {
    cam.fov = fov;
    cam.near = near;
    cam.updateProjectionMatrix();
  }
  cam.updateMatrixWorld();
  const p = G.player.pos;
  updateSeeThrough(p.x, G.player.obj.position.y + G.player.model.height * 0.6, p.z, 0, 0);
  sortBlendedFrom(cam.position, cam.getWorldDirection(_dir));
}

// Only one pool of light at a time. Keep the house sign and the dummies readable
// at night. In the Homestead fill from above the stairs so the table, chest
// and loft share the light instead of leaving the whole upper floor black.
const shotLights = {
  porch: { color: 0xffdfbd, intensity: 52, distance: 13,
    pos: { x: COTTAGES[0].x + 1.6, y: 4.4, z: COTTAGES[0].z + 5.8 } },
  chest: { color: 0xffe3c5, intensity: 78, distance: 10,
    pos: { x: HOME_CHEST.x + 0.15, y: 2.85, z: HOME_CHEST.z + 3.45 } },
  yard: { color: 0xffdbab, intensity: 128, distance: 16,
    pos: { x: YARD_DUMMIES[1][0] - 1.2, y: 4.8, z: YARD_DUMMIES[1][1] - 3 } },
};
function lightShot(id: keyof typeof shotLights | null): void {
  if (id === state.lit) return;
  if (state.shotLight) {
    state.shotLight.light.intensity = 0;
    release(state.shotLight);
  }
  state.shotLight = id && flashFree({ ...shotLights[id], hold: Infinity });
  state.lit = state.shotLight ? id : null;
  if (state.shotLight) state.shotLight.light.intensity = state.shotLight.peak;
}

/** The villagers going by kept clear of the two shots the camera takes among them, each from its cut to the next: as far
 *  as one walks in that time, so none comes into it half way or is seen to go. */
const clearOf = [{ shot: villagersAt, at: GREETING, people: false }, { shot: campfireAt, at: CAMPFIRE, people: true }];
const WALKED = 10;
function keepShotClear(): void {
  const cut = clearOf.findLast(c => state.t >= c.shot && state.t < yardAt);
  if (state.clear && state.clear.shot !== cut?.shot) {
    state.clear.restore();
    state.clear = null;
  }
  if (cut) (state.clear ??= { shot: cut.shot, ...keepClear(cut.at, WALKED, cut.people) }).hold();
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
  // Only the two glides share the player's view. Hide a hero parked in a landmark shot until the cut back.
  G.player.show(state.heroShown && (state.t < stashAt || state.t >= state.shots.at(-1)!.start));
  const inside = insideHome(state.t);
  G.arena.viewRoom(inside ? 'home' : null);
  const dark = state.night || (isCoop() && G.arena.village.night > 0.5);
  lightShot(inside ? 'chest' : dark && state.t < stashAt ? 'porch'
    : dark && state.t >= yardAt && state.t < forestAt ? 'yard' : null);
  // Separate releasing the Homestead meshes from the first redraw of the village shadows.
  if (state.t >= hallAt + 0.5) reserveCameraRoom(null);
  showTourRow(state.t >= hallAt && state.t < villagersAt, inside);
  if (state.t >= villagersAt && state.t < campfireAt) {
    state.folk ??= gatherVillagers();
    state.folk?.pose(dt, state.t - greeting);
  } else if (state.folk) {
    state.folk.restore();
    state.folk = null;
  }
  keepShotClear();
  placeCamera();
  updateScreen(state.manual);
}

// The village tour (from the owner: a first visit's guided camera flight round Wardenhollow, a narrator's voice (the
// village's own music under it), skippable, and offered again from the pause menu). The camera is a path through authored views
// (data/tour.ts, game/tourPath.ts), a stop's views reached as its voice clip begins; the voice is one MP3 of the
// clips packed (audio/tour/tour-voice.json says where each is) the owner's own,
// fetched only when the tour plays, never precached (scripts/pwa.ts). The tour is the player's own: nothing of it is
// sent, the others see him stand still, and it never runs in a run. The tour's time follows the voice's clock, eased
// (an audio element's `currentTime` moves in coarse steps, and a camera on it would judder).
import { Maths, PerspectiveCamera, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { flashFree, release, type LightSlot } from '../fx/lights';
import { SCHOLAR_DESK } from '../data/houses/library';
import { readCookie, writeCookie } from '../core/cookies';
import { input, wasPressed } from '../core/input';
import { audioContext, voiceOutput } from '../core/audio';
import { cameraSettled, saveCamera, showOverlays } from '../core/renderer';
import { setGrassFarSeen } from '../world/meadow';
import { SIGHT, holdSightOff } from '../core/sight';
import { setWholeView } from '../core/wholeView';
import { sortBlendedFrom, updateSeeThrough } from '../core/seeThrough';
import { viewArms } from '../entities/viewModel';
import { CLIPS, CUTS, TOUR, TOUR_LENGTH, roomPoint, type View } from '../data/tour';
import type { RoomId } from '../data/houses';
import { isCoop } from '../net/role';
import { enterRoom, folkSeated, leaveRoom, prepareTourRooms } from './rooms';
import { isWarm, readyingWhile, want, whenWarm } from './warm';
import { seededTour } from './pr1333Tour'; // PR 1333
import { buildHallAhead, showTourRow, tourRowReady } from './hall';
import { painted } from '../world/arena';
import { Path, type PathKey } from './tourPath';
import voiceUrl from '../audio/tour/tour-voice.mp3?url';

declare const __DEV_TOOLS__: boolean;

/** What the tour is doing: not at all, presenting its first view, waiting for sound or flying. */
type Phase = 'off' | 'opening' | 'ready' | 'blocked' | 'loading' | 'flying';

const state = {
  phase: 'off' as Phase,
  /** the tour's time (s) */
  t: 0,
  /** how it was begun: a first visit's, or asked for */
  first: false,
  silent: false,
  manual: false,
  skipped: false,
  loadingFor: 0,
  voice: null as HTMLAudioElement | null,
  voiceGain: null as GainNode | null,
  nodes: [] as AudioNode[],
  onEnd: null as (() => void) | null,
  /** the cuts, the room cut the hero is in, how long it has waited for it, the rooms that wouldn't open, and where the hero
   *  stood (put back as it ends) */
  cuts: [] as CutRun[],
  inScene: null as CutRun | null,
  deskLight: null as LightSlot | null,
  waiting: 0,
  failed: new Set<string>(),
  /** the cuts into a room or the hall whose readiness was judged (once, before the fade to them begins) */
  judged: new Set<number>(),
  hero: null as { x: number; z: number; facing: number } | null,
  /** whether the hero's model was shown as the tour began: the hall uses its own copy */
  heroShown: true,
  kept: null as { sight: number; menuOpen: boolean; camera: { fov: number; near: number } } | null,
  /** the game's own camera as the tour began (where the glide in begins and the glide out ends) and the two glides' lengths (s) */
  view: null as { pos: [number, number, number]; yaw: number; pitch: number; fov: number } | null,
  glideIn: 0,
  glideOut: 0,
  /** puts the game's camera rig back as it was when the tour began (a room entered for a cut turns it) */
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

/** A cut scene as the tour runs it: its time span, its camera's path, and the room it is in (if any). `outside` is the path
 *  of the nearest cut out of doors, held in a room's place where the room won't open. */
export interface CutRun { id: string; room?: RoomId; from: number; to: number; keys: PathKey[]; path: Path; outside?: CutRun; stand?: true }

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

// The normal screen step precedes the camera, sometimes by several simulation steps in a slow frame.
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
  const asked = (import.meta.env.DEV || __DEV_TOOLS__) && new URLSearchParams(location.search).has('tour');
  if (asked) pending = true;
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

/** A view as a key: the camera's place and the point it looks at, over the ground there. */
function keyOf(t: number, v: View): PathKey {
  const px = v.at[0] + Math.sin(v.yaw) * v.dist;
  const pz = v.at[1] + Math.cos(v.yaw) * v.dist;
  const ground = (x: number, z: number): number => G.arena.groundHeight(x, z);
  return {
    t,
    pos: [px, Math.max(ground(px, pz) + v.up, ground(px, pz) + TOUR.lowest), pz],
    look: [v.at[0], ground(v.at[0], v.at[1]) + v.look, v.at[1]],
  };
}

/** The close: behind the hero, looking out along the way he faces. */
function closeViews(): [View, View] {
  const p = G.player.pos;
  const f = G.player.facing;
  const at: [number, number] = [p.x + Math.sin(f) * 1.0, p.z + Math.cos(f) * 1.0];
  // (turned round the hero to the side that leaves the most room to a lamp post or a prop: a camera 7.5 m behind him once
  // stood a hand from one)
  const room = (yaw: number): number => [7.5, 11].reduce((least, dist) => {
    const x = at[0] + Math.sin(yaw) * dist, z = at[1] + Math.cos(yaw) * dist;
    return G.arena.obstacles.reduce((m, o) => (o.h > 2 ? Math.min(m, Math.hypot(x - o.x, z - o.z) - o.r) : m), least);
  }, 99);
  const yaw = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((turn) => f + Math.PI + turn)
    .reduce((best, y) => (room(y) > room(best) + 0.5 ? y : best));
  return [
    { at, look: 1.5, yaw, dist: 7.5, up: 2.4 },
    { at, look: 1.9, yaw: yaw + 0.12, dist: 11, up: 3.6 },
  ];
}

/** The tall things a camera must not graze (lamp posts, trees, props), as circles. */
const tall = (): { x: number; z: number; r: number }[] =>
  (G.arena?.obstacles ?? []).filter((o) => o.h > 2).map((o) => ({ x: o.x, z: o.z, r: o.r }));

/** A view moved the least (its yaw a little, its distance a little) that leaves its camera `TOUR.clear` m from every tall
 *  thing, or as far as it can: a lamp post a hand from the lens read as a mistake whatever the shot was for. */
function nudged(v: View): View {
  const things = tall();
  const at = (yaw: number, dist: number): number => {
    const x = v.at[0] + Math.sin(yaw) * dist, z = v.at[1] + Math.cos(yaw) * dist;
    return things.reduce((least, o) => Math.min(least, Math.hypot(x - o.x, z - o.z) - o.r), 99);
  };
  let best = v;
  let bestCost = Math.max(0, TOUR.clear - at(v.yaw, v.dist)) * 10;
  for (const dy of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.45, -0.45]) {
    for (const dd of [0, -1, 1, -2, 2]) {
      const gap = at(v.yaw + dy, v.dist + dd);
      const cost = Math.max(0, TOUR.clear - gap) * 10 + Math.abs(dy) * 2 + Math.abs(dd) * 0.4;
      if (cost < bestCost) { bestCost = cost; best = { ...v, yaw: v.yaw + dy, dist: v.dist + dd }; }
    }
  }
  return best;
}

/** The cuts as the tour runs them: each one's camera drifts from its first view to its second over its time, the
 *  second held till the next begins (a cut's end is where the next cut's time begins, or the clip's). */
export function buildCuts(): CutRun[] {
  const calm = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const runs: CutRun[] = [];
  const starts = CUTS.map((cut) => {
    const clip = CLIPS.find((c) => c.id === cut.id)!;
    return Math.max(0, clip.start + (cut.after ?? -TOUR.lead));
  });
  CUTS.forEach((cut, i) => {
    const clip = CLIPS.find((c) => c.id === cut.id)!;
    const from = starts[i];
    const to = starts[i + 1] ?? clip.start + clip.length;
    const ends = Math.min(to, clip.start + clip.length);
    let keys: PathKey[];
    if (cut.room) {
      const [a, b] = cut.views.map((v) => ({ pos: roomPoint(cut.room, v.at, true, v.rel), look: roomPoint(cut.room, v.look, false, v.rel) }));
      keys = [{ t: from, ...a }, { t: ends, ...b }];
    } else {
      const views = cut.id === 'close' ? closeViews() : cut.views;
      let [a, b] = views;
      if (calm) {
        const k = TOUR.calmer;
        b = { ...b, yaw: a.yaw + (b.yaw - a.yaw) * k, dist: a.dist + (b.dist - a.dist) * k, up: a.up + (b.up - a.up) * k };
      }
      keys = [keyOf(from, cut.stand ? a : nudged(a)), keyOf(ends, cut.stand ? b : nudged(b))];
    }
    const run: CutRun = { id: cut.id, room: cut.room, from, to, keys, path: new Path(keys), stand: cut.stand };
    runs.push(run);
  });
  // (the nearest cut out of doors stands in for a room that won't open)
  runs.forEach((run, i) => {
    if (!run.room && !run.stand) return;
    run.outside = runs.slice(0, i).reverse().find((r) => !r.room && !r.stand) ?? runs.find((r) => !r.room && !r.stand);
  });
  return runs;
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
  return { text: '', title };
}

/** The narrator readied: the voice file as an element through the game's mix (streamed, never decoded whole: it is
 *  18 MB as samples). The village's own music plays under it as it does in the village (`musicWanted` in main.ts). */
function readySound(): void {
  const ctx = audioContext();
  const voiceOut = voiceOutput();
  if (!ctx || !voiceOut || state.silent) { state.silent = true; return; }
  const el = new Audio();
  el.preload = 'auto';
  el.src = voiceUrl;
  state.voice = el;
  const vg = ctx.createGain();
  vg.gain.value = TOUR.voiceGain;
  const vs = ctx.createMediaElementSource(el);
  vs.connect(vg).connect(voiceOut);
  state.voiceGain = vg;
  state.nodes = [vs, vg];
}

/** A blocked autoplay needs a press before the first word, even when the MP3 is already cached. */
export const tourNeedsPlay = (): boolean => state.phase === 'blocked';
export const tourPlaying = (): boolean => state.phase === 'flying';

/** The narrator alone, before the master volume (the lab listens here). */
export const tourVoiceGain = (): GainNode | null => state.voiceGain;

/** Call both playback APIs within the same gesture. Neither a pending resume nor a denied
 *  play is permission to start the camera on a silent clock. */
export function playTourVoice(): void {
  if (state.phase !== 'ready' && !tourNeedsPlay()) return;
  const ctx = audioContext();
  const { voice } = state;
  if (!ctx || !voice || voice.error) {
    state.silent = true;
    state.phase = 'flying';
    return;
  }
  if (state.phase === 'ready' && ctx.state !== 'running') {
    state.phase = 'blocked';
    return;
  }
  state.phase = 'loading';
  state.loadingFor = 0;
  voice.currentTime = state.t;
  const resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
  void Promise.all([resumed, voice.play()]).then(() => {
    if (state.voice === voice) state.phase = 'flying';
  }).catch((error) => {
    if (state.voice !== voice) return; // skipped or replayed while starting
    voice.pause();
    if (voice.error || error?.name === 'NotSupportedError') {
      state.silent = true;
      state.phase = 'flying';
    } else state.phase = 'blocked';
  });
}

/** The sound let go (faded over `fade` s first, or at once). */
function endSound(fade: number): void {
  const ctx = audioContext();
  const { voice, voiceGain, nodes } = state;
  state.voice = state.voiceGain = null;
  state.nodes = [];
  if (!ctx || !voice) return;
  const now = ctx.currentTime;
  if (voiceGain) {
    voiceGain.gain.cancelScheduledValues(now);
    voiceGain.gain.setValueAtTime(voiceGain.gain.value, now);
    voiceGain.gain.linearRampToValueAtTime(0, now + fade);
  }
  setTimeout(() => {
    voice.pause();
    voice.removeAttribute('src');
    voice.load();
    for (const n of nodes) n.disconnect();
  }, fade * 1000 + 60);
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
  /** the tour's own: everything its cuts come to is ready (set as it begins again once it is) */
  ready?: true;
  /** called when the tour has ended, however */
  onEnd?: () => void;
}

/** Whether everything the tour's cuts come to is made: the heroes of the hall, and the houses' rooms with their folk seated (a
 *  party's tour stays out of the rooms). */
const tourRooms = CUTS.flatMap((cut) => cut.room ? [cut.room] : []);
let roomsPrepared = false;
const toursReady = (): boolean => isWarm('heroes') && tourRowReady() && (isCoop() || roomsHeldOut || (isWarm('rooms') && roomsPrepared));

/** The tour waiting for what its cuts come to, under the game's loading bar. */
let preparing = false;
const prepare = whenWarm(['rooms', 'heroes'], (go: () => void) => {
  // (the folk built a slice at a time under the same bar: on a cold boot, a preview's, none is made yet, and a cut into a room
  // that wasn't was a flash and a stall)
  void readyingWhile('Readying the tour', async () => {
    if (!tourRowReady()) await buildHallAhead(painted);
    if (isCoop() || roomsHeldOut) return;
    await prepareTourRooms(tourRooms);
    roomsPrepared = true;
  }).then(go);
}, 'Readying the tour');

/** The tour begun from where the hero stands (false: not now). Where its rooms and heroes aren't ready it begins once they are,
 *  under the loading bar, so no cut meets a cold room. */
export function startTour(options: TourOptions = {}): boolean {
  if (!tourAllowed()) return false;
  if (!options.ready && !toursReady()) {
    if (!preparing) {
      preparing = true;
      prepare(() => { preparing = false; startTour({ ...options, ready: true }); });
    }
    return true;
  }
  markSeen();
  // (the rooms are the player's own: in a party he is seen going in, so the tour stays out of doors there; and where
  // the rooms aren't ready, or their folk not seated, it does too: nothing is made as it plays)
  state.cuts = buildCuts();
  state.failed = new Set();
  state.judged = new Set();
  // (the game's own view: the camera glides from it into the first cut and back to it from the last, so it never pops)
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
  const first = state.cuts[0].keys[0], last = state.cuts[state.cuts.length - 1].keys.slice(-1)[0];
  state.yawBefore = mine.yaw;
  state.glideIn = glideFor(first);
  state.glideOut = glideFor(last);
  // (the houses' rooms and the hall's heroes are readied now, for the cuts that come to them seconds on)
  want('rooms');
  want('heroes');
  if (isCoop() || roomsHeldOut) for (const run of state.cuts) if (run.room) state.failed.add(run.room);
  state.inScene = null;
  state.waiting = 0;
  state.hero = { x: G.player.pos.x, z: G.player.pos.z, facing: G.player.facing };
  state.heroShown = G.player.obj.visible;
  state.phase = 'opening';
  state.t = options.at ?? 0;
  state.first = !!options.first;
  state.silent = !!options.silent;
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
  readySound();
  if (state.manual) { state.phase = 'flying'; }
  return true;
}

/** The tour ended at once (the audio fading over `fade` s), the game as it was. */
function end(fade: number): void {
  if (state.phase === 'off') return;
  const done = state.onEnd;
  showTourRow(false);
  leaveScene();
  state.restoreCamera?.();
  state.restoreCamera = null;
  setGrassFarSeen(false);
  G.player.show(state.heroShown);
  state.phase = 'off';
  endSound(fade);
  const kept = state.kept;
  state.kept = null;
  state.cuts = [];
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

/** The tour's keys, in the place of the game's while it's on: Esc, Space and Enter skip it. */
export function tourKeys(): void {
  if (wasPressed('escape')) skipTour();
  else if (wasPressed('space') || wasPressed('enter') || wasPressed('numpadenter')) {
    if (tourNeedsPlay()) playTourVoice();
    else skipTour();
  }
  input.pressed.clear();
}

/** The time moved by `dt` s: by the voice's clock, eased, when it plays; by its own where it doesn't. */
export function tourAdvance(dt: number): void {
  if (state.phase === 'off') return;
  // Present the first view before starting even a cached voice.
  if (state.phase === 'opening') { state.phase = 'ready'; return; }
  if (state.phase === 'ready') { playTourVoice(); return; }
  if (state.phase === 'blocked') return;
  if (state.phase === 'loading') {
    state.loadingFor += dt;
    if (state.loadingFor > LOAD_PATIENCE) {
      // A pending resume can hang if the browser didn't accept the gesture.
      // Discard that attempt so neither its play nor its promise can affect a retry.
      const blocked = audioContext()?.state !== 'running';
      endSound(0);
      if (blocked) {
        readySound();
        state.phase = 'blocked';
      } else {
        state.silent = true;
        state.phase = 'flying';
      }
    }
    return;
  }
  state.t += dt;
  const voice = state.voice;
  if (voice && !state.silent && !voice.paused && !voice.ended) {
    const err = voice.currentTime - state.t;
    if (Math.abs(err) > 0.25) state.t = voice.currentTime;
    else state.t += err * Math.min(1, dt * 2);
  }
  if (state.t >= tourLength()) end(0.4);
}

/** The tour's time set to `t` (the lab's: a tour begun `manual` is moved by this and `tourAdvance` alone). */
export function tourSeek(t: number): void {
  if (state.phase === 'off') return;
  state.t = t;
}

/** Whether the tour still holds any sound (an element or a node of its own). */
export const tourSoundHeld = (): boolean => !!(state.voice || state.nodes.length);

/** The lens for a window's shape: the tour's own on a wide one, wider on an upright one so a house still fits its width
 *  (a phone held upright is a third as wide as it is tall: the same lens showed a door and nothing round it). */
function fovFor(aspect: number): number {
  const wide = 2 * Math.atan(Math.tan((TOUR.widest * Math.PI) / 360) / Math.max(0.2, aspect)) * (180 / Math.PI);
  return Maths.clamp(wide, TOUR.fov, TOUR.uprightFov);
}

/** For a harness: the rooms left out of the tour (its canary: a tour that stays outside). */
let roomsHeldOut = false;
export function holdRoomsOut(on: boolean): void { roomsHeldOut = on; }

/** The cut the tour's time is in: the last begun (held till the next begins). */
export const cutAt = (t: number): CutRun | null => {
  let found: CutRun | null = null;
  for (const run of state.cuts) if (run.from <= t) found = run;
  return found ?? state.cuts[0] ?? null;
};

/** The path a cut's camera really follows: its own, or where its room (or the hall's heroes) isn't ready, the cut outdoors it holds. */
function pathOf(run: CutRun): Path {
  const given = (run.room && state.failed.has(run.room)) || (run.stand && state.failed.has('hall'));
  return (given ? run.outside?.path : undefined) ?? run.path;
}

/** How dark the screen is meant to be (0 to 1): a ramp down before each cut, black as it is made, a ramp up after. A cut that
 *  joins one camera path to itself (a room that won't open, the exterior held) is no cut and has none. */
export function tourFade(): number {
  if (state.phase === 'off') return 0;
  const calm = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (let i = 1; i < state.cuts.length; i++) {
    if (pathOf(state.cuts[i - 1]) === pathOf(state.cuts[i])) continue;
    const d = state.t - state.cuts[i].from;
    // (down to black before the cut, black as it is made, and back up after: every cut but the first is made under it)
    if (d >= -TOUR.fadeIn - TOUR.fadeHoldBefore && d < TOUR.fadeHoldAfter + TOUR.fadeOut) {
      if (d < -TOUR.fadeHoldBefore) return calm ? 1 : smootherstep((d + TOUR.fadeIn + TOUR.fadeHoldBefore) / TOUR.fadeIn);
      if (d < TOUR.fadeHoldAfter) return 1;
      return calm ? 1 : 1 - smootherstep((d - TOUR.fadeHoldAfter) / TOUR.fadeOut);
    }
  }
  return 0;
}

/** The hero out of the room the tour is in (put where he stood), the village as it was. */
function leaveScene(): void {
  if (!state.inScene && !G.arena?.room) return;
  release(state.deskLight);
  state.deskLight = null;
  state.inScene = null;
  state.waiting = 0;
  if (G.arena.room) leaveRoom(true, true);
  const h = state.hero;
  if (h) G.player.place(new Vec3(h.x, G.arena.groundHeight(h.x, h.z), h.z), h.facing);
}

/** The cuts followed: the hero taken into a room as its cut comes, out of it as the next goes. A room that won't open (not
 *  warm, its folk not seated, or three seconds of frames without it shown) is given up and the nearest cut outdoors held. */
function updateScene(): void {
  const cut = cutAt(state.t);
  // (each cut into a room or the hall judged once, before the fade to it begins: if its room isn't whole by then (warm, its folk
  // seated) it is given up, so what shows is the exterior held, never a fade to a room that doesn't come)
  state.cuts.forEach((run, i) => {
    if ((!run.room && !run.stand) || state.judged.has(i)) return;
    if (state.t < run.from - TOUR.fadeIn - TOUR.fadeHoldBefore - TOUR.judgeAhead) return;
    state.judged.add(i);
    const ready = run.room ? isWarm('rooms') && folkSeated(run.room) : isWarm('heroes');
    if (!ready) state.failed.add(run.room ?? 'hall');
  });
  const want = cut?.room && !state.failed.has(cut.room) ? cut : null;
  if (state.inScene && state.inScene !== want) leaveScene();
  showTourRow(cut?.id === 'hall' && !state.failed.has('hall'));
  if (want && !state.inScene) {
    if (!isWarm('rooms') || !folkSeated(want.room!)) { state.failed.add(want.room!); return; }
    state.inScene = want;
    state.waiting = 0;
    enterRoom(want.room!);
    // The shelves behind Hollis fall into shadow. Give the candle on his desk a little more reach.
    if (want.room === 'library') {
      state.deskLight = flashFree({ color: 0xffcd90, intensity: 21, distance: 7, hold: Infinity,
        pos: { x: SCHOLAR_DESK.x + 0.12, y: 2.7, z: SCHOLAR_DESK.z + 1.35 } });
    }
  }
  if (state.inScene && G.arena.room !== state.inScene.room) {
    if (++state.waiting > 180) { state.failed.add(state.inScene.room!); leaveScene(); }
  } else {
    state.waiting = 0;
  }
}

/** The game's camera put where the tour's path has it, after the game placed its own. */
function placeCamera(): void {
  const cut = cutAt(state.t);
  if (!cut) return;
  const inRoom = cut.room && state.inScene === cut && G.arena.room === cut.room;
  const held = cut.stand && state.failed.has('hall');
  const path = cut.room ? (inRoom ? cut.path : cut.outside?.path) : held ? cut.outside?.path : cut.path;
  if (!path) return;
  const at = path.at(state.t);
  const cam = G.camera;
  if (cam.view) cam.clearViewOffset();
  let [px, py, pz] = at.pos;
  const ground = G.arena.groundHeight(px, pz);
  py = Math.max(py, ground + TOUR.lowest);
  let { yaw, pitch } = anglesOf(at.look[0] - px, at.look[1] - py, at.look[2] - pz);
  if (state.yawBefore !== null) yaw += Math.PI * 2 * Math.round((state.yawBefore - yaw) / (Math.PI * 2));
  state.yawBefore = yaw;
  let fov = fovFor(cam.aspect);
  if (cut.stand && !held) {
    // Fit both outside plinths, even on a phone in portrait. A wider screen can come closer.
    const distance = Math.hypot(at.look[0] - px, at.look[2] - pz);
    fov = 2 * Math.atan(Math.max(0.32, 4.85 / (distance * cam.aspect))) * 180 / Math.PI;
  }
  // (the glides: eased from the game's view into the first cut and out of the last into it, the lens with them)
  const home = state.view;
  const toward = home ? Math.min(smootherstep(state.t / state.glideIn), 1 - smootherstep((state.t - (tourLength() - state.glideOut)) / state.glideOut)) : 1;
  if (home && toward < 1) {
    const mix = (a: number, b: number): number => a + (b - a) * toward;
    // (the way round fixed once: to the tour's yaw as the glide in began, and to the game's nearest the tour's as the glide out does)
    if (state.t > tourLength() / 2 && state.yawHome === null) state.yawHome = yaw + (((home.yaw - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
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
  // The normal game camera can be outside the house and cut away its walls and their furnishings.
  if (inRoom) G.arena.rooms[cut.room!].cutAway(cam.position);
  const p = G.player.pos;
  updateSeeThrough(p.x, G.player.obj.position.y + G.player.model.height * 0.6, p.z, 0, 0);
  sortBlendedFrom(cam.position, cam.getWorldDirection(_dir));
}

/** A frame of the tour, after the game's own (`dt`: the browser's). */
export function tourFrame(dt: number): void {
  if (state.phase === 'off') return;
  // (a run begun by a party's host, or any way out of the village: the tour has no place there)
  if (G.mode !== 'menu' || G.arena.place !== 'village' || (G.arena.room && !state.inScene)) { end(0.3); return; }
  G.player.idle = true;
  if (!state.manual) tourAdvance(dt);
  if ((state.phase as Phase) === 'off') return;
  updateScene();
  G.player.show(false);
  placeCamera();
  updateScreen();
}

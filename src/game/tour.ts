// The village tour (from the owner: a first visit's guided camera flight round Wardenhollow, a narrator's voice and
// music under it, skippable, and offered again from the pause menu). The camera is a path through authored views
// (data/tour.ts, game/tourPath.ts), a stop's views reached as its voice clip begins; the voice is one MP3 of the
// clips packed (audio/tour/tour-voice.json says where each is) and the music another, both the owner's own and
// fetched only when the tour plays, never precached (scripts/pwa.ts). The tour is the player's own: nothing of it is
// sent, the others see him stand still, and it never runs in a run. The tour's time follows the voice's clock, eased
// (an audio element's `currentTime` moves in coarse steps, and a camera on it would judder).
//
// A stop this build lacks (the ruins: only where the Trials are) has its clip muted and its place left to a longer
// glide between its neighbours, so the music's swell still lands on the closing line.
import { Maths, PerspectiveCamera, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { readCookie, writeCookie } from '../core/cookies';
import { input, wasPressed } from '../core/input';
import { audioContext, musicOutput, voiceOutput } from '../core/audio';
import { showOverlays } from '../core/renderer';
import { SIGHT, holdSightOff } from '../core/sight';
import { setWholeView } from '../core/wholeView';
import { sortBlendedFrom, updateSeeThrough } from '../core/seeThrough';
import { viewArms } from '../entities/viewModel';
import { CLIPS, INTERIORS, SHOTS, TOUR, TOUR_LENGTH, hasRuins, roomPoint, type View } from '../data/tour';
import type { RoomId } from '../data/houses';
import { isCoop } from '../net/role';
import { enterRoom, everyFolkSeated, leaveRoom } from './rooms';
import { isWarm } from './warm';
import { Path, type PathKey } from './tourPath';
import voiceUrl from '../audio/tour/tour-voice.mp3?url';
import musicUrl from '../audio/tour/tour-music.mp3?url';

declare const __DEV_TOOLS__: boolean;

/** What the tour is doing: not at all, waiting for its sound (held on its first view), flying, or fading out. */
type Phase = 'off' | 'loading' | 'flying' | 'ending';

const state = {
  phase: 'off' as Phase,
  /** the tour's time (s) */
  t: 0,
  path: null as Path | null,
  /** how it was begun: a first visit's, or asked for */
  first: false,
  silent: false,
  manual: false,
  skipped: false,
  loadingFor: 0,
  voice: null as HTMLAudioElement | null,
  music: null as HTMLAudioElement | null,
  /** the music's second playing, begun late enough to end with the tour */
  music2: null as HTMLAudioElement | null,
  music2Gain: null as GainNode | null,
  music2Started: false,
  voiceGain: null as GainNode | null,
  musicGain: null as GainNode | null,
  nodes: [] as AudioNode[],
  onEnd: null as (() => void) | null,
  /** the rooms the tour cuts into, the one it is in, how long it has waited for it, those that wouldn't open, and where
   *  the hero stood (put back as it ends) */
  scenes: [] as Scene[],
  inScene: null as Scene | null,
  waiting: 0,
  failed: new Set<string>(),
  hero: null as { x: number; z: number; facing: number } | null,
  kept: null as { sight: number; menuOpen: boolean; camera: { fov: number; near: number } } | null,
};

/** A cut into a room: its clip's time span, and the camera's path inside it (in the room's own frame). */
export interface Scene { id: string; room: RoomId; from: number; to: number; keys: PathKey[]; path?: Path }

/** whether this build has the clip: the ruins' only where the ruins are */
const present = (id: string): boolean => id !== 'ruins' || hasRuins();

/** the tour's whole length with its closing hold (s) */
export const tourLength = (): number => TOUR_LENGTH + TOUR.endHold;

/** the music file's length (s): read from it as it loads, this where it hasn't yet */
const MUSIC_LENGTH = 103;

/** how long the sound may take to be ready before the tour goes on without it (s) */
const LOAD_PATIENCE = 6;

let far: PerspectiveCamera | null = null;
const _look = new Vec3();
const _dir = new Vec3();

/** Whether the tour is on (the game's own camera, keys and panels give way to it). */
export const tourOn = (): boolean => state.phase !== 'off';

/** The tour's time (s). */
export const tourTime = (): number => state.t;

/** Whether the tour was seen (a first visit's, or any asked for). */
export const tourSeen = (): boolean => readCookie(TOUR.cookie) === '1';

/** The tour marked seen. */
const markSeen = (): void => writeCookie(TOUR.cookie, '1');

/** Whether the tour can begin now: the village, out of doors, nothing over it, not in the middle of another. */
export const tourAllowed = (): boolean =>
  state.phase === 'off' && G.mode === 'menu' && G.arena.place === 'village' && !G.arena.room && !G.arena.hallShown;

/** The first visit's tour still to show (set at boot by `tourOnFirstVisit`). */
let pending = false;
/** whether the first visit's tour waits for the hero to be chosen (a tester's `?tour=1` doesn't) */
let afterHero = false;

/** Called at boot: a first visit (no hero chosen yet) with no tour seen has it once the hero is chosen; a dev build's
 *  or a preview's `?tour=1` shows it to a tester once the village is up, whoever he is. */
export function tourOnFirstVisit(firstVisit: boolean): void {
  pending = firstVisit && !tourSeen();
  afterHero = pending;
  const asked = (import.meta.env.DEV || __DEV_TOOLS__) && new URLSearchParams(location.search).has('tour');
  if (asked) pending = true;
}

/** Whether the first visit's tour waits to be shown. */
export const tourPending = (): boolean => pending;

/** The first visit's tour begun, if it waits and the village is up (called as the hero selection closes). */
export function tourIfPending(fromHero: boolean, onEnd?: () => void): boolean {
  if (!pending || (afterHero && !fromHero) || !tourAllowed()) return false;
  pending = false;
  return startTour({ first: true, onEnd });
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
function closeViews(): { u: number; v: View }[] {
  const p = G.player.pos;
  const f = G.player.facing;
  const at: [number, number] = [p.x + Math.sin(f) * 1.0, p.z + Math.cos(f) * 1.0];
  const clip = CLIPS[CLIPS.length - 1];
  const last = (clip.length + TOUR.endHold) / clip.length;
  // (turned round the hero to the side that leaves the most room to a lamp post or a prop: a camera 7.5 m behind him once
  // stood a hand from one)
  const room = (yaw: number): number => [7.5, 11].reduce((least, dist) => {
    const x = at[0] + Math.sin(yaw) * dist, z = at[1] + Math.cos(yaw) * dist;
    return G.arena.obstacles.reduce((m, o) => (o.h > 2 ? Math.min(m, Math.hypot(x - o.x, z - o.z) - o.r) : m), least);
  }, 99);
  const yaw = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((turn) => f + Math.PI + turn)
    .reduce((best, y) => (room(y) > room(best) + 0.5 ? y : best));
  return [
    { u: 0, v: { at, look: 1.5, yaw, dist: 7.5, up: 2.4 } },
    { u: last, v: { at, look: 1.9, yaw: yaw + 0.12, dist: 11, up: 3.6 } },
  ];
}

/** A stop's keys: its views at their shares of its clip; a view of the same place as the first, drifting less if the
 *  player asked for less motion. */
function stopKeys(views: { u: number; v: View }[], clip: { start: number; length: number }, settle: number): PathKey[] {
  const calm = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const first = views[0]?.v;
  return views.map(({ u, v }, i) => {
    let shown = v;
    if (calm && i > 0 && first && v.at[0] === first.at[0] && v.at[1] === first.at[1]) {
      const k = TOUR.calmer;
      shown = { ...v, yaw: first.yaw + (v.yaw - first.yaw) * k, dist: first.dist + (v.dist - first.dist) * k,
        up: first.up + (v.up - first.up) * k };
    }
    return keyOf(clip.start + u * settle * clip.length, nudged(shown));
  });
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

/** The look of a key between two: the angles and the reach averaged, as the path turns them (a point halfway between two
 *  looks, seen from a camera standing near both, can lie any way). */
function midLook(a: PathKey, b: PathKey): [number, number, number] {
  const angles = (k: PathKey): number[] => {
    const dx = k.look[0] - k.pos[0], dy = k.look[1] - k.pos[1], dz = k.look[2] - k.pos[2];
    return [Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz)), Math.hypot(dx, dy, dz)];
  };
  const [ya, pa, ra] = angles(a);
  const [yb, pb, rb] = angles(b);
  const yaw = ya + Maths.euclideanModulo(yb - ya + Math.PI, 2 * Math.PI) / 2 - Math.PI / 2;
  const pitch = (pa + pb) / 2;
  const reach = (ra + rb) / 2;
  const x = (a.pos[0] + b.pos[0]) / 2, y = Math.max(a.pos[1], b.pos[1]) + TOUR.rise, z = (a.pos[2] + b.pos[2]) / 2;
  const flat = Math.cos(pitch) * reach;
  return [x + Math.sin(yaw) * flat, y + Math.sin(pitch) * reach, z + Math.cos(yaw) * flat];
}

/** Every stop's keys with a high pass between two stops far apart, and the stops' places (the lab reads them). */
export function buildKeys(): { keys: PathKey[]; stops: { id: string; start: number; end: number; at: [number, number, number] }[]; interiors: Scene[] } {
  const keys: PathKey[] = [];
  const interiors: Scene[] = [];
  const stops: { id: string; start: number; end: number; at: [number, number, number] }[] = [];
  for (const clip of CLIPS) {
    if (!present(clip.id)) continue;
    const shot = SHOTS.find((s) => s.id === clip.id)!;
    const views = clip.id === 'close' ? closeViews() : shot.views;
    const own = stopKeys(views, clip, clip.id === 'close' ? 1 : (shot.settle ?? TOUR.settle));
    const prev = keys[keys.length - 1];
    // (a high pass between two views far apart, within a stop too: the portals' 54 m flew low among the lamps)
    const passed: PathKey[] = [];
    own.forEach((next, i) => {
      const before = i === 0 ? prev : own[i - 1];
      if (before) {
        const far = Math.hypot(next.pos[0] - before.pos[0], next.pos[2] - before.pos[2]);
        if (far > 12) {
          const rise = Math.min(TOUR.riseMost, Math.max(TOUR.rise, far * TOUR.risePerMetre));
          passed.push({
            t: (before.t + next.t) / 2,
            pos: [(before.pos[0] + next.pos[0]) / 2, Math.max(before.pos[1], next.pos[1]) + rise, (before.pos[2] + next.pos[2]) / 2],
            look: midLook(before, next),
          });
        }
      }
      passed.push(next);
    });
    keys.push(...passed);
    const inside = INTERIORS.find((i) => i.id === clip.id);
    if (inside) {
      // (the outside flight goes on unseen while the camera is in the room)
      const from = clip.start + inside.from * clip.length;
      const to = clip.start + inside.to * clip.length;
      interiors.push({ id: clip.id, room: inside.room, from, to, keys: inside.views.map((v) => ({
        t: clip.start + v.u * clip.length, pos: roomPoint(inside.room, v.at, true, v.rel), look: roomPoint(inside.room, v.look, false, v.rel) })) });
    }
    const at = own[0]?.look ?? [0, 0, 0];
    stops.push({ id: clip.id, start: clip.start, end: clip.start + clip.length, at: [at[0], at[1], at[2]] });
  }
  return { keys, stops, interiors };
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
    if (t < c.start || t >= c.start + c.length + 0.1 || !present(c.id)) continue;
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

/** The ruins' clip's window in the voice file when this build has none: its sound is muted there (s), else null. */
function mutedWindow(): [number, number] | null {
  if (hasRuins()) return null;
  const c = CLIPS.find((clip) => clip.id === 'ruins')!;
  return [c.start - 0.1, c.start + c.length + 0.1];
}

/** The sound readied: both files as elements through the game's mix (streamed, never decoded whole: the voice and
 *  the music are 18 MB and 36 MB as samples), the music faded in over the start and out over the end. */
function readySound(): void {
  const ctx = audioContext();
  const voiceOut = voiceOutput();
  const musicOut = musicOutput();
  if (!ctx || !voiceOut || !musicOut || state.silent) { state.silent = true; return; }
  const make = (url: string): HTMLAudioElement => {
    const el = new Audio();
    el.preload = 'auto';
    el.src = url;
    return el;
  };
  state.voice = make(voiceUrl);
  state.music = make(musicUrl);
  state.music2 = tourLength() > MUSIC_LENGTH ? make(musicUrl) : null;
  const vg = ctx.createGain();
  vg.gain.value = TOUR.voiceGain;
  const mg = ctx.createGain();
  mg.gain.value = 0;
  const vs = ctx.createMediaElementSource(state.voice);
  const ms = ctx.createMediaElementSource(state.music);
  vs.connect(vg).connect(voiceOut);
  ms.connect(mg).connect(musicOut);
  state.voiceGain = vg;
  state.musicGain = mg;
  state.nodes = [vs, ms, vg, mg];
  if (state.music2) {
    const g2 = ctx.createGain();
    g2.gain.value = 0;
    const s2 = ctx.createMediaElementSource(state.music2);
    s2.connect(g2).connect(musicOut);
    state.music2Gain = g2;
    state.nodes.push(s2, g2);
  }
}

/** Whether an element has enough to play through. */
const ready = (el: HTMLAudioElement | null): boolean => !el || el.readyState >= 3 || el.error !== null;

/** The sound begun at the tour's time 0: the music's fades and the ruins' mute scheduled on the context's clock. */
function beginSound(): void {
  const ctx = audioContext();
  const { voice, music, voiceGain, musicGain } = state;
  if (!ctx || !voice || !music || !voiceGain || !musicGain) return;
  void ctx.resume().catch(() => undefined);
  voice.currentTime = 0;
  music.currentTime = 0;
  void voice.play().catch(() => { state.silent = true; });
  void music.play().catch(() => undefined);
  const now = ctx.currentTime;
  const length = Number.isFinite(music.duration) ? music.duration : 103;
  musicGain.gain.cancelScheduledValues(now);
  musicGain.gain.setValueAtTime(0, now);
  musicGain.gain.linearRampToValueAtTime(TOUR.musicGain, now + TOUR.musicIn);
  if (state.music2) {
    // (the first playing goes out as the second comes in, which begins so as to end with the tour)
    const handOver = tourLength() - length;
    musicGain.gain.setValueAtTime(TOUR.musicGain, now + handOver);
    musicGain.gain.linearRampToValueAtTime(0, now + handOver + TOUR.musicCross);
  } else {
    musicGain.gain.setValueAtTime(TOUR.musicGain, now + Math.max(TOUR.musicIn, length - TOUR.musicOut));
    musicGain.gain.linearRampToValueAtTime(0, now + length);
  }
  const muted = mutedWindow();
  if (muted) {
    voiceGain.gain.setValueAtTime(TOUR.voiceGain, now + muted[0] - 0.05);
    voiceGain.gain.linearRampToValueAtTime(0, now + muted[0]);
    voiceGain.gain.setValueAtTime(0, now + muted[1]);
    voiceGain.gain.linearRampToValueAtTime(TOUR.voiceGain, now + muted[1] + 0.05);
  }
}

/** The sound let go (faded over `fade` s first, or at once). */
function endSound(fade: number): void {
  const ctx = audioContext();
  const { voice, music, music2, voiceGain, musicGain, music2Gain, nodes } = state;
  state.voice = state.music = state.music2 = state.voiceGain = state.musicGain = state.music2Gain = null;
  state.music2Started = false;
  state.nodes = [];
  if (!ctx || !voice || !music) return;
  const now = ctx.currentTime;
  for (const g of [voiceGain, musicGain, music2Gain]) {
    if (!g) continue;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(0, now + fade);
  }
  setTimeout(() => {
    for (const el of [voice, music, music2]) {
      if (!el) continue;
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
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
  /** called when the tour has ended, however */
  onEnd?: () => void;
}

/** The tour begun from where the hero stands (false: not now). */
export function startTour(options: TourOptions = {}): boolean {
  if (!tourAllowed()) return false;
  markSeen();
  const { keys, interiors } = buildKeys();
  state.path = new Path(keys);
  // (the rooms are the player's own: in a party he is seen going in, so the tour stays out of doors there; and where
  // the rooms aren't ready, or their folk not seated, it does too: nothing is made as it plays)
  state.scenes = isCoop() || roomsHeldOut ? [] : interiors.map((scene) => ({ ...scene, path: new Path(scene.keys) }));
  state.inScene = null;
  state.waiting = 0;
  state.failed = new Set();
  state.hero = { x: G.player.pos.x, z: G.player.pos.z, facing: G.player.facing };
  state.phase = 'loading';
  state.t = 0;
  state.first = !!options.first;
  state.silent = !!options.silent;
  state.manual = !!options.manual;
  state.skipped = false;
  state.loadingFor = 0;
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
  leaveScene();
  state.phase = 'off';
  endSound(fade);
  const kept = state.kept;
  state.kept = null;
  state.path = null;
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
  if (wasPressed('escape') || wasPressed('space') || wasPressed('enter') || wasPressed('numpadenter')) skipTour();
  input.pressed.clear();
}

/** When the music's second playing begins (s): so that it ends with the tour. */
const handOverAt = (): number => tourLength() - (Number.isFinite(state.music?.duration) ? state.music!.duration : MUSIC_LENGTH);

/** The music's second playing begun when its time comes, faded in as the first goes out and out as the tour ends. */
function startSecondMusic(): void {
  const { music2, music2Gain } = state;
  const ctx = audioContext();
  if (!ctx || !music2 || !music2Gain || state.music2Started || state.t < handOverAt()) return;
  state.music2Started = true;
  music2.currentTime = 0;
  void music2.play().catch(() => undefined);
  const now = ctx.currentTime;
  const length = Number.isFinite(music2.duration) ? music2.duration : MUSIC_LENGTH;
  music2Gain.gain.cancelScheduledValues(now);
  music2Gain.gain.setValueAtTime(0, now);
  music2Gain.gain.linearRampToValueAtTime(TOUR.musicGain, now + TOUR.musicCross);
  music2Gain.gain.setValueAtTime(TOUR.musicGain, now + Math.max(TOUR.musicCross, length - TOUR.musicOut));
  music2Gain.gain.linearRampToValueAtTime(0, now + length);
}

/** The time moved by `dt` s: by the voice's clock, eased, when it plays; by its own where it doesn't. */
export function tourAdvance(dt: number): void {
  if (state.phase === 'off') return;
  if (state.phase === 'loading') {
    state.loadingFor += dt;
    if ((ready(state.voice) && ready(state.music) && ready(state.music2)) || state.loadingFor > LOAD_PATIENCE) {
      state.phase = 'flying';
      if (state.voice && state.voice.error) state.silent = true;
      if (!state.silent) beginSound();
    }
    return;
  }
  state.t += dt;
  const voice = state.voice;
  if (voice && !state.silent && !voice.paused && !voice.ended) {
    const err = voice.currentTime - state.t;
    if (Math.abs(err) > 0.25) state.t = voice.currentTime;
    else state.t += err * Math.min(1, dt * 2);
    const music = state.music;
    if (music && !music.paused && !music.ended && state.t < handOverAt() && Math.abs(music.currentTime - state.t) > 0.5) music.currentTime = state.t;
  }
  if (!state.silent) startSecondMusic();
  if (state.t >= tourLength()) end(0.4);
}

/** The tour's time set to `t` (the lab's: a tour begun `manual` is moved by this and `tourAdvance` alone). */
export function tourSeek(t: number): void {
  if (state.phase === 'off') return;
  state.t = t;
}

/** Whether the tour still holds any sound (an element or a node of its own). */
export const tourSoundHeld = (): boolean => !!(state.voice || state.music || state.music2 || state.nodes.length);

/** The lens for a window's shape: the tour's own on a wide one, wider on an upright one so a house still fits its width
 *  (a phone held upright is a third as wide as it is tall: the same lens showed a door and nothing round it). */
function fovFor(aspect: number): number {
  const wide = 2 * Math.atan(Math.tan((TOUR.widest * Math.PI) / 360) / Math.max(0.2, aspect)) * (180 / Math.PI);
  return Maths.clamp(wide, TOUR.fov, TOUR.uprightFov);
}

/** For a harness: the rooms left out of the tour (its canary: a tour that stays outside). */
let roomsHeldOut = false;
export function holdRoomsOut(on: boolean): void { roomsHeldOut = on; }

/** How dark the screen is meant to be (0 to 1): black either side of a cut into or out of a room. */
export function tourFade(): number {
  if (state.phase === 'off') return 0;
  for (const scene of state.scenes) {
    for (const at of [scene.from, scene.to]) {
      if (state.t >= at - TOUR.fadeBefore && state.t < at + TOUR.fadeAfter) return 1;
    }
  }
  return 0;
}

/** The cut the tour's time is in, if it can be shown. */
const sceneAt = (t: number): Scene | null =>
  state.scenes.find((scene) => t >= scene.from && t < scene.to && !state.failed.has(scene.room)) ?? null;

/** The hero out of the room the tour is in (put where he stood), the village as it was. */
function leaveScene(): void {
  if (!state.inScene && !G.arena?.room) return;
  state.inScene = null;
  state.waiting = 0;
  if (G.arena.room) leaveRoom(true, true);
  const h = state.hero;
  if (h) G.player.place(new Vec3(h.x, G.arena.groundHeight(h.x, h.z), h.z), h.facing);
}

/** The cuts followed: the hero taken into a room as its cut comes, out of it as it goes. */
function updateScene(): void {
  const want = sceneAt(state.t);
  if (state.inScene && state.inScene !== want) leaveScene();
  if (want && !state.inScene) {
    if (!isWarm('rooms') || !everyFolkSeated()) { state.failed.add(want.room); return; }
    state.inScene = want;
    state.waiting = 0;
    enterRoom(want.room);
  }
  if (state.inScene && G.arena.room !== state.inScene.room) {
    // (the room not shown after three seconds of frames: given up, the outside view held)
    if (++state.waiting > 180) { state.failed.add(state.inScene.room); leaveScene(); }
  } else {
    state.waiting = 0;
  }
}

/** The game's camera put where the tour's path has it, after the game placed its own. */
function placeCamera(): void {
  const scene = state.inScene && G.arena.room === state.inScene.room ? state.inScene : null;
  const path = scene?.path ?? state.path;
  if (!path) return;
  const at = path.at(state.t);
  const cam = G.camera;
  if (cam.view) cam.clearViewOffset();
  cam.position.set(at.pos[0], at.pos[1], at.pos[2]);
  const ground = G.arena.groundHeight(cam.position.x, cam.position.z);
  cam.position.y = Math.max(cam.position.y, ground + TOUR.lowest);
  cam.up.set(0, 1, 0);
  cam.lookAt(_look.set(at.look[0], at.look[1], at.look[2]));
  const fov = fovFor(cam.aspect);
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
  if (G.mode !== 'menu' || G.arena.place !== 'village' || (G.arena.room && !state.inScene)) { end(0.3); return; }
  G.player.idle = true;
  if (!state.manual) tourAdvance(dt);
  if ((state.phase as Phase) === 'off') return;
  updateScene();
  placeCamera();
}


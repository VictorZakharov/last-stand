// The night the old wall fell, as Odo remembers it: the film between his lifting the cloth off the horn and his
// sounding it again (game/atticQuest.ts). Its shots, light and lines are data/hornFilm.ts, its stage and people
// world/memory/stage.ts; here it's played: the hero left out of sight where he stood, the frame dark as one place
// takes the other's, each shot's camera drifted from its first place to its last, E held to skip it. With less motion
// asked for, each camera stands still at its shot's middle and nothing is thrown about.
import { Vec3 } from '../engine/api/index.ts';
import { CROWD_CLOSE } from '../engine/globals';
import { G } from '../state';
import { HORN_FILM, HORN_SHOTS, SHOT_STARTS, type HornShot } from '../data/hornFilm';
import { hornSounds } from '../core/sounds/hornCall';
import { memoryStage } from '../world/roomLives/oldWall';
import { everyRoomReady, intoRoomNow, readyRoom } from './rooms';
import { SceneCamera } from './sceneCamera';
import { hideCaptions, showCaptions, type Caption } from './sceneCaptions';
import { skipHeld, skipShown } from './sceneSkip';
import { showUi } from './trialRise';
import { reducedMotion } from '../core/reducedMotion';

/** how long the frame takes to light at its start and to go dark at its end (s) */
export const HORN_FADE = { light: 1.1, dark: 0.9 };

/** where he stood in the attic, and is put again */
interface Stood { x: number; z: number; facing: number }
interface Playing {
  began: number; held: number | null; shot: number; calm: boolean; cam: SceneCamera; called: string; back: Stood; done: () => void;
}
let playing: Playing | null = null;

const CAPTIONS: readonly Caption[] = HORN_SHOTS.flatMap((s, k) =>
  (s.says ? [{ at: SHOT_STARTS[k] + s.says.at, until: SHOT_STARTS[k] + s.for - 0.15, text: s.says.text }] : []));

export const hornFilmPlaying = (): boolean => playing !== null;
/** How far into it (s), or null. */
export const hornFilmAt = (): number | null => (playing ? playing.held ?? G.time - playing.began : null);
/** The shot it's in, or null (the scene's music follows it: game/hornScene.ts). */
export const hornFilmShot = (): HornShot['id'] | null => (playing && playing.shot >= 0 ? HORN_SHOTS[playing.shot].id : null);
/** Its set made ready ahead (as he lifts the horn's chest open), and whether it is. */
export const readyHornFilm = (): void => readyRoom('oldWall');
export const hornFilmReady = (): boolean => everyRoomReady(['oldWall']) && memoryStage() !== null;
/** a camera of a harness's own */
export interface HeldEye { pos: Vec3; look: Vec3; fov: number }
let heldEye: HeldEye | null = null;
/** The clock held at `t` (a harness), seen from `eye` or as the shot has it, or let go. */
export function holdHornFilm(t: number | null, eye: HeldEye | null = null): void {
  if (playing) playing.held = t;
  heldEye = eye;
}

/** Played from its top, the frame already dark: `done` is called with him back in the attic, the frame dark again. */
export function playHornFilm(done: () => void): void {
  if (playing || !hornFilmReady()) return;
  const hero = G.player;
  const back = { x: hero.pos.x, z: hero.pos.z, facing: hero.facing };
  intoRoomNow('oldWall');
  hero.seize(HORN_FILM + 2);
  hero.inScene = true;
  playing = { began: G.time, held: null, shot: -1, calm: reducedMotion(), cam: new SceneCamera(), called: '', back, done };
  playing.cam.begin();
  CROWD_CLOSE.on = true;
  showUi(false);
  skipShown(true);
  updateHornFilm(0);
}

const smooth = (u: number): number => u * u * (3 - 2 * u);
const _pos = new Vec3(), _look = new Vec3(), _to = new Vec3();

/** Each frame while it plays. */
export function updateHornFilm(dt: number): void {
  const p = playing, stage = memoryStage();
  if (!p || !stage) return;
  if (p.held === null && skipHeld()) { finish(p); return; }
  const t = p.held ?? G.time - p.began;
  if (t >= HORN_FILM && p.held === null) { finish(p); return; }
  let k = HORN_SHOTS.length - 1;
  while (k > 0 && SHOT_STARTS[k] > t) k--;
  const s = HORN_SHOTS[k], at = Math.min(t - SHOT_STARTS[k], s.for), u = p.calm && p.held === null ? 0.5 : smooth(at / s.for);
  const cut = k !== p.shot || p.held !== null;
  p.shot = k;
  // (his first try cracks; the second, up on the stones, holds, and the village hears it)
  if (s.id !== 'blows' && s.id !== 'windows') p.called = '';
  else if (p.called !== s.id && p.held === null && at > (s.id === 'blows' ? 1.9 : 0.1)) {
    p.called = s.id;
    hornSounds.call(s.id === 'blows' ? 'boy' : 'full');
  }
  G.player.obj.visible = false;
  stage.show(k, at, dt, cut, p.calm);
  _pos.set(...s.from).lerp(_to.set(...s.to), u);
  _look.set(...s.aim).lerp(_to.set(...s.aimTo), u);
  const fov = s.fov[0] + (s.fov[1] - s.fov[0]) * u;
  const under = p.held !== null ? 0 : Math.max(0, 1 - t / HORN_FADE.light, 1 - (HORN_FILM - t) / HORN_FADE.dark);
  // (the drift is its own ease already: the springs would lag it off each shot's first frame)
  if (heldEye) p.cam.put(k, heldEye.pos, heldEye.look, heldEye.fov);
  else p.cam.put(k, _pos, _look, fov, under);
  showCaptions(CAPTIONS, t);
}

function finish(p: Playing): void {
  putBack(p);
  p.done();
}

function putBack(p: Playing): void {
  playing = null;
  CROWD_CLOSE.on = false;
  hideCaptions();
  intoRoomNow('attic', p.back);
  const hero = G.player;
  hero.obj.visible = true;
  hero.seizedUntil = -1;
  hero.inScene = false;
  p.cam.end(0);
  showUi(true);
}

/** Let go unfinished (a run begun, a hero changed): nothing of it done. */
export function endHornFilm(): void { if (playing) putBack(playing); }

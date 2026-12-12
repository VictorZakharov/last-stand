// A battleground's first-visit cutscene (Kenneth: "first-visit environment cutscenes for the Crypt and the Thornwood":
// 8 to 10 s, skipped by HOLDING E with a Skip prompt, gear put away, no HUD, the hero's controls back after, the
// biome's own music, nothing flashing, "keep the title subtle"). Played once per player, not per hero: what's been
// seen is kept in this browser (`SEEN_KEY`, game/biomeIntroSeen.ts), as the Trials' discoveries are.
// It plays in the run's first countdown, which it holds (`INTRO_HOLD`, read by `updateRun`): the camera is a staged
// shot (`stageCamera`) moved by `SHOTS` each frame, the hero seized and out of sight (so no weapon is in his hand or
// in view, in any of the three views), the page's panels, the engine's panels and the world's labels put away, and the
// music the biome's own lobby track, which a run's countdown plays anyway. At its end (or a held E) the views glide
// back in and every put-away thing is given back.
// Not in co-op (a partner's game would fight on under a hero who stands still: its countdown is the host's), nor a
// duel, a watched run or the training grounds. A dev build or a PR preview replays it every time with `?intro=replay`
// (`replayAll`), or for one biome with `?intro=crypt` / `?intro=forest`.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import type { BiomeId } from '../data/biomes';
import { isDown } from '../core/input';
import { showOverlays, stageCamera, type Shot } from '../core/renderer';
import { showHud } from '../ui/hud';
import { isCoop } from '../net/role';
import { INTRO_HOLD } from './introHold';
import { drawBiomeIntro, introLayerOnly } from '../ui/biomeIntroSheet';
import { introSeen, seeIntro, forgetIntros } from './biomeIntroSeen';

/** how long each plays (s), how long E is held to skip (s) and how long the views take to glide back (s) */
export const INTRO = { for: 9.2, skipHold: 0.9, titleIn: 1.2, titleFor: 3.4 } as const;

/** A shot: when it starts (s), the camera's place at its start and end, and what it looks at, at each; the camera is
 *  eased along it. The places are in the arena's frame: `y` up, `a` the way in from the gate it enters by (the first
 *  portal), `r` the distance out from the middle along the way to that gate, `s` the side (m) across it. */
interface Key { r: number; s: number; y: number; ly: number; lr: number; ls: number }
interface ShotDef { at: number; from: Key; to: Key; fov: [number, number]; what: string }
const k = (r: number, s: number, y: number, lr: number, ls: number, ly: number): Key => ({ r, s, y, lr, ls, ly });

/** The Crypt: from outside the dark gate in through it, drifting along the arches and candles of the ring, then lifted
 *  over the dais where the Ossuary Twins' thrones will stand, the shot held at the end. */
const CRYPT: readonly ShotDef[] = [
  { at: 0, from: k(20, 8, 1.3, 27, 0, 2.0), to: k(21, -2, 1.7, 8, 7, 2.2), fov: [52, 50], what: 'the gate, low and close, the camera drifting off it' },
  { at: 3.0, from: k(21, -2, 1.7, 8, 7, 2.2), to: k(15, -8, 2.4, 3, 14, 2.4), fov: [50, 50], what: 'drifting along the bone-white arches and the candles' },
  { at: 6.2, from: k(15, -8, 2.4, 0, 2, 1.0), to: k(12.5, -4, 5.2, 0, 0, 0.8), fov: [50, 42], what: 'rising to hold on the dais' },
];
/** The Thornwood: from the roots, low, up through the trunks and the shafts of light, to hold on the middle of the
 *  clearing where the old giants stand (the Rootmother wakes there). */
const FOREST: readonly ShotDef[] = [
  { at: 0, from: k(20, 3, 0.7, 12, 0, 2.0), to: k(18, 2, 2.4, 8, 0, 3.4), fov: [56, 54], what: 'low among the roots, looking in' },
  { at: 3.4, from: k(18, 2, 2.4, 6, 0, 3.4), to: k(16, 0, 7.5, 2, 0, 5.0), fov: [54, 50], what: 'rising through the trunks and the shafts of light' },
  { at: 6.4, from: k(16, 0, 7.5, 0, 0, 5.0), to: k(15, 0, 9.5, 0, 0, 5.4), fov: [50, 44], what: 'held on the clearing and its great tree' },
];
export const SHOT_LISTS: Record<BiomeId, readonly ShotDef[]> = { crypt: CRYPT, forest: FOREST };
const TITLES: Record<BiomeId, string> = { crypt: 'The Crypt', forest: 'The Thornwood' };

/** the scene now playing (null: none) */
let now: { biome: BiomeId; t: number; held: number; title: HTMLElement; prompt: HTMLElement; fill: HTMLElement; wasView: string } | null = null;
/** for a harness: what the last scene ended by and how many began (`lab biomeintro`) */
export const INTRO_LOG = { began: 0, ended: 0, skipped: 0, last: '' };
/** A harness's: E isn't heard (the canary: a scene no hold can skip). */
export const INTRO_KEYS = { deaf: false };
/** A harness's browser plays no scene (the lab's runs, the stalls', which start their runs again and again) unless a
 *  check asks (`lab biomeintro`). */
export const INTRO_LAB = { on: false };

/** Whether this game plays `biome`'s scene as a run begins: first time, solo, a real run. */
export function introPlays(biome: BiomeId, training: boolean, duel: boolean, watching: boolean): boolean {
  if (training || duel || watching || isCoop() || now) return false;
  if (navigator.webdriver && !INTRO_LAB.on) return false;
  return replaysAll() || !introSeen(biome) || replaysOnly() === biome;
}
const dev = (): boolean => import.meta.env.DEV || (typeof __DEV_TOOLS__ !== 'undefined' && __DEV_TOOLS__);
declare const __DEV_TOOLS__: boolean;
const ask = (): string | null => (dev() ? new URLSearchParams(location.search).get('intro') : null);
const replaysAll = (): boolean => ask() === 'replay';
const replaysOnly = (): string | null => { const a = ask(); return a === 'crypt' || a === 'forest' ? a : null; };

const _from = new Vec3(), _look = new Vec3();
const smooth = (x: number): number => x * x * (3 - 2 * x);

/** The place `key` names, in the world: along the way in from the entering gate, across it. */
function place(key: Key, gate: Vec3, into: Vec3, look: boolean): Vec3 {
  // (the unit vector from the middle to the gate, and its left)
  const len = Math.hypot(gate.x, gate.z) || 1, ux = gate.x / len, uz = gate.z / len;
  const r = look ? key.lr : key.r, s = look ? key.ls : key.s;
  return into.set(ux * r - uz * s, look ? key.ly : key.y, uz * r + ux * s);
}

/** The shot at scene time `t` (s) of `biome`, the entering gate's place being `gate`. */
export function shotAt(biome: BiomeId, t: number, gate: Vec3, still = false): Shot {
  const list = SHOT_LISTS[biome];
  let i = list.length - 1;
  while (i > 0 && list[i].at > t) i--;
  const def = list[i], end = i + 1 < list.length ? list[i + 1].at : INTRO.for;
  let u = Math.min(1, Math.max(0, (t - def.at) / (end - def.at)));
  if (still) u = 0.5;
  u = smooth(u);
  const lerp = (a: Key, b: Key, look: boolean, out: Vec3): Vec3 => {
    const p = place(a, gate, _from, look), q = place(b, gate, _look, look);
    return out.set(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, p.z + (q.z - p.z) * u);
  };
  const pos = lerp(def.from, def.to, false, new Vec3());
  const look = lerp(def.from, def.to, true, new Vec3());
  return { pos, look, fov: def.fov[0] + (def.fov[1] - def.fov[0]) * u, glide: 14 };
}

const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** the scene's title and prompt (`#biome-intro`), made once as the first scene begins and drawn by the engine
 *  (`ui/biomeIntroSheet.ts`) */
let made: { root: HTMLElement; title: HTMLElement; prompt: HTMLElement; fill: HTMLElement } | null = null;

/** The scene's title and prompt shown for `biome`, made the first time. */
function makeDom(biome: BiomeId): { title: HTMLElement; prompt: HTMLElement; fill: HTMLElement } {
  if (!made) {
    const root = document.createElement('div');
    root.id = 'biome-intro';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '<div class="biome-intro-title"></div>'
      + '<div class="biome-intro-skip"><span>Hold</span><kbd>E</kbd><span>to skip</span><i class="fill"></i></div>';
    document.body.append(root);
    drawBiomeIntro(root);
    const prompt = root.querySelector<HTMLElement>('.biome-intro-skip')!;
    made = { root, title: root.querySelector<HTMLElement>('.biome-intro-title')!, prompt,
      fill: prompt.querySelector<HTMLElement>('.fill')! };
  }
  made.title.textContent = TITLES[biome];
  for (const shown of [made.title, made.prompt]) shown.style.opacity = '0';
  made.fill.style.width = '0%';
  made.root.classList.add('on');
  return made;
}

/** Begin `biome`'s scene (the run just begun, its countdown running). Marks it seen at once: a page closed in the
 *  middle, or a skip, never plays it again. */
export function beginIntro(biome: BiomeId): void {
  if (now) return;
  seeIntro(biome);
  const dom = makeDom(biome);
  now = { biome, t: 0, held: 0, ...dom, wasView: '' };
  INTRO_HOLD.on = true;
  INTRO_LOG.began++;
  INTRO_LOG.last = biome;
  const p = G.player;
  p.seize(INTRO.for + 5);
  p.show(false);
  showHud(false);
  introLayerOnly(true);
  showOverlays(false);
  document.getElementById('banner')?.classList.add('hidden');
  const first = G.arena.portals[0];
  stageCamera(shotAt(biome, 0, first.pos, reduced()), true);
}

/** Whether a scene is playing now. */
export const introPlaying = (): boolean => now !== null;
/** Seconds into the scene now (-1: none). */
export const introTime = (): number => (now ? now.t : -1);

/** The scene's end, played out or skipped: everything put away comes back, the views glide in. */
export function endIntro(how: 'played' | 'skipped' | 'left'): void {
  if (!now) return;
  const n = now;
  now = null;
  made?.root.classList.remove('on');
  INTRO_HOLD.on = false;
  INTRO_LOG.ended++;
  if (how === 'skipped') INTRO_LOG.skipped++;
  INTRO_LOG.last = `${n.biome} ${how}`;
  const p = G.player;
  p.seizedUntil = -1;
  p.show(!p.away);
  showHud(G.mode === 'run');
  introLayerOnly(false);
  showOverlays(true);
  stageCamera(null, how === 'left' || reduced());
}

/** A frame of the scene (from `update`, with the game's step). */
export function updateBiomeIntro(dt: number): void {
  const n = now;
  if (!n) return;
  // (the run gone from under it: the pause menu's Leave, a fall)
  if (G.mode !== 'run' || !G.run || G.run.phase === 'over') { endIntro('left'); return; }
  n.t += dt;
  const heldE = !INTRO_KEYS.deaf && isDown('e');
  n.held = heldE ? n.held + dt : Math.max(0, n.held - dt * 2);
  n.fill.style.width = `${Math.round(Math.min(1, n.held / INTRO.skipHold) * 100)}%`;
  // (the title fades in and out, once, with opacity alone: never a flash)
  const a = Math.min(1, n.t / INTRO.titleIn) * Math.min(1, Math.max(0, (INTRO.titleFor + 1.5 - n.t) / 1.2));
  n.title.style.opacity = String(n.t < 0.8 ? 0 : Math.max(0, a));
  n.prompt.style.opacity = n.t > 0.6 ? '1' : '0';
  if (n.held >= INTRO.skipHold) { endIntro('skipped'); return; }
  if (n.t >= INTRO.for) { endIntro('played'); return; }
  stageCamera(shotAt(n.biome, n.t, G.arena.portals[0].pos, reduced()));
  // (a hero seized for the whole of it, whatever else tries to move him)
  G.player.seizedUntil = Math.max(G.player.seizedUntil, G.time + 1);
}

/** A dev build's or a preview's: every scene forgotten, to play again. */
export { forgetIntros };

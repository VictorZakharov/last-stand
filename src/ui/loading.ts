// Loading screen. The markup and styles are inline in index.html so it paints before the
// bundle has loaded; boot() reports its steps here and yields so each one gets painted.
import { AHEAD } from '../engine/pipelinesAside';
import { TIPS } from '../data/tips';
import { dropWind, prepareBlow, prepareWind, logoWindOff, type LogoBlow } from './logoWind';
import { hasWebGpu } from '../core/rendererChoice';
import { recorder } from '../perf/recorder';
import { sfx } from '../core/audio';

const el = (): HTMLElement => document.getElementById('loading')!;
const sub = (): HTMLElement => el().querySelector<HTMLElement>('.ld-sub')!;

let tipTimer = 0, tipIndex = Math.floor(Math.random() * TIPS.length);
function showTip(): void {
  const t = el().querySelector<HTMLElement>('.ld-tip')!;
  t.innerHTML = `<b>TIP</b>${TIPS[tipIndex++ % TIPS.length]}`;
  t.classList.add('on');
}

/** each step the loading screen showed and when (the page's clock, ms), for the perf report's boot */
export const loadingSteps: { at: number; label: string }[] = [];

/** the bar's share at each of the boot's steps (main.ts's `loadingStep`s), balanced to real boot wall time */
const SHARES = [0.05, 0.12, 0.24, 0.3, 0.42, 0.46, 0.66, 0.72, 0.74, 0.86, 0.88, 1];
/** between two steps the bar creeps this share of the way to the next over `CREEP_S`, leaving the upper part of the
 *  step for live completion ticks (`loadingAdvance`) from WebGPU pipeline compilation and light-cache baking. */
const CREEP_SHARE = 0.4;
const CREEP_S = 8;
const CREEP_EASE = 'cubic-bezier(.2, .45, .35, .95)';

let stepStart = 0, stepEnd = 0.05, maxProgress = 0.025;

/** Where the bar creeps to from a step at `progress`: partway to the next step's share, never past it. */
function creepTo(progress: number, next: number): number {
  return progress + CREEP_SHARE * (next - progress);
}

// Keep the window, its counter-moving image and the light at its edge on one transition.
function advance(progress: number, transition = ''): void {
  const root = document.getElementById('loading');
  if (!root) return;
  const clamped = Math.max(maxProgress, Math.min(1, progress));
  maxProgress = clamped;
  for (const layer of root.querySelectorAll<HTMLElement>('.ld-window, .ld-window canvas, .ld-fill')) {
    layer.style.transition = transition;
  }
  root.style.setProperty('--p', String(clamped));
}

/** Advance smoothly within the active loading step as real work completes (e.g. WebGPU pipelines compiling). */
export function loadingAdvance(share: number): void {
  if (stepEnd <= stepStart) return;
  const target = stepStart + Math.max(0, Math.min(1, share)) * 0.94 * (stepEnd - stepStart);
  if (target <= maxProgress + 0.004) return;
  advance(target, 'transform 0.45s ease-out');
}
AHEAD.progress = loadingAdvance;

/** Show a step, then wait until the browser has painted it: the work that follows blocks the main thread. */
export async function loadingStep(label: string, progress: number): Promise<void> {
  loadingSteps.push({ at: performance.now(), label });
  if (!tipTimer) { showTip(); tipTimer = window.setInterval(showTip, 6000); }
  sub().textContent = label;
  recorder.bootStep(label);
  const next = SHARES.find((share) => share > progress + 1e-6) ?? 1;
  stepStart = Math.max(progress, maxProgress);
  stepEnd = next;
  // A cold WebGL2 driver can spend 20 s each on the village and hero.
  const linking = AHEAD.boot && (progress === 0.24 || progress === 0.3);
  advance(creepTo(stepStart, stepEnd), linking
    ? 'transform 32s cubic-bezier(.025, .45, .5, .75)'
    : `transform ${CREEP_S}s ${CREEP_EASE}`);
  await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r)));
}

// the game runs behind the loading screen until this many frames in a row come in under
// SMOOTH_MS: the very first frames can still stall on work the driver or browser does on first
// use (on a first visit its shader cache is cold), and that should not be seen as a stutter
const SMOOTH_FRAMES = 8, SMOOTH_MS = 70, MAX_WAIT_MS = 4000;

// the logo's particle field gathers into the lobby's logo (a first visit opens on the hero selection screen, which
// has none: it blows away). A plain fade instead with reduced motion, and on a device where the particles were too
// slow before. At every quality level else (drawn by the engine, it has no context of its own to make: logoWind.ts),
// the low levels with fewer points
const plainExit = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches || logoWindOff();

/** The exit's canvas made, and the engine's wind pipelines asked for, at the boot's start, where the logo blows away
 *  (`prepareWind`). (A WebGL2 context made for it waited on the GPU's process behind the game's compiles, so the low
 *  levels faded and made none: an Adreno 810's let go as the lobby showed held the boot's last task 13 s, trace
 *  DMDE-1E1R.) */
export function prepareExit(): void {
  if (!plainExit()) prepareWind();
}
/** the logo's exit, made ready from when the lobby is laid out (`lobbyLaidOut`) */
let exit: Promise<LogoBlow | null> | null = null;
const blowFor = (l: HTMLElement, onHeroes = document.querySelector('#heroes:not(.hidden)') !== null): Promise<LogoBlow | null> => {
  // (the hero selection screen has no logo to gather into: the letters blow away)
  const target = onHeroes ? null : document.querySelector<HTMLElement>('#menu .logo-art');
  return prepareBlow(l.querySelector<HTMLElement>('.ld-logo')!, target);
};

/** Call once the lobby is laid out (its logo is where the particles gather): the logo's exit is made ready while
 *  the lobby's warm-up compiles (made as the loop started, it held the reveal up for 0.3 to 1.2 s). */
export function lobbyLaidOut(onHeroes?: boolean): void {
  if (!exit && !plainExit()) exit = blowFor(el(), onHeroes);
}

/** The loading screen seen through by a thousandth (`on`), or opaque again: Chrome rasters and draws nothing an
 *  opaque layer covers, so what the boot rehearses under it to build Chrome's programs (the lobby's panels, the
 *  chest's opening, the practice's bar, the tracker, How to play) is drawn while it's seen through.
 *  Under it opaque, the first walks still met them: the practice's bar 1.3 s, Play together 0.5 to 0.8 s, the
 *  tracker 0.6 s (`npm run stalls -- --scenario walks`). A thousandth of the lobby under it shows by no level of a
 *  colour's 255. */
export function seeThroughLoading(on: boolean): void { el().style.opacity = on ? '0.999' : ''; }

/** the most the loading screen takes to leave after the reveal (ms): its logo's exit, or a fade whose end never came */
const LEFT_MOST_MS = 4000;
let resolveLeft = (): void => undefined;
/** resolved once the loading screen has left the page: the logo's exit done, and its particles' frames with it */
export const loadingLeft = new Promise<void>((resolve) => { resolveLeft = resolve; });

// The final 350 ms of bar travel and the stone's 300 ms charge can run alongside
// the covered frames. The wind still waits for the real scene and smooth frames.
let charging = false, chargedAt = 0;
export function finishLoadingBar(): void {
  if (charging) return;
  charging = true;
  const l = el();
  l.classList.add('finishing');
  advance(1);
  const start = performance.now();
  const charge = (now: number): void => {
    if (now - start < 350) { requestAnimationFrame(charge); return; }
    l.classList.add('charged');
    chargedAt = now;
  };
  requestAnimationFrame(charge);
}

/** Call when the game loop starts; once the lobby renders smoothly, calls `onReveal` and leaves (`loadingLeft`). */
export function loadingDone(onReveal: () => void): void {
  const l = el();
  finishLoadingBar();
  l.classList.remove('finishing');
  const plain = plainExit();
  if (plain) dropWind();
  let blow: LogoBlow | null | undefined = plain ? null : undefined;
  let left = false;
  if (blow === undefined) {
    (exit ?? blowFor(l)).then((b) => { if (left) b?.cancel(); else blow = b; }, () => { blow = null; });
  }
  const start = performance.now();
  let last = start, smooth = 0;
  const reveal = (): void => { l.classList.add('done'); onReveal(); setTimeout(resolveLeft, LEFT_MOST_MS); };
  // (`loaded`: the turn notice's styles read it, never `body:has(> #loading)`: ui/shownMark.ts)
  const leave = (): void => { l.remove(); document.body.classList.add('loaded'); resolveLeft(); };
  const tick = (now: number): void => {
    smooth = now - last < SMOOTH_MS ? smooth + 1 : 0;
    last = now;
    const waiting = smooth < SMOOTH_FRAMES || blow === undefined || !chargedAt || (!plain && now - chargedAt < 300);
    if (waiting && now - start < MAX_WAIT_MS) { requestAnimationFrame(tick); return; }
    left = true;
    clearInterval(tipTimer);
    l.querySelector('.ld-tip')!.classList.remove('on');
    if (blow) {
      // the logo blows away over the loading backdrop first; the lobby shows a moment later
      l.classList.add('blowing');
      sfx.logoGust();
      blow.start(reveal, leave);
    } else {
      l.classList.add('plain');
      reveal();
      // (its own fade's end: its parts' transitions end too and bubble up to it, the bar's fill or the tip's fade,
      // and the first of them cut its 0.9 s short at 0.15 to 0.6 s)
      const faded = (event: TransitionEvent): void => {
        if (event.target !== l) return;
        l.removeEventListener('transitionend', faded);
        leave();
      };
      l.addEventListener('transitionend', faded);
    }
  };
  requestAnimationFrame(tick);
}

export function loadingFailed(err: unknown): void {
  clearInterval(tipTimer);
  el().classList.add('failed');
  const message = err instanceof Error ? err.message : String(err);
  const noAdapter = /no suitable graphics adapter|webgpu found no adapters/i.test(message);
  sub().textContent = !hasWebGpu()
    ? 'Your browser or device does not support WebGPU or WebGL2, which Last Stand needs to run. '
      + 'Try the latest Chrome, Edge or Safari.'
    : noAdapter
      ? 'Your browser or device has no compatible WebGPU or WebGL2 graphics adapter, which Last Stand needs to run. '
        + 'Try updating Chrome, Edge or Safari, or enabling hardware acceleration.'
      : `Something went wrong while loading: ${message}`;
}

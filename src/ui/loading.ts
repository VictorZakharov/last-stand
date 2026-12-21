// Loading screen. The markup and styles are inline in play.html so it paints before the
// bundle has loaded; boot() reports its steps here and yields so each one gets painted.
import { AHEAD } from '../engine/pipelinesAside';
import { TIPS } from '../data/tips';
import { dropWind, prepareBlow, prepareWind, logoWindOff, REVEAL_AT, type LogoBlow } from './logoWind';
import { loadingFraction, type LoadingStep } from './loadingPace';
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

// All six transforms travel together on the compositor. A new transition during a long task can start
// behind the last frame the compositor already showed. Let each short glide finish before the next.
const TRAVEL_MS = 250, FINISH_MS = 350;
let returning = false, visibleAt = 0;
let waitingForHero: (() => boolean) | undefined;
let update = 0, nextEstimate = 0;
let active: LoadingStep = 'Forging the arena', began = 0, completed = 0, target = 0.025;

const gliding = (): boolean => el().querySelector('.ld-fill')!.getAnimations().length > 0;

function advance(progress: number, ms: number): void {
  if (progress <= target) return;
  const root = el();
  target = progress;
  root.style.setProperty('--travel', `${ms}ms ${progress === 1 ? 'ease-out' : 'linear'}`);
  root.style.setProperty('--p', String(progress));
}

// Read the latest phase and pipeline progress together, even when several changed during one glide.
function paceBar(now: number): void {
  if (now >= nextEstimate && !gliding()) {
    nextEstimate = now + TRAVEL_MS;
    const share = loadingFraction(active, returning, !!AHEAD.boot,
      nextEstimate - visibleAt, nextEstimate - began, completed, plainExit() ? 0 : REVEAL_AT * 1000, waitingForHero?.());
    advance(share, TRAVEL_MS);
  }
  update = requestAnimationFrame(paceBar);
}

AHEAD.progress = share => {
  if (target === 1 || !began || share <= completed + 0.05) return;
  completed = Math.min(1, share);
};

export function startLoading(saved: boolean): Promise<void> {
  returning = saved;
  visibleAt = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now();
  update = requestAnimationFrame(paceBar);
  return loadingStep('Forging the arena');
}

/** Show a step, then wait until the browser has painted it: the work that follows blocks the main thread. */
export async function loadingStep(label: LoadingStep, heroPending?: () => boolean): Promise<void> {
  active = label;
  waitingForHero = heroPending;
  began = performance.now();
  completed = 0;
  loadingSteps.push({ at: began, label });
  if (!tipTimer) { showTip(); tipTimer = window.setInterval(showTip, 6000); }
  sub().textContent = label;
  recorder.bootStep(label);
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

/** Call when the game loop starts; once the lobby renders smoothly, calls `onReveal` and leaves (`loadingLeft`). */
export function loadingDone(onReveal: () => void): void {
  const l = el();
  // The village and hall can take seconds to draw. Overlap only the smooth-frame check
  // with the last 350 ms of travel, once the opening scene is ready.
  cancelAnimationFrame(update);
  l.classList.add('settling');
  const plain = plainExit();
  const sparkMs = plain ? 0 : 300;
  if (plain) dropWind();
  let blow: LogoBlow | null | undefined = plain ? null : undefined;
  let left = false;
  if (blow === undefined) {
    (exit ?? blowFor(l)).then((b) => { if (left) b?.cancel(); else blow = b; }, () => { blow = null; });
  }
  const start = performance.now();
  let last = start, smooth = 0, chargedAt = 0;
  const reveal = (): void => { l.classList.add('done'); onReveal(); setTimeout(resolveLeft, LEFT_MOST_MS); };
  // (`loaded`: the turn notice's styles read it, never `body:has(> #loading)`: ui/shownMark.ts)
  const leave = (): void => { l.remove(); document.body.classList.add('loaded'); resolveLeft(); };
  const tick = (now: number): void => {
    // Spend the rest of the same 350 ms on the final stretch, including any glide still in flight.
    const due = now - start >= MAX_WAIT_MS - sparkMs;
    if (target < 1 && (due || !gliding())) advance(1, Math.max(0, FINISH_MS - (now - start)));
    smooth = now - last < SMOOTH_MS ? smooth + 1 : 0;
    last = now;
    // Settle before the spark. A slow frame during the flash mustn't restart the wait.
    const settled = smooth >= SMOOTH_FRAMES && blow !== undefined;
    if (!chargedAt && now - start >= FINISH_MS && (due || (settled && target === 1 && !gliding()))) {
      l.classList.add('charged');
      chargedAt = now;
    }
    if ((!chargedAt || now - chargedAt < sparkMs) && now - start < MAX_WAIT_MS) {
      requestAnimationFrame(tick);
      return;
    }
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
  cancelAnimationFrame(update);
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

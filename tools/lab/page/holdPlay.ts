// A held button played at a low frame rate in the browser's own time (`uiAbandonHeld.ts`'s checks, `lab holdfilm`'s
// clips): the lab's frames each a set real length apart, the button pressed and let go at set moments by the mouse, a
// finger or a key, and each frame read as drawn: how far across the button its fill reaches. The lab's own frames run
// as fast as the page can, on a clock of its own, while a hold is timed by the events' and the browser's time, so at
// the lab's pace no fault of a slow game showed. Here the page's clock keeps the browser's pace too.
//
// A slow game is slow in one of two ways, each played (`busy`): its GPU is behind (the page is free between frames,
// and hears a press as it's made) or its main thread is (held through the whole frame: a press waits for its end, and
// so does every timer).
import { boxOf, middleOf, type Lab } from './lab';
import { webGpuPixels } from './pixels';
import { frameRect } from '../../../src/core/renderer';
import type { HoldPlayed } from './holdJudge';

/** what holds the button */
export type Hand = 'mouse' | 'finger' | 'key';

/** One thing done to the button, `at` ms after the play begins. */
export interface HoldStep {
  at: number;
  does: 'press' | 'lift';
}

/** How a button is played: by what, at what pace, what's done to it and for how long. */
export interface HoldPlay {
  hand: Hand;
  /** a frame's length, ms of the browser's time */
  frameMs: number;
  /** whether the main thread is held through each frame (else it's free between them) */
  busy: boolean;
  steps: HoldStep[];
  /** how long it's played, ms */
  lasts: number;
}

/** the rows of the button its fill is read along, as shares of its height: under its words */
const STRIP = { top: 0.8, bottom: 0.9 };
/** the button's rounded ends left out of the reading, a share of its width */
const ENDS = 0.03;
/** how much warmer (red over blue, of 255) a column stands than with no fill where the fill covers it (least at the
 *  button's middle, warm already with the light along its foot) */
const WARMER = 14;
/** a hold no press lasts out (ms): its fill never leaves the button's start */
const ENDLESS_MS = 1e6;
/** the key a focused button is held by */
const KEY = 'Enter';
/** frames for the menu to settle before the button at rest is read */
const REST_FRAMES = 20;

const realNow = (): number => window.__labClock.realNow();
const realWait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** The main thread held for `ms`, as a long frame's work holds it. */
function hold(ms: number): void {
  const until = realNow() + ms;
  while (realNow() < until) { /* held */ }
}

/** How warm each column of the button's strip is as last drawn: its mean red less its mean blue. */
function warmth(button: HTMLElement): number[] {
  const box = boxOf(button);
  const frame = frameRect();
  const ratio = frame.width / innerWidth;
  const strip = webGpuPixels({
    left: frame.left + (box.left + box.width * ENDS) * ratio,
    top: frame.top + (box.top + box.height * STRIP.top) * ratio,
    width: box.width * (1 - 2 * ENDS) * ratio,
    height: Math.max(1, box.height * (STRIP.bottom - STRIP.top) * ratio),
  });
  const columns = new Array<number>(strip.width).fill(0);
  for (let at = 0; at < strip.data.length; at += 4) {
    columns[(at / 4) % strip.width] += (strip.data[at] - strip.data[at + 2]) / strip.height;
  }
  return columns;
}

/** The share of the button its fill crosses, its columns against the same with no fill: of the `bares`, lit by a press
 *  or not, the one its last column is nearest to (the fill reaches it last; a press's light fades after a lift). */
function fillAcross(button: HTMLElement, bares: number[][]): number {
  const now = warmth(button);
  const off = (bare: number[]): number => Math.abs(now[now.length - 1] - bare[now.length - 1]);
  const bare = bares.reduce((nearest, other) => (off(other) < off(nearest) ? other : nearest));
  let filled = 0;
  now.forEach((warm, column) => {
    if (warm - bare[column] > WARMER) filled = column + 1;
  });
  return filled / now.length;
}

/** The button pressed or let go by `hand`, sent at once (it's heard when the page is next free). */
function send(button: HTMLElement, hand: Hand, does: HoldStep['does'], point: { x: number; y: number }): Promise<void> {
  const down = does === 'press';
  if (hand === 'key') {
    if (down) button.focus();
    return window.__labKey!(down ? 'keyDown' : 'keyUp', KEY);
  }
  if (hand === 'finger') return window.__labTouch!(down ? 'touchStart' : 'touchEnd', [{ ...point, id: 0 }]);
  return window.__labMouse!(down ? 'mousePressed' : 'mouseReleased', point.x, point.y, 0, 'left', down ? 1 : 0);
}

/** The button's columns with a finger on it and no fill: its press alone lights the whole button by 14 to 17 (the mouse
 *  lights it as it comes over, before it's read at rest). */
async function underFinger(lab: Lab, button: HTMLElement, point: { x: number; y: number }): Promise<number[]> {
  const { holdMs } = button.dataset;
  const began = realNow();
  button.dataset.holdMs = String(ENDLESS_MS);
  await send(button, 'finger', 'press', point);
  await lab.step(REST_FRAMES);
  const bare = warmth(button);
  await send(button, 'finger', 'lift', point);
  button.dataset.holdMs = holdMs;
  button.classList.remove('hinting');
  await lab.step(REST_FRAMES);
  // (what this press put behind the hold runs back at its own pace)
  await realWait(realNow() - began);
  return bare;
}

/** Tells `played` each press and lift as the browser's events make them,
 * and each time the button `acted` (it closes the
 *  pause menu); stopped by what it returns. */
function watch(played: HoldPlayed, hand: Hand, began: number, acted: () => boolean): () => void {
  const types = hand === 'key' ? ['keydown', 'keyup'] : ['pointerdown', 'pointerup'];
  const hear = (event: Event): void => {
    if (!event.isTrusted || (event as KeyboardEvent).repeat) return;
    const list = event.type.endsWith('down') ? played.presses : played.lifts;
    list.push({ at: event.timeStamp - began, heard: realNow() - began });
  };
  for (const type of types) window.addEventListener(type, hear, true);
  const closes = new MutationObserver(() => {
    if (acted()) played.acted.push(realNow() - began);
  });
  closes.observe(document.getElementById('pause')!, { attributes: true, attributeFilter: ['class'] });
  return () => {
    closes.disconnect();
    for (const type of types) window.removeEventListener(type, hear, true);
  };
}

/**
 * `button` played as `play` says, on the pause menu shown; `acted` says whether it has (the play ends with it), and
 * `seen` is told each frame once it's drawn. The button is let go at the end if it's still held.
 */
export async function playHold(
  lab: Lab, button: HTMLElement, play: HoldPlay, acted: () => boolean, seen?: (at: number, held: boolean) => void,
): Promise<HoldPlayed> {
  const clock = window.__labClock;
  const kept = clock.frame;
  const point = middleOf(button);
  if (play.hand === 'mouse') await lab.mouseTo(point);
  await lab.step(REST_FRAMES);
  const bares = [warmth(button)];
  if (play.hand === 'finger') bares.push(await underFinger(lab, button, point));
  const asked = play.steps.map((step) => step.at);
  const played: HoldPlayed = { asked, frames: [], presses: [], lifts: [], acted: [] };
  const steps = [...play.steps];
  const sent: Promise<void>[] = [];
  let held = false;
  const began = realNow();
  let last = began;
  const unwatch = watch(played, play.hand, began, acted);
  const take = (): void => {
    const step = steps.shift()!;
    held = step.does === 'press';
    sent.push(send(button, play.hand, step.does, point));
  };
  const takeDue = (): void => {
    while (steps.length && realNow() - began >= steps[0].at) take();
  };
  /** The time up to `due` passed as this game passes it, what's done to the button meanwhile sent as it comes (what
   *  came due in a frame that overran its time first: skipped, a film on a busy PC never let the button go). */
  const passUntil = async (due: number): Promise<void> => {
    takeDue();
    while (realNow() < due) {
      const next = Math.min(due, steps.length ? began + steps[0].at : due);
      const left = Math.max(0, next - realNow());
      if (play.busy) hold(left);
      else await realWait(left);
      takeDue();
    }
    // (what waited for a held page is heard now, before the frame, as the browser hands input out)
    if (play.busy) await realWait(0);
  };
  try {
    while (realNow() - began < play.lasts && !played.acted.length) {
      await passUntil(last + play.frameMs);
      const now = realNow();
      clock.flow(false);
      clock.frame = Math.round((now - last) * 1024) / 1024;
      last = now;
      await lab.step(1);
      const { width, height } = boxOf(button);
      played.frames.push({ at: now - began, fill: fillAcross(button, bares), width, height });
      seen?.(now - began, held);
      clock.flow(true);
    }
    if (held) sent.push(send(button, play.hand, 'lift', point));
    await Promise.all(sent);
  } finally {
    clock.flow(false);
    clock.frame = kept;
    unwatch();
  }
  return played;
}

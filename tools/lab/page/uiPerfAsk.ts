// `lab ui`'s states of the prompt asking to send a performance report (src/perf/consent.ts): over the lobby, over the
// choice after a wave, and over it on touch. The prompt must lie inside the window, each button's label on one line
// and a finger's height on touch, and over none of what the screen shows round it (the choice, the touch HUD's
// corners, the bars). Its canary moves it down onto the choice, which must be found.
import { boxOf as drawnBox, middleOf, type Clip, type Lab, type Pictured } from './lab';
import { G } from '../../../src/state';
import { showDecision } from '../../../src/ui/hud';
import { askNow, putAway } from '../../../src/perf/consent';
import { closeDecision, linesOf, unfolded } from './uiDecision';

/** What a state found besides its boxes: lines for its report, and its problems. */
export interface AskFound {
  lines: string[];
  problems: string[];
}

/** what the prompt may not lie over */
const AROUND = ['#decision', '#wavebadge', '#bottombar', '#btn-pause', '#btn-full', '#btn-scores', '#minimap-wrap',
  '#touch-skills', '#party', '#lobby-rail'];
/** the least height of its buttons on touch (css px): a finger's */
const BUTTON_PX = 28;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control) */
const TAP_AT = { x: 0.5, y: 0.4 };
const TOUCH_FRAMES = 2;
/** the canary's prompt, moved to the window's top, where the choice stands (moved down to the middle, as it was, took
 *  it away from the choice: under it already on a 1080 screen, it was never planted there) */
const CANARY_TOP = '0px';
/** the problem the canary must raise */
export const ASK_CANARY = { name: 'lies over', what: 'the prompt moved up onto the choice' };

function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  // (where the engine draws it, for a page's element it draws in its place)
  const box = drawnBox(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The prompt shown over the lobby. */
export async function openPerfAsk(lab: Lab): Promise<void> {
  await askNow();
  await lab.step(1);
}

/** The prompt shown over the choice after a wave (the run's state). */
export async function openPerfAskBreak(lab: Lab): Promise<void> {
  showDecision();
  for (const animation of document.getElementById('decision')!.getAnimations({ subtree: true })) animation.finish();
  await unfolded(lab);
  await openPerfAsk(lab);
}

/** The same in touch mode, put there by a finger's tap on the world. */
export async function openPerfAskTouch(lab: Lab): Promise<void> {
  if (!document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(TOUCH_FRAMES);
  }
  await openPerfAskBreak(lab);
}

export function closePerfAsk(): void {
  putAway();
  if (G.run) closeDecision();
}

/**
 * The screen pictured with the prompt put away first: on the shared PC the lab's own frames are sometimes judged
 * slow, and "The game ran slowly in the Sanctuary" lay over the top of a state's pictures that never meant it.
 * Once asked and put away it isn't asked again that session. `around`: an area of the page alone, as `Lab.screen`'s.
 */
export function screenClear(lab: Lab, label: string, around?: Clip): Promise<Pictured> {
  putAway();
  return lab.screen(label, [], around);
}

/** The prompt's box, buttons and what's round it: lines and problems, as `state`'s. */
function askFound(state: string): AskFound {
  const box = boxOf('#perf-ask');
  if (!box) return { lines: [], problems: [`${state}: the prompt isn't shown`] };
  const lines = [`  the prompt: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px, from ${box.top.toFixed(0)} px down`];
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the prompt reaches past the window`);
  }
  const touch = document.body.classList.contains('touch');
  for (const button of document.querySelectorAll<HTMLElement>('#perf-ask .pa-buttons .btn')) {
    const label = button.textContent?.trim() ?? '';
    const height = button.getBoundingClientRect().height;
    const count = linesOf(button);
    lines.push(`  ${label}: ${count} line${count === 1 ? '' : 's'}, ${height.toFixed(1)} px tall`);
    if (count > 1) problems.push(`${state}: the button "${label}" runs onto ${count} lines`);
    if (touch && height < BUTTON_PX) problems.push(`${state}: "${label}" is ${height.toFixed(1)} px tall (${BUTTON_PX} at least)`);
  }
  if (!document.querySelector('#perf-ask .pa-size')?.textContent?.endsWith('KB')) problems.push(`${state}: no size said`);
  for (const selector of AROUND) {
    const other = boxOf(selector);
    if (other && overlap(box, other)) problems.push(`${state}: the prompt lies over ${selector}`);
  }
  return { lines, problems };
}

/** a tap that made no click is waited for this long (ms of the browser's), then counted as lost */
const TAP_LOST_MS = 1500;

/** The page's element under a point, named by its id or class: what a finger there lands on as the page sees it. */
function nameAt(x: number, y: number): string {
  const element = document.elementFromPoint(x, y);
  if (!element) return 'nothing';
  return element.id ? `#${element.id}` : `${element.tagName.toLowerCase()}.${element.classList[0] ?? ''}`;
}

/** Whether `tap` ends within `TAP_LOST_MS` (a tap whose click the page never made doesn't). */
async function tapEnds(tap: Promise<void>): Promise<boolean> {
  const lost = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), TAP_LOST_MS));
  return Promise.race([tap.then(() => true, () => false), lost]);
}

/**
 * Each of the prompt's buttons tapped by a finger where the engine draws it, its handler swapped for a recorder the
 * while (so Send sends nothing): every tap must press its button. From play: "on mobile cannot tap on send perf
 * report... nothing happens, it clicks under it instead": over the touch stick's pad (the screen's left half) the
 * stick took the finger and walked the hero.
 */
export async function promptTapped(lab: Lab, state: string): Promise<AskFound> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const button of document.querySelectorAll<HTMLElement>('#perf-ask .btn')) {
    if (!button.checkVisibility()) continue;
    const label = button.textContent?.trim() || button.className;
    const own = button.onclick;
    let pressed = false;
    button.onclick = () => { pressed = true; };
    const at = middleOf(button);
    const under = nameAt(at.x, at.y);
    try {
      await tapEnds(lab.tap(at));
      await lab.step(1);
    } finally {
      button.onclick = own;
    }
    lines.push(`  tapped "${label}" over ${under}: ${pressed ? 'pressed' : 'not pressed'}`);
    if (!pressed) problems.push(`${state}: a tap on "${label}" (over ${under}) didn't press it`);
  }
  return { lines, problems };
}

/** The prompt checked; with the canary, again moved up onto the choice (the run's states: the lobby has none). */
export function perfAskShown(state: string, canary: boolean): AskFound {
  const found = askFound(state);
  if (!canary || !G.run) return found;
  const box = document.getElementById('perf-ask')!;
  box.style.top = CANARY_TOP;
  const planted = askFound(state);
  box.style.top = '';
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

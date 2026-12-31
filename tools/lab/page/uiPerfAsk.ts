// `lab ui`'s states of the prompt asking to send a performance report (src/perf/consent.ts): over the lobby, over the
// choice after a wave, and over it on touch. The prompt must lie inside the window, each button's label on one line
// and a finger's height on touch, and over none of what the screen shows round it (the choice, the touch HUD's
// corners, the bars), the choice opening with the prompt already up too. Its canary has it take no heed of the choice
// (`PERF_ASK_PLACE.clearsChoice`), which must be found, read after the frames that draw it. Its buttons are read as
// drawn too: their labels' lines and heights were read off the page's out-of-sight copy, which the player never sees.
import { boxOf as drawnBox, middleOf, type Clip, type Lab, type Pictured } from './lab';
import { G } from '../../../src/state';
import { closeGuide, openGuide } from '../../../src/ui/guide';
import { showDecision } from '../../../src/ui/hud';
import { askNow, PERF_ASK_PLACE, putAway } from '../../../src/perf/consent';
import { recorder } from '../../../src/perf/recorder';
import { closeDecision, unfolded } from './uiDecision';
import { buttonRead, SPILL_SLACK } from './uiButtonRead';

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
/** frames for the drawn prompt to follow the choice's foot */
const FOLLOWED = 3;
/** the problem the canary must raise */
export const ASK_CANARY = { name: 'lies over', what: 'the prompt stood with no heed of the choice' };
/** the problem of the prompt left over a window opened with it already up, planted by the canary */
export const WINDOW_CANARY = {
  name: 'the prompt lies over the guide opened under it', what: 'the prompt stood with no heed of a window',
};
/** the label canary's problem: its long label drawn past its button */
export const LABEL_CANARY = { name: '"the canary\'s long label"', what: 'a label too long for its button' };
/** the label the canary gives Not now: wider than the prompt on any screen */
const LONG_LABEL = 'Not now, ask me again some other time '.repeat(4).trim();

function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  // (where the engine draws it, for a page's element it draws in its place)
  const box = drawnBox(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The prompt shown over the lobby: any slow stretch the game found itself let go first, as the game's look at it
 *  each second puts away a prompt asked for another (the lab's stepped frames read slow: on the lent laptop one was
 *  found before `perfAsk`, and its prompt was put away under the check, "the prompt isn't shown"). Asked, the
 *  session asks no more, so none is found after. */
export async function openPerfAsk(lab: Lab): Promise<void> {
  recorder.release();
  await askNow();
  await lab.step(1);
}

/** The choice after a wave opened with the prompt already up (the run's state): placed once a second, the prompt
 *  stood over Bank and Continue till its next look, and a slow PC's fight ends with it waiting. */
export async function openPerfAskBreak(lab: Lab): Promise<void> {
  await openPerfAsk(lab);
  showDecision();
  for (const animation of document.getElementById('decision')!.getAnimations({ subtree: true })) animation.finish();
  await unfolded(lab);
}

/** The same in touch mode, put there by a finger's tap on the world. */
export async function openPerfAskTouch(lab: Lab): Promise<void> {
  if (!document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(TOUCH_FRAMES);
  }
  await openPerfAskBreak(lab);
}

/** The guide opened with the prompt already up over the lobby. */
export async function openPerfAskWindow(lab: Lab): Promise<void> {
  await openPerfAsk(lab);
  openGuide();
  await lab.step(1);
}

/** Dismiss the performance report prompt window. */
export function closePerfAskWindow(): void {
  closeGuide();
  closePerfAsk();
}

/** The prompt gone from the guide's first frame on, and back once the guide shuts; with the canary, standing with
 *  no heed of it. */
export async function perfAskUnderWindow(canary: boolean, lab: Lab): Promise<AskFound> {
  const problems: string[] = [];
  if (canary) {
    PERF_ASK_PLACE.clearsWindows = false;
    await lab.step(1);
  }
  const over = boxOf('#perf-ask') !== null;
  PERF_ASK_PLACE.clearsWindows = true;
  if (over) problems.push(`perfAskWindow: ${WINDOW_CANARY.name}`);
  closeGuide();
  await lab.step(FOLLOWED);
  const back = boxOf('#perf-ask') !== null;
  if (!back) problems.push('perfAskWindow: the prompt did not come back as the guide shut');
  openGuide();
  await lab.step(1);
  const line = `  over the guide: ${over ? 'shown' : 'away'}, the guide shut: ${back ? 'back' : 'gone'}`;
  return { lines: [line], problems };
}

/** Clean up the performance report request fixture. */
export function closePerfAsk(): void {
  putAway();
  if (G.run) closeDecision();
}

/** whether `inner` lies inside `outer`, to half a px */
const inside = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - 0.5
  && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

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
  const lines = [
    `  the prompt: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px, from ${box.top.toFixed(0)} px down`,
  ];
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the prompt reaches past the window`);
  }
  const touch = document.body.classList.contains('touch');
  for (const button of document.querySelectorAll<HTMLElement>('#perf-ask .pa-buttons .btn')) {
    const label = button.textContent?.trim() ?? '';
    const { lines: count, box: drawn, spill } = buttonRead(button);
    const height = drawn.height;
    const fits = spill > SPILL_SLACK ? `its words ${spill.toFixed(0)} px past it` : 'its words inside it';
    const shownLabel = label === LONG_LABEL ? 'the canary\'s long label' : label;
    lines.push(`  ${shownLabel}: ${count} line${count === 1 ? '' : 's'}, ${fits}, ${height.toFixed(1)} px tall`);
    if (count > 1) problems.push(`${state}: the button "${shownLabel}" runs onto ${count} lines`);
    if (spill > SPILL_SLACK) {
      problems.push(`${state}: the button "${shownLabel}" has its words drawn ${spill.toFixed(0)} px past its edge`);
    }
    if (!inside(drawn, box)) problems.push(`${state}: the button "${shownLabel}" reaches past the prompt`);
    if (touch && height < BUTTON_PX)
      problems.push(`${state}: "${label}" is ${height.toFixed(1)} px tall (${BUTTON_PX} at least)`);
  }
  if (!document.querySelector('#perf-ask .pa-size')?.textContent?.endsWith('KB'))
    problems.push(`${state}: no size said`);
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

/** The prompt checked with Not now saying the canary's long label, which the kit draws as it follows the page. */
async function longLabelFound(state: string, lab: Lab): Promise<AskFound> {
  const later = document.querySelector<HTMLElement>('#perf-ask .pa-later');
  if (!later) return { lines: [], problems: [] };
  const said = later.textContent;
  later.textContent = LONG_LABEL;
  await lab.step(FOLLOWED);
  const planted = askFound(state);
  later.textContent = said;
  await lab.step(FOLLOWED);
  return planted;
}

/** The prompt checked; with the canary, again with no heed of the choice, and again with a label too long for its
 *  button (the run's states: the lobby has none). */
export async function perfAskShown(state: string, canary: boolean, lab: Lab): Promise<AskFound> {
  const found = askFound(state);
  if (!canary || !G.run) return found;
  PERF_ASK_PLACE.clearsChoice = false;
  await lab.step(FOLLOWED);
  const planted = askFound(state);
  PERF_ASK_PLACE.clearsChoice = true;
  await lab.step(FOLLOWED);
  const long = await longLabelFound(state, lab);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems, ...long.problems] };
}

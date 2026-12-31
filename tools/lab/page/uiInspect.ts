// `lab ui`'s inspect states (`inspect` and `inspectTouch`): a partner inspected in the village (ui/screens/inspect),
// over this game's own hero as the partner (the lab's page is alone: what he wears is what a partner's look would
// carry). The window must stand within the window whatever its size, each slot's row and every button inside its box
// and the element at its middle, on touch each button a finger's height, and a partner's ask to be friends within the
// window too, never over the inspect window (it waits while that's up: zoomed with the UI, its place lay over the
// window's head at 1920x1080). The canary moves the box down past the window's foot and shows the ask over it, each of
// which must be caught.
import { G } from '../../../src/state';
import { closeInspect, openInspect } from '../../../src/ui/screens/inspect/inspect';
import { showRoot } from './rootShown';
import { boxOf, elementUnder } from './lab';
import type { Lab } from './lab';
import { plantLayout } from './kitPlant';
import type { Found } from './uiKit';

/** Fault used to test the partner inspection view. */
export const INSPECT_CANARY = {
  name: 'the inspect window leaves the window', what: 'the box moved down past the window\'s foot',
};
/** Fault affecting the friend request control. */
export const ASK_CANARY = { name: 'the ask to be friends lies over the inspect window', what: 'the ask shown over it' };
/** how far into the window's corner a tap lands to put the page in touch mode (css px: on its padding), and the
 *  frames after it */
const CORNER_IN = 6;
const TOUCH_FRAMES = 2;
/** the least height of a button on touch (css px): a finger's */
const FINGER_PX = 32;
/** frames the kit takes to follow a change of the page's */
const KIT_FRAMES = 3;
/** the class that shows the ask over the window for the canary (the kit's sheet lets it through) */
const ASK_SHOWN = 'lab-shown';

/** The window up over this game's own hero, the ask to be friends shown with it; on `touch`, in touch mode, put there
 *  by a tap in the window's corner: a tap on the world walked the hero to the campfire where the co-op states left
 *  him, and its dialog opened over the window ("the button Close isn't the element at its middle"). */
export async function openInspectState(lab: Lab, touch: boolean): Promise<void> {
  openInspect(G.player);
  if (touch && !document.body.classList.contains('touch')) {
    await lab.step(KIT_FRAMES);
    const box = boxOf(document.querySelector('#inspect .modal-box')!);
    await lab.tap({ x: box.left + CORNER_IN, y: box.top + CORNER_IN });
    await lab.step(TOUCH_FRAMES);
  }
  document.querySelector('#befriend-ask-text')!.innerHTML = '<b>LongPartnerTag16</b> asks to be friends';
  document.querySelector('#befriend-ask')!.classList.remove('hidden');
  await lab.step(1);
}

/** Both put away. */
export function closeInspectState(): void {
  closeInspect();
  document.querySelector('#befriend-ask')!.classList.add('hidden');
}

/** Whether `r` lies wholly within `round` (the window, by default), a pixel's slack. */
function within(r: DOMRect, round: DOMRect | null = null): boolean {
  const into = round ?? new DOMRect(0, 0, innerWidth, innerHeight);
  return r.width > 0 && r.left >= into.left - 1 && r.top >= into.top - 1 && r.right <= into.right + 1
    && r.bottom <= into.bottom + 1;
}

/** Whether boxes `a` and `b` share any of the screen. */
const overlap = (a: DOMRect, b: DOMRect): boolean => a.width > 0 && b.width > 0
  && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Each of `buttons` within the window, the element at its middle, and on `touch` a finger's height: the problems,
 *  and the lowest's height (css px). */
function buttonsFit(state: string, touch: boolean, buttons: HTMLElement[]): { problems: string[]; lowest: number } {
  const problems: string[] = [];
  let lowest = Infinity;
  for (const button of buttons) {
    const r = boxOf(button);
    lowest = Math.min(lowest, r.height);
    const name = button.textContent ?? '';
    if (!within(r)) problems.push(`${state}: the button "${name}" leaves the window`);
    else if (elementUnder(r.left + r.width / 2, r.top + r.height / 2) !== button) {
      problems.push(`${state}: the button "${name}" isn't the element at its middle`);
    }
    if (touch && r.height < FINGER_PX) problems.push(`${state}: "${name}" is ${r.height.toFixed(0)} css px tall`);
  }
  return { problems, lowest };
}

/** The ask to be friends with the inspect window put away for a moment: within the window, its buttons fitting. */
async function askAlone(lab: Lab, state: string, touch: boolean): Promise<string[]> {
  showRoot('inspect', false);
  await lab.step(KIT_FRAMES);
  const ask = boxOf(document.querySelector('#befriend-ask')!);
  const problems = within(ask) ? [] : [`${state}: the ask to be friends leaves the window`];
  const buttons = [...document.querySelectorAll<HTMLElement>('#befriend-ask .btn')];
  problems.push(...buttonsFit(state, touch, buttons).problems);
  showRoot('inspect', true);
  await lab.step(KIT_FRAMES);
  return problems;
}

/** What's laid out where: the box within the window, its rows and buttons in it, each at its own middle; the ask to
 *  be friends never over the window (it waits while the window is up), and fitting the window on its own. */
async function laidOut(lab: Lab, state: string, touch: boolean): Promise<Found> {
  const problems: string[] = [];
  const box = boxOf(document.querySelector('#inspect .modal-box')!);
  const size = `${box.width.toFixed(0)}x${box.height.toFixed(0)}`;
  if (!within(box)) problems.push(`${state}: ${INSPECT_CANARY.name} (${size})`);
  const rows = [...document.querySelectorAll<HTMLElement>('#inspect .in-slot')];
  for (const row of rows) {
    if (!within(boxOf(row), box)) problems.push(`${state}: a slot's row leaves the window's box`);
  }
  const fit = buttonsFit(state, touch, [...document.querySelectorAll<HTMLElement>('#inspect .in-buttons .btn')]);
  problems.push(...fit.problems);
  const ask = boxOf(document.querySelector('#befriend-ask')!);
  if (overlap(ask, box)) problems.push(`${state}: ${ASK_CANARY.name}`);
  problems.push(...(await askAlone(lab, state, touch)));
  const lines = [`  the box ${box.width.toFixed(0)}x${box.height.toFixed(0)} css px at ${box.left.toFixed(0)},`
    + `${box.top.toFixed(0)}, ${rows.length} slots, the lowest button ${fit.lowest.toFixed(0)} css px`];
  return { lines, problems };
}

/** The state's check, and with `canary` the box moved down past the window's foot and the ask shown over it,
 *  each checked again. */
export async function inspectShown(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const touch = state === 'inspectTouch';
  const found = await laidOut(lab, state, touch);
  if (!canary) return found;
  const box = document.querySelector<HTMLElement>('#inspect .modal-box')!;
  const ask = document.querySelector<HTMLElement>('#befriend-ask')!;
  // (shown over the window: let through where the kit draws it, its display and its top where the page does)
  ask.classList.add(ASK_SHOWN);
  Object.assign(ask.style, { display: 'flex', top: '50%' });
  // (moved, not made taller: the modal's rule holds its height to the window every frame)
  const unplantBox = await plantLayout(lab, box, { down: innerHeight });
  const askAt = boxOf(ask);
  const unplantAsk = await plantLayout(lab, ask, { down: Math.max(0, boxOf(box).top - askAt.top + 40) });
  const planted = await laidOut(lab, state, false);
  await unplantAsk();
  await unplantBox();
  ask.classList.remove(ASK_SHOWN);
  Object.assign(ask.style, { display: '', top: '' });
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

// `lab ui`'s `coopCreate` state's check (`uiStates/coopCreate.ts`): Play together's Create room page as drawn, each
// of its parts (an element marked `data-part`) inside the dialog, clear of every other, its words whole, and Open
// the room in sight (from the owner: "this UI is total crap, lets redesign it and make professional").
import { boxOf, scrollMoreOf, type Lab } from './lab';
import { plantInCoop } from './coopPlant';
import type { Found, Planted } from './uiKit';
import { wordsCut } from '../../../src/ui/kit/press';

/** drawn frames let pass before the page is read */
const DRAWN_FRAMES = 3;
/** how far two parts' boxes may meet and still be apart (css px: a shared border) */
const TOUCH_SLACK = 1;

/** the canary: Open the room pulled up over the parts above it */
export const CREATE_CANARY: Planted = { name: 'lies over', what: 'Open the room pulled up over the page\'s parts' };

const inDialog = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`#coop ${selector}`)];

/** Whether two boxes overlap by more than a shared edge. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return across > TOUCH_SLACK && down > TOUCH_SLACK;
}

/** Whether `inner` lies inside `outer`, within a hair. */
const inside = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - TOUCH_SLACK
  && inner.top >= outer.top - TOUCH_SLACK && inner.right <= outer.right + TOUCH_SLACK
  && inner.bottom <= outer.bottom + TOUCH_SLACK;

/** The leaves of the page that hold words of their own. */
function wordedLeaves(page: HTMLElement): HTMLElement[] {
  const all = [...page.querySelectorAll<HTMLElement>('*')];
  return all.filter((element) => element.children.length === 0 && (element.textContent ?? '').trim().length > 0);
}

/** The page as drawn: what it found and its problems. */
export async function createShown(state: string, canary: boolean, lab: Lab): Promise<Found> {
  const takeOut = canary
    ? plantInCoop([{ at: '#coop #btn-coop-host', box: { margin: [-160, 0, 0, 0] } }])
    : null;
  await lab.step(DRAWN_FRAMES);
  try {
    return pageFound(state);
  } finally {
    takeOut?.();
    await lab.step(DRAWN_FRAMES);
  }
}

/** What the drawn page holds now. */
function pageFound(state: string): Found {
  const problems: string[] = [];
  const dialog = document.querySelector<HTMLElement>('#coop .modal-box');
  const page = document.querySelector<HTMLElement>('#coop .coop-create');
  if (!dialog || !page) return { lines: [], problems: [`${state}: no Create room page`] };
  const box = boxOf(dialog);
  const lines = [`  the dialog: ${sizeOf(box)}`];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the dialog reaches past the window`);
  }
  const scrolled = scrollMoreOf(page.querySelector<HTMLElement>('.coop-create-body') ?? page);
  if (scrolled > 1) lines.push(`  the page scrolls: ${Math.round(scrolled)} px below its box`);
  const parts = inDialog('.coop-create [data-part]').filter((part) => boxOf(part).width > 0);
  const host = inDialog('#btn-coop-host')[0];
  const named = host ? [...parts, host] : parts;
  for (const part of named) {
    const name = part.dataset.part ?? 'Open the room';
    const its = boxOf(part);
    lines.push(`  ${name}: ${sizeOf(its)}`);
    if (!inside(its, box)) problems.push(`${state}: ${name} reaches past the dialog`);
  }
  for (const [at, part] of named.entries()) {
    for (const other of named.slice(at + 1)) {
      if (part.contains(other) || other.contains(part)) continue;
      if (!overlap(boxOf(part), boxOf(other))) continue;
      const names = [part, other].map((each) => each.dataset.part ?? 'Open the room');
      problems.push(`${state}: ${names[0]} lies over ${names[1]}`);
    }
  }
  const cut = wordedLeaves(page).filter((leaf) => boxOf(leaf).width > 0 && wordsCut(leaf));
  for (const leaf of cut) problems.push(`${state}: "${leaf.textContent?.trim()}" is cut by its box`);
  lines.push(`  ${parts.length} parts, ${cut.length} of its words cut`);
  if (!parts.length) problems.push(`${state}: no part of the page is marked (data-part)`);
  return { lines, problems };
}

/** A box as the report says it: its size and where it stands (css px). */
function sizeOf(box: DOMRect): string {
  const whole = (value: number): string => value.toFixed(0);
  return `${whole(box.width)}x${whole(box.height)} at ${whole(box.left)},${whole(box.top)}`;
}

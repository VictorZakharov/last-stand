// `lab phonetype`'s other reads of Play together on a phone (from the owner, after #1579: "first laout of the
// message, and second when entering code on mobile, in landscape, the code cannot be seen.... and one more bug when
// name is already in coop, trying to fix it, reenters the whole thing, it should append by default... unless user
// selects whole value first"):
// - the room's badge under the village's crest says "Waiting for a friend…" on one line, its words whole: the kit
//   drew them wrapped onto two lines in the page's box, laid out to the page's fonts;
// - the room code tapped with a phone's keyboard up (played by the visual viewport shrunk to what a keyboard leaves,
//   as Chrome on Android shrinks it) stands where the keyboard leaves it in sight: the dialog stood centred, the code
//   in its foot under the keyboard;
// - a name tag the room turned away, opened to fix, has its caret at its end and nothing picked, so a letter typed
//   is added to it: it was picked whole, and the first letter typed replaced it.
// Each has a canary that puts its fault back (`badge`, `keyboard`, `append`), which must be caught.
import { session } from '../../../src/net/session';
import { renderCoop } from '../../../src/ui/coop';
import * as badgeSheet from '../../../src/ui/coopBarSheet';
import { drawnAt, standsForAt } from '../../../src/ui/kit/press';
import { uiScales } from '../../../src/ui/scale';
import type { Lab } from './lab';
import type { PhoneTypeFound } from './phoneType';
import { closeCoopDialog, drawnMiddle, onItsPage, openCoopDialog } from './uiCoop';

/** A fault `lab phonetype` can put back in these reads. */
export type MoreCanary = '' | 'badge' | 'keyboard' | 'append';

/** the badge's words while no partner is in the room (`renderBar` in src/ui/coop.ts) */
const WAITING = 'Waiting for a friend…';
/** the badge's room code */
const BADGE_CODE = 'NQFNG';
/** the badge's text size and line height (px of the lobby's scale: `coopBarSheet.ts`) */
const BADGE_LINE = 15 * 1.1;
/** what of the screen's height a phone's keyboard leaves in sight (Android's in landscape takes some 55%) */
const SEEN_SHARE = 0.45;
/** the tag the room turned away, and what's typed after it to fix it */
const TAKEN = { tag: 'Wren', code: 'KQ7RT', added: 'na' };
/** frames for the dialog and the kit to follow a change */
const SETTLE = 3;

/** What a finger's tap at `point` presses, said by its element's id or classes (the kit's pressable drawn there;
 *  none: the page's element there). */
export function pressedAt(point: { x: number; y: number }): string {
  const element = standsForAt(point.x, point.y) ?? document.elementFromPoint(point.x, point.y);
  if (!element) return 'nothing';
  const named = element.id ? `#${element.id}` : `.${[...element.classList].join('.')}`;
  return `${element.tagName.toLowerCase()}${named}`;
}

/** The room's badge as the lobby shows it in a room no partner has joined yet. */
async function badgeShown(lab: Lab): Promise<HTMLElement | null> {
  session.status = 'hosting';
  session.code = BADGE_CODE;
  renderCoop();
  await lab.step(SETTLE);
  return document.getElementById('coop-bar');
}

/** The badge's words let wrap (the canary's fault, before the fix), or kept whole again; none where the tree has no
 *  such hold (main's, under `--ab`). */
function wordsWrap(wrap: boolean): void {
  const words = (badgeSheet as { BADGE_WORDS?: { whole: boolean } }).BADGE_WORDS;
  if (words) words.whole = !wrap;
}

/** the margin pictured round the badge as drawn (css px) */
const BADGE_MARGIN = 40;

/** The area round the badge as the kit draws it (its page box where it's drawn nowhere), a margin round it. */
function badgeArea(bar: HTMLElement | null): { x: number; y: number; width: number; height: number } {
  const page = bar?.getBoundingClientRect();
  const drawn = bar ? drawnAt(bar) : null;
  const box = drawn ?? { x: page?.left ?? 0, y: page?.top ?? 0, w: page?.width ?? 0, h: page?.height ?? 0 };
  const x = Math.max(0, box.x - BADGE_MARGIN);
  const y = Math.max(0, box.y - BADGE_MARGIN);
  return { x, y, width: box.w + 2 * BADGE_MARGIN, height: box.h + 2 * BADGE_MARGIN };
}

/** The badge's words read where the kit draws them: on one line and whole. */
async function badgeRead(lab: Lab, canary: MoreCanary, found: PhoneTypeFound): Promise<void> {
  // (the canary's fault put back before the badge is first drawn: its tree reads its rules as it's made)
  if (canary === 'badge') wordsWrap(true);
  const bar = await badgeShown(lab);
  const who = bar?.querySelector<HTMLElement>('.cb-who');
  try {
    // (read as the picture shows it, its fonts and pictures loaded: a few frames in, its words were laid out before
    // their font had come, and a badge drawn on one line read as two)
    found.moments.push(await lab.screen('badge', [], badgeArea(bar)));
    const drawn = who ? drawnAt(who) : null;
    if (!who || !drawn) {
      found.problems.push('badge: the room\'s badge isn\'t drawn');
      return;
    }
    const lines = drawn.h / (BADGE_LINE * uiScales.ui);
    const shown = who.textContent ?? '';
    const size = `${drawn.w.toFixed(1)} by ${drawn.h.toFixed(1)} px`;
    found.lines.push(`the badge: "${shown}" in ${size}, ${lines.toFixed(2)} lines`);
    // (its words as wide as the page lays them: drawn narrower, they were cut or wrapped)
    const laid = who.getBoundingClientRect().width;
    found.lines.push(`  its words drawn ${drawn.w.toFixed(1)} px wide, laid out ${laid.toFixed(1)} on the page`);
    if (drawn.w < laid - 2)
      found.problems.push(`badge: its words drawn ${drawn.w.toFixed(1)} px wide, cut from ${laid.toFixed(1)}`);
    if (shown !== WAITING) found.problems.push(`badge: says "${shown}", not "${WAITING}"`);
    if (lines > 1.5) found.problems.push(`badge: "${shown}" drawn on ${Math.round(lines)} lines`);
  } finally {
    wordsWrap(false);
    session.status = 'off';
    session.code = '';
    renderCoop();
  }
}

/** A visual viewport standing for a phone's keyboard up: the top `SEEN_SHARE` of the screen in sight. */
function keyboardUp(): { put: () => void; down: () => void } {
  const real = Object.getOwnPropertyDescriptor(window, 'visualViewport');
  const events = new EventTarget();
  const seen = {
    width: innerWidth, height: Math.round(innerHeight * SEEN_SHARE), offsetTop: 0, offsetLeft: 0, pageTop: 0,
    pageLeft: 0, scale: 1, onresize: null, onscroll: null,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };
  return {
    put: () => Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => seen }),
    down: () => {
      if (real) Object.defineProperty(window, 'visualViewport', real);
      else delete (window as { visualViewport?: unknown }).visualViewport;
    },
  };
}

/** The dialog's class `typing` (a dialog kept above the keyboard) taken off as it's put on: the canary's fault. */
function neverAbove(): MutationObserver {
  const dialog = document.getElementById('coop')!;
  const watch = new MutationObserver(() => {
    if (dialog.classList.contains('typing')) dialog.classList.remove('typing');
  });
  watch.observe(dialog, { attributes: true, attributeFilter: ['class'] });
  return watch;
}

/** The room code tapped with a phone's keyboard up: where it's drawn, inside what the keyboard leaves in sight. */
async function codeAboveKeyboard(lab: Lab, canary: MoreCanary, found: PhoneTypeFound): Promise<void> {
  const keyboard = keyboardUp();
  keyboard.put();
  const held = canary === 'keyboard' ? neverAbove() : null;
  try {
    await openCoopDialog(lab);
    const code = (await onItsPage('#coop-code', lab)) as HTMLInputElement | null;
    if (!code) {
      found.problems.push('keyboard: the room code isn\'t in the dialog');
      return;
    }
    const middle = await drawnMiddle(lab, code);
    await lab.tap(middle);
    await lab.step(SETTLE);
    const seenBottom = Math.round(innerHeight * SEEN_SHARE);
    const drawn = drawnAt(code);
    const focused = document.activeElement === code;
    const pressed = pressedAt(middle);
    if (!focused) found.problems.push(`keyboard: a tap on the room code left it unfocused (it pressed ${pressed})`);
    if (!drawn) {
      found.problems.push('keyboard: the room code isn\'t drawn');
      return;
    }
    const bottom = drawn.y + drawn.h;
    found.lines.push(`the room code with a keyboard up: drawn ${drawn.y.toFixed(1)} to ${bottom.toFixed(1)} px, `
      + `the keyboard leaving 0 to ${seenBottom} px in sight`);
    if (drawn.y < 0 || bottom > seenBottom) {
      found.problems.push(`keyboard: the room code drawn ${drawn.y.toFixed(0)} to ${bottom.toFixed(0)} px, `
        + `under the keyboard (in sight to ${seenBottom} px)`);
    }
  } finally {
    held?.disconnect();
    (document.activeElement as HTMLElement | null)?.blur();
    closeCoopDialog();
    keyboard.down();
  }
}

/** The dialog opened as the room turned the tag away; its name tag's caret read, then letters typed after it. */
async function tagFixed(lab: Lab, canary: MoreCanary, found: PhoneTypeFound): Promise<void> {
  try {
    await openCoopDialog(lab);
    session.status = 'failed';
    session.renameAsked = true;
    session.tag = TAKEN.tag;
    session.code = TAKEN.code;
    session.error = `Someone in that room is already called ${TAKEN.tag}: pick another name tag to join.`;
    renderCoop();
    await lab.step(SETTLE);
    const tag = document.querySelector<HTMLInputElement>('#coop #coop-tag');
    if (!tag) {
      found.problems.push('append: the name tag isn\'t in the dialog');
      return;
    }
    // (the canary: the taken tag picked whole as the dialog opens, as before the fix)
    if (canary === 'append') tag.select();
    const at = `${tag.selectionStart} to ${tag.selectionEnd}`;
    found.lines.push(`the taken tag "${tag.value}" as the dialog opens: focused ${document.activeElement === tag}, `
      + `picked ${at}`);
    if (document.activeElement !== tag) found.problems.push('append: the taken tag isn\'t focused to fix');
    for (const letter of TAKEN.added) {
      await lab.type(letter);
      await lab.step(1);
    }
    const wanted = TAKEN.tag + TAKEN.added;
    const now = document.querySelector<HTMLInputElement>('#coop #coop-tag')?.value ?? 'none';
    found.lines.push(`  "${TAKEN.added}" typed after it: "${now}"`);
    if (now !== wanted) {
      found.problems.push(`append: "${TAKEN.added}" typed in the taken tag "${TAKEN.tag}" reads "${now}"`);
    }
  } finally {
    (document.activeElement as HTMLElement | null)?.blur();
    closeCoopDialog();
  }
}

/** The badge, the code over a keyboard and the taken tag fixed, each read; `canary` puts one's fault back. */
export async function phoneTypeMore(lab: Lab, canary: MoreCanary, found: PhoneTypeFound): Promise<void> {
  await badgeRead(lab, canary, found);
  await codeAboveKeyboard(lab, canary, found);
  await tagFixed(lab, canary, found);
}

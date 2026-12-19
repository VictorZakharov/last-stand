// `lab phonetype`: a name typed on a phone comes out in the order it was typed. A phone's keyboard puts each letter
// in on its own (a field with no suggestions, as the name tag's, commits each as it's typed), so each letter goes in
// at the caret where the last one left it; where the browser or the game moved the caret to the field's start
// between letters, each went before the last, and "Wren" came out "nerW" (from the owner: "typing character name on
// mobile, before joining types it in reverse order"). The page's field, out of sight in the 1 px mirror
// (`.kit-mirror`), was squeezed by a phone's column to its padding, or lay in a pane scrolled to no width, and Chrome
// put the caret of a field so clipped at its start after each letter (`_base.scss`: a field stands at the mirror's
// corner now, out of every pane). The rooms' search, written afresh at each letter, read as a second fault, its caret
// lost as the dialog moves it back (`putTypingBack` in `ui/coop.ts`): it was the same clipping.
// Each of Play together's fields a phone types in is tapped by a finger and typed letter by letter, a frame run
// between letters, and then a word made as a phone's keyboard makes one (`lab.compose`, letter by letter) and
// committed: what it holds must be what was typed, its caret at its end. Every field typed into in a mirror that's
// laid out must have room for its text, in no pane clipped to nothing. Its canary puts each field back in its pane's
// flow, squeezed, as before the fix, which must be caught.
import type { Lab, Pictured } from './lab';
import { phoneTypeMore, pressedAt, type MoreCanary } from './phoneTypeMore';
import { closeCoopDialog, drawnMiddle, onItsPage, openCoopTouch } from './uiCoop';

/** The fault a canary puts back: the squeezed fields, or one of `phoneTypeMore.ts`'s. */
export type PhoneTypeCanary = '' | 'width' | MoreCanary;

/** What `lab phonetype` found: its lines and its problems. */
export interface PhoneTypeFound {
  lines: string[];
  problems: string[];
  /** the room's badge pictured as the player sees it */
  moments: Pictured[];
}

/** the dialog's fields a phone types in before a room is joined or opened, each by its id and what it's called */
const FIELDS: [string, string][] = [
  ['coop-tag', 'the name tag'],
  ['coop-code', 'the room code'],
  ['coop-search', 'the rooms\' search'],
  ['coop-room-name', 'the room\'s name'],
];
/** what each field is typed: letters that read differently in any other order */
const TYPED = 'Wren';
/** the frames run between two letters, as a player's typing leaves the game frames between them */
const BETWEEN = 1;
/** a phone's screen to run it on (`--screen`) */
const PHONE = '384x832@3.75';
/** the screens the dialog lays out as a phone's (`SMALL` in src/ui/coop.ts) */
const PHONE_LAYOUT ='(max-width: 760px), (max-height: 520px)';
/** the inputs typed into (not ticked, slid or picked) */
const TYPED_KINDS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/** Whether `element` is a field a player types into. */
function isTypedIn(element: Element): element is HTMLInputElement | HTMLTextAreaElement {
  return element instanceof HTMLTextAreaElement
    || (element instanceof HTMLInputElement && TYPED_KINDS.has(element.type));
}

/** The width `field` has for its text (css px): its box's, its padding and border taken off. */
function roomFor(field: HTMLElement): number {
  const style = getComputedStyle(field);
  const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'] as const;
  const taken = sides.reduce((sum, side) => sum + parseFloat(style[side]), 0);
  return field.getBoundingClientRect().width - taken;
}

/** The height `field` has for its text (css px): its box's, its padding and border taken off. */
function heightFor(field: HTMLElement): number {
  const style = getComputedStyle(field);
  const sides = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'] as const;
  const taken = sides.reduce((sum, side) => sum + parseFloat(style[side]), 0);
  return field.getBoundingClientRect().height - taken;
}

/** the width canary's styles on each field: in its pane's flow again, squeezed with it, as before the fix */
const PLANTED: [string, string][] = [['position', 'static'], ['min-width', '0'], ['min-height', '0']];

/** The fault put back where `canary` asks: every field of the dialog in its pane's flow, squeezed with it. */
function plant(canary: PhoneTypeCanary): void {
  if (canary !== 'width') return;
  for (const [id] of FIELDS) {
    const style = document.getElementById(id)?.style;
    for (const [property, value] of PLANTED) style?.setProperty(property, value, 'important');
  }
}

/** The faults put back taken away again. */
function unplant(): void {
  for (const [id] of FIELDS) {
    const style = document.getElementById(id)?.style;
    for (const [property] of PLANTED) style?.removeProperty(property);
  }
}

/** `field` (found afresh: the dialog may have written it again) as it stands. */
const fieldNow = (id: string): HTMLInputElement | null => document.querySelector<HTMLInputElement>(`#coop #${id}`);

/** What `id` holds and where its caret is, said against `typed`; a problem where they differ. */
function heldAgainst(id: string, name: string, how: string, typed: string, found: PhoneTypeFound): void {
  const field = fieldNow(id);
  const value = field?.value ?? 'none';
  const caret = field?.selectionStart ?? -1;
  found.lines.push(`  ${name}, ${how}: "${value}", its caret at ${caret}`);
  // (the room's code is the game's in capitals: read without case)
  const same = value.toLowerCase() === typed.toLowerCase();
  if (!same) found.problems.push(`${name}: typed "${typed}" ${how}, holds "${value}"`);
  if (same && caret !== typed.length) found.problems.push(`${name}: its caret at ${caret} after "${typed}" ${how}`);
}

/** `id` emptied and tapped by a finger, focused for the phone's keyboard; false where it isn't. */
async function tappedEmpty(lab: Lab, id: string, name: string, found: PhoneTypeFound): Promise<boolean> {
  const field = (await onItsPage(`#${id}`, lab)) as HTMLInputElement | null;
  if (!field) {
    found.problems.push(`${name}: not in the dialog`);
    return false;
  }
  field.value = '';
  field.dispatchEvent(new Event('input', { bubbles: true }));
  const middle = await drawnMiddle(lab, fieldNow(id)!);
  await lab.tap(middle);
  await lab.step(BETWEEN);
  const focused = document.activeElement === fieldNow(id);
  if (!focused) found.problems.push(`${name}: a tap on it left it unfocused (it pressed ${pressedAt(middle)})`);
  return focused;
}

/** `id` typed letter by letter, each committed as it's typed, a frame between them. */
async function byLetters(lab: Lab, id: string, name: string, found: PhoneTypeFound): Promise<void> {
  if (!(await tappedEmpty(lab, id, name, found))) return;
  for (const letter of TYPED) {
    await lab.type(letter);
    await lab.step(BETWEEN);
  }
  heldAgainst(id, name, 'a letter at a time', TYPED, found);
}

/** `id` typed as a phone's keyboard makes a word: composed letter by letter, a frame between, then committed. */
async function byWord(lab: Lab, id: string, name: string, found: PhoneTypeFound): Promise<void> {
  if (!(await tappedEmpty(lab, id, name, found))) return;
  for (let end = 1; end <= TYPED.length; end++) {
    await lab.compose(TYPED.slice(0, end));
    await lab.step(BETWEEN);
  }
  await lab.type(TYPED);
  await lab.step(BETWEEN);
  heldAgainst(id, name, 'as a word composed', TYPED, found);
}

/** What happened round a field as it was typed: the dialog's body written afresh, a phone's words begun and ended. */
interface Watched {
  /** it said in a line, the watch let go */
  said(): string;
}

/** The dialog's rewrites and the page's compositions counted from now till `said`. */
function watchTyping(): Watched {
  const counts = { rewrites: 0, begun: 0, ended: 0 };
  const body = document.querySelector('#coop .coop-body');
  const rewrites = new MutationObserver(() => counts.rewrites++);
  if (body) rewrites.observe(body, { childList: true });
  const begin = (): void => void counts.begun++;
  const end = (): void => void counts.ended++;
  document.addEventListener('compositionstart', begin, true);
  document.addEventListener('compositionend', end, true);
  return {
    said() {
      rewrites.disconnect();
      document.removeEventListener('compositionstart', begin, true);
      document.removeEventListener('compositionend', end, true);
      return `the dialog written afresh ${counts.rewrites} times, words begun ${counts.begun}, ended ${counts.ended}`;
    },
  };
}

/** The pane between `field` and its mirror that clips what's in it and is squeezed to no width or height, said by
 *  its tag and classes; none where no such pane holds it (a fixed field's box is the mirror's: none between). */
function squeezedClipper(field: HTMLElement): string | null {
  if (getComputedStyle(field).position === 'fixed') return null;
  for (let pane = field.parentElement; pane && !pane.classList.contains('kit-mirror'); pane = pane.parentElement) {
    const style = getComputedStyle(pane);
    const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
    const box = pane.getBoundingClientRect();
    if (clips && (box.width < 1 || box.height < 1)) return `${pane.tagName.toLowerCase()}.${pane.className}`;
  }
  return null;
}

/** Every field typed into in a mirror and laid out with room for its text; a problem for each with none. */
function roomFound(found: PhoneTypeFound): void {
  const mirrored = [...document.querySelectorAll('.kit-mirror input, .kit-mirror textarea')];
  const laidOut = mirrored.filter((field) => isTypedIn(field) && field.getClientRects().length > 0);
  for (const field of laidOut as HTMLElement[]) {
    const room = roomFor(field);
    const name = field.id || field.getAttribute('aria-label') || field.tagName.toLowerCase();
    const tall = heightFor(field);
    found.lines.push(`  ${name}: ${room.toFixed(1)} by ${tall.toFixed(1)} px for its text in the mirror`);
    if (room < 1 || tall < 1) {
      found.problems.push(`width: ${name} has ${room.toFixed(1)} by ${tall.toFixed(1)} px for its text in the mirror`);
    }
    const clipper = squeezedClipper(field);
    if (clipper) found.problems.push(`width: ${name} lies in ${clipper}, clipped to no room`);
  }
}

/** Play together's fields typed on a phone, each read; `canary` puts a fault back, which must be found. */
export async function phoneType(lab: Lab, canary: PhoneTypeCanary): Promise<PhoneTypeFound> {
  const found: PhoneTypeFound = { lines: [], problems: [], moments: [] };
  // (the dialog's phone layout, its panes a column each, is the one that squeezed the fields: on a desktop's the
  // fields have their room, and the width canary would pass unseen)
  const screen = `${innerWidth}x${innerHeight}`;
  if (matchMedia(PHONE_LAYOUT).matches) await fieldsTyped(lab, canary, found);
  else if (canary === 'width') found.problems.push(`not a phone's screen (${screen}): run it with --screen ${PHONE}`);
  else found.lines.push(`not a phone's screen (${screen}): its fields' typing is read on a phone's alone`);
  await phoneTypeMore(lab, canary === 'width' ? '' : canary, found);
  return found;
}

/** Each of the dialog's fields tapped and typed as a phone types, read; the width canary's fault put back first. */
async function fieldsTyped(lab: Lab, canary: PhoneTypeCanary, found: PhoneTypeFound): Promise<void> {
  await openCoopTouch(lab);
  try {
    plant(canary);
    for (const [id, name] of FIELDS) {
      found.lines.push(`${name}:`);
      const watched = watchTyping();
      await byLetters(lab, id, name, found);
      await byWord(lab, id, name, found);
      found.lines.push(`  ${watched.said()}`);
      await onItsPage(`#${id}`, lab);
      roomFound(found);
    }
  } finally {
    unplant();
    closeCoopDialog();
  }
}

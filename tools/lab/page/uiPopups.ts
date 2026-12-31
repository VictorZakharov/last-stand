// `lab ui`'s states of the small cards that pop up over the game (src/ui/popupLook.ts), each shown in turn with its
// longest usual words and pictured alone: the performance report's ask and its thanks, the profiler's, a duel's, a
// trade's and a friendship's ask, the new version's, the cloud save's trouble, a beta feature's word and the
// way back from full screen.
// Each must lie inside the window with its badge and its buttons inside it, no button over another
// or over the words, each a finger's height on touch. The friend's invite and "Insight learnt" have states of their
// own (`invite`, `studyLearnt`), and the trade's last word shows after a real trade alone (`lab coop`). Its
// canary is a card pushed past the window's foot.
import { boxOf, type Lab, type Pictured } from './lab';
import { plantLayout } from './kitPlant';
import type { Found } from './uiKit';

/** One card: its element's id, what's written in it, and the classes it shows with (none: `hidden` taken off). */
interface Card {
  id: string;
  name: string;
  words?: Record<string, string>;
  shows?: string;
}

const CARDS: Card[] = [
  { id: 'perf-ask', name: 'report-ask', words: { '.pa-size': '148 KB' }, shows: 'asking' },
  {
    id: 'perf-ask',
    name: 'report-sent',
    shows: 'sent',
    words: { '.pa-note': 'Performance report sent, thank you. Its code: <b class="gold">7ARX-Y6SC</b>' },
  },
  {
    id: 'profiling',
    name: 'profiling',
    words: { '.prof-part': "what's blended: smoke, glows, effects", '.prof-left': '12 s left' },
  },
  {
    id: 'duel-ask',
    name: 'duel',
    words: { '#duel-ask-text': 'LongPartnerTag16 asks for your place on the red side.' },
  },
  { id: 'trade-ask', name: 'trade', words: { '#trade-ask-text': '<b>LongPartnerTag16</b> invites you to trade' } },
  { id: 'befriend-ask', name: 'friend', words: { '#befriend-ask-text': '<b>LongPartnerTag16</b> asks to be friends' } },
  { id: 'update-toast', name: 'new-version' },
  { id: 'cloud-toast', name: 'cloud-save',
    words: { '.ct-text': 'Offline: slot 1 plays as a local save until the cloud answers again.' } },
  { id: 'beta-notice', name: 'beta', words: { '.bn-title': 'You\'re trying the castle', '.bn-yes': 'Got it',
    '.bn-what': 'Highwarden, the Marshal\'s castle, is a beta feature: it\'s still being built, so expect rough edges.',
    '.bn-where': 'You can switch it off in '
      + '<span class="bn-way">Menu (Esc) > Settings > Beta features > Castle.</span>' } },
  { id: 'full-prompt', name: 'full-screen' },
];
/** frames for the kit to make a card's panels, its texts and its pictures */
const DRAWN_FRAMES = 12;
/** a finger's least height for a button (css px) */
const FINGER_PX = 32;
/** how far past its box a thing may be read (css px) */
const SLACK = 1;
/** where a finger taps to put the page in touch mode, as shares of the window */
const TAP_AT = { x: 0.62, y: 0.15 };
/** the problem the canary must raise */
export const POPUP_CANARY = { name: 'leaves the window', what: 'a card pushed past the window\'s foot' };

/** The page in touch mode, put there by a tap. */
export async function openPopupsTouch(lab: Lab): Promise<void> {
  if (document.body.classList.contains('touch')) return;
  await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
  await lab.step(2);
}

/** Every card put away. */
export function closePopups(): void {
  for (const { id, shows } of CARDS) {
    const card = document.getElementById(id);
    if (!card) continue;
    if (shows) card.classList.remove(shows);
    card.classList.add('hidden');
  }
}

/** `card` shown alone, as the engine draws it. */
async function show(lab: Lab, card: Card): Promise<HTMLElement> {
  closePopups();
  const element = document.getElementById(card.id);
  if (!element) throw new Error(`lab: ui: popups: no #${card.id} on this page`);
  for (const [at, words] of Object.entries(card.words ?? {})) {
    element.querySelector(at)!.innerHTML = words;
  }
  if (card.shows) element.classList.add(card.shows);
  element.classList.remove('hidden');
  await lab.step(DRAWN_FRAMES);
  return element;
}

const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - SLACK
  && inner.top >= outer.top - SLACK && inner.right <= outer.right + SLACK && inner.bottom <= outer.bottom + SLACK;

const overlap = (a: DOMRect, b: DOMRect): boolean => a.left < b.right - SLACK && b.left < a.right - SLACK
  && a.top < b.bottom - SLACK && b.top < a.bottom - SLACK;

/** What's wrong with a card as it's drawn, and a line of its size. */
function read(state: string, card: Card, element: HTMLElement): Found {
  const box = boxOf(element);
  const problems: string[] = [];
  if (box.width < 1) return { lines: [], problems: [`${state}: ${card.name} isn't drawn`] };
  if (!within(box, new DOMRect(0, 0, innerWidth, innerHeight)))
    problems.push(`${state}: ${card.name} leaves the window`);
  const buttons = [...element.querySelectorAll<HTMLElement>('.btn')]
    .map((button) => ({ name: button.textContent?.trim() || button.className, box: boxOf(button) }))
    .filter((button) => button.box.width > 0);
  const badge = element.querySelector<HTMLElement>('.pop-badge');
  const parts = badge && boxOf(badge).width > 0 ? [...buttons, { name: 'the badge', box: boxOf(badge) }] : buttons;
  parts.forEach((part, at) => {
    if (!within(part.box, box)) problems.push(`${state}: ${card.name}: ${part.name} leaves the card`);
    for (const other of parts.slice(at + 1)) {
      if (overlap(part.box, other.box)) problems.push(`${state}: ${card.name}: ${part.name} lies over ${other.name}`);
    }
  });
  const lowest = Math.min(...buttons.map((button) => button.box.height));
  if (document.body.classList.contains('touch') && lowest < FINGER_PX) {
    problems.push(`${state}: ${card.name}: a button is ${lowest.toFixed(0)} css px tall (${FINGER_PX} at least)`);
  }
  const at = `${box.width.toFixed(0)}x${box.height.toFixed(0)} css px at ${box.left.toFixed(0)},${box.top.toFixed(0)}`;
  const tall = buttons.length ? `, its lowest button ${lowest.toFixed(0)}` : '';
  return { lines: [`  ${card.name}: ${at}${tall}${parts.length > buttons.length ? ', a badge' : ''}`], problems };
}

/** Every card in turn, and with `canary` the last pushed past the window's foot. */
export async function popupsShown(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  for (const card of CARDS) {
    const { lines, problems } = read(state, card, await show(lab, card));
    found.lines.push(...lines);
    found.problems.push(...problems);
  }
  if (canary) {
    const card = CARDS[CARDS.length - 1];
    const element = await show(lab, card);
    const unplant = await plantLayout(lab, element, { down: innerHeight });
    found.problems.push(...read(state, card, element).problems);
    await unplant();
  }
  closePopups();
  return found;
}

/** Each card pictured, the band of the screen round it. */
export async function popupPictures(lab: Lab): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  for (const card of CARDS) {
    const box = boxOf(await show(lab, card));
    const round = 14;
    const x = Math.max(0, box.left - round), y = Math.max(0, box.top - round);
    pictures.push(await lab.screen(card.name, [], { x, y, width: Math.min(innerWidth - x, box.width + 2 * round),
      height: Math.min(innerHeight - y, box.height + 2 * round) }));
  }
  closePopups();
  return pictures;
}

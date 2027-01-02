// What the talk's screen holds (`talk.html`), written from what a talk offers now: his lines, the plain fact under them
// (a quest's goal, what a gift does) with its tally; what he offers, each a banner pinned to the room, with the one
// button that takes the chosen one; and what can be asked. `talk.ts` decides all of it and hears the clicks;
// `talkSheet.ts` draws it. Nothing of the game is read here, so it can be stood on a page of its own (tools/talk).
import { said, type Tally, type TalkContext, type TalkNode, type TalkReply } from '../../../data/talk';

/** A reply as the screen shows it: the talk's own, what it says now where that isn't its text (a story's next part), and
 *  whether what it asks has been answered before. */
export interface ReplyShown {
  reply: TalkReply;
  prompt?: string;
  heard?: boolean;
}

const LEAVE: TalkReply = { text: 'Leave', to: null, chat: true, leave: true };

/** What can be picked at `node` now, in the order it's numbered in: what he offers comes before what can be asked
 *  (numbered in node order a card read 1, 5, 6 over 2, 3, 4, and the keys' focus lit the wrong one), and a way out
 *  always ends it (the × and Esc were the only ones). */
export function repliesAt(node: TalkNode, context: TalkContext): TalkReply[] {
  const now = node.replies.filter((r) => !r.when || r.when(context));
  return [...now.filter((r) => !r.chat), ...now.filter((r) => r.chat), LEAVE];
}

const part = <T extends HTMLElement = HTMLElement>(screen: Element, at: string): T => screen.querySelector<T>(at)!;

function made(tag: string, name: string, words = ''): HTMLElement {
  const element = document.createElement(tag);
  element.className = name;
  element.textContent = words;
  return element;
}

/** Who's talked to, and what heads the things to ask him. */
export function writeSpeaker(screen: Element, name: string, title: string, ask: string): void {
  part(screen, '.tk-name').textContent = name;
  part(screen, '.tk-title').textContent = title;
  part(screen, '.tk-label').textContent = ask;
}

/** past this many letters he's drawn smaller, so the longest answer keeps to three lines */
const LONG = 165;

/** What he says, a paragraph each, then the fact and its tally where there are any. */
export function writeLines(screen: Element, lines: string[], fact: string | null, tally: Tally | null): HTMLElement {
  const says = part(screen, '.tk-says');
  const written = lines.map((line) => made('p', '', line));
  says.classList.toggle('long', lines.join(' ').length > LONG);
  if (fact) written.push(made('p', 'fact', fact));
  if (tally) {
    const pips = made('div', 'tk-tally');
    pips.dataset.have = String(tally.have);
    pips.dataset.need = String(tally.need);
    pips.setAttribute('aria-hidden', 'true');
    written.push(pips);
  }
  says.replaceChildren(...written);
  return says;
}

/** What's offered and what can be asked, as buttons in their order. A thing offered alone is the order button itself;
 *  several are banners, `offerOf` saying what each stands for in the room, and the order button takes the lit one. */
export function writeReplies(screen: Element, shown: ReplyShown[], context: TalkContext): void {
  const offers = shown.filter(({ reply }) => !reply.chat).length;
  const pinned: HTMLElement[] = [], asked: HTMLElement[] = [], taken: HTMLElement[] = [];
  shown.forEach((each, i) => {
    const button = made('button', 'tk-reply') as HTMLButtonElement;
    const { reply } = each;
    button.dataset.reply = String(i);
    button.classList.toggle('heard', !!each.heard);
    for (const kind of ['chat', 'leave', 'main', 'quest'] as const) button.classList.toggle(kind, !!reply[kind]);
    const words = made('span', 'tx', reply.note ? '' : each.prompt ?? said(reply.text, context));
    if (reply.note) words.append(made('span', 'nm', said(reply.text, context)), made('span', 'note', said(reply.note, context)));
    button.append(words, made('span', 'k', String((i + 1) % 10)));
    if (reply.chat) asked.push(button);
    else if (offers === 1) taken.push(button);
    else {
      button.dataset.offer = offerOf(reply);
      button.dataset.order = said(reply.order ?? reply.text, context);
      pinned.push(button);
    }
  });
  if (offers > 1) taken.push(made('button', 'tk-order'));
  for (const [at, buttons] of [['.tk-replies', pinned], ['.tk-chat', asked], ['.tk-take', taken]] as const) {
    part(screen, at).replaceChildren(...buttons);
    part(screen, at).classList.toggle('none', !buttons.length);
  }
}

/** What an offer is known by to the room (`TalkShot.pins`): what it does, or the node it leads to. */
const offerOf = (reply: TalkReply): string => (reply.to ?? reply.act)!;

/** The keys' focus on reply `i`, shown as a hover is. A banner it comes to is chosen, and stays so while the focus is
 *  among the questions; the order button says what it takes. */
export function lightReply(screen: Element, i: number): void {
  const pins = [...screen.querySelectorAll<HTMLElement>('.tk-replies .tk-reply')];
  screen.querySelectorAll('.tk-reply').forEach((b) => b.classList.toggle('focus', Number((b as HTMLElement).dataset.reply) === i));
  if (!pins.length) return;
  const chosen = pins[i] ?? pins.find((pin) => pin.classList.contains('chosen')) ?? pins[0];
  for (const pin of pins) pin.classList.toggle('chosen', pin === chosen);
  const order = part(screen, '.tk-order');
  order.dataset.takes = chosen.dataset.reply;
  order.textContent = chosen.dataset.order!;
}

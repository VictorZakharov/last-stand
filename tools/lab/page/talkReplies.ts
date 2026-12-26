// The replies of the talk that's up (`#talk`), as a player answers with them: each found by its words and picked by
// its own number's key. A reply's place among the buttons isn't its number: what he offers alone is the order button,
// written after the questions in the page (`writeReplies`, ui/screens/talk/talkCard.ts), and is numbered before them.

/** The replies offered now, in the page's order. */
export const replyButtons = (): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>('#talk .tk-reply')];

/** What `reply` says. */
export const replyText = (reply: Element): string => reply.querySelector('.tx')?.textContent ?? '';

/** The key that picks `reply`: the number it carries. */
export const replyKey = (reply: Element): string => reply.querySelector('.k')?.textContent ?? '';

/** The first reply offered whose words include `words`, or none. */
export const replyWith = (words: string): HTMLButtonElement | null =>
  replyButtons().find((reply) => replyText(reply).includes(words)) ?? null;

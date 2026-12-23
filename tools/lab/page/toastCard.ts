// The lobby's trouble card (`#cloud-toast`, src/ui/cloudToast.ts) as the engine draws it, for the measures that bring
// it up (`cloud`, `saverefused`): its words and both its buttons must stand inside its panel, and its panel inside
// the window. Read by the panel alone, a card whose buttons stood past its edge passed.
import { boxOf, type Lab } from './lab';
import { plantLayout } from './kitPlant';

/** how far a box may reach past the one round it by rounding (css px) */
const SLACK = 0.5;

/** How far `box` reaches past `round` (css px, 0: inside it). */
const pastBox = (box: DOMRect, round: DOMRect): number =>
  Math.max(0, round.left - box.left, round.top - box.top, box.right - round.right, box.bottom - round.bottom);

/** What's wrong with the card as drawn, in words ('' when it's whole). */
export function cardFault(card: HTMLElement): string {
  const box = boxOf(card);
  if (box.width < 1 || box.height < 1) return 'not drawn';
  const offWindow = pastBox(box, new DOMRect(0, 0, innerWidth, innerHeight));
  if (offWindow > SLACK) return `${Math.round(offWindow)} px past the window`;
  const astray = [...card.children].map((part) => ({ part, past: pastBox(boxOf(part), box) }))
    .filter(({ past }) => past > SLACK);
  return astray.map(({ part, past }) => `"${part.textContent}" ${Math.round(past)} px outside its panel`).join('; ');
}

/** The reading's canary: the card's words held as wide as the whole card, which pushes its buttons past its edge as the
 *  fault did, must read as a fault; then as they were. What's wrong with the reading, in words ('' when it caught
 *  it). */
export async function cardFaultMissed(lab: Lab, card: HTMLElement): Promise<string> {
  const words = card.querySelector<HTMLElement>('.ct-text');
  if (!words) return 'the card has no words to hold wide';
  const undo = await plantLayout(lab, words, { width: boxOf(card).width });
  const caught = cardFault(card);
  await undo();
  return caught ? '' : 'canary missed: the card\'s buttons pushed past its edge read as whole';
}

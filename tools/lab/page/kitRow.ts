// `lab kit`'s row: words and a button side by side on a card held to a width, drawn from the page's markup by a sheet
// (src/ui/kit/sheet.ts), as the lobby's cards are. Shown for the first time and with other words said on it later, its
// words must wrap in what the button leaves and both stand inside the card. A line of words had no least width as it
// was first shown, nor another as its words changed (`fitSaid` in src/ui/kit/sheetFlow.ts): the row then held them to
// one line, and the card's buttons stood outside its panel until it was shown again. The canary leaves it so.
import type { Lab } from './lab';
import * as sheetFlow from '../../../src/ui/kit/sheetFlow';
import { SheetTree, type Sheet } from '../../../src/ui/kit/sheet';
import { drawnFor } from '../../../src/ui/kit/press';
import type { Panel } from '../../../src/ui/kit/panel';

/** what's said on it: first, and in its place later */
const SAID = [
  { words: 'This browser is not saving your progress. Keep this page open and try again.', button: 'Try again' },
  { words: 'Signed out: the session ended. Sign in again and every change goes up.', button: 'Open the save slots' },
];
const INK = '#ff00ff';
const SHEET: Sheet = [
  { at: '#lab-kit-row', flex: true, box: { direction: 'row', alignItems: 'center', gap: 10, padding: 8, border: 1 },
    look: { fill: '#000', border: INK }, text: { size: 16, line: 1.35, color: INK } },
  { at: '#lab-kit-row .words', box: { shrink: 1 } },
  { at: '#lab-kit-row .button', box: { shrink: 0, padding: [4, 8], border: 1 }, look: { border: INK },
    text: { whole: true } },
];
/** the frames it's given to be made, laid out and drawn */
const SETTLE = 6;
/** how far a box may reach past the card's by rounding (css px) */
const SLACK = 0.5;

/** The page's markup it's drawn from. */
function markup(): HTMLElement {
  const card = document.createElement('div');
  card.id = 'lab-kit-row';
  card.className = 'kit-mirror';
  card.innerHTML = '<span class="words"></span><span class="button"></span>';
  return card;
}

/** The card's row inside `room` (as wide as the card may be), its boxes read; what's wrong goes in `problems`. */
export async function row(lab: Lab, room: Panel, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  const card = markup();
  const words = card.querySelector<HTMLElement>('.words')!;
  const button = card.querySelector<HTMLElement>('.button')!;
  document.body.append(card);
  // (a commit without it is judged as it stands)
  const fit = 'WORDS_FIT' in sheetFlow ? sheetFlow.WORDS_FIT : { said: true };
  fit.said = !canary;
  let tree: SheetTree | null = null;
  try {
    for (const said of SAID) {
      words.textContent = said.words;
      button.textContent = said.button;
      tree ??= new SheetTree(card, SHEET, 'ui', room);
      await lab.step(SETTLE);
      const [box, line, end] = [card, words, button].map((element) => drawnFor(element)?.rect());
      if (!box || !line || !end) throw new Error('lab: kit: the row isn\'t drawn');
      const past = Math.max(line.x + line.w, end.x + end.w) - (box.x + box.w);
      const under = line.x + line.w - end.x;
      const size = `${Math.round(line.w)}x${Math.round(line.h)}`;
      lines.push(`row: "${said.button}" beside words ${size} on a card ${Math.round(box.w)} wide, `
        + `${past > SLACK ? `${Math.round(past)} px past its edge` : 'both inside it'}`);
      if (past > SLACK) problems.push(`row: "${said.button}" stands ${Math.round(past)} px past its card's edge`);
      if (under > SLACK) problems.push(`row: "${said.button}" lies ${Math.round(under)} px over the words beside it`);
    }
  } finally {
    fit.said = true;
    tree?.remove();
    card.remove();
  }
}

// `lab ui`'s `pauseAbandon`: the two things a held button says, its label at rest and its hint once let go early, are
// one button's words. From play: "there are two labels, one by default and one on hold, they have different fonts,
// looks lame": the hint was drawn at three quarters of the label's size where the menu is roomy (12.75 against 17).
// Each is read as drawn, and held to the other: its face, weight, size, letters' spacing and colour, the line it
// stands on, and its room inside a button that keeps its size. Its canary plants the hint's small words as they were.
import { boxOf, type Lab } from './lab';
import { resetHold } from '../../../src/ui/holdButton';
import { plantInPause } from '../../../src/ui/pauseSheet';
import { drawnFor } from '../../../src/ui/kit/press';
import { LEAVE_LABEL } from '../../../src/ui/menus';
import { measure, type TextStyle } from '../../../src/ui/overlay/paint';
import { uiScales } from '../../../src/ui/scale';
import type { Panel } from '../../../src/ui/kit/panel';
import type { Found, Planted } from './uiKit';

/** the problem the hint's canary must raise */
export const WORDS_CANARY: Planted = { name: 'in another font', what: 'the hint in smaller words than the label' };

/** frames for the button to be drawn saying something else */
const SAID_WITHIN = 6;
/** the least room (px of the menu's scale) between its words and the button's side */
const LEAST_ROOM = 6;
/** how far (css px) the line and the button's sides may differ between the two: a rounding's */
const ROUNDING_PX = 0.75;
/** the hint's size as it was */
const OLD_SIZE = 12.75;

/** What a button says as it's drawn: its words, their style, where they stand and the button round them (css px). */
interface Words {
  said: string;
  style: TextStyle;
  middle: number;
  wide: number;
  button: DOMRect;
}

/** The first panel in `panel` with words, itself included (the button's own holds its rim, a picture). */
function saying(panel: Panel): Panel | null {
  if (panel.words.length) return panel;
  for (const inside of panel.inside) {
    const found = saying(inside);
    if (found) return found;
  }
  return null;
}

/** The words `button` is drawn with now. */
function wordsOf(button: HTMLElement): Words {
  const drawn = drawnFor(button);
  const line = drawn && saying(drawn);
  const at = line?.rect();
  if (!line || !at) throw new Error('lab: ui: pauseAbandon: the button is drawn with no words');
  const said = line.words.map((run) => run.text).join('');
  const { style } = line.words[0];
  const wide = measure(said, style).w * uiScales.ui;
  return { said, style, middle: at.y + at.h / 2, wide, button: boxOf(button) };
}

/** A style in words, as the report says it and as two are told apart. */
const fontOf = ({ face, weight, size, spacing, color }: TextStyle): string =>
  `${face} ${weight ?? 400} ${size}px, ${spacing ?? 0}px apart, ${color}`;

/** What's wrong with `hint` beside `label`. */
function problemsBetween(label: Words, hint: Words): string[] {
  const problems: string[] = [];
  if (label.said === hint.said) problems.push(`let go early it still says "${label.said}"`);
  if (fontOf(label.style) !== fontOf(hint.style)) {
    problems.push(`"${hint.said}" is ${WORDS_CANARY.name} than "${label.said}": ${fontOf(hint.style)}, `
      + `not ${fontOf(label.style)}`);
  }
  if (Math.abs(label.middle - hint.middle) > ROUNDING_PX) {
    const off = (hint.middle - label.middle).toFixed(1);
    problems.push(`"${hint.said}" stands ${off} px off the line of "${label.said}"`);
  }
  if (Math.abs(label.button.width - hint.button.width) > ROUNDING_PX) {
    const wider = (hint.button.width - label.button.width).toFixed(1);
    problems.push(`the button is ${wider} px wider saying "${hint.said}"`);
  }
  for (const { said, wide, button } of [label, hint]) {
    const room = (button.width - wide) / 2;
    if (room < LEAST_ROOM * uiScales.ui) problems.push(`"${said}" has ${room.toFixed(1)} px beside it in the button`);
  }
  return problems;
}

/** `button`'s label, saying `words`, and its hint read one after the other (the menu open, nothing held). */
async function pairAlike(lab: Lab, button: HTMLElement, words: string): Promise<Found> {
  resetHold(button);
  button.textContent = words;
  await lab.step(SAID_WITHIN);
  const label = wordsOf(button);
  button.classList.add('hinting');
  await lab.step(SAID_WITHIN);
  const hint = wordsOf(button);
  button.classList.remove('hinting');
  const said = [label, hint]
    .map(({ said: drawn, style, wide }) => `"${drawn}" ${style.size}px, ${wide.toFixed(0)} wide`);
  return {
    lines: [`  its words: ${said.join('; ')}, in a button ${label.button.width.toFixed(0)} wide`],
    problems: problemsBetween(label, hint).map((problem) => `pauseAbandon: ${problem}`),
  };
}

/** The button's label alone and in co-op, each beside its hint; the run's own label put back after. */
export async function holdWordsAlike(lab: Lab, button: HTMLElement): Promise<Found> {
  const own = button.textContent ?? '';
  const found: Found = { lines: [], problems: [] };
  if (own !== LEAVE_LABEL.alone) found.problems.push(`pauseAbandon: alone, the button says "${own}"`);
  for (const words of Object.values(LEAVE_LABEL)) {
    const { lines, problems } = await pairAlike(lab, button, words);
    found.lines.push(...lines);
    found.problems.push(...problems);
  }
  button.textContent = own;
  await lab.step(SAID_WITHIN);
  return found;
}

/** The same with the hint's words planted as small as they were, which the canary looks for. */
export async function holdWordsPlanted(lab: Lab, button: HTMLElement): Promise<Found> {
  const unplant = plantInPause([{ at: '.hold-btn.hinting', text: { size: OLD_SIZE } }]);
  if (!unplant) throw new Error('lab: ui: pauseAbandon: the pause menu is not drawn, so nothing can be planted in it');
  try {
    return await holdWordsAlike(lab, button);
  } finally {
    unplant();
  }
}

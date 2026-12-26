// `npm run lab -- kit`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab kit`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the UI kit\'s own pieces read off the engine\'s frame: text that wraps within its panel\'s width, a '
    + 'panel the wheel scrolls within what\'s inside it and clips to its box, a text field a click focuses and '
    + 'typing fills, its caret at its end, a border dashed along half its edge, a box ruled on one side with none '
    + 'of its rule\'s colour up its others, words beside a button both inside their card from the first time '
    + 'they show, a line one line tall from the first frame other words are said on it '
    + '(`--canary wrap|scroll|field|dash|row|rule|said|ahead` breaks one, which must be caught)',
  help: 'the UI kit\'s text wrap, scrolling, text field, dashed border, one-sided rule, row of words beside a '
    + 'button and line said anew, a closed menu built ahead, read off the engine\'s frame',
  options: {
    canary: {
      kind: 'choice', choices: ['wrap', 'scroll', 'field', 'dash', 'row', 'rule', 'said', 'ahead'],
      usage: 'wrap|scroll|field|dash|row|rule|said',
      help: 'break that piece: its text unwrapped, its clip taken off, the field not following its input, the '
        + 'border solid, the row\'s words given no least width, the ruled box given a hairline up its other sides, '
        + 'new words laid out at the last ones\' width',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('kitHere', { canary: options.canary ?? '' });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('kit'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

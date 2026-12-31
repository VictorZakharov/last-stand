// `npm run lab -- quest`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab quest`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'Hollis’s lost-parchment hunt (issue #929): the quest offered only past wave 10, its option marked, its ' +
    'briefing naming title, objective and reward, the side-panel count ticking to 10 of 10 as each page is ' +
    'taken by E, ' +
    'each page resting on what it lies on, ' +
    'progress kept across a reload, a different word once done, the circlet on the records’ shelf and +2% pace; ' +
    "the card inside a house and never in a run or the training grounds, nothing complete before the hand-in, " +
    "Hollis holding the circlet out on his palms and the artifact's " +
    'card, the circlet on its cushion; `--canary` unmarks the quest option, hides the tracker and the card indoors, ' +
    'forces the card on in a run and in the training grounds, ' +
    'lifts a page 3 cm, says complete early and turns the circlet round and off his palms, each of which must ' +
    'be found; ' +
    'the quest panel laid out inside the screen, folded by its arrow (a click) and opened (a tap), its fold kept; ' +
    '`--card` checks the panel alone at a screen, in seconds',
  help:
    'Hollis’s lost-parchment hunt: wave-10 gate, marked quest option, briefing, side-panel count to 10 of 10, ' +
    'saved progress, circlet reward and +2% pace, each parchment resting on its surface and pictured where it lies',
  options: {
    canary: {
      kind: 'switch',
      help: 'unmark the quest option, hide the tracker and the card indoors, say a title past the card\'s edge, '
        + 'have its arrow do nothing, force the card on in a run and in the '
        + 'training grounds, lift a page 3 cm, say complete before '
        + 'the hand-in and turn the circlet round and off Hollis\'s palms, each of which must be found',
    },
    card: {
      kind: 'switch',
      help: 'the quest panel alone, at this screen: taken up, laid out, folded and opened again, and out of doors '
        + 'after a page; the rest of the hunt left (every size of screen in turn: --screen)',
    },
    files: {
      kind: 'switch',
      help: 'each picture a PNG of its own at the screen\'s full size, in place of the sheets (close-ups of the '
        + 'quest panel for a PR: a sheet scales each frame down to half a 1080p screen)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('quest', { canary: Boolean(options.canary), card: Boolean(options.card) });
  },
  finish(results, options, session) {
    if (options.files) return textWithPictureFiles(results, session.outFor('quest'));
    return textWithMoments(results, session.outFor('quest'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

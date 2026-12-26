// `npm run lab -- ladder`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { fixtureFrom, picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** the heights a hero is pictured at by default (the canvas's pixels): a crowd's, close to far */
const HEIGHTS = [400, 200, 100, 50];

/** `--heights 400,200`: the heights asked, each a whole number of pixels. */
function heightsOf(text) {
  if (text === undefined) return HEIGHTS;
  const heights = String(text).split(',').map(Number);
  if (heights.some((tall) => !Number.isInteger(tall) || tall < 8 || tall > 1000)) {
    throw labError(`ladder --heights: whole numbers of pixels from 8 to 1000, not ${text}`);
  }
  return heights;
}

/** `lab ladder`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero on the ladder of detail at a crowd\'s sizes on the screen: whole, as he\'s played, on the rung '
    + 'picked and on every rung, each held to the whole by its pixels apart (`--heights`)',
  help: 'the hero framed from the front by the game\'s camera at each height (400, 200, 100 and 50 px tall by '
    + 'default), drawn as the game draws him, whole and on every rung of src/entities/models/heroLadder.ts; he as '
    + 'played and the rung the ladder picks must differ from whole in no more of his pixels than his '
    + 'height\'s limit (3, 6, 10 and 13%); its canaries: him with two parts not drawn must read past the limit at '
    + 'every height, and the coarsest rung at the largest past 3%; '
    + 'the sheet is a row a height: tools/lab/out/ladder/',
  options: {
    heights: { kind: 'text', usage: 'px,px', help: 'the heights he is pictured at, in the canvas\'s pixels' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  check(options) {
    heightsOf(options.heights);
  },
  each(side, options) {
    const command = { fixture: fixtureFrom(options), heights: heightsOf(options.heights) };
    return side.command('ladderLook', command);
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('ladder'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

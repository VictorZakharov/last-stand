// `npm run lab -- versusviews`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab versusviews`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every foe a Versus mob player can possess, possessed through the game\'s own path (the page its own mob '
    + 'team) and pictured from above, over its shoulder and through its eyes, its moves on the bar: each checked '
    + 'played, its colour back (the drawn frame\'s chroma against the free camera\'s grey) and its bar its moves '
    + '(`--only stag` the foes so named)',
  help: 'every foe possessed and pictured in each view, its colour and bar checked',
  options: {
    only: { kind: 'text', usage: 'name', help: 'the foes whose name or id holds this alone' },
    canary: { kind: 'switch', help: 'each possessed frame drawn grey, which every view must catch' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('versusViewsHere', { only: options.only ?? '', canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('versusviews'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

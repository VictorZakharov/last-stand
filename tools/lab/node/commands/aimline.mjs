// `npm run lab -- aimline`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab aimline`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a drawn shot\'s aim line as it is drawn (in each view, the frame with the line and without it: lit all '
    + 'along the path asked for, as wide as it should be, and nowhere else)',
  help: 'a drawn shot\'s aim line, as the player sees it: a bow held drawn over open floor in each view, the frame '
    + 'drawn with the line and without it, and the pixels it lit read along the path it was asked for; a path unlit '
    + 'in places, light away from it and a line too wide or too thin are problems; each view pictured: '
    + 'tools/lab/out/aimline (--class ranger)',
  audit: ['--class', 'ranger'],
  options: {
    views: {
      kind: 'list',
      usage: 'a,b',
      choices: ['top', 'third', 'first'],
      default: 'top,third,first',
      help: 'the views: top, third, first',
    },
    canary: {
      kind: 'switch',
      help: 'draw the line with each next point cut to a unit\'s length, as a packed normal carried it, which must '
        + 'fail from above and through the eyes (over the shoulder the line is seen along its length, and it hides)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('aimLine', {
      fixture: fixtureFrom(options),
      views: options.views,
      canary: Boolean(options.canary),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('aimline'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

// `npm run lab -- fightstart`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab fightstart`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a run begun in each battleground, read frame by frame: its first frames, the slow ones, drawn under the '
    + 'loading bar with the countdown held, and the arena, HUD and countdown whole as it goes (`--canary`: the arena '
    + 'shown from the first frame)',
  help: 'each battleground\'s run begun by Start; every frame until play, whether the arena is hidden as drawn, '
    + 'whether the countdown moved, and that a run left meanwhile shows the village',
  options: {
    canary: { kind: 'switch', help: 'the arena shown from its first frame, as it was: it must be found' },
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('fightStart', { canary: Boolean(options.canary) }),
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('fightstart')),
  textOf: asText,
  pictures: picturePairs,
  problemsOf: problemsIn,
};

// `npm run lab -- minimap`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab minimap`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the minimap pictured close up as the player sees it (the village and the hall of heroes by day and at '
    + 'midnight, the crypt and '
    + 'the Thornwood with foes round the hero at its reach), the whole screen at two of them, each checked drawn and '
    + 'inside the window; `--ab` holds each picture to main\'s (`--only crypt` the stands so named); `--shot` the '
    + 'Homestead\'s picture as he walks in, within 3 frames and never from a draw left out; `--redraws` the '
    + 'canvas calls of a prop breaking and of the zoom\'s steps, and the props\' kept pictures and the patch where one '
    + 'broke held to the same painted afresh',
  help: 'the minimap pictured close up in the village and each battleground; --ab beside main\'s',
  options: {
    only: { kind: 'text', usage: 'name', help: 'the stands whose name holds this alone' },
    canary: { kind: 'switch', help: 'the minimap\'s column put away at each stand, which each must catch' },
    shot: {
      kind: 'switch',
      help: 'the Homestead\'s picture as he walks in, and again with its pipelines held as a busy GPU would; '
        + '--canary plays both as they were',
    },
    redraws: {
      kind: 'switch',
      help: 'the canvas calls of a frame as a prop breaks and as the zoom steps, and the props\' kept pictures; '
        + '--canary draws everything afresh, keeps half of each picture and paints half of the patch',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('minimapHere', {
      only: options.only ?? '',
      canary: Boolean(options.canary),
      shot: Boolean(options.shot),
      redraws: Boolean(options.redraws),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('minimap'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

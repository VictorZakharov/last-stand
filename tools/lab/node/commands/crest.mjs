// `npm run lab -- crest`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab crest`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village\'s crest blown away by the wind, drawn by the engine (frames counted): its first blow on the '
    + 'canvas the boot made at its start, blows at High and at Very low, one with reduced motion faded; the loading '
    + 'screen\'s exit\'s canvas made at High and at Very low; the page '
    + 'paints none of the crest as it goes (pictured as it fades and as the wind takes it), and none of its sand '
    + 'shows while a window covers the village',
  help: 'the village\'s crest blown away as the lobby shows it (src/ui/crestBlow.ts), drawn by the engine on a canvas '
    + 'of its own (Bulwark\'s wind.rs): its first blow must be on the canvas the boot made at its start, the blows at '
    + 'High and at Very low by the wind, each drawn by the engine in some frames, and one with reduced motion faded; '
    + 'and the loading screen\'s exit made its canvas at High and at Very low (it blows at every level). As it '
    + 'goes the engine alone draws it: held half way as it fades and as the wind takes it, the '
    + 'page must paint none of it and the engine\'s must show. And with a window open over the village, opened before '
    + 'it goes or as it goes, its sand must change none of the pixels round it: tools/lab/out/crest',
  options: {
    canary: {
      kind: 'switch',
      help: 'the device marked too slow for the wind for the Very low blow and the Very low exit: the blow fades and '
        + 'no canvas is made, both caught, the page given the letters back as they go and the sand shown under the '
        + 'window, caught too',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('crest', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('crest'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

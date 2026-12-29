// `npm run lab -- camerawall`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { labError } from '../errors.mjs';
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab camerawall`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'over the shoulder by each battleground\'s outer wall, his back to it and along it: the camera stays on '
    + 'his side of the wall and its leaves and shows him, as by the village\'s buildings',
  help: 'the third-person camera by the crypt\'s and the forest\'s outer wall: at angles round the ring he stands '
    + 'short of it, his back to it and then along it; the line from his chest and head to the camera must meet no '
    + 'part of the wall (the thicket\'s leaves too), the near plane must not cut him and his head must be in frame',
  options: {
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'forest'],
      default: 'crypt,forest',
      help: 'the biomes: crypt, forest',
    },
    angles: { kind: 'number', usage: 'n', help: 'the angles round the ring he stands at (12 by default)' },
    canary: { kind: 'switch', help: 'the boom let stand behind the wall, as it did: it must be found' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.angles !== undefined && !(options.angles >= 1)) throw labError('camerawall --angles: at least 1');
  },
  each(side, options) {
    const command = {
      biomes: options.biomes,
      angles: Math.round(options.angles ?? 12),
      canary: Boolean(options.canary),
    };
    return side.command('fightCameraWall', command);
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('camerawall'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

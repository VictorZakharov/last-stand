// `npm run lab -- minimap`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** a film's pictures a second: one every four of the lab's 60 */
const FILM_RATE = 15;

/** `lab minimap`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the minimap pictured close up as the player sees it (the village and the hall of heroes by day and at '
    + 'midnight, the crypt and '
    + 'the Thornwood with foes round the hero at its reach), the whole screen at two of them, each checked drawn and '
    + 'inside the window; `--ab` holds each picture to main\'s (`--only crypt` the stands so named); `--shot` the '
    + 'Homestead\'s picture as he walks in, within 3 frames and never from a draw left out; `--redraws` the '
    + 'canvas calls of a prop breaking and of the zoom\'s steps, and the props\' kept pictures and the patch where one '
    + 'broke held to the same painted afresh; `--floors` Highwarden\'s: the floor he\'s on shown in every place of it '
    + 'and at both ends of two climbs, its titles, its painting\'s longest slice (`--film` the climbs)',
  help: 'the minimap pictured close up in the village and each battleground; --ab beside main\'s',
  options: {
    'gpu-worker': { kind: 'switch', help: 'draw WebGPU on the dedicated Bulwark worker' },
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
    floors: {
      kind: 'switch',
      help: 'the castle\'s places: the floor he\'s on shown at every stand and up and down two stairs, its title, '
        + 'its painting\'s longest slice; --canary keeps the lowest floor shown',
    },
    film: { kind: 'switch', help: 'with --floors: the climbs alone, the minimap filmed, an mp4 each' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('minimapHere', {
      only: options.only ?? '',
      canary: Boolean(options.canary),
      shot: Boolean(options.shot),
      redraws: Boolean(options.redraws),
      floors: Boolean(options.floors),
      film: Boolean(options.film),
    });
  },
  finish(results, options, session) {
    const out = session.outFor('minimap');
    if (!options.film) return textWithPictureFiles(results, out);
    return [...[...results].map(([, result]) => asText(result)), filmWritten(results, out, FILM_RATE)].join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

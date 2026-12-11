// `npm run lab -- emotes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab emotes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the village emotes (wave, cheer, clap, dance) played by the hero as set up (--class): every joint '
    + 'within a body\'s ranges, arms out of his body, no snap from one frame to the next, the state each names '
    + 'reached; --pictures a sheet of each (in full in `commands/emotes.md`)',
  help: 'each emote of data/emotes.ts played for 2.4 s a frame at a time by the hero (run it once for each --class): '
    + 'his arms, back and neck read against a body\'s ranges, his arms against his head and trunk, the fastest turn '
    + 'of each joint in a frame, and the wave\'s hand beside his head, the cheer\'s fists over it, the clap\'s palms '
    + 'meeting',
  options: {
    emotes: { kind: 'list', usage: 'a,b', help: 'the emotes tried, by id (wave, cheer, clap, dance: all by default)' },
    pictures: { kind: 'switch', help: 'a sheet of each emote at two moments from the front and the game\'s camera' },
    canary: {
      kind: 'switch',
      help: 'plant faults each reading must catch: an elbow far past its end, an arm through his chest, a shoulder '
        + 'turned 70 degrees in a frame',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      emotes: options.emotes,
      pictures: Boolean(options.pictures),
      canary: Boolean(options.canary),
    };
    return side.picturedCommand('emotes', command);
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('emotes'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

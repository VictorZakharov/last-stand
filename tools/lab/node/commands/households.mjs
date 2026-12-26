import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Check household occupancy, all twenty activities and the actual models in each place.',
  summary: 'visit the four families, check every resident’s round and picture their chores. --canary hides a resident. '
    + '--film with --scenes records the selected action at 20 fps. --voices checks all 416 clips.',
  options: {
    canary: { kind: 'switch', help: 'prove a missing resident is caught' },
    scenes: { kind: 'list', usage: 'a,b', choices: ['apiary', 'dyehouse', 'orchard', 'pottery', 'square', 'tavern'],
      help: 'visit only these places' },
    film: { kind: 'switch', help: 'picture the full sequence of chores in a place at 20 fps' },
    voices: { kind: 'switch', help: 'decode all the village takes and check their mouth motion' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('households', { canary: !!options.canary, scenes: options.scenes, film: !!options.film,
      voices: !!options.voices });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('households' + (options.scenes?.join('-') ?? '')));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

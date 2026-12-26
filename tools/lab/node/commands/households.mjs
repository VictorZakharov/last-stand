import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Check household occupancy, 27 daytime activities and the sleeping families.',
  summary: 'visit the five households, check every resident’s round and picture their chores. --canary hides a resident. '
    + '--film with --scenes records the selected action at 20 fps. --voices checks all 416 clips.',
  options: {
    canary: { kind: 'switch', help: 'prove a missing resident is caught' },
    scenes: { kind: 'list', usage: 'a,b', choices: ['apiary', 'dyehouse', 'orchard', 'pottery', 'queue', 'square', 'tavern'],
      help: 'visit only these places' },
    film: { kind: 'switch', help: 'picture the full sequence of chores in a place at 20 fps' },
    rounds: { kind: 'switch', help: 'picture all 27 activities and sleeping on each of the eight cottage rigs' },
    plants: { kind: 'switch', help: 'check the watering and clipping at every workbench, add --film for full motions' },
    portraits: { kind: 'switch', help: 'photograph the residents, shopkeepers and watch at outfit and face distance' },
    voices: { kind: 'switch', help: 'decode all the village takes and check their mouth motion' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.rounds && (options.film || options.plants || options.portraits)) {
      throw new Error('Use --rounds alone for the whole cast, --film for a sequence or --plants for tool contact.');
    }
    return side.command('households', { rounds: !!options.rounds, canary: !!options.canary, scenes: options.scenes, film: !!options.film,
      plants: !!options.plants, portraits: !!options.portraits, voices: !!options.voices });
  },
  finish(results, options, session) {
    if (options.rounds) return textWithPictureFiles(results, session.outFor('resident-rounds'));
    if (options.plants) {
      const dir = session.outFor('workshop-flowers');
      if (options.film) return results.map(([, result]) => asText(result)).join('\n') + '\n' + filmWritten(results, dir, 20);
      return textWithPictureFiles(results, dir);
    }
    if (options.film && !options.portraits) {
      return results.map(([, result]) => asText(result)).join('\n') + '\n' + filmWritten(results, session.outFor('resident-motion'), 20);
    }
    return textWithPictureFiles(results, session.outFor(options.portraits ? 'village-cast' : 'households' + (options.scenes?.join('-') ?? '')));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

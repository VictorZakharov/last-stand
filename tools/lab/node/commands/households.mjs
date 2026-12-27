import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Check household occupancy, daytime activities and the sleeping families.',
  summary: 'visit the five households, check every resident’s round and '
    + 'picture their chores. --canary hides a resident. '
    + '--film with --scenes records the selected action at 20 fps. --voices checks all 416 clips.',
  options: {
    canary: { kind: 'switch', help: 'prove a missing resident is caught' },
    scenes: { kind: 'list', usage: 'a,b', choices: ['apiary', 'dyehouse', 'gardener', 'orchard', 'pottery', 'queue',
      'square', 'tavern'],
      help: 'visit only these places' },
    film: { kind: 'switch', help: 'picture the full sequence of chores in a place at 20 fps' },
    take: { kind: 'list', usage: 'start,end,...',
      help: 'film intervals in seconds, e.g. --scenes dyehouse --take 161,166,277,285' },
    closeup: { kind: 'switch', help: 'look across the hoop or workbench in a workshop take' },
    bedside: { kind: 'switch', help: 'watch each resident get up and go to bed in their own room' },
    sheepdog: { kind: 'list', usage: 'nessa,bram', choices: ['nessa', 'bram'],
      help: 'follow a potter from the inn and watch the dog approach and sit' },
    rounds: { kind: 'switch', help: 'picture each resident doing their own chores and sleeping' },
    plants: { kind: 'switch', help: 'check the watering and clipping at every workbench, add --film for full motions' },
    portraits: { kind: 'switch', help: 'photograph the residents, shopkeepers and watch at outfit and face distance' },
    voices: { kind: 'switch', help: 'decode all the village takes and check their mouth motion' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.rounds && (options.film || options.plants || options.portraits)) {
      throw new Error('Use --rounds alone for the whole cast, --film for a sequence or --plants for tool contact.');
    }
    const raw = options.take?.map(Number);
    const take = raw && Array.from({ length: raw.length / 2 }, (_, i) => [raw[2 * i], raw[2 * i + 1]]);
    if (take && (!options.film || options.scenes?.length !== 1 || options.plants || options.portraits
      || raw.length % 2 || !take.length
        || !raw.every(Number.isFinite) || take.some(([a, b]) => a < 0 || b - a < 0.05)
        || take.reduce((total, [a, b]) => total + b - a, 0) > 40)) {
      throw new Error('Give --film one --scenes place and --take pairs in seconds up to 40 seconds total.');
    }
    if (options.closeup && !take) throw new Error('Use --closeup with a workshop --take.');
    const farm = options.scenes?.includes('gardener');
    if (farm && (!options.bedside || options.scenes.length !== 1)) {
      throw new Error('Use --bedside --scenes gardener for the farmhouse clock.');
    }
    if (options.bedside && (options.scenes?.some(s => ['queue', 'square', 'tavern'].includes(s)) || options.rounds ||
      options.closeup || options.portraits || options.plants || options.film && (!take || take.some(([,
        b]) => b > 40)))) {
      throw new Error('Use --bedside with homes only. For a film give --take pairs within 0 to 40 seconds.');
    }
    if (options.sheepdog && (options.scenes || options.bedside || options.plants || options.rounds
      || options.portraits || take))
      throw new Error('Use --sheepdog nessa,bram with optional --canary and --film.');
    return side.command('households', { take, sheepdog: options.sheepdog, farmhouse: !!farm,
      bedside: !!options.bedside, closeup: !!options.closeup,
      rounds: !!options.rounds, canary: !!options.canary, scenes: farm ? [] : options.scenes, film: !!options.film,
      plants: !!options.plants, portraits: !!options.portraits, voices: !!options.voices });
  },
  finish(results, options, session) {
    if (options.rounds) return textWithPictureFiles(results, session.outFor('resident-rounds'));
    if (options.plants) {
      const dir = session.outFor('workshop-flowers');
      if (options.film) return results.map(([, result]) => asText(result)).join('\n') + '\n' + filmWritten(results,
        dir, 20);
      return textWithPictureFiles(results, dir);
    }
    if (options.film && !options.portraits) {
      return results.map(([, result]) => asText(result)).join('\n') + '\n' + filmWritten(results,
        session.outFor('resident-motion'), 20);
    }
    return textWithPictureFiles(results, session.outFor(options.portraits ? 'village-cast' : 'households'
      + (options.scenes?.join('-') ?? '')));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

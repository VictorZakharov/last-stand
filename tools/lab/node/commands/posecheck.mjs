// `npm run lab -- posecheck`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab posecheck`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the pose worker held to the page: every plain pose of the hero made in a worker and by a twin on the '
    + 'page from the same inputs, every joint and cloth buffer compared to the bit, over range\'s scenarios, '
    + 'every skill and a sit',
  help: 'co-op partners can be posed in workers (src/entities/poseApart.ts, models/pose.worker.ts; ?poseApart=0 off); '
    + 'this check makes every plain pose of the local hero twice, by a twin of his model on the page and by its '
    + 'mirror in a worker, from the very inputs sent, and compares each pose the worker sends back with the '
    + 'twin\'s: every node\'s place, turn, size and shown, every cloth and bow buffer written',
  options: {
    'no-sit': { kind: 'switch', help: 'leave the sitting out' },
    'no-skills': { kind: 'switch', help: 'leave the skills\' casts out (range\'s scenarios alone)' },
    canary: { kind: 'switch', help: 'plant a fault it must catch: one pose sent back has a number moved by 0.01' },
    gear: SETUP_OPTIONS.gear,
    weapon: SETUP_OPTIONS.weapon,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('poseCheck', {
      gear: options.gear,
      weapon: options.weapon,
      noSit: Boolean(options['no-sit']),
      noSkills: Boolean(options['no-skills']),
      canary: Boolean(options.canary),
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

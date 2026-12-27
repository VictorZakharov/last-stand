// `npm run lab -- bosswave`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** `lab bosswave`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "bosses loaded at their wave (game/bossReady.ts): booted cold, none loaded; Continue into the Crypt's " +
    'waves 5, 10 and 15 shows the bar readying the Colossus, the Ossuary Cantor and its guards and the Ossuary ' +
    'Twins, who rise warm, nothing compiled late. `--biome forest` checks the Thornwood ladder, ' +
    "`--wave 15` isolates its Stag of Ash or the Crypt's Twins, and `--canary` plants an early load and a late " +
    "pipeline.",
  help:
    "bosses loaded at their wave (game/bossReady.ts): booted cold, no boss's code is loaded; a run in " +
    "the Crypt (its portal used in the village) cleared at wave 4, 9 and 14, Continue shows the fight's bar " +
    'readying the Colossus, the Ossuary Cantor and its two Bell-Wardens and the Ossuary Twins, the wave begins ' +
    'with them loaded and warm, and they rise with no program compiled late. Select the Thornwood with ' +
    "--biome forest, or one wave with --wave. The Thornwood also has Lunaveil on wave 35.",
  options: {
    biome: {
      kind: 'choice',
      usage: 'crypt|forest',
      choices: ['crypt', 'forest'],
      help: 'the battleground (crypt by default)',
    },
    wave: { kind: 'number', usage: '5|10|15|35', help: 'only the selected boss wave (all by default)' },
    fought: {
      kind: 'number', usage: 's', help: 'how long the wave before each is fought (0 by default: cleared at once)',
    },
    after: { kind: 'number', usage: 's', help: 'how long the choice stands before Continue (0 by default)' },
    visits: {
      kind: 'list',
      choices: ['houses', 'map', 'hall'],
      usage: 'houses,map,hall',
      help: 'every house, the village\'s map in his hands, or the hall and each hero picked there, visited before the '
        + 'run, and the village and the hall after it: each thing drawn is read against its own pictures and material',
    },
    canary: { kind: 'switch', help: 'load the last selected boss early and draw a new pipeline after Continue' },
    ...COMMON_OPTIONS,
  },
  // (cold: the lab's own boot readies every boss)
  check(options) {
    const waves = options.biome === 'forest' ? [5, 10, 15, 35] : [5, 10, 15];
    if (options.wave !== undefined && !waves.includes(options.wave)) {
      throw labError('bosswave: choose a wave from ' + waves.join(', '));
    }
    options.cold = true;
  },
  each: (side, options) => side.command('bossWave', {
    biome: options.biome ?? 'crypt', wave: options.wave, fought: options.fought ?? 0,
    after: options.after ?? 0, visits: options.visits, canary: Boolean(options.canary),
  }),
  textOf: asText,
  problemsOf: problemsIn,
};

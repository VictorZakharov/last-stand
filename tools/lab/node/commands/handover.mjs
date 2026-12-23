// `npm run lab -- handover`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab handover`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the fight\'s server gone with its last word still waiting to be shown (foes felled, one risen, an item '
    + 'found, the wave won, its reward half counted in): all of it must have happened in the game that takes the '
    + 'fight on and in one that follows, each kill counted once; `--canary` drops it, as it was. The room\'s side '
    + 'of it is `fightservice` and `hostleaves`',
  help: 'plays a guest of the fight\'s server on one page, told by hand, and the server leaving before the last 150 ms '
    + 'of it are shown: in the middle of a wave and as it is won, for the host\'s game and for a guest\'s; with foes '
    + 'felled after its last count, a reward or a boss\'s drops half come, the hero down, Continue just pressed; and '
    + 'with no one left to take the fight on. The foes up, the kills, the foes left in the wave, its turn and the '
    + 'items found must be the server\'s last word, at once and once what is owed has come.',
  options: {
    canary: { kind: 'switch', help: 'what waits dropped as the server goes, as before: every case must catch it' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('handover', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

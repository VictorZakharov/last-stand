// `npm run lab -- castlebirds`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, fixtureFrom, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab castlebirds`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero walked up to each of Highwarden\'s ravens, on the ground and along the walls\' walk: each is off '
    + 'before he\'s upon it',
  help: 'each raven of the ward walked at over open ground, how near he came as it flew; then come by where it sits on '
    + 'the wall',
  options: {
    canary: { kind: 'switch', help: 'the ravens blind to him, as they once were: he must be read as upon one' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('castleBirds', { canary: Boolean(options.canary), fixture: fixtureFrom(options) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

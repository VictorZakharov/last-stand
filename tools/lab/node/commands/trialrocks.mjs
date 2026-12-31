// `npm run lab -- trialrocks`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialrocks`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the loose rock of the stone chamber and the Guardian's Deep laid as rock lies: every boulder, rim stone, " +
    'stalagmite and chip the island lays read against the floor as drawn (its island and flagstones), its foot on ' +
    'the floor or in it, none in the air or over the drop past the rim, and none sunk whole; `--canary` lifts a ' +
    'rock off the floor and pushes one out past the rim, which must both be found. Round 26: every solid piece ' +
    'of the ' +
    "village's ruins too (`RUINS_LAID`: blocks, drums, rubble, the stair and its door) on what's under it, " +
    "none in the air, pictured where one is; its canary lifts a block of the colonnade's stub",
  help: "the Trial's rocks on their floor: none in the air, over the drop or sunk whole",
  options: {
    canary: { kind: 'switch', help: 'a rock lifted and one pushed past the rim: both must be found' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialRocks', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialrocks'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

// `npm run lab -- floorpickup`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab floorpickup`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'an item taken up off the lobby floor (from play: the bag full, the stash with room, "inventory full"): '
    + 'bag with room, it goes to the bag; bag full and stash with room, to the stash, said plainly, its id and stats '
    + 'kept; both full, it stays on the floor; `--canary` leaves the stash out of the rule',
  help: 'throws a Hollow Crown on the floor three times and picks each up by its name\'s press: with room in the bag '
    + '(it lands there), with the bag full and the stash not (it lands in the stash and the card says so), and with '
    + 'both full (it stays on the floor, the old message)',
  options: {
    canary: { kind: 'switch', help: 'ignore the stash in the rule, which the bag-full case must catch' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('floorPickup', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('floorpickup'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

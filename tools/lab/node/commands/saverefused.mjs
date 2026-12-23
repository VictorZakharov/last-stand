// `npm run lab -- saverefused`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab saverefused`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a wave banked while the browser refuses every hero\'s save: the summary and the lobby\'s card say so, the '
    + 'hero keeps his spoils meanwhile, and Try again stores him once there is room; `--canary` leaves the card untold',
  help: 'banks a wave with storage refusing every hero\'s save, as a full one does: the summary must say the spoils '
    + 'were not saved, the lobby\'s card that this browser is not saving, the hero asked for again must still have '
    + 'them, Try again must leave the card up while storage refuses, and store him and put it away once it takes him. '
    + 'The summary and the card are pictured (out/saverefused).',
  options: {
    canary: { kind: 'switch', help: 'the card never told of a refusal, as before: the check must catch it' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('saveRefused', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('saverefused'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

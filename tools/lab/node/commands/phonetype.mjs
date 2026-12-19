// `npm run lab -- phonetype`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the phone it's run on (`--screen`): an upright phone's, where the bug was played */
const PHONE = '384x832@3.75';

/** `lab phonetype`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Play together\'s fields typed on a phone in the order typed: the name tag, the room code, the rooms\' '
    + 'search and the room\'s name each tapped by a finger and typed a letter at a time, a frame between, then as a '
    + 'word a phone\'s keyboard composes, each holding what was typed with its caret at its end, and every field '
    + 'in a mirror with room for its text (from the owner: a name typed on a phone came out reversed; run it on a '
    + `phone's screen, \`--screen ${PHONE}\`); on any screen, the room's badge saying "Waiting for a friend…" on one `
    + 'line, the room code tapped with a phone\'s keyboard up drawn where the keyboard leaves it in sight, and a name '
    + 'tag the room turned away fixed by letters added to its end (`--canary width|badge|keyboard|append` puts each '
    + 'fault back, which must be caught)',
  help: 'Play together\'s fields typed on a phone, a letter at a time and as a composed word, in the order typed',
  options: {
    canary: {
      kind: 'choice', choices: ['width', 'badge', 'keyboard', 'append'], usage: 'width',
      help: 'put a fault back: each field squeezed in its pane (width), the badge\'s words wrapped (badge), the '
        + 'dialog left under the keyboard (keyboard), the taken tag picked whole (append)',
    },
    ...COMMON_OPTIONS,
  },
  audit: ['--screen', PHONE],
  async each(side, options) {
    return side.command('phoneTypeHere', { canary: options.canary ?? '' });
  },
  // (its moments written: the room's badge as the player sees it)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('phonetype'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

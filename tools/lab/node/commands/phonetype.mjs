// `npm run lab -- phonetype`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the phone it's run on (`--screen`): an upright phone's, where the bug was played */
const PHONE = '384x832@3.75';

/** `lab phonetype`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Play together\'s fields typed on a phone in the order typed: the name tag, the room code, the rooms\' '
    + 'search and the room\'s name each tapped by a finger and typed a letter at a time, a frame between, then as a '
    + 'word a phone\'s keyboard composes, each holding what was typed with its caret at its end, and every field '
    + 'in a mirror with room for its text (from the owner: a name typed on a phone came out reversed; run it on a '
    + `phone's screen, \`--screen ${PHONE}\`; \`--canary width\` puts the squeezed `
    + 'fields back, which must be caught)',
  help: 'Play together\'s fields typed on a phone, a letter at a time and as a composed word, in the order typed',
  options: {
    canary: {
      kind: 'choice', choices: ['width'], usage: 'width',
      help: 'put the fault back: each field in its pane\'s flow, squeezed to no room for its text',
    },
    ...COMMON_OPTIONS,
  },
  audit: ['--screen', PHONE],
  async each(side, options) {
    return side.command('phoneTypeHere', { canary: options.canary ?? '' });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

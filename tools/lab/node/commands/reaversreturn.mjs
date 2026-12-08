// `npm run lab -- reaversreturn`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, picturePairs, textWithPictureFiles, tunesFrom } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** the warrior's ways of holding weapons that throw one (bare hands cast Wrath on the key instead) */
const THROWING = ['shield', 'oneHanded', 'twoHanded', 'dual'];

/** `lab reaversreturn`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the warrior\'s Reaver\'s Return thrown at a husk on its way out, a husk on its way back and a boss at '
    + 'its far end, one foe behind him: each struck as often as it should be (the husks once, the boss both ways, '
    + 'the one behind never), the weapon out its reach and caught back in his hand, his blade\'s skills refused '
    + 'while it flies, and its cooldown kept by Continue (`--canary`: Rending Cleave let through while it flies, '
    + 'which must be caught)',
  help: 'Reaver\'s Return thrown (--class warrior) at foes stood along its flight: who it struck and when, how far '
    + 'it flew, where it was caught, Rending Cleave pressed while it flew, its cooldown after Continue: '
    + 'tools/lab/out/reaversreturn',
  // (`check --every`'s command line: the warrior's thrown weapon)
  audit: ['--class', 'warrior'],
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    gear: {
      ...SETUP_OPTIONS.gear,
      choices: THROWING,
      usage: THROWING.join('|'),
      default: 'shield',
      help: `how he holds his weapons as he throws one: ${THROWING.join(', ')}`,
    },
    tune: SETUP_OPTIONS.tune,
    canary: {
      kind: 'switch',
      help: 'Rending Cleave no blade skill while the weapon flies: it must be caught cast meanwhile',
    },
  },
  each(side, options) {
    const tune = options.tune === undefined ? undefined : tunesFrom(options.tune);
    return side.command('reaversReturn', { canary: Boolean(options.canary), gear: options.gear, tune });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('reaversreturn'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

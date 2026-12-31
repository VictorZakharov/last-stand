// `npm run lab -- spotview`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab spotview`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "every display spot of the player's house as its dialog's camera shows it (src/ui/screens/curioSpot/" +
    "spotShot.ts), at each of the menus' screens, with the tallest and the widest curio on it: from the shot, " +
    "rays to " +
    '27 points through the piece, none hidden by the room and each inside what the dialog leaves of the screen; ' +
    'under each ledger stack, nothing of the room above the floor; the ' +
    'spots it names pictured (`--pictures`: every spot at 1920x1080; `--spot <id>`: one at a desktop and a ' +
    'phone held both ways; `--canary`: a box between a spot and its camera, a slab under a stack).',
  help: "every curio display spot's camera: the piece on it seen whole, nothing in front, clear of the dialog",
  options: {
    canary: { kind: 'switch', help: 'stand a box between the first spot and its camera, which must be caught' },
    pictures: { kind: 'switch', help: 'picture every spot\'s shot at 1920x1080' },
    spot: { kind: 'text', usage: 'id', help: 'picture this spot\'s shot at a desktop and a phone held both ways' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('spotViews', {
      canary: Boolean(options.canary), pictures: Boolean(options.pictures), spot: options.spot ?? '',
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('spotview'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

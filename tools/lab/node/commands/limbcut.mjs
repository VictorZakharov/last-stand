// The Ranger at arm's length, a single attack from an empty string.
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'Ranger bow sweep against two close foes and two out of reach, from an empty string. '
    + 'Compare with a tap of Nockshot on main. See [limbcut](commands/limbcut.md).',
  help: 'one Limbcut, or a tap of Nockshot on a build before Limbcut',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    film: { kind: 'switch', help: 'record the attack at 20 frames per second' },
    eyes: { kind: 'switch', help: 'play through the eyes' },
    canary: { kind: 'switch', help: 'double the reach and catch the unintended hit' },
  },
  each(side, options) {
    return side.command('limbcut', {
      film: Boolean(options.film),
      eyes: Boolean(options.eyes),
      canary: Boolean(options.canary),
    });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('limbcut'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

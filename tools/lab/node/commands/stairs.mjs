// Walk both ways on each stair and read the actual posed legs.
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'check both legs on the Sunken Stair, hall and loft',
  summary:
    'walk up and down the Sunken Stair, hall and loft, checking knee and heel height throughout (commands/stairs.md)',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    pictures: { kind: 'switch', help: 'picture the stride on the Sunken Stair' },
    script: { kind: 'switch', help: 'build the hero with the script leg solver' },
    canary: { kind: 'switch', help: 'check that a leg folded into the torso is caught' },
  },
  check(options) {
    options.cold ??= 'rooms:records,home';
  },
  each(side, options) {
    return side.command('stairs', {
      pictures: Boolean(options.pictures), canary: Boolean(options.canary), script: Boolean(options.script),
    });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('stairs'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

// The warrior's basic attack, held and tapped through both endings.
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS, WEAPON_STYLES } from '../optionKit.mjs';

/** Exercise the player's LMB input against stationary foes in a clear lane. */
export default {
  help: 'Rending Cleave held and tapped, both finishers, a miss, a pause and a step into reach. '
    + 'Use --gear for one weapon style, --pictures for the strikes and --canary to drop the second link.',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    gear: { ...SETUP_OPTIONS.gear, choices: WEAPON_STYLES },
    weapon: SETUP_OPTIONS.weapon,
    pictures: { kind: 'switch', help: 'show each strike close up and in the game' },
    motion: { kind: 'switch', help: 'only straight chains and the Maul miss, checking tip continuity, grips and timing' },
    canary: { kind: 'switch', help: 'take the finisher away and check that its loss is seen' },
  },
  each(side, options) {
    return side.command('cleave', {
      styles: options.gear ? [options.gear] : WEAPON_STYLES,
      weapon: options.weapon,
      pictures: Boolean(options.pictures),
      motion: Boolean(options.motion),
      canary: Boolean(options.canary),
    });
  },
  textOf: asText,
  finish(results, _options, session) {
    return textWithMoments(results, session.outFor('cleave'), session.browser);
  },
  problemsOf: problemsIn,
  pictures: picturePairs,
};

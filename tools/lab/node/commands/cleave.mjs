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
    turns: { kind: 'switch', help: 'run into consecutive rear turns, a side switch and a mid-swing redirect with every weapon pairing' },
    canary: { kind: 'switch', help: 'inject a lost link, motion faults or bad pivots and edge alignment in the selected checks' },
  },
  each(side, options) {
    return side.command('cleave', {
      styles: options.gear ? [options.gear] : WEAPON_STYLES,
      weapon: options.weapon,
      pictures: Boolean(options.pictures),
      motion: Boolean(options.motion),
      turns: Boolean(options.turns),
      canary: Boolean(options.canary),
    }, options.turns ? { ms: options.pictures ? 180000 : 112000, at: 'Cleave turns' } : undefined);
  },
  textOf: asText,
  finish(results, _options, session) {
    return textWithMoments(results, session.outFor('cleave'), session.browser);
  },
  problemsOf: problemsIn,
  pictures: picturePairs,
};

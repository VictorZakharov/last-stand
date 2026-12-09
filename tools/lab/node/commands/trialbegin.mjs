// `npm run lab -- trialbegin`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialbegin`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'nothing of the Trial\'s fight before Begin and his arrival, read frame by frame (its foes in the world, '
    + 'awake, its flag, the Deep\'s music wanted): in the chamber, with the Deep built and walked into without Begin, '
    + 'through Begin\'s whole way with motion till he stands in the Deep lit (and no guardian awake for its first '
    + 'wake\'s time after), and begun again after the way back (four guardians asleep, no Guardian); `--canary` starts '
    + 'the fight as he\'s put down under the dark, which must be caught. The way\'s order too (rise, drawn in, '
    + 'dark, the Deep readied under the dark alone, then lit) and its longest frame and long task seen and unseen; '
    + 'the canary readies the Deep before the rise, which must read as readied while seen',
  help: 'the Trial\'s fight held till Begin and his arrival in the Deep',
  options: {
    canary: { kind: 'switch', help: 'the fight started as he is put down under the dark: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialBegin', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialbegin'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

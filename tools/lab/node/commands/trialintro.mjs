// `npm run lab -- trialintro`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialintro`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Deep\'s boss intro (round 23), Begin pressed and read frame by frame once he\'s down: 6 to 8 s, every '
    + 'guardian asleep, struck-proof and unmoved through it, the fight off, him unhurt; each one\'s eyes and runes lit '
    + 'as drawn by its end and the first wake a while after; its shots\' guardians in frame, the camera slow, clear '
    + 'of them and the floor, no dark frame, a picture a shot; again with less motion (still shots) and skipped by '
    + 'E held (over at once, all lit, the fight on); no frame lit between the way down\'s black and its first shot; '
    + '`--canary` starts the fight\'s clock with it, so a Sentinel wakes through it, and lights the way on his own view '
    + 'before it: both must be caught',
  help: 'the Deep\'s boss intro over the kneeling guardians',
  options: {
    canary: { kind: 'switch', help: 'the fight\'s clock from the intro\'s start: a Sentinel woken through it' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('deepIntro', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialintro'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

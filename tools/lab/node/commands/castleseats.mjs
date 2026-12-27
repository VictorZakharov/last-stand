// `npm run lab -- castleseats`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab castleseats`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero sat on every chair, bench, stool and bed Highwarden offers him, '
    + 'asked from two spots off each, and '
    + 'lain on each bed: he sits every time, and what he carries stands on the floor and leans on the bed',
  help: 'each seat of the castle\'s four places asked for as a click asks: how long till he sat, or where he stopped '
    + 'short; on a bed, how what he put down stands and what it leans on '
    + '(`--class mage --gear arcane --weapon Wand` a wand)',
  options: {
    only: { kind: 'text', usage: 'words',
      help: 'the seats with any of these in their name, in the places named (`castleKeep,settle,(bed)`)' },
    pictures: { kind: 'switch', help: 'picture him on each bed' },
    shard: { kind: 'text', usage: 'k/n', help: 'the k-th of n shares of the seats' },
    canary: { kind: 'switch',
      help: 'a seat shut off, and what he leaned lifted off the floor or pushed into the bed: all must be found' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { canary, only, pictures, shard } = options;
    return side.command('castleSeats', {
      canary: Boolean(canary), only: only ?? null, pictures: Boolean(pictures), shard: shard ?? null,
      fixture: fixtureFrom(options),
    });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('castleseats'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

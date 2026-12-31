// `npm run lab -- trophies`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asReturn } from '../asReturn.mjs';

/** `lab trophies`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the house of records' trophies (every boss a battleground brings with a trophy, a place and a model of " +
    'its own; none beaten, an empty shield or stand at each place, a ray at it meeting the mount; all beaten, each ' +
    "trophy shown on its place; the wall shields two facing two, each straight across from its partner; each " +
    "beaten one's plaque bearing its short name, none unbeaten; its card on a " +
    "hover and a tap naming its boss, within the window; the Stag's flames and the Rootmother's heart alive; " +
    "the medallion on its easel, a stone lit for each challenge cleared; no " +
    "pipeline made, every frame drawn; the room's draws and triangles; the shields and the cabinet pictured over " +
    'the shoulder and from above, the shields from straight above, each place close up from the front and ' +
    'three-quarters, beaten and not, the ' +
    'plaques, the cards and strips of the live trophies). `--earned` follows a real kill through the saved profile ' +
    'to the trophy mount. `--preview` reloads the seeded hall with an unbeaten hero.',
  help:
    "the house of records' trophies: an empty shield or stand at each place with no boss beaten, each trophy on " +
    'its place with all beaten, its plaque, its card on a hover and a tap, the live trophies moving, nothing ' +
    'compiled, the room counted and pictured',
  options: {
    earned: { kind: 'switch', help: 'kill the Colossus in a run, load the saved profile and check the records hall' },
    preview: { kind: 'switch', help: 'reload ?trophies=all with an unbeaten hero and check the displays and save' },
    canary: {
      kind: 'switch',
      help: 'plant display, plaque, card, life, medallion and pairing faults, or with --earned drop the earned ' +
        'record from the hall input',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    if (options.preview) {
      if (options.earned) throw new Error('choose either --preview or --earned');
      await side.page.evaluate(() => history.replaceState(null, '', '?trophies=all'));
      await asReturn(side);
      return side.command('trophies', { canary: Boolean(options.canary), preview: true, earned: false });
    }
    return side.command('trophies', { canary: Boolean(options.canary), earned: Boolean(options.earned) });
  },
  // (its moments written: the room each way, and each place close up)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trophies'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

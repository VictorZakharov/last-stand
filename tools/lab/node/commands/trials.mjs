// `npm run lab -- trials`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trials`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the way into the Trials as a player walks it: the ruins behind the hall pictured by day and night, '
    + 'walked to the sunken stair round each side of the hall by the walk\'s planner, the '
    + 'stair held at before Hollis\'s quest taking him nowhere and saying the rocks don\'t budge, Hollis offering the '
    + 'quest at wave 15 and not at 14, the quest card with its step inside it and no line over another, the '
    + 'crack then taking him down into the stone chamber with no pipeline made, unarmed there over the yard\'s '
    + 'ground (no skill bar, no dummy\'s name) '
    + 'and the quest\'s step done, the tunnel he arrives in pictured (the crevice blocked behind him, the bend\'s '
    + 'lantern, the stairs, the chamber opening before him) and walked down its stairs, his feet on them, the '
    + 'chamber\'s pieces pictured close up (crystals, lantern, altar, floor, boulders, towers, the stone\'s glow '
    + 'on him), no point of the room past 120 m, the walls cut only on the eye\'s side from 192 eyes, the '
    + 'Waking Stone\'s light read off the frame (brighter than the cavern, rising '
    + 'and falling, under 1.5 flashes a second), the frame\'s cost there, the stone\'s card within the window with '
    + 'Begin saying the trial isn\'t open, and out by the way up before the stair; run it on a desktop and a '
    + 'phone (`--screens 1920x1080@1,844x390@3`); `--canary` lets the stair\'s lock go, blocks the way round '
    + 'the hall\'s west side, hides the stone and makes its card wider than the window, says the quest card\'s '
    + 'title on one line, and cuts the slice across from the eye, and stands him armed in the yard itself',
  help: 'the way into the Trials: the ruins, both ways round the hall, the stair shut and open, Hollis\'s offer, the stone chamber, its stone\'s '
    + 'light and card, and out again',
  options: {
    canary: {
      kind: 'switch',
      help: 'let the stair\'s lock go, block the west way round the hall, hide the stone and make its card wider '
        + 'than the window, each to be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trials', { canary: Boolean(options.canary) });
  },
  // (its moments written: the ruins, the crack, Hollis, the chamber and the card)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trials'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

// `npm run lab -- insights`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab insights`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "The library's Insights (#964): the scroll shelf pointed out on a first visit and plain once used (kept in " +
    'the profile), the bonus on the foe studied alone, its budget drained by the damage dealt that foe alone and ' +
    'ended at zero, its bar and its figure on hover or a tap alone, ' +
    "five on at most, two to four partners' books never one table; a study by real input (E at the scroll shelf, a " +
    'foe met open and an unmet one and an unbeaten boss shut, each lit book walked to and read, the leave prompt up ' +
    "on a key and gone with none), its Insight on, a second study left by F keeping nothing, the shelf's menu on " +
    "Study as it opens, its tabs by key, tap and arrow at one size, a switch flipped, the guide page's facts; " +
    "pictured as the player sees each; `--canary` plants every fault.",
  help:
    "the library's Insights played through: the bonus, the budget and its bars, the cap, the partners' books, a " +
    "study by " +
    "real input with its leave prompt, the shelf's menu and its tabs, and the guide page",
  options: {
    pose: {
      kind: 'switch',
      help: 'his reading pose alone, pictured close at the first table (for --tune readPose.<field>=...)',
    },
    film: {
      kind: 'switch',
      help: "instead, a study of a table's book filmed close every 0.25 s, over his shoulder and from his side "
        + '(`--class` each hero)',
    },
    hollis: {
      kind: 'switch',
      help: 'with --film, Brother Hollis taking a book down and reading it, filmed as the heroes are',
    },
    beside: {
      kind: 'switch',
      help: 'instead, Brother Hollis\'s take of a shelf book and the hero\'s side by side, a row a moment (at the '
        + 'case, reach, grip, pull out, open, read, shut, put back), one camera at one distance off each one\'s hands',
    },
    eyes: {
      kind: 'switch',
      help: 'instead, a shelf book\'s take watched through the eyes (his hands and the book in view throughout) and '
        + 'over the shoulder with the camera turned by the mouse at the case, reach and grip (it stays turned)',
    },
    gap: {
      kind: 'switch',
      help: "instead, the way between Brother Hollis's table and the ladder walked by a click and by a move key held "
        + '(he comes through it both ways)',
    },
    hands: {
      kind: 'switch',
      help: "instead, where each hand sits across the open book as it's read, the hero's and Brother Hollis's (each "
        + "in the middle of its own half, evenly), pictured from the front, through the eyes and on Hollis",
    },
    read: {
      kind: 'switch',
      help: 'instead, a book read by E, put back unread by E and read again by the tracker\'s button',
    },
    reach: {
      kind: 'switch',
      help: 'instead, a book of every spot at the shelves taken down and put back, his hand on it whenever it moves '
        + '(`--canary`: he stands still through the half steps his arms count on)',
    },
    look: {
      kind: 'switch',
      help: "instead, the mouse thrown every way through the eyes as a shelf's book is taken, read and put back: his "
        + 'bones the same in every frame as a read left alone, the view looking up, down and a little aside, held '
        + 'softly at its limits and settling back',
    },
    shake: {
      kind: 'switch',
      help: "instead, the view through the eyes read frame by frame for shake as a shelf's book is taken, read and "
        + 'put back, at the game\'s frame rate and at 30 (its turn, how sharply that changes, its swings back, its '
        + 'place), the hands and the book kept roughly in view',
    },
    canary: {
      kind: 'switch',
      help: 'plant every fault (the bonus on every foe, every kind\'s budget drained and none ending, a figure on '
        + 'the bars, no cap, one book for all, the prompt '
        + 'held, the shelf still pointed out, a book taken up with no E, E with a book up doing nothing, the list\'s '
        + 'cards one across)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('insights', {
      canary: Boolean(options.canary), pose: Boolean(options.pose),
      film: Boolean(options.film), hollis: Boolean(options.hollis), beside: Boolean(options.beside),
      eyes: Boolean(options.eyes), gap: Boolean(options.gap), hands: Boolean(options.hands),
      look: Boolean(options.look), shake: Boolean(options.shake), read: Boolean(options.read),
      reach: Boolean(options.reach),
    });
  },
  // (its moments written: the shelf, the lit book, reading, the prompt, the menu, the guide)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('insights'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

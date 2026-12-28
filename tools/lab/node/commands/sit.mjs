// `npm run lab -- sit`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, tunesFrom, picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** the frames a second its films are made at (page/sitClip.ts) */
const FILM_RATE = 30;

/** `lab sit`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'an idle hero\'s sit on every seat (logs, stones, columns, by fires, the village\'s bench, '
    + 'the tavern\'s stools and bench, the library\'s armchair): E on the seat pointed at, walked to, sat on its top, '
    + 'every joint within its range, up first when asked to act; --poses a sheet from round him (in full in '
    + '`commands/sit.md`)',
  help: 'an idle hero\'s sit on a log or a stone: walked to from 3 m off, sat on his side of it, his hips on its '
    + 'top, his feet down or hanging as its height has them, every joint within its range, glancing round; then '
    + 'asked to act, a tap and a key held: up first each time, a tap left undone, a held key done once he\'s up',
  options: {
    seats: {
      kind: 'list',
      usage: 'a,b',
      help: 'the seats tried: log, stone, column, fire, brazier, the village\'s bench, and in its '
        + 'houses the records\' stool, the tavern\'s barstool and tavernbench, the library\'s armchair and the '
        + 'chessboards\' seats: chessstool (the tavern\'s), and the high-backed chesschair (the library\'s), '
        + 'shopchair and homechair (all by default)',
    },
    poses: {
      kind: 'switch',
      help: 'no measures: the hero sat, each way of holding his gear on each seat, numbered pictures from three '
        + 'sides (with --holdings, those named alone: "Two axes")',
    },
    film: {
      kind: 'switch',
      help: 'no measures: each seat\'s sit filmed from beside it, down and up again, an mp4 each in out/sit/film '
        + '(with --holdings, each way named of holding his weapons)',
    },
    holdings: {
      kind: 'list',
      usage: 'all',
      help: 'no pictures: every way he can hold his weapons on every seat (or those named: maul,"two of"), one line a '
        + 'sit, on one page booted cold (lab check --commands sit deals them to pages side by side)',
    },
    tries: {
      kind: 'text',
      usage: 'name.field=v|...',
      help: 'with --holdings, each sit once for each of these --tune values, a | between them, all on the one page '
        + '(each names the same fields: a value stays set till the next)',
    },
    shard: { kind: 'text', usage: 'k/n', help: 'with --holdings, the k-th of n shares of the sits' },
    round: {
      kind: 'switch',
      help: 'no pictures: E pressed from 12 ways round every seat of each kind, from near and far, and why he did '
        + 'not sit (--canary: the fires\' flames solid to the mouse, so a log past the campfire\'s is lost)',
    },
    reach: {
      kind: 'switch',
      help: 'a seat sat on from beside it alone (the library armchair): pointed at from 1.5 m off, no outline, '
        + 'no prompt and E does nothing; from beside it, outlined with its prompt and E sits him (--canary: its '
        + 'reach taken away, so every seat has the same 12 m)',
    },
    frames: { kind: 'switch', help: 'list every frame his skirts jerked as he sat (their first 40)' },
    trace: {
      kind: 'text',
      usage: 'piece',
      help: 'list a carried piece frame by frame (shield, Greatsword...): how far it went and turned, held or not',
    },
    canary: { kind: 'switch', help: 'plant a fault the measure must catch: his body raised off the seat as he sits' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  check(options) {
    // (a sit reads nothing of the fight, the bosses or the other heroes, whose warm-ups were 40 s of a 62 s boot)
    if (options.holdings) options.cold ??= true;
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      seats: options.seats,
      frames: Boolean(options.frames),
      holdings: options.holdings,
      shard: options.shard,
      tries: options.tries?.split('|').map((name) => ({ name, tune: tunesFrom(name) })),
      round: Boolean(options.round),
      reach: Boolean(options.reach),
      trace: options.trace,
      canary: Boolean(options.canary),
      poses: Boolean(options.poses),
      film: Boolean(options.film),
    };
    return side.picturedCommand('sit', command);
  },
  finish(results, options, session) {
    if (options.film) {
      const said = [...results].map(([, result]) => result?.text).filter(Boolean);
      return [filmWritten(results, session.outFor('sit'), FILM_RATE), ...said].join('\n');
    }
    return textWithMoments(results, session.outFor('sit'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

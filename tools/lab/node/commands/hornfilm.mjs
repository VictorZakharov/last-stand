// `npm run lab -- hornfilm`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab hornfilm`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Odo\'s memory of the night the old wall fell (his attic quest\'s film), shot by shot: '
    + 'each held at its start, middle and end, '
    + 'who should be seen in frame and no camera inside a '
    + 'thing, then played and skipped',
  help: 'the film of Odo\'s memory: a sheet of each shot at its start, its middle and its end; that those a shot is '
    + 'about are in the frame, that no camera stands inside anything, that its set asks for ten lights and no late '
    + 'pipeline; then played through (--play) with its captions, and E held skips it back to the attic. '
    + '--close pictures the horn and the people alone. --canary hides those a shot is about: each must be missed',
  options: {
    shots: {
      kind: 'list', usage: 'a,b', default: 'all',
      help: 'only these shots, by name (father, torches, breach, cart...)',
    },
    at: { kind: 'list', usage: 'a,b', default: '0.05,0.5,0.95', help: 'the shares of each shot it is held at' },
    close: { kind: 'switch', help: 'the horn and the people close up instead' },
    play: { kind: 'switch', help: 'played through at 60 fps, its captions and its end read, then skipped' },
    film: { kind: 'switch', help: 'the whole of it filmed, in out/hornfilm/film' },
    canary: { kind: 'switch', help: 'those each shot is about hidden: every shot must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const asked = {
      shots: options.shots.filter((name) => name !== 'all'), at: options.at.map(Number),
      close: Boolean(options.close), play: Boolean(options.play),
      film: Boolean(options.film), canary: Boolean(options.canary),
    };
    return options.film ? side.picturedCommand('hornFilm', asked) : side.command('hornFilm', asked);
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('hornfilm'));
    return textWithMoments(results, session.outFor('hornfilm'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

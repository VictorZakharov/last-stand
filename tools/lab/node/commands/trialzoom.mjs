// `npm run lab -- trialzoom`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the frame rate of `--film`'s clip (a picture every third frame of the game's 60) */
const FILM_RATE = 20;

/** `lab trialzoom`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'the wheel turned in from where the camera starts, in a run in the crypt and the Thornwood, the village, ' +
    "the Trials' tunnel, Stone Chamber and Guardian's Deep, from above and over the shoulder (a pinch zooms by " +
    "the same way): a few notches must bring it in, and from above it must reach the game's closest zoom; the " +
    'chamber pictured as he comes in and a few notches in; then the chamber and the Deep from above zoomed out as ' +
    'far as they go, at stands round the island each turned four ways, read by rays: no frame may show over 0.5% ' +
    'outside the cavern (nothing, the rock\'s outside, anything past its reach; "when zoomed out too far, seeing ' +
    'junk"), the three worst views pictured; and at those stands and before the tunnel\'s mouth, none may show ' +
    'over 0.5% of the island\'s floor covered by anything stood before it ("you only fixed part"), `--cover` that ' +
    'alone; `--canary` puts the chamber\'s zoom as it was, held from where it starts and out to 1.3 ("cannot zoom ' +
    'in the camera in top down"), and its walls cut as they were, each of which must be caught; ' +
    "with --cover, the room's cut read frame by frame from over his shoulder to above: what it takes away must " +
    'fade over a moment ("can we make all geometry show/thin like a fade?"), its canary the cut at once; --film ' +
    'films him walked out of the tunnel from above, where the arch went in a frame, into ' +
    'out/trialzoom/film/fade.mp4; ' +
    '--same reads the tunnel from above at its farthest zoom and its closest, at each stand turned four ways: what ' +
    'the room cuts and draws must be the same ("this is top down, and this is top down, but zoomed, why are they ' +
    'different?"), and every ghost and fade copy drawn its nearest layer alone ("also wth is this?"); its canaries ' +
    "the room cut from the camera's own eye and the engine's layers off; --rock pictures the tunnel from above " +
    "with its rock cut by the houses' rule (a cover over floors of many heights) beside the room's own cut, " +
    'each saying how much of him it shows, which the rule must not lessen',
  help:
    "the wheel turned in from where the zoom starts, the Trials' rooms among the places; their outside " +
    'from above, zoomed out',
  options: {
    cover: { kind: 'switch', help: 'only what stands over the island\'s floor from above, zoomed out' },
    same: { kind: 'switch', help: 'only the tunnel from above at both ends of the zoom, and its ghosts\' layers' },
    rock: { kind: 'switch', help: 'the tunnel from above, its rock cut by the houses\' rule beside its own cut' },
    spots: {
      kind: 'switch',
      help: 'only the spots play found wrong, from above, each turned round, a few frames in and settled',
    },
    share: {
      kind: 'text',
      usage: 'k/n',
      help: 'with --spots, its k-th share of n, the spots dealt by their turns (`lab check` runs each a job)',
    },
    only: { kind: 'text', usage: 'text', help: 'with --spots, only the spots whose name holds it' },
    film: { kind: 'switch', help: 'film him walked out of the tunnel from above, the room\'s cut fading' },
    canary: {
      kind: 'switch',
      help: 'the chamber\'s zoom as it was (held from its start, out to 1.3) and its walls cut as they were, '
        + 'to be caught',
    },
    ...COMMON_OPTIONS,
  },
  // (a check runs its parts on pages kept for its own parts: each walks into the chamber from the village afresh, and
  // a page booted for each part spent 70 to 137 s of four sessions' boots for 20 to 80 s of reading; on a page
  // kept from trialzoom's spots, trialtunnel's eyes read 1.43% of the chamber from above where 2.82% is its own)
  keepsPage: 'own',
  each(side, options) {
    const film = Boolean(options.film);
    const same = Boolean(options.same);
    const rock = Boolean(options.rock);
    const spots = Boolean(options.spots);
    const share = shareOf(options.share, spots);
    const only = onlyOf(options.only, spots);
    const canary = Boolean(options.canary);
    const asked = { canary, cover: Boolean(options.cover), film, same, rock, spots, share, only };
    return side.command('trialZoom', asked);
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('trialzoom'), FILM_RATE);
    return textWithMoments(results, session.outFor('trialzoom'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

/** `--only text` read: the spots whose name holds it, or null for them all. */
function onlyOf(text, spots) {
  if (text === undefined) return null;
  if (!spots) throw labError('trialzoom --only: with --spots');
  return String(text);
}

/** `--share k/n` read: the spots' k-th share of n, or null for them all. */
function shareOf(text, spots) {
  if (text === undefined) return null;
  const match = /^(\d+)\/(\d+)$/.exec(text);
  const index = match ? Number(match[1]) : 0;
  const count = match ? Number(match[2]) : 0;
  if (!spots || index < 1 || index > count) throw labError(`trialzoom --share: k/n with --spots, not ${text}`);
  return { index, count };
}

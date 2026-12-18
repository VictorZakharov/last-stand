// `npm run lab -- musicstream`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab musicstream`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each track\'s Opus chunks as this browser decodes them (every join and the loop\'s seam against the '
    + 'track) and a 5 s visit streamed: the bytes before its first sound and over the visit, the samples it holds',
  help: 'each music track\'s chunks decoded by the browser\'s own Opus decoder and checked at every join and its '
    + 'loop\'s seam, as `npm run music -- joins` checks them on ffmpeg\'s (a join off by a sample, or louder in its '
    + 'error than either side, is heard); then a visit to the track streamed by the game\'s own player: heard within '
    + '10 s, at most 64 KB fetched before its first sound, 160 KB over 5 s of it (the two chunks ahead with it), '
    + '8 MB decoded at once; and the page held 5 s mid-track, the track heard again after',
  options: {
    tracks: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'candlelit-homestead', 'candlelit-library',
        'cave-iron-crown-siege', 'cave-shaft-of-light', 'chamber-awakening', 'crypt-motif',
        'gift-from-above', 'merchants-cozy-satchel',
        'quiet-beginnings', 'ruins-awakening', 'ruins-waiting', 'shadowed-dusk', 'sunlit-battle',
        'the-inns-best-dance',
      ],
      get default() { return this.choices.join(', '); },
      help: 'the tracks, in turn',
    },
    canary: {
      kind: 'switch',
      help: 'plant faults the checks must catch: every other chunk read 37 samples late, and the visit played from '
        + 'the whole MP3',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('musicStream', { tracks: options.tracks, canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

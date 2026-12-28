// `npm run lab -- castlegarden`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, fixtureFrom, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab castlegarden`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the hero walked out to Highwarden\'s garden on his first visit: its plants are there before he '
    + 'sees them or grow up in sight, and no bed changes its shape before his eyes',
  help: 'the walk to the garden\'s gate by the browser\'s own clock: where he was as its plants came in, and '
    + 'how; then out among the beds, each that changes its shape for the distance drawn both ways',
  options: {
    canary: {
      kind: 'switch',
      help: 'the plants there at a stroke, the beds before him swapped for their shapes from afar, and gone for a '
        + 'frame: each must be caught',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('castleGarden', { canary: Boolean(options.canary), view: options.view ?? 'third',
      fixture: fixtureFrom(options) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

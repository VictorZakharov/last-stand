// `npm run lab -- housebar`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab housebar`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a house walked into the first time, its folk not yet seated (a cold boot): the loading bar under '
    + '"Opening ..." must be drawn filling as the house is readied, not left empty (`--canary`: the house tells the '
    + 'bar nothing)',
  help: 'booted cold, each house with folk (the tavern, Odo\'s, the house of records) entered from the village; '
    + 'every frame until the hero is inside, how full the bar is told it is and how full the engine draws it, and '
    + 'how long the wait took by the clock of the browser',
  options: {
    canary: { kind: 'switch', help: 'the house tells the bar nothing, as it did: the empty bar must be found' },
    picture: {
      kind: 'switch',
      help: 'the first house pictured with its bar part way (that house is then not judged)',
    },
    ...COMMON_OPTIONS,
  },
  // (cold: the lab's own boot seats every house's folk)
  check(options) {
    options.cold = true;
  },
  each: (side, options) =>
    side.command('houseBar', { canary: Boolean(options.canary), picture: Boolean(options.picture) }),
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('housebar')),
  textOf: asText,
  pictures: picturePairs,
  problemsOf: problemsIn,
};

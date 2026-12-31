// `npm run lab -- trialstatues`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialstatues`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the two Wardens carved into the stone chamber's far wall: each statue's triangles, its parts as the " +
    'builder records them (hood, face, sleeves, clasped hands, belt and clasp, cloak, the plinth and its ' +
    'runes...) each ' +
    'held present, the two held to stand in poses of their own, each pictured close from the rim; `--canary` builds ' +
    'one again without its belt, which must be caught',
  help: "the Wardens' statues: their triangles, their parts, their poses",
  options: {
    canary: { kind: 'switch', help: 'a Warden built without its belt: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('trialStatues', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('trialstatues'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

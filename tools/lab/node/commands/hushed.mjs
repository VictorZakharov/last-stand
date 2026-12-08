// `npm run lab -- hushed`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab hushed`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a charged skill\'s held sound (Stormcall\'s gathering, the bow\'s draw) let go when its cast is cut off '
    + 'by the effects being cleared (a room walked into, a fight begun, the hall), as when the cast is let go; '
    + '`--canary` holds a cast on and must see its sound still playing',
  help: 'begins each charged skill\'s charge as it begins in play, on a stand-in caster mid-cast, clears the '
    + 'effects and counts the live voices held with no end before and after (src/core/audio.ts heldVoices). '
    + 'Stormcall\'s charge played on for good once a clear disposed its watcher (Kenneth\'s round 15)',
  options: {
    canary: {
      kind: 'switch',
      help: 'the effects left alone: every charge\'s sound must still be held',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('heldSounds', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

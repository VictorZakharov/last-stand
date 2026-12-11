// `npm run lab -- discovery`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab discovery`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Trials\' discovery scenes once for the player, not once a hero (round 25, src/game/discovered.ts): '
    + 'the first hero\'s key turned plays the ruins\' waking; another hero picked on the hero selection screen, his '
    + 'own key turned, opens the door at once and goes down with no cutscene; read again from storage as a reload '
    + 'reads it, none again; forgotten by `G.trialsQuest.forgetDiscovered`, it plays again; the chamber woken by '
    + 'one hero is awake for the next; a browser with no list takes it from every hero\'s quest. `--canary` keeps '
    + 'the flag a hero\'s own: the second hero\'s turn must play it again',
  help: 'the discovery scenes once for the player',
  options: {
    canary: { kind: 'switch', help: 'the flag kept a hero\'s own: it must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('discovery', { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

// `npm run lab -- ruinswake`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab ruinswake`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ruins behind the hall dormant till the Sunken Key turns (round 20): dormant, no rune lit, no light up '
    + 'the stair, the lanterns dark, the door shut and E held there sending him to Hollis; the key in hand, its '
    + 'prompt; the awakening\'s every shot held at its middle by the cutscene\'s clock and pictured, its shot the one '
    + 'the shot list says, none past 5 s, the hero posed; E held for real beginning it, Space skipping it with the '
    + 'door left open; then alive, every rune lit, the lanterns lit, the portal turning. `--canary` draws the dormant '
    + 'ruins awake and lets go of the stair\'s lock: both must be caught',
  help: 'the ruins dormant, the Sunken Key\'s prompt, the awakening shot by shot, the ruins woken',
  options: {
    canary: { kind: 'switch', help: 'the dormant ruins drawn awake and the lock let go: both must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('ruinsWake', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('ruinswake'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

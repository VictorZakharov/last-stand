// `npm run lab -- biomeintro`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab biomeintro`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a battleground\'s first-visit scene (game/biomeIntro.ts), in the Crypt and the Thornwood: it plays on the '
    + 'first run only, holds the countdown, puts the HUD, the hero and his gear away and keeps the frame under a '
    + 'brightness and a flash limit; a held E skips it and the hero, the HUD and the views come back; each pictured '
    + 'at fixed moments (`--canary`: E unheard, which the skip check must miss)',
  help: 'the Crypt\'s and the Thornwood\'s first-visit scenes: once, the skip by a held E, what\'s put away and given back',
  options: {
    canary: { kind: 'switch', help: 'E unheard by the scene, which the skip check must miss' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    return side.command('biomeIntroHere', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('biomeintro'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};

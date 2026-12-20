// `npm run lab -- aiheroes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** the levels, as src/data/aiHeroes.ts names them (`AI_LEVEL_ORDER`) */
const LEVELS = ['easy', 'medium', 'hard', 'expert'];

/** `lab aiheroes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a Versus room\'s AI hero (entities/heroBrain.ts) played at each level in three rounds of 20 s against '
    + 'a ring of husks and voidlings, his Health held: what he dealt, felled and lost and his casts a level a line, '
    + 'each level trading (dealt less lost) better than the one under it, Expert as Hard within 5% '
    + '(`--canary`: every level Medium\'s brain); `--blows`: the bosses\' attacks played at an AI hero, each '
    + 'taking his Health (`--canary`: his driver taken away; in full: commands/aiheroes.md)',
  help: 'the AI heroes\' levels (AI_LEVELS): each played in three rounds against eight foes risen round him on the '
    + 'fixed clock, the same seeds at every level, and ranked by what he dealt less the Health he lost; a hero that '
    + 'dealt or cast nothing, or kept away and dealt little, is a problem (--class ranger, mage, warrior)',
  options: {
    levels: {
      kind: 'list',
      usage: 'a,b',
      choices: LEVELS,
      help: `the levels played (${LEVELS.join(', ')}; every one by default)`,
    },
    blows: {
      kind: 'switch',
      help: 'the bosses\' attacks played at an AI hero instead, each to take his Health (page/aiHeroBlows.ts)',
    },
    canary: {
      kind: 'switch',
      help: 'every level played with Medium\'s brain (with --blows: the AI hero\'s driver taken away): '
        + 'the check must catch it',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      levels: options.levels ?? [],
      canary: Boolean(options.canary),
      blows: Boolean(options.blows),
    };
    return side.command('aiHeroes', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

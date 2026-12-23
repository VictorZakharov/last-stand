// `npm run lab -- aiheroes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { join } from 'node:path';
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { besideRunBefore, playedTwice } from '../fightTapes.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** the levels, as src/data/aiHeroes.ts names them (`AI_LEVEL_ORDER`) */
const LEVELS = ['easy', 'medium', 'hard', 'expert'];

/** The result with its fights played twice held to each other; the canary's (a draw more in each second playing) must
 *  part. */
function heldToSecond({ text, problems, tapes, again }, canary) {
  const { lines, problem } = playedTwice(tapes, again);
  const said = [text, ...lines];
  if (!canary) return { text: said.join('\n'), problems: problem ? [...problems, problem] : problems };
  if (!problem) return { text: said.join('\n'), problems: ['canary: a draw more in a fight went unseen'] };
  return { text: [...said, `canary caught: ${problem}`].join('\n'), problems: [] };
}

/** `lab aiheroes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a Versus room\'s AI hero (entities/heroBrain.ts) played at each level in eight rounds of 20 s against '
    + 'a ring of husks and voidlings, his Health held: what he dealt, felled and lost and his casts a level a line, '
    + 'each level gaining (dealt less lost) on the one under it by more than the gain\'s spread '
    + '(`--canary`: every level Medium\'s brain); `--blows`: the bosses\' attacks played at an AI hero, each '
    + 'taking his Health (`--canary`: his driver taken away; in full: commands/aiheroes.md)',
  help: 'the AI heroes\' levels (AI_LEVELS): each played in eight rounds against eight foes risen round him on the '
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
    parts: {
      kind: 'choice',
      choices: LEVELS.slice(1),
      usage: 'medium|hard|expert',
      help: 'what each of a level\'s settings is worth: the level under it given them one at a time, over the same '
        + 'rounds (page/aiHeroParts.ts)',
    },
    without: { kind: 'switch', help: 'with --parts: the level itself, one setting at a time put back to the lower\'s' },
    settings: { kind: 'list', usage: 'skills,picks', help: 'with --parts: these settings alone' },
    rounds: { kind: 'number', usage: 'n', help: 'the rounds each level plays (all eight by default)' },
    deal: {
      kind: 'number',
      usage: 'n',
      help: 'eight other rounds, their seeds and turns that deal\'s own: whether an order holds past the usual eight',
    },
    deals: {
      kind: 'number',
      usage: 'n',
      help: 'the deals of eight rounds each level plays (one by default, which tells only a level that trades worse '
        + 'than the one under it; three hold each to gain on it)',
    },
    tape: {
      kind: 'switch',
      help: 'each fight written down frame by frame (out/aiheroes) and laid beside the run before it: the first '
        + 'frame they part at, what moved and what drew a random number there',
    },
    twice: {
      kind: 'switch',
      help: 'every fight played again, each after another than before: it must come out the same, frame for frame '
        + '(with --canary: a random number more drawn in the second, which must be seen)',
    },
    canary: {
      kind: 'switch',
      help: 'every level played with Medium\'s brain (with --blows: the AI hero\'s driver taken away): '
        + 'the check must catch it',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  check(options) {
    // (neither keeps its fights frame by frame: asked for both, the run played to its end and then threw)
    const other = options.parts ? '--parts' : options.blows ? '--blows' : null;
    const kept = options.twice ? '--twice' : options.tape ? '--tape' : null;
    if (other && kept) throw labError(`aiheroes: ${other} keeps no fight frame by frame, so not with ${kept}`);
  },
  async each(side, options, session) {
    const command = {
      fixture: fixtureFrom(options),
      levels: options.levels ?? [],
      canary: Boolean(options.canary),
      blows: Boolean(options.blows),
      tape: Boolean(options.tape),
      twice: Boolean(options.twice),
      parts: options.parts,
      without: Boolean(options.without),
      settings: options.settings,
      rounds: options.rounds,
      deal: options.deal,
      deals: options.deals,
    };
    const result = await side.command('aiHeroes', command);
    if (options.twice) return heldToSecond(result, command.canary);
    if (!options.tape) return result;
    const name = `${side.isRepo ? '' : 'main-'}${options.class ?? 'ranger'}${command.canary ? '-canary' : ''}.json`;
    const lines = besideRunBefore(join(session.outFor('aiheroes'), name), result.tapes);
    return { text: [result.text, ...lines].join('\n'), problems: result.problems };
  },
  textOf: asText,
  problemsOf: problemsIn,
};

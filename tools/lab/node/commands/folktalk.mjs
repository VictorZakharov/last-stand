// `npm run lab -- folktalk`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab folktalk`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "each of the village's folk talked to and pictured: what he says and offers, the replies up as the card " +
    'opens, his words short (`--canary` holds the replies back).',
  help:
    "each of the village's folk talked to by E in his room and pictured, in each state his card has: the report " +
    "lists " +
    'what he says and offers, and fails where the replies come late, he runs on, or a reply leaves the window or ' +
    "lies under the card's ×",
  options: {
    resident: { kind: 'text', usage: 'id', help: 'Visit one Highwarden resident and offer a suggestion.' },
    film: { kind: 'switch', help: 'Film a resident hearing the suggestion and a later visit.' },
    canary: { kind: 'switch', help: 'hold the replies back as the card opens, which must be found' },
    touch: { kind: 'switch', help: 'in touch mode: each reply and the × a finger\'s size too' },
    ...COMMON_OPTIONS,
  },
  each(side, { resident, film, canary, touch }) {
    if (film && !resident) throw Error('Pick a Highwarden resident with --resident to record both visits.');
    return side.command('folkTalk', { resident, film: !!film, canary: !!canary, touch: !!touch },
      { ms: resident ? (film ? 220000 : 88000) : 245000, at: 'Talking to ' + (resident || 'all residents') });
  },
  finish(results, options, session) {
    const dir = session.outFor('folktalk');
    return options.film ? [...results].map(([, r]) => asText(r)).concat(filmWritten(results, dir, 20)).join('\n')
      : textWithPictureFiles(results, dir);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

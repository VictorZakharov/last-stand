// `npm run lab -- carry`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** `lab carry`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'measures the carried bow',
  help: 'the ranger\'s carried bow against his body through a carry\'s round',
  options: {
    canary: { kind: 'switch', help: 'plant faults the measure must catch' },
    frames: { kind: 'switch', help: 'list every frame with a clip: its phase, what crossed what, how deep' },
    film: { kind: 'switch', help: 'film the whole carry, shot and stow from beside the bow at 30 fps' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: true,
  each(side, options) {
    const canary = Boolean(options.canary);
    return side.command('carry', { fixture: fixtureFrom(options), canary, frames: Boolean(options.frames),
      film: Boolean(options.film) });
  },
  finish: (results, options, session) => options.film
    ? [...results].map(([, r]) => asText(r)).concat(filmWritten(results, session.outFor('carry'), 30)).join('\n')
    : results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n'),
  textOf: asText,
  problemsOf: problemsIn,
};

import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

export default {
  summary: 'War Table solo 1v1 and 2v2 hero duels, from the controls through live casts and team damage '
    + 'to scoring, rematch and cleanup (`--canary`: turn an ally hostile for one hit)',
  help: 'play both War Table AI team sizes and check gates, targeting, damage, rewards and return',
  options: {
    canary: { kind: 'switch', help: 'move a teammate to the wrong side for one hit and catch it' },
    film: { kind: 'switch', help: 'play for real with the first skill and film at normal speed, 20 fps' },
    teams: { kind: 'choice', usage: '1v1|2v2', choices: ['1v1', '2v2'], help: 'play just this team size' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { teams, film = false, canary = false } = options;
    if (film && canary) throw new Error('aiduel: use --canary separately from --film for an unaltered fight');
    const ms = film ? teams ? 120000 : 210000 : 90000;
    return side.command('aiDuel', { teams, film, canary }, { ms, at: 'War Table hero duels' });
  },
  finish(results, options, session) {
    if (options.film) {
      const report = [...results].map(([, result]) => asText(result));
      return [...report, filmWritten(results, session.outFor('aiduel'), 20)].join('\n');
    }
    return textWithPictureFiles(results, session.outFor('aiduel'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

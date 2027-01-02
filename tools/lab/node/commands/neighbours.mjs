import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

export default {
  summary: 'Speak with the fountain neighbours, ask about work, then leave them to talk to each other',
  help: 'Check registration, conversation controls and memory in the live village.',
  options: {
    area: { kind: 'choice', usage: 'square|hall|wall|gate|yard|rowan|cedric|berel|athol',
      choices: ['square', 'hall', 'wall', 'gate', 'yard', 'rowan', 'cedric', 'berel', 'athol'],
      help: 'Visit the square, hall, wall, gate, sparring yard or a particular wagon driver in the receiving bay.' },
    film: { kind: 'switch', help: 'Record full exchanges at 20 fps.' },
    voiced: { kind: 'choice', choices: ['work', 'order'], usage: 'work|order',
      help: 'Record the selected work answer or Odo’s delivery confirmation with live sound.' },
    touch: { kind: 'switch', help: 'Check every question is large enough to tap.' },
    join: { kind: 'switch', help: 'Approach one neighbour during a conversation and ask for their attention.' },
    offer: { kind: 'choice', usage: 'first|second', choices: ['first', 'second'],
      help: 'Offer help, give one of two suggestions and visit again to hear the outcome.' },
    canary: { kind: 'switch', help: 'Dismiss the speaker as the player asks about work.' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { area = 'square', film = false, canary = false, offer, join = false } = options;
    if (options.voiced && (film || join || offer || options.touch || area === 'gate' ||
      (options.voiced === 'order' && options.area))) throw Error('Use --voiced alone or --voiced work with an actor.');
    if (!['square', 'hall', 'wall', 'gate'].includes(area) && (join || offer)) {
      throw Error('The recruits and wagon drivers are on short breaks. Use the ordinary visit.');
    }
    if (join && (area === 'wall' || offer)) throw Error('Use --join with a pair in the square or hall.');
    if (area === 'gate' && (join || offer)) throw Error('The gate visit observes the two sentries.');
    const reunion = film && offer && area !== 'wall' ? 110000 : 0;
    const visit = { area, film, canary, offer, join, touch: !!options.touch, voiced: options.voiced };
    const base = film ? 150000 : options.voiced === 'order' ? 75000 : 48000;
    return side.command('neighbours', visit,
      { ms: base + (area !== 'square' || offer ? 60000 : 0) + reunion,
        at: 'Neighbours ' + (options.voiced === 'order' ? 'shop' : area) });
  },
  finish(results, options, session) {
    const suffix = options.offer ? '-offer' : options.join ? '-join' : '';
    if (options.voiced) {
      const dir = session.outFor('neighbours-voice');
      mkdirSync(dir, { recursive: true });
      const label = options.voiced === 'order' ? 'odo' : options.area ?? 'square';
      return [...results].map(([side, result]) => {
        if (!result.clip) return asText(result);
        const path = join(dir, side.filePrefix + label + '.webm');
        writeFileSync(path, Buffer.from(result.clip, 'base64'));
        return asText(result) + '\n' + path;
      }).join('\n');
    }
    const dir = session.outFor('neighbours-' + (options.area ?? 'square') + suffix);
    if (options.film) return [...results].map(([, r]) => asText(r)).concat(filmWritten(results, dir, 20)).join('\n');
    return textWithPictureFiles(results, dir);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

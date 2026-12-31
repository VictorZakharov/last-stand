// `npm run lab -- talk`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab talk`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'the talks with Brother Hollis and Odo as a player has them: in full in ' +
    '[`commands/talk.md`](commands/talk.md).',
  help:
    "the talks with the library's Brother Hollis and with Odo as a player has them: what's said up as the card opens " +
    '(a nod to it, his face up to the hero), every way to pick ' +
    "(a tap, the arrows and Enter, the mouse, a number's key, the card's × clicked and tapped), the visit kept " +
    "in the profile, " +
    "the card and replies within the window, and the frame's cost with the card up; and looking round while " +
    "talking (a drag turns the " +
    'third-person camera, the first-person look eases onto his face and wanders a little, walking holds half pace)',
  options: {
    canary: {
      kind: 'switch',
      help:
        "take the words from the card as it opens, push the card off the window, put back the kit's old hit " +
        "order under which the " +
        "card's × closed nothing, and turn each of the folk's portraits' heads off the camera, each of which must be " +
        'found',
    },
    doors: { kind: 'switch', help: 'record the three exits with live voices and effects in out/talk/doors' },
    greetings: { kind: 'choice', choices: ['odo', 'bertram', 'hollis'], usage: 'villager',
      help: 'film three invitations and check that each chess greeting plays once' },
    resign: { kind: 'choice', choices: ['odo', 'bertram', 'hollis'], usage: 'villager',
      help: 'film a confirmed resignation, goodbye and return to chess with live audio' },
    rooms: { kind: 'switch', help: 'only how a voice rings in each house and each room of the castle (some 30 s of the '
      + 'whole check); with --canary, its canaries' },
    voices: { kind: 'choice', choices: ['odo', 'bertram', 'hollis'], usage: 'villager',
      help: 'record a distance comparison and the approach to chess in out/talk/voices' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.resign) return side.command('chessExit', { id: options.resign, canary: !!options.canary },
      { ms: 46000, at: 'recording the chess table' });
    const id = options.greetings ?? options.voices;
    if (id) return side.command('voiceClips', { id, greetings: !!options.greetings },
      { ms: options.greetings ? 75000 : 55000, at: 'filming a villager' });
    if (options.doors) return side.command('doorClips', {}, { ms: 65000, at: 'recording the village doors' });
    return side.command('talk', { canary: Boolean(options.canary), rooms: Boolean(options.rooms) });
  },
  // (its moments written: the card at a first meeting, the briefing, the ×'s presses)
  finish(results, options, session) {
    if (options.resign && options.canary)
      return results.map(([side, result]) => side.name + '\n' + asText(result)).join('\n\n');
    if (!options.doors && !options.voices && !options.greetings && !options.resign)
      return textWithMoments(results, session.outFor('talk'), session.browser);
    const dir = join(
      session.outFor('talk'),
      options.resign ? 'resign' : options.greetings ? 'greetings' : options.voices ? 'voices' : 'doors'
    );
    mkdirSync(dir, { recursive: true });
    for (const [side, result] of results) {
      for (const [room, data] of Object.entries(result.clips)) {
        writeFileSync(join(dir, side.filePrefix + room + '.webm'), Buffer.from(data, 'base64'));
      }
    }
    return results.map(([side, result]) => side.name + '\n' + asText(result)).join('\n\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

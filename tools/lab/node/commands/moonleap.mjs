// `npm run lab -- moonleap`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab moonleap`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ranger\'s Moonleap cast as the player casts it, Nockshots tapped through the float at husks under '
    + 'her way (her time aloft and top, where she lands, the headshot mark, moon arrows and their headshots, a '
    + 'strike that must miss her aloft and a bolt that must not)',
  help: 'the ranger\'s Moonleap cast as the player casts it (key 3 held over a point 16 m ahead, let go), Nockshots '
    + 'tapped through the float at the nearest of three husks under her way, the aim on its head; her time aloft '
    + 'off its duration, her top under 4 m, a landing outside the arena, in a prop or past her reach, no headshot '
    + 'mark over a husk, a shot aloft that flew as a plain arrow, no headshot, a husk\'s strike landing on her '
    + 'aloft or a bolt missing her are problems: tools/lab/out/moonleap (--class ranger)',
  // (`check --every`'s command line: the ranger's leap)
  audit: ['--class', 'ranger'],
  options: {
    pictures: { kind: 'switch', help: 'picture the leap\'s moments from above and over the shoulder (=false: none)' },
    canary: {
      kind: 'switch',
      help: 'take her aloft state away each frame she floats: the strike landing, the mark missing and plain '
        + 'arrows must each be caught',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      pictures: options.pictures !== false,
      canary: Boolean(options.canary),
    };
    return side.command('moonleap', command);
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('moonleap'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

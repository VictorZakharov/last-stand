// `npm run lab -- colossus`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** The fault `--canary` plants: none, `size` (the bare switch) or `bound`. */
function canaryOf(value) {
  if (!value) return null;
  if (value === true || value === 'size') return 'size';
  if (value === 'bound') return 'bound';
  throw new Error(`--canary: size or bound, not ${JSON.stringify(value)}`);
}

/** `lab colossus`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the warrior's Colossus Form cast by its key (docs/agents/colossus-form.md): every warrior skill there " +
    "was still his and the keys' defaults as they were; he grows to its size over its time and never shrinks as he " +
    'grows, a blow hurts him its share, no stun takes, his blow reaches and deals its share more, the camera pulls ' +
    'back, a step throws a husk at his feet within its knock, steps never closer than its least, and at its end his ' +
    'size, his blow, a blow taken, the camera and the stun exactly as before, no pipeline first asked for in it; ' +
    "through his eyes he grows by its share alone; pictured as the player sees it (`--screen` a phone's) in the " +
    "third and first person; a co-op host's bound on his hits (`hitMost`) is the slams' share over his own in the " +
    'form alone, and exactly his own before and after (`--canary`: his size left a tenth over at the end; ' +
    "`--canary=bound`: his hits held to the slams' bound out of the form too, as every warrior's once was: each must " +
    'be caught)',
  help:
    "the warrior's Colossus Form (--class warrior) cast and played out in the third view and through his eyes: " +
    'its growth, what it changes, a step on a husk, steps walked, a slam, its end restored exactly; pictures in ' +
    'tools/lab/out/colossus',
  audit: ['--class', 'warrior'],
  options: {
    film: { kind: 'switch', help: 'record a fight at 30 fps in out/colossus/film (--view third or first)' },
    pictures: { kind: 'switch', help: 'picture its moments as the player sees them (=false: the numbers alone)' },
    canary: {
      kind: 'switchOrText',
      usage: 'size|bound',
      help: 'size (the bare --canary): his size left a tenth over his own at its end; bound: his hits held to the '
        + 'slams\' bound out of the form too. Each must be caught',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
  },
  each(side, options) {
    const command = {
      fixture: fixtureFrom(options),
      film: Boolean(options.film),
      pictures: options.pictures !== false,
      canary: canaryOf(options.canary),
    };
    return side.command('colossusForm', command);
  },
  finish(results, options, session) {
    if (options.film) return filmWritten(results, session.outFor('colossus'), 30);
    return textWithPictureFiles(results, session.outFor('colossus'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

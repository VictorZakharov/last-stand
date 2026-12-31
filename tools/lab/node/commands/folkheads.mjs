// `npm run lab -- folkheads`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab folkheads`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'Bertram and Odo each in the head grown for him: pictured close from each side in every fineness ' +
    "and whole, his neck read in his collar, his skin read for holes, his head against his shoulders, Odo's hat " +
    "on it (`--cost` times each, `--chess` watches each at his board, `--slow` holds back what he's drawn with).",
  help:
    "the tavern's Bertram and the shop's Odo in the heads grown for them off the page, each fineness " +
    ' pictured close from the same four sides; the foot of his neck must stay under his ' +
    "collar's edge, go down into it all the way round, and his skin stay inside it as he looks ahead, down, up " +
    "and to either side, his skin must have no hole, his head must suit his " +
    "shoulders, and Odo's hat must sit round his brow with no air under its brim (Hollis: `scholar --grown`)",
  options: {
    bodies: {
      kind: 'switch',
      help: 'instead, each of the three whole from four sides: at his work, walking to his chess board, stood ' +
        'at it and sat; the soles of those in a body made for them on the floor',
    },
    canary: {
      kind: 'switch',
      help: 'his neck lifted out of his collar, his neck cut away over it, his skin torn at the nape, his head ' +
        'made small and his hat held up, each to be found (`--cost`: him hidden)',
    },
    cost: {
      kind: 'switch',
      help: "instead, what each costs, Hollis too: his triangles and his geometry, shown and held, his pose a " +
        "frame, what he adds to his room's frame",
    },
    chess: {
      kind: 'switch',
      help: "instead, each at his chess board: he blinks there, and his head is drawn as finely as he's seen " +
        "(`--canary`: his head left unstepped)",
    },
    slow: {
      kind: 'choice',
      choices: ['late', 'refused'],
      usage: 'how',
      help: "instead, Bertram on a device that takes a minute over what his head is drawn with, or refuses it: " +
        "his door opens all the same, and he isn't seen with till it can all be drawn (`--canary`: made at once)",
    },
    work: {
      kind: 'switch',
      help:
        'instead, Bertram and Odo through the jobs they lower themselves for: their clothes are told of no ' +
        'chair there, ' +
        'where they have none (`--canary`: one put under each)',
    },
    who: {
      kind: 'choice',
      choices: ['bertram', 'odo', 'hollis'],
      usage: 'villager',
      help: 'one of them alone (Hollis: with `--bodies`)',
    },
    sizes: {
      kind: 'list',
      usage: 'n,...',
      help: 'him whole with his head these many times as large too, for choosing one (1.1,1.2)',
    },
    webgl2: { kind: 'switch', help: 'on Bulwark’s WebGL2 backend, which draws the lightest grown head alone' },
    ...COMMON_OPTIONS,
  },
  // (cold: the lab's own boot seats every house's folk, their heads on)
  check(options) {
    if (options.slow) options.cold = true;
  },
  each: (side, options) =>
    side.command(
      'folkHeads',
      {
        canary: Boolean(options.canary),
        cost: Boolean(options.cost),
        chess: Boolean(options.chess),
        bodies: Boolean(options.bodies),
        work: Boolean(options.work),
        slow: options.slow ?? null,
        who: options.who ?? null,
        sizes: (options.sizes ?? []).map(Number),
      },
      { ms: 120_000, at: 'growing the folk' }
    ),
  finish: (results, options, session) => textWithPictureFiles(results, session.outFor('folkheads')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

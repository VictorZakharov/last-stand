// `npm run lab -- crossing`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab crossing`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'whether every foe of a crowd sets off after a hero across the arena: foes stood against the wall all the '
    + 'way round and against each side of every prop, in each biome, the ones that stay where they are named, and any '
    + 'that stands in the wall',
  help: 'foes stood against the wall all the way round (and knocked at it) and against each side of every prop, the '
    + 'hero at one end of the arena and then the other: each foe far from him must have set off after him in 3 s, and '
    + 'none may stand in the wall; --canary leaves the cells too narrow for a body with no way out, which must be '
    + 'caught',
  options: {
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'forest'],
      default: 'crypt,forest',
      help: 'the biomes: crypt, forest',
    },
    foe: { kind: 'text', usage: 'kind', default: 'husk', help: 'the kind of foe (husk by default)' },
    canary: { kind: 'switch', help: 'no way out of the cells too narrow for a body: it must be found' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const { biomes, foe } = options;
    return side.command('crossing', { biomes, foe, canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

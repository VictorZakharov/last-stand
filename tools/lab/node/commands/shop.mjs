// `npm run lab -- shop`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab shop`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Odo\'s Wares as its goods are made, the hero put straight into the shop (no door, no village): each of its '
    + 'wares pictured close up (the bow wall, the weapon rack, the shields, the armour, the sacks and cloth, the '
    + 'strongbox, the lanterns) and the shop as the player sees it over the shoulder and from above; its draws, '
    + 'triangles and vertex bytes held to a budget; each thing hung on a wall read by rays against the wall as drawn '
    + 'behind it (off it, or sunk into it), and each thing resting on a peg, a shelf or the scrolls under it read down '
    + 'onto what holds it',
  help: 'Odo\'s shop\'s wares: pictured, its cost and its hung things read',
  options: {
    canary: {
      kind: 'switch',
      help: 'stand a heavy ball in the room, move a hung thing off its wall and another into it, and lift a resting '
        + 'thing off its pegs, each of which must be found',
    },
    shots: {
      kind: 'list',
      usage: 'a,b',
      help: 'only the close-ups with one of these in their name, nothing read (`none`: the readings alone); '
        + 'everything by default',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('shop', { canary: Boolean(options.canary), shots: options.shots ?? [] });
  },
  // (its moments written: the close-ups and the shop as seen)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('shop'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

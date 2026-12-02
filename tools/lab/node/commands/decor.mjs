// `npm run lab -- decor`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab decor`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: "Odo's curios (a hero with commons, magics and a legendary walks into his shop: every spot showing a "
    + 'piece, none twice, each on its stand; E at one opening the card within the window at its price; Buy taking the '
    + "least of the stash that pays and no legendary, the curio his and saved, the card's size held, the spot bare "
    + "and unusable; back just before its restock still bare, back after it stocked with a piece the slot doesn't "
    + 'own; in the house of records the piece bought shown on its display spot, then every piece owned, the most shown '
    + "on the room's own furniture (the mantel, the bookcases' tops, the desk), each resting on its spot's top "
    + 'with furniture under all of it, every part on another down to its holder, none in another, none near a trophy; '
    + 'the placement menu by E at the mantel: a stored curio onto a held spot, saved and shown, one past the most '
    + "refused, Put away, the menu's size held; no pipeline made; both rooms counted and pictured, the furniture "
    + 'walking up and from above, the menu, each piece shown close up); `--canary` puts the piece bought back on its '
    + "spot, stocks it early, lifts a piece off its spot, puts a ninth out and leaves the menu's move unsaved.",
  help: "Odo's curios bought with gear, his restock after its time and not before, the curios on the house of records' "
    + 'own furniture and the placement menu, each piece resting on its spot; pictured in both rooms',
  options: {
    canary: {
      kind: 'switch',
      help: 'plant a fault in each check (a piece put back, stocked early, lifted; a ninth shown; a move unsaved)',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('decor', { canary: Boolean(options.canary) });
  },
  // (its moments written: the shop, the card, the house of records each way, the menu, each piece close up)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('decor'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

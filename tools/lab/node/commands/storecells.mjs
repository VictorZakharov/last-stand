// `npm run lab -- storecells`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { fixtureFrom, asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab storecells`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    'move an item each way at the chest, load again and bank into full stores: every other item stays in its ' +
    'cell, the weakest alone let go; `--canary` draws the grids sorted by rarity again',
  help:
    "at the chest, with both stores laid out in no rank's order: drags an inventory item onto an empty stash cell, " +
    'Shift-right-clicks a stash item back, drags within the inventory onto an empty cell and onto an item and ' +
    'from the ' +
    'stash onto an inventory item (the grid it goes to lit while held, pictured), loads the hero again and ' +
    'banks an ultimate into 40/40, reading both ' +
    'grids as drawn after each. Every item but the one moved must stand in the cell it had; the drag lands on the ' +
    'cell it was let go on, the click in the first free; the bank lets go the weakest alone, its spoil in that cell.',
  options: {
    canary: {
      kind: 'switch',
      help: 'draw the grids sorted by rarity again (STORE_CELLS.kept off), which must be caught',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  keepsPage: 'own',
  each(side, options) {
    return side.command('storeCells', { fixture: fixtureFrom(options), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('storecells'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

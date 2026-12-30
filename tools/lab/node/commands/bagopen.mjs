// `npm run lab -- bagopen`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab bagopen`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the frame the bag (the inventory, I) opens or shuts in, by its parts, against a frame in which nothing '
    + 'happens: what the game writes to its page, the styles and layout of the page after it, the sheets of the '
    + 'panels followed, their texts painted and sent, the draw; on the square and in the yard, the middle of 9 '
    + 'turns each; the styles of the page held to a share of a known restyle (`--canary`: the stowed panels made '
    + 'inert, as they were), the counts to ceilings',
  help: 'what the frame costs in which the bag opens or shuts (src/ui/menus.ts openPanels), besides the bottom '
    + 'bar (lab barshow): the writes of the game to its page, the styles and layout of the page brought up to '
    + 'date after them (the browser does so in that frame whoever asks first), each named part of the frame '
    + '(src/perf/frameParts.ts), the styles the frame itself pays for by who asked, and the page again after it, '
    + 'each against a quiet frame with the bag shut and with it open, by the clock of the browser (not the same '
    + 'twice: a reading for a quiet machine). Held: the styles of the page after the writes, under 0.6 of what '
    + 'styling the elements of the panels again costs on the same page then; and as ceilings the elements of the '
    + 'page written, the nodes of the sheets followed, the changes sent to the engine, the pictures painted and '
    + 'the asks of the styles of the page, in the frame of the event',
  options: {
    scroll: { kind: 'switch', help: 'ten rapid wheel reversals in a full inventory with the stash open, then alone' },
    webgl2: { kind: 'switch', help: 'open and close the inventory on the WebGL2 renderer' },
    canary: {
      kind: 'switch',
      help: 'the stowed panels made inert as the bag opens and shuts, as openPanels once did: the styles of the '
        + 'page must read over their share at each of the four events',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('bagOpen', { scroll: Boolean(options.scroll), canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

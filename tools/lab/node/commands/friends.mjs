// `npm run lab -- friends`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab friends`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "co-op's friends end to end, three games against a saves service and a relay of the lab's own (a friend " +
    'code typed by the keyboard through the dialog written afresh and a click away, sent by Enter, the game hearing ' +
    "none of its keys; asked and accepted, a friend's room joined from the list, a room's friends in its right " +
    "column (one in the room said so), an invite sent by one click there, Invited after and the list the same " +
    "height, and joined from its toast, a room kept " +
    "from friends shown with no Join, every picture's text checked for text drawn over other text and its lists' " +
    'columns for one edge each, nothing moved as a request comes; `--canary` a request counted as a friendship, a ' +
    "hidden room shown, the room's cards laid out as before #700's review, the rows' buttons sized by what they " +
    "hold and the note's and the badge's room let go, the code's field written empty, the room's friends taken out)",
  help:
    "co-op's friends end to end, three games against a saves service and a co-op relay of the lab's own: " +
    "cloud save accounts made by each page's passkey, a friend code typed and its request accepted from its row, " +
    "a friend's private room shown online in the list and joined from it, a friend invited with one click from " +
    "the room's friends beside its party and " +
    'the invite joined from its toast, a room kept from friends shown with no Join; pictures in out/friends/<screen>',
  options: {
    canary: {
      kind: 'switch',
      help:
        "start the saves service counting a request as a friendship and showing hidden rooms, and lay the room's " +
        "cards out with their text run on, and empty the friend code's field each time the dialog is written, " +
        "and take out a room's friends",
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    // (a saves service and a relay of the lab's own: their packages installed by npm ci --prefix server/saves and
    // server/relay)
    const { runFriends } = await import('../friends.mjs');
    return runFriends(side, { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

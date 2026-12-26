// `npm run lab -- lobbystart`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asReturn } from '../asReturn.mjs';
import { heldToBoth } from '../lobbyTwice.mjs';

/** The page opened again as a return, and its lobby measured. */
async function lobbyOnce(side, canary) {
  await asReturn(side);
  return side.command('lobbyStart', { canary });
}

/** `lab lobbystart`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a return\'s lobby from its reveal, frame by frame, till nothing is left to do behind it: the page '
    + 'reloaded as a player opens the game again, each frame stepped and drawn and timed by the browser\'s clock (the '
    + 'game\'s frame, the queue\'s building, each warm-up\'s slices after it), over its first 2 s, to 10 s and after; '
    + 'the most work behind the lobby a frame at most 25 ms (past it, opened once more: a problem if slow both times), '
    + 'and the fight\'s foes left till something needs them '
    + '(`--canary`: every hero built whole behind it)',
  help: 'a return\'s lobby from its reveal, as the player meets it: the page booted, then reloaded with its storage '
    + 'kept, so his skills and the fight\'s shaders are asked for behind the lobby and its queue still builds the '
    + 'heroes; each frame stepped and drawn, the browser let go for the warm-ups\' slice of it, and timed by the '
    + 'browser\'s clock (the game\'s frame, the queue\'s building, each warm-up\'s slices), over its first 2 s, to '
    + '10 s and after; the most work behind the lobby a frame at most 25 ms, the slowest slices named; a '
    + 'return with a frame past it is opened once more, and fails if that one has one too',
  options: {
    canary: { kind: 'switch', help: 'every hero queued behind the lobby built whole, in one piece of one frame, '
        + 'as before: must be caught' },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    const canary = Boolean(options.canary);
    const first = await lobbyOnce(side, canary);
    return first.slow ? heldToBoth(first, await lobbyOnce(side, canary)) : first;
  },
  textOf: asText,
  problemsOf: problemsIn,
};

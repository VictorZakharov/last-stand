// `npm run lab -- fightservice`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab fightservice`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the dedicated server end to end: two games against a co-op relay and the fight service of the lab's " +
    "own (server/relay with its fight token, server/fight/service.mjs on the server's build), every step the " +
    "page's own clicks: a room for two opened with Dedicated server ticked, the service's yes in the room's " +
    "view, a player's socket posing as the server passed over, the guest let into the room for two with the " +
    "server in it, a run's fight the server's on both games (every foe a copy), the room's worker ended once " +
    "both left; a run on the server with the service replaced mid-fight: the run goes on, the host's game taking " +
    'the fight over; a run on the server with the service stopped as a deploy stops it: the run stays the old ' +
    "server's to its end, then the room gets the new server; a run on the server with the relay itself replaced " +
    "as a deploy replaces it: no link lost, the run still the server's, a joiner through the new relay in the " +
    'room, the old relay ended once the room is left; then the service busy by its headroom: the host ' +
    'told why, its game running the fight. `--canary` starts the relay counting the server as a player, the ' +
    'service taking every room and leaving its rooms at once when stopped, the old relay closing at once, and ' +
    'the run ' +
    'ending as the server goes ' +
    '(in full in `commands/fightservice.md`)',
  help:
    "the dedicated server end to end against a relay and a fight service of the lab's own: a room with " +
    'Dedicated server ticked, its run fought on the service, and a busy service refusing one (once: npm ci ' +
    '--prefix server/relay)',
  options: {
    canary: {
      kind: 'switch',
      help: 'start the relay counting the server as a player and the service taking every room whatever its headroom '
        + 'and leaving its rooms at once when stopped, and close the old relay at once',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    // (a relay of the lab's own and the fight service on the server's build, built as the command runs)
    const { runFightService } = await import('../fightService.mjs');
    return runFightService(side, { canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};

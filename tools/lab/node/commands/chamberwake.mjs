// `npm run lab -- chamberwake`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the canaries it plays */
const CANARIES = ['asleep', 'beam', 'smooth', 'look', 'dance', 'head', 'frame', 'stow', 'home', 'spin', 'turns'];

/** `lab chamberwake`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    '`--rim` checks the turn toward the tower and the crystal lights alone. Otherwise, the Stone Chamber asleep ' +
    'till his first way down, then woken to its song (round 21): asleep, the shards ' +
    "lying on the altar, the Wardens and towers under the water, no fall, seam, beam or cleft; the beam's first " +
    "frame within one frame of the song's hit (34.011 s, stepped a frame at a time); every shot held at its middle " +
    'and pictured, its shot the one the list says, none past 5 s, the hero posed; the still cut; walked to the ' +
    "tunnel's mouth for real, which begins it, and E held skipping it (a press of Space alone skipping " +
    "nothing); then awake, and each of the stone's tricks. " +
    "Round 22: a rising tower smooth on a song clock stepped as the browser's, his head within 40 degrees of what " +
    'each shot shows, every shard off its heap together and all circling him in the dance. Round 23: his head ' +
    'never past 28 degrees off his chest, turning faster than 90 a second or rolled past 6, and nothing he carries ' +
    "shown, frame by frame through it all; every shot's frame not near black (its perceived lightness 0.05 or " +
    'more) with the hero in it where it shows him; the shards let go into their orbits with neither their place ' +
    "nor their spin jumping, frame by frame. Round 24: through each trick and the waking's dance no shard " +
    'turning faster than 1.6 rad a second in a trick (3.5 in the dance, righted as it rises off its heap), nor more ' +
    'than 0.75 turns a trick and 2.5 in the dance. Round 25: through each trick and the dance no shard going round ' +
    "the shards' middle faster than the cap on the stone's turns (a turn in 3 s), nor the black hole's whirl, and " +
    "neither's speed changing by more than 0.35 rad a second in a frame. " +
    '`--canary asleep` draws the asleep chamber awake, `beam` moves ' +
    'the beam a quarter second, `smooth` reads the clock raw, `look` leaves his head alone, `dance` wakes the shards ' +
    'one by one, `head` turns his head as round 22 did, `frame` turns every camera away and darkens the frame, ' +
    "`stow` puts his gear away by the pose's weight alone, `home` snaps the shards' spin to their orbits' as " +
    "round 22 did, `spin` spins the tricks' shards by the game's clock as round 23 did, `turns` turns the stone " +
    'as it did before the cap: each must be caught',
  help: "the chamber asleep, the beam on the song's hit, its waking shot by shot, the chamber awake and its tricks",
  options: {
    rim: { kind: 'switch', help: 'only the tower head turn and the rim crystals lighting from dark' },
    canary: { kind: 'choice', choices: CANARIES, usage: CANARIES.join('|'), help: 'a fault that must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const canary = options.canary ?? null;
    return side.command('chamberWake', { canary, rim: Boolean(options.rim) });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('chamberwake'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

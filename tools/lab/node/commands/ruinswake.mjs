// `npm run lab -- ruinswake`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the canaries it plays */
const CANARIES = ['dormant', 'smooth', 'look', 'wait', 'head', 'frame', 'stow', 'vanish', 'skip'];

/** `lab ruinswake`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the ruins behind the hall dormant till the Sunken Key turns (round 20): dormant, no rune lit, no light up '
    + 'the stair, the lanterns dark, the door shut and E held there sending him to Hollis; the key in hand, its '
    + 'prompt; the awakening\'s every shot held at its middle by the cutscene\'s clock and pictured, its shot the one '
    + 'the shot list says, none past 5 s, the hero posed; E held for real beginning it, Space skipping it with the '
    + 'door left open; then alive, every rune lit, the lanterns lit, the portal turning. Round 22: a flying stone\'s '
    + 'steps smooth on a song clock stepped as the browser\'s, his head within 40 degrees of what each shot shows, no '
    + 'music after it by the ruins and the village\'s once he walks off. Round 23: his head never past 28 degrees '
    + 'off his chest, turning faster than 90 a second or rolled past 6, and nothing he carries shown, frame by frame '
    + 'through it all; every shot\'s frame not near black (its perceived lightness 0.05 or more) with what it shows '
    + '(the hero, the key) in it. `--canary dormant` draws the dormant ruins awake and lets go of the lock, `smooth` '
    + 'reads the clock raw, `look` leaves his head alone, `wait` turns the ruins\' waiting song off, '
    + '`head` turns his head as round '
    + '22 did, `frame` turns every camera away and darkens the frame, `stow` puts his gear away by the pose\'s weight '
    + 'alone, `vanish` hides the rubble as it was, `skip` lets a press skip it at once: each must be caught. '
    + 'Round 27: a press of Space alone skips nothing, E held skips it, its prompt drawn and filling. '
    + 'Round 26: the rubble floating out of the stair, '
    + 'read frame by frame by the cutscene\'s clock: never hidden on its way, turning under the stone\'s cap, its '
    + 'steps smooth, never through the stair\'s walls, and by its end out of the stair and its door and resting on '
    + 'what\'s under it; the ruins alive pictured at noon too, from the court, the door and above',
  help: 'the ruins dormant, the Sunken Key\'s prompt, the awakening shot by shot, the ruins woken',
  options: {
    canary: { kind: 'choice', choices: CANARIES, usage: CANARIES.join('|'), help: 'a fault that must be caught' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('ruinsWake', { canary: options.canary ?? null });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('ruinswake'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

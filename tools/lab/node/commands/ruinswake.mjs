// `npm run lab -- ruinswake`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn, textWithMoments, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the canaries it plays */
const CANARIES = [
  'dormant', 'smooth', 'look', 'wait', 'head', 'frame', 'stow', 'vanish', 'skip', 'lead', 'seal', 'sparks',
];

/** A film's run in lines: what each side read of it (where the key stood on screen), then the mp4s written. */
function filmSaid(results, dir) {
  const read = [...results].map(([side, result]) => `${side.filePrefix}${result?.text ?? 'nothing read'}`);
  return [...read, filmWritten(results, dir)].join('\n');
}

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
    + 'what\'s under it; the ruins alive pictured at noon too, from the court, the door and above. '
    + 'The woken gate\'s arch has stone all along its ring, its third stone hidden each run as a canary (from play, '
    + '"arch is visually broken": that stone was never laid); `--arch` reads and pictures it alone, '
    + '`--shots 3,5` those shots alone, each pictured whole in a file of its own. '
    + 'Close on the lock (shot 4), read frame by frame as the seal lights: the door\'s light rising with the rune, '
    + 'never at once, its carving kept and the rune seen (`--canary seal` lights it as it was, all at once). '
    + 'As the seal breaks (shot 5), its sparks seen at the lock, not held up over the door (`--canary sparks` drops '
    + 'them to the village\'s ground, as they fell). '
    + '`--film` plays the waking as a player begins it, its camera on its springs, and films the key carried to the '
    + 'lock (4.5 to 13.5 s) as an mp4, the key read clear of the frame\'s edge in every frame of the shot that follows '
    + 'it; `--film --canary lead` takes the camera\'s lead on the key away, which must be caught',
  help: 'the ruins dormant, the Sunken Key\'s prompt, the awakening shot by shot, the ruins woken',
  options: {
    canary: { kind: 'choice', choices: CANARIES, usage: CANARIES.join('|'), help: 'a fault that must be caught' },
    arch: { kind: 'switch', help: 'the woken gate\'s arch alone, read for gaps and pictured (under a minute)' },
    shots: { kind: 'numbers', usage: '3,5', help: 'these of the waking\'s shots alone, read and pictured (a minute)' },
    film: { kind: 'switch', help: 'film the key carried down the stair to the lock, in out/ruinswake/film' },
    stones: { kind: 'switch', help: 'with --film: the gate\'s stones flying home (15 to 23 s) in its place' },
    webgl2: { kind: 'switch', help: 'on Bulwark\'s WebGL2 fallback, which moves the particles on the CPU' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.canary === 'lead' && !options.film) throw new Error('--canary lead is the film\'s: give --film');
    return side.command('ruinsWake', {
      canary: options.canary ?? null,
      film: Boolean(options.film),
      stones: Boolean(options.stones),
      arch: Boolean(options.arch),
      shots: options.shots ?? null,
    });
  },
  finish(results, options, session) {
    if (options.film) return filmSaid(results, session.outFor('ruinswake'));
    if (options.shots) return textWithPictureFiles(results, session.outFor('ruinswake'));
    return textWithMoments(results, session.outFor('ruinswake'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
};

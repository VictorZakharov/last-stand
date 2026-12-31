// `npm run lab -- trialscenes`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The game and audio lab share time zero. Pipe JPEGs straight to ffmpeg so
 * a full scene doesn't leave hundreds of stills in the output directory. */
function sceneMovie(results, dir, gift) {
  const folder = join(dir, 'film'), lines = [];
  mkdirSync(folder, { recursive: true });
  for (const [side, result] of results) {
    const base = join(folder, side.filePrefix + (gift ? 'guardian-gift' : 'hollis'));
    const frames = result.moments.map(({ tiles }) => Buffer.from(tiles[0].png.split(',')[1], 'base64'));
    writeFileSync(base + '.wav', Buffer.from(result.audio, 'base64'));
    const extra = [];
    if (gift) {
      const at = result.moments.findIndex(frame => frame.label.startsWith('gift-'));
      if (at < 0 || result.problems.length) throw new Error('Incomplete gift recording: ' + result.problems.join(', '));
      // The crumble plays at 0.67 s into the fall, after the 18-frame lead-in.
      const delay = Math.round((at * 1000) / 30);
      extra.push(
        '-i',
        'src/audio/music/gift-from-above.mp3',
        '-filter_complex',
        '[1:a]adelay=1270:all=1[impact];[2:a]adelay=' +
          delay +
          ':all=1[score];' +
          `[impact][score]amix=inputs=2:normalize=0,apad=whole_dur=${frames.length / 30}[mix]`,
        '-map',
        '0:v',
        '-map',
        '[mix]'
      );
      lines.push(result.text + ', music begins at frame ' + at);
    }
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-framerate',
        '30',
        '-f',
        'mjpeg',
        '-i',
        'pipe:0',
        '-i',
        base + '.wav',
        ...extra,
        '-vf',
        'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709',
        '-colorspace',
        'bt709',
        '-c:v',
        'libx264',
        '-threads',
        '4',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '17',
        '-maxrate',
        gift ? '5200k' : '3000k',
        '-bufsize',
        gift ? '6500k' : '4000k',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        base + '.mp4',
      ],
      { input: Buffer.concat(frames), timeout: 60000 }
    );
    lines.push(`${frames.length} frames at 30 fps with audio in ${base}.mp4`);
  }
  return lines.join('\n');
}

/** `lab trialscenes`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the Trials' Hollis key scene and victory scene, each played as a player plays it and read frame by frame: " +
    'the key handed over in the library (the card closes, the key shows, every caption comes, the panels hide, a ' +
    'smooth camera, an end at its length, E held skips it, a second hero gets the key with no scene, forgotten ' +
    'it plays ' +
    "again) and the trial won (the scene follows the win with its captions, the Deep's way out reads Ascend, the way " +
    'back follows, E held skips it); each pictured at its shots. `--canary` leaves cuts unmarked: both ' +
    "scenes' cameras must be caught; no frame over 100 ms and no late pipeline in either (`--stall` puts one " +
    "in: it must be seen); " +
    "`--film` films each scene's highlight. `--eyes key|ruins|chamber|trial` checks the full hero from first " +
    'person and the return to gameplay (`--film` records the whole sequence, `--canary` puts the arms back)',
  help: "the Hollis key scene and the Trial's victory scene",
  options: {
    eyes: {
      kind: 'choice',
      choices: ['key', 'ruins', 'chamber', 'trial'],
      usage: 'key|ruins|chamber|trial',
      help: 'start in first person and check the hero throughout the scene and back in play',
    },
    gift: {
      kind: 'switch',
      help: 'test high gear and the skill ceremony, or film the fall and ceremony with music using --film',
    },
    key: { kind: 'switch', help: 'check just the Sunken Key handoff and Hollis’s speech poses' },
    canary: { kind: 'switch', help: 'cuts left unmarked: both scenes\' cameras must be caught' },
    stall: { kind: 'switch', help: 'a 150 ms stall put into one frame of each scene: the frame check must see it' },
    film: {
      kind: 'switch',
      help: 'film both highlights, or with --key the entire handoff with audio, in out/trialscenes/film',
    },
    ...COMMON_OPTIONS,
  },
  async each(side, options) {
    if (options.eyes) {
      return side.picturedCommand('trialScenes', {
        eyes: options.eyes, film: Boolean(options.film), canary: Boolean(options.canary), stall: false,
      });
    }
    if ((options.key || options.gift) && options.film) {
      const gift = Boolean(options.gift);
      const scene = await side.picturedCommand('trialScenes', {
        key: !gift,
        gift,
        film: true,
        canary: false,
        stall: false,
      });
      const audio = await side.command('sound', {
        sounds: [gift ? 'crumble' : 'hollis'],
        clips: false,
        canary: false,
      });
      return { ...scene, audio: audio.wavs[0].base64, problems: [...scene.problems, ...audio.problems] };
    }
    return side.command('trialScenes', {
      gift: Boolean(options.gift),
      key: Boolean(options.key),
      canary: Boolean(options.canary),
      stall: Boolean(options.stall),
      film: Boolean(options.film),
    });
  },
  finish(results, options, session) {
    if (options.eyes && options.film) return filmWritten(results, session.outFor('trialscenes'), 20);
    if ((options.key || options.gift) && options.film)
      return sceneMovie(results, session.outFor('trialscenes'), options.gift);
    if (options.film) return filmWritten(results, session.outFor('trialscenes'));
    return textWithMoments(results, session.outFor('trialscenes'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

// `npm run lab -- trialintro`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab trialintro`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the Deep's boss intro (round 23), Begin pressed and read frame by frame once he's down: 6 to 8 s, every " +
    "guardian asleep, struck-proof and unmoved through it, the fight off, him unhurt; each one's eyes and runes lit " +
    "as drawn by its end and the first wake a while after; its shots' guardians in frame, the camera slow, clear " +
    'of them and the floor, no dark frame, a picture a shot; again with less motion (still shots) and skipped by ' +
    "E held (over at once, all lit, the fight on); no frame lit between the way down's black and its first shot; " +
    "`--canary` starts the fight's clock with it, so a Sentinel wakes through it, and lights the way on his own view " +
    'before it: both must be caught',
  help: "the Deep's boss intro over the kneeling guardians",
  options: {
    canary: { kind: 'switch', help: 'the fight\'s clock from the intro\'s start: a Sentinel woken through it' },
    film: { kind: 'switch', help: 'record the intro and both live wakes at 30 fps in out/trialintro/film' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.film && options.canary) throw new Error('Film the live intro without --canary');
    if (options.film) return side.picturedCommand('deepIntro', { canary: false, film: true });
    return side.command('deepIntro', { canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    if (options.film) {
      const dir = join(session.outFor('trialintro'), 'film'), lines = [];
      mkdirSync(dir, { recursive: true });
      for (const [side, report] of results) {
        if (!report.moments.length || report.problems.length) return report.problems.join('\n');
        const file = join(dir, side.filePrefix + 'guardians.mp4');
        const frames = report.moments.map(({ tiles }) => Buffer.from(tiles[0].png.split(',')[1], 'base64'));
        execFileSync('ffmpeg', [
          '-y', '-loglevel', 'error', '-framerate', '30', '-f', 'mjpeg', '-i', 'pipe:0',
          '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709', '-colorspace', 'bt709',
          '-c:v', 'libx264', '-threads', '4', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-crf', '17',
          '-maxrate', '4800k', '-bufsize', '6400k', '-movflags', '+faststart', file,
        ], { input: Buffer.concat(frames), timeout: 30000 });
        lines.push(report.text, frames.length + ' frames at 30 fps in ' + file);
      }
      return lines.join('\n');
    }
    return textWithMoments(results, session.outFor('trialintro'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

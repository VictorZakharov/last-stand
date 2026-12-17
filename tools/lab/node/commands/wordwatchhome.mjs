import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'Homestead Wordwatch',
  summary: 'find the home table, invite seven guests and play Wordwatch at home',
  options: {
    film: { kind: 'switch', help: 'record a practice game as an MP4' },
    reactions: { kind: 'switch', help: 'film the four voiced reactions at the home table with stereo sound' },
    canary: { kind: 'switch', help: 'send a hidden seal to a reader, which the check must catch' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.reactions) return side.command('wordwatchhome', { reactions: true });
    return side.picturedCommand('wordwatchhome', { film: !!options.film, canary: !!options.canary });
  },
  finish(results, options, session) {
    const out = session.outFor('wordwatchhome');
    if (options.reactions) {
      mkdirSync(out, { recursive: true });
      return results.flatMap(([side, report]) => report.films.map(({ id, frames, wav }) => {
        const base = join(out, side.filePrefix + id);
        writeFileSync(base + '.wav', Buffer.from(wav, 'base64'));
        // Frame the face between the table HUD bars. Lift the isolated effects for the preview.
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(report.fps),
          '-vcodec', 'mjpeg', '-i', 'pipe:0', '-i', base + '.wav', '-vf', 'crop=trunc(iw/2)*2:trunc(ih*.354)*2',
          '-c:v', 'libx264', '-threads', '2', '-crf', '17', '-pix_fmt', 'yuv420p', '-af', 'volume=10dB',
          '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', base + '.mp4'],
        { input: Buffer.concat(frames.map(frame => Buffer.from(frame, 'base64'))), timeout: 15000 });
        return base + '.mp4';
      })).join('\n');
    }
    return options.film ? filmWritten(results, out, 20) : textWithMoments(results, out, session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

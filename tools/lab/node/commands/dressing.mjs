// `npm run lab -- dressing`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab dressing`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'what dresses the tavern\'s walls and beams, the hero put straight into the room (no door, no village): '
    + 'its mantel\'s cups, the herbs over the bar, the bar\'s bottles, its lanterns and its shelves against the '
    + 'wall\'s posts, and its table candles in their chambersticks (flat on the table, the taper seated), pictured '
    + 'close up and as the player stands in the room',
  help: 'the tavern\'s mantel, herbs, bottles, lanterns and shelves: read and pictured',
  options: {
    candles: { kind: 'switch', help: 'film the chess candle and measure the travel of its tip' },
    film: { kind: 'switch', help: 'film Pip singing and hopping in the tavern, with stereo audio' },
    canary: {
      kind: 'switch',
      help: 'plant a fault in each reading, each of which must be found',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    if (options.candles && options.film) throw new Error('choose --candles or --film');
    return side.command('dressing', {
      canary: Boolean(options.canary), film: Boolean(options.film), candles: Boolean(options.candles),
    });
  },
  // (its moments written: the close-ups and the room)
  finish(results, options, session) {
    if (options.film || options.candles) {
      const dir = session.outFor('dressing');
      mkdirSync(dir, { recursive: true });
      return results.map(([side, report]) => {
        if (report.problems.length) return asText(report);
        const base = join(dir, side.filePrefix + (options.candles ? 'candles' : 'hearthfinch'));
        if (report.wav) writeFileSync(base + '.wav', Buffer.from(report.wav, 'base64'));
        // Solo preview without the tavern mix. Lift the quiet calls for playback only.
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(report.fps),
          '-vcodec', 'mjpeg', '-i', 'pipe:0', ...(report.wav ? ['-i', base + '.wav'] : []),
          '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-threads', '2', '-crf', '18',
          '-pix_fmt', 'yuv420p', ...(report.wav ? ['-af', 'volume=10dB', '-c:a', 'aac', '-b:a', '160k'] : []),
          '-movflags', '+faststart', base + '.mp4'],
        { input: Buffer.concat(report.frames.map(frame => Buffer.from(frame, 'base64'))), timeout: 25000 });
        return side.name + ': ' + report.text + '\n' + base + '.mp4';
      }).join('\n');
    }
    return textWithMoments(results, session.outFor('dressing'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

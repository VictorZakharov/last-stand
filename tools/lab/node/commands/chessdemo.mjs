import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';

export default {
  summary: 'save a sample rating, reopen the table and play the opening against Odo',
  help: 'Check the saved Chess.com rating and the first two moves at the shop, without a network lookup.',
  options: {
    ...COMMON_OPTIONS,
    film: { kind: 'switch', help: 'record numbered JPEGs at 20 fps under out/chessdemo' },
    link: { kind: 'switch', help: 'use a signed-in account and a simulated public profile proof' },
    chairs: { kind: 'switch',
      help: 'at the castle keep\'s table: click a chair and play, then sit on each with E' },
    reactions: { kind: 'switch', help: 'check seated lips and sounds at all five chessboards' },
    venue: { kind: 'choice', choices: ['tavern', 'merchant', 'library', 'home', 'castleKeep'],
      usage: 'tavern|merchant|library|home|castleKeep',
      help: 'limit --reactions to this board, with --film for a close-up MP4' },
    canary: { kind: 'switch',
      help: 'forget the rating between visits (--reactions: a clap dropped; --chairs: their floor lost) '
      + 'and require the check to notice' },
  },
  check(options) {
    if (options.chairs && options.venue && options.venue !== 'castleKeep') {
      throw labError('chessdemo --chairs is the castle keep\'s table alone: --reactions takes a --venue');
    }
  },
  async each(side, options, session) {
    if (options.chairs) {
      return side.command('chessChairs', { canary: !!options.canary }, {
        ms: 120_000, at: 'sitting down at the chess table', setBy: 'chessdemo.mjs',
      });
    }
    if (options.reactions) {
      const report = await side.command('chessReactions', { film: !!options.film, canary: !!options.canary,
        venue: options.venue }, {
        ms: (options.venue === 'castleKeep' ? 150_000 : options.venue ? 60_000 : 215_000) + (options.film
          ? 45_000 : 0), at: 'playing seated gestures', setBy: 'chessdemo.mjs',
      });
      if (report.film) {
        const { frames, fps, wav } = report.film;
        const dir = session.outFor('chessdemo');
        mkdirSync(dir, { recursive: true });
        const base = join(dir, (side.sha ? 'main-' : '') + 'reactions' + (options.venue ? '-' + options.venue : ''));
        writeFileSync(base + '.wav', Buffer.from(wav, 'base64'));
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
          '-vcodec', 'mjpeg', '-i', 'pipe:0', '-i', base + '.wav', '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v', 'libx264', '-threads', '2', '-crf', '21', '-pix_fmt', 'yuv420p', '-af', 'volume=10dB',
          '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', base + '.mp4'],
        { input: Buffer.concat(frames.map(frame => Buffer.from(frame, 'base64'))), timeout: 15000 });
        report.text += '\n' + base + '.mp4';
        delete report.film;
      }
      return report;
    }
    if (options.film) {
      const dir = session.outFor('chessdemo');
      mkdirSync(dir, { recursive: true });
      const cdp = await side.page.context().newCDPSession(side.page);
      let index = 0;
      // Include the browser's native editor as well as the engine's panels. Stream one frame at a time.
      await side.page.exposeFunction('__chessFrame', async () => {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
        const file = (side.sha ? 'base-' : 'pr-') + String(index++).padStart(4, '0') + '.jpg';
        writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
      });
    }
    return side.command('chessDemo', { film: !!options.film, canary: !!options.canary, link: !!options.link }, {
      ms: options.film ? 112_000 : 20_000, at: 'opening a match in the shop', setBy: 'chessdemo.mjs',
    });
  },
  finish(results, options, session) {
    if (options.chairs) return textWithMoments(results, session.outFor('chessdemo'), session.browser);
    return results.map(([, report]) => asText(report)).join('\n');
  },
  textOf: asText, problemsOf: problemsIn, pictures: picturePairs,
};

// `npm run lab -- attic`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the most a film may take (ms): its every frame pictured by the browser */
const FILM_MS = 540_000;

/** The page's film frames written into `folder` as they come: the pattern ffmpeg finds them by. */
async function framesInto(side, folder) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const devtools = await side.page.context().newCDPSession(side.page);
  let index = 0;
  await side.page.exposeFunction('__labAtticFrame', async () => {
    const { data } = await devtools.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    writeFileSync(join(folder, `${String(index++).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  });
  return join(folder, '%05d.jpg');
}

const PARTS = ['climb', 'lead', 'search', 'broken'];
const VIEWS = ['top', 'third', 'first'];

/** `lab attic`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the Hall\'s ladder climbed into its attic and back down, in each view: every hand and foot on its rung, '
    + 'nothing jumping as one scene takes the other\'s place, pictured on the way',
  help: 'the hero walks to the hall\'s ladder and climbs it as a player has him do (E), up into the attic and back '
    + 'down, in each view: how far each held hand and foot is off its rung, how far his body and the camera go in a '
    + 'frame, and that he ends standing where he should; pictures on the way. --canary lets a hand hang off its rung '
    + 'and moves the attic\'s ladder off the hall\'s, both of which must be caught',
  options: {
    parts: {
      kind: 'list', usage: 'a,b', choices: PARTS, default: PARTS.join(','),
      help: 'climb, the ladder alone; lead, Odo from his shop to the attic; '
        + 'search, the attic searched and the horn\'s scene played; '
        + 'broken, each of its held moments cut short by a run, a reload, another hero',
    },
    views: { kind: 'list', usage: 'a,b', choices: VIEWS, default: 'top,first', help: 'the views: top, third, first' },
    every: { kind: 'number', default: 45, help: 'a picture every so many frames of the climb (45)' },
    canary: { kind: 'switch', help: 'a hand off its rung and a scene out of line: both must be found' },
    film: { kind: 'switch', help: 'the parts filmed as they play, with their sound, in out/attic/film.mp4' },
    touch: { kind: 'switch', help: 'the touch controls out, as on a phone (with --screen 844x390@2, say)' },
    ...COMMON_OPTIONS,
  },
  async each(side, options, session) {
    const { parts, views, every } = options, film = Boolean(options.film);
    const asked = { parts, views, every, film, canary: Boolean(options.canary), touch: Boolean(options.touch) };
    if (!film) return side.command('attic', asked);
    const dir = session.outFor('attic'), frames = await framesInto(side, join(dir, 'film'));
    const report = await side.command('attic', asked, { ms: FILM_MS, at: 'filming the attic quest' });
    writeFileSync(join(dir, 'film.wav'), Buffer.from(report.wav, 'base64'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(report.fps), '-i', frames,
      '-i', join(dir, 'film.wav'), '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-threads', '4', '-crf', '23',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart',
      join(dir, 'film.mp4')]);
    delete report.wav;
    return report;
  },
  finish(results, options, session) { return textWithMoments(results, session.outFor('attic'), session.browser); },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};

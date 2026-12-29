// The complete boot for lab wind --film. Capture real compositor frames, including the gaps
// between them while the main thread is busy. The ordinary wind comparison uses the fixed lab clock.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { startFilm } from '../../stalls/film.mjs';
import { answerAvatars } from './avatars.mjs';
import { lowerProcesses, noCapture } from './browser.mjs';

const RATE = 30;
/** how long the village is filmed once the loading screen has left (ms): its name stays 2 s, then the wind takes it */
const VILLAGE_MS = 3200;
/** and with the castle's card left to open: it comes 2.5 s after he's free to walk */
const CARD_MS = 5500;

/** The castle's beta card marked as read, in the page: a new browser's opens over the village before its name goes. */
const castleTold = () => localStorage.setItem('last-stand.beta.castle.told.v1', '1');

/** Record a guarded visit to this side at the requested screen size, through the reveal: a first visit's (`first`), or
 *  with the castle's `card` left to open over the village as its name goes. */
export async function filmLoading(side, { first, card }) {
  const viewport = await side.page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const context = await side.browser.newContext({ viewport });
  try {
    await context.addInitScript(noCapture);
    if (!card) await context.addInitScript(castleTold);
    await side.production.attach(context);
    await answerAvatars(context);
    const cookies = [{ name: 'last-stand-quality', value: 'high', url: side.url }];
    if (!first) cookies.push({ name: 'last-stand-class', value: side.heroClass, url: side.url });
    await context.addCookies(cookies);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    const film = await startFilm(page, { full: true });
    await page.goto(side.url, { waitUntil: 'commit' });
    await lowerProcesses(side.browser);
    await page.waitForSelector('#loading', { timeout: 10000 });
    await page.waitForSelector('body.loaded, #loading.failed', { state: 'attached', timeout: 75000 });
    const error = await page.locator('#loading.failed .ld-sub').allTextContents();
    if (error.length) throw Error([...error, ...errors.slice(-6)].join('\n'));
    await wait(card ? CARD_MS : VILLAGE_MS);
    const shots = await film.stop();
    const origin = await page.evaluate(() => performance.timeOrigin);
    const frames = shots.filter(shot => shot.wall >= origin);
    if (frames.length < RATE) throw Error('Too few compositor frames to show the loading screen');
    return { frames, problems: [], text: `Boot through reveal: ${frames.length} compositor frames` };
  } finally {
    await context.close();
  }
}

/** Write the nearest preceding compositor frame at every tick of a normal-speed video. */
export async function writeLoading(results, dir) {
  mkdirSync(dir, { recursive: true });
  const lines = [];
  for (const [turn, { frames }] of results) {
    const file = join(dir, turn.filePrefix + 'loading.mp4');
    const video = spawn('ffmpeg', [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-vcodec', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-threads', '3', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
      '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-movflags', '+faststart', file,
    ], { windowsHide: true, timeout: 45000, stdio: ['pipe', 'ignore', 'inherit'] });
    const done = once(video, 'close');
    let index = 0;
    const end = frames.at(-1).wall;
    for (let at = frames[0].wall; at <= end; at += 1000 / RATE) {
      while (frames[index + 1]?.wall <= at) index++;
      if (!video.stdin.write(Buffer.from(frames[index].jpeg, 'base64'))) await once(video.stdin, 'drain');
    }
    video.stdin.end();
    if ((await done)[0] !== 0) throw Error('ffmpeg failed to encode the loading screen');
    lines.push(`${file} (${((end - frames[0].wall) / 1000).toFixed(1)} s)`);
  }
  return lines.join('\n');
}

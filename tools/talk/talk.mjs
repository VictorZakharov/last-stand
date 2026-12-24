// `npm run talk`: a talk pictured in his own room on a page with the engine and it alone (stage.ts), at every screen
// the UI is held to, in seconds, or filmed as it opens and answers (`--film`). README.md says how.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'out');
/** how long the page may take to come up (ms) */
const MOST = 90_000;
/** how many screens are pictured side by side */
const AT_ONCE = 2;
/** a film's pictures a second */
const FILM_RATE = 30;
/** the screens the UI is held to (src/ui/AGENTS.md): css px, the device's ratio, whether it's touched */
const SCREENS = {
  desktop: { width: 1920, height: 1080, ratio: 1, touch: false },
  small: { width: 1024, height: 700, ratio: 1, touch: false },
  phone: { width: 844, height: 390, ratio: 2, touch: true },
  upright: { width: 384, height: 832, ratio: 2, touch: true },
  tablet: { width: 1180, height: 820, ratio: 1, touch: true },
  'tablet-upright': { width: 820, height: 1180, ratio: 1, touch: true },
};

/** the talks shown, each in its room (what each holds: `scenes.ts`) */
const SCENES = {
  bertram: 'tavern', shift: 'tavern', 'bertram-away': 'tavern', hollis: 'library', 'hollis-away': 'library',
  hunt: 'library', medallion: 'library', odo: 'merchant', 'odo-away': 'merchant',
};

function readArguments(words) {
  const asked = { scenes: [], screens: Object.keys(SCREENS), film: false };
  for (let k = 0; k < words.length; k++) {
    if (words[k] === '--film') asked.film = true;
    else if (words[k] === '--screens') asked.screens = words[++k].split(',');
    else if (words[k].startsWith('--')) throw new Error(`talk: no option ${words[k]} (README.md lists them)`);
    else asked.scenes.push(words[k]);
  }
  const unknown = asked.screens.filter((name) => !SCREENS[name]);
  if (unknown.length) throw new Error(`talk: no screen ${unknown.join(', ')} (${Object.keys(SCREENS).join(', ')})`);
  const lost = asked.scenes.filter((name) => !SCENES[name]);
  if (lost.length) throw new Error(`talk: no talk ${lost.join(', ')} (${Object.keys(SCENES).join(', ')})`);
  return asked;
}

const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The stage's page at `screen` in `room`, booted, and what went wrong on it. */
async function openStage(browser, address, screen, room) {
  const { width, height, ratio, touch } = SCREENS[screen];
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, hasTouch: touch });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => { if (line.type() === 'error') errors.push(line.text()); });
  // (a module that doesn't load says so at once: waited out, it took the whole time to say nothing)
  const broken = new Promise((_, fail) => { page.once('pageerror', fail); });
  broken.catch(() => {});
  await page.goto(`${address}tools/talk/stage.html?room=${room}`, { timeout: MOST });
  await Promise.race([page.waitForFunction(() => window.talkStage, null, { timeout: MOST }), broken])
    .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  await page.evaluate(() => window.talkStage.booted);
  return { page, errors };
}

/** Each of `scenes`, all in `room`, pictured at `screen`; how many faults were found. */
async function pictureAt(browser, address, { screen, room, scenes }) {
  const { page, errors } = await openStage(browser, address, screen, room);
  let faults = 0;
  for (const scene of scenes) {
    const shown = await page.evaluate(([name, touch]) => window.talkStage.show(name, touch), [scene, SCREENS[screen].touch]);
    const file = join(OUT, `${scene}-${screen}.png`);
    writeFileSync(file, bytesOf(shown.picture));
    console.log(`${relative(ROOT, file)}`);
    for (const fault of [...shown.faults, ...errors.splice(0)]) {
      faults++;
      console.log(`  FAILED: ${fault}`);
    }
  }
  await page.close();
  return faults;
}

/** The first scene asked for opened and answered with the second, as an mp4. */
async function filmed(browser, address, screen, [from = 'bertram', to = from]) {
  const { page } = await openStage(browser, address, screen, SCENES[from]);
  const frames = await page.evaluate(([one, other]) => window.talkStage.film(one, other), [from, to]);
  const folder = join(OUT, 'frames');
  mkdirSync(folder, { recursive: true });
  frames.forEach((frame, k) => writeFileSync(join(folder, `${String(k).padStart(4, '0')}.jpg`), bytesOf(frame)));
  const file = join(OUT, `${from}-${screen}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FILM_RATE), '-i', join(folder, '%04d.jpg'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', file]);
  rmSync(folder, { recursive: true, force: true });
  await page.close();
  console.log(`${relative(ROOT, file)}: ${seconds((frames.length / FILM_RATE) * 1000)}`);
}

const asked = readArguments(process.argv.slice(2));
lowerPriority();
mkdirSync(OUT, { recursive: true });
useLocalTemp(OUT);
const began = performance.now();
const server = await createServer({
  root: ROOT, logLevel: 'error', cacheDir: join(OUT, 'vite'), server: { port: 5291, hmr: false, watch: null, forwardConsole: false },
});
await server.listen();
const browser = await launchBrowser();
const address = server.resolvedUrls.local[0];
let faults = 0;
try {
  await lowerProcesses(browser);
  if (asked.film) await filmed(browser, address, asked.screens[0], asked.scenes);
  else {
    const scenes = asked.scenes.length ? asked.scenes : Object.keys(SCENES);
    const rooms = [...new Set(scenes.map((name) => SCENES[name]))];
    const left = asked.screens.flatMap((screen) => rooms.map((room) => ({ screen, room,
      scenes: scenes.filter((name) => SCENES[name] === room) })));
    const worker = async () => {
      while (left.length) {
        const found = await pictureAt(browser, address, left.shift());
        faults += found;
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }
  console.log(`${faults ? `${faults} faults` : 'no faults'}, in ${seconds(performance.now() - began)}`);
} catch (error) {
  faults = 1;
  console.log(`FAILED ${error.message}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(faults ? 1 : 0);

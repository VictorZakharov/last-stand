// `npm run castle`: Highwarden's ward pictured in seconds, or a clip of its life, on a page with the engine and the
// ward alone (studio.ts). README.md says how.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'out');
/** how long the page may take to be up, its folk seated (ms) */
const MOST = 240_000;
/** a clip's frames a second */
const RATE = 24;

/** The command line: the views named and its switches (README.md). */
function readArguments(words) {
  const asked = {
    views: [], hour: 10, at: 2, film: 0, motion: false, check: false,
    hero: undefined, talk: undefined, size: [1280, 720], tag: '', keep: false,
  };
  const numbers = (text) => text.split(',').map(Number);
  for (let k = 0; k < words.length; k++) {
    if (['--hour', '--at', '--film'].includes(words[k])) asked[words[k].slice(2)] = Number(words[++k]);
    else if (words[k] === '--keep') asked.keep = true;
    else if (words[k] === 'motion') asked.motion = true;
    else if (words[k] === 'check') asked.check = true;
    else if (words[k] === '--hero') asked.hero = numbers(words[++k]);
    else if (words[k] === '--size') asked.size = numbers(words[++k]);
    else if (['--talk', '--tag'].includes(words[k])) asked[words[k].slice(2)] = words[++k];
    else if (words[k].startsWith('--')) throw new Error(`castle: no option "${words[k]}" (README.md)`);
    else asked.views.push(words[k]);
  }
  if (!asked.views.length) asked.views = asked.keep ? ['top', 'hall'] : ['top', 'arrive', 'over'];
  return asked;
}

/** A data URL's bytes. */
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** A clip of `seconds` from `view`, at the speed it's played. */
async function film(page, view, seconds, file) {
  const frames = join(OUT, `frames-${process.pid}`);
  mkdirSync(frames, { recursive: true });
  for (let k = 0; k < seconds * RATE; k++) {
    const url = await page.evaluate(([name, step]) => window.castleStudio.frame(name, step), [view, 1 / RATE]);
    writeFileSync(join(frames, `${String(k).padStart(4, '0')}.jpg`), bytesOf(url));
  }
  const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error',
    '-framerate', String(RATE), '-i', join(frames, '%04d.jpg'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', file], { encoding: 'utf8' });
  rmSync(frames, { recursive: true });
  if (made.error || made.status !== 0) throw new Error(`castle: ffmpeg: ${made.error ?? made.stderr}`);
}

/** The page at `query`, up, and what goes wrong on it. */
async function pageAt(browser, server, query, [width, height]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(MOST);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => { if (line.type() === 'error') errors.push(line.text()); });
  await page.goto(`${server.resolvedUrls.local[0]}tools/castle/studio.html?renderer=webgl2${query}`);
  await page.waitForFunction(() => window.castleStudio).catch((error) => {
    throw new Error(errors.join('\n') || error.message);
  });
  return { page, errors };
}

/** what each check looks for */
const CHECKS = {
  walk: 'the floor walked', faces: 'surfaces lying on each other', cloth: 'cloths in the wind', glare: 'lights too near',
};

/** The ward and the keep checked (checks.ts), each on a page of its own at once; true when both are clean. */
async function checkBoth(browser, server) {
  const read = async (keep) => {
    const { page, errors } = await pageAt(browser, server, `&check=1${keep ? '&place=keep' : ''}`, [320, 180]);
    const found = await page.evaluate(() => window.castleStudio.check())
      .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
    return { place: keep ? 'the keep' : 'the ward', found, errors };
  };
  let clean = true;
  for (const { place, found, errors } of await Promise.all([read(false), read(true)])) {
    const [open, reached] = found.floor;
    console.log(`\n${place}: ${reached.toFixed(0)} of ${open.toFixed(0)} m² of open floor walked`);
    for (const [check, what] of Object.entries(CHECKS)) {
      const lines = found[check];
      const blind = found.blind.includes(check);
      console.log(`  ${what}: ${lines.length ? `${lines.length} at fault` : 'clean'}${blind ? ', BLIND: its canary passed' : ''}`);
      for (const line of lines) console.log(`    ${line}`);
      if (lines.length || blind) clean = false;
    }
    for (const error of errors) console.log(`  ERROR ${error}`);
    if (errors.length) clean = false;
  }
  return clean;
}

const asked = readArguments(process.argv.slice(2));
lowerPriority();
mkdirSync(OUT, { recursive: true });
useLocalTemp(OUT);
const began = performance.now();
const server = await createServer({
  root: ROOT, logLevel: 'error', cacheDir: join(OUT, 'vite'),
  server: { port: 5195 + (process.pid % 40), hmr: false, watch: null, forwardConsole: false },
});
await server.listen();
const browser = await launchBrowser();
try {
  if (asked.check) {
    const clean = await checkBoth(browser, server);
    console.log(`\nin ${((performance.now() - began) / 1000).toFixed(1)} s`);
    process.exitCode = clean ? 0 : 1;
  } else await pictures(browser, server);
} finally {
  await browser.close();
  await server.close();
}

/** The views asked for pictured, or filmed. */
async function pictures(browser, server) {
  const { page, errors } = await pageAt(browser, server, asked.keep ? '&place=keep' : '', asked.size);
  await lowerProcesses(browser);
  const { views, hour, at, hero, talk } = asked;
  if (asked.motion) {
    const result = await page.evaluate(() => window.castleStudio.motion());
    for (const line of result.measured) console.log(line);
    for (const error of [...result.faults, ...errors]) console.error(error);
    if (result.faults.length || errors.length) process.exitCode = 1;
    return;
  }
  const tag = asked.tag || (asked.keep ? 'keep' : '');
  const taken = await page.evaluate(([names, state]) => window.castleStudio.picture(names, state),
    [views, { hour, at, hero, talk }]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  const nameOf = (view) => {
    const custom = views.filter((name) => name.includes(','));
    const suffix = custom.length > 1 ? '-' + (custom.indexOf(view) + 1) : '';
    const name = /^[a-z-]+$/i.test(view) ? view : 'view' + suffix;
    return name + (tag ? '-' + tag : '');
  };
  for (const [view, url] of Object.entries(taken)) {
    const file = join(OUT, `${nameOf(view)}.png`);
    writeFileSync(file, bytesOf(url));
    console.log(relative(ROOT, file));
  }
  if (asked.film) {
    for (const view of views) {
      const file = join(OUT, `${nameOf(view)}.mp4`);
      await film(page, view, asked.film, file);
      console.log(relative(ROOT, file));
    }
  }
  const counts = await page.evaluate(() => window.castleStudio.counts());
  const said = Object.entries(counts).map(([name, value]) => `${name} ${Math.round(value).toLocaleString('en')}`);
  console.log(said.join(', '));
  if (errors.length) process.exitCode = 1;
  for (const error of errors) console.log(`ERROR ${error}`);
  console.log(`in ${((performance.now() - began) / 1000).toFixed(1)} s`);
}

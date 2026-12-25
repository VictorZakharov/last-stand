// `npm run pose`: a hero's motion played from a small file on a page with the engine and him alone (stage.ts), as a
// strip of pictures in seconds, played again on each save (`--watch`), or filmed (`--film`). README.md says how.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, watch, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { joined } from '../foes/joined.mjs';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'out');
/** the page: a picture's height in pixels is the window's */
const WINDOW = { width: 900, height: 720 };
/** the page for a room, as wide as a player's */
const ROOM_WINDOW = { width: 1200, height: 750 };
/** the rooms' pictures on a sheet: how many across, how high each (px) */
const SHEET = { across: 3, high: 400 };
/** how long the page may take to come up, and a motion to play (ms) */
const MOST = 90_000;
/** how many moments a strip shows, and how high each picture of it is (px) */
const MOMENTS = 10;
const TILE_HIGH = 430;
/** a film's pictures a second */
const FILM_RATE = 30;
/** where the keeper's code lies: a save there plays him again (`--watch`) */
const KEEPER_CODE = ['src/world', 'src/entities/models', 'src/data', 'tools/pose'];
/** a save comes as a few events: played once they've stopped for this long (ms) */
const SAVED = 120;
/** how far off its place a hand may let a piece go (m), and how far under the ground a piece may go */
const OFF = 0.03;
const UNDER = 0.02;
/** and how far off a place it only goes by, or off the way it should point there (degrees), before that's said */
const BY = 0.1;
const TURNED = 45;

/** The command line: the motions' files, and its switches (README.md). */
function readArguments(words) {
  const asked = {
    files: [], views: ['front', 'left'], moments: null, film: false, watch: false, keeper: null, room: null, as: 'third',
  };
  const keeper = { task: '', from: 'walk', after: 0, then: undefined, hero: undefined, table: undefined, seconds: 3 };
  for (let k = 0; k < words.length; k++) {
    if (words[k] === '--film') asked.film = true;
    else if (words[k] === '--watch') asked.watch = true;
    else if (words[k] === '--views') asked.views = words[++k].split(',');
    else if (words[k] === '--at') asked.moments = words[++k].split(',').map(Number);
    else if (words[k] === '--keeper') asked.keeper = Object.assign(keeper, { task: words[++k] });
    else if (words[k] === '--room') Object.assign(asked, { room: words[++k], views: null });
    else if (words[k] === '--as') asked.as = words[++k];
    else if (words[k] === '--from') keeper.from = words[++k];
    else if (words[k] === '--after') keeper.after = Number(words[++k]);
    else if (words[k] === '--then') keeper.then = words[++k];
    else if (words[k] === '--hero') keeper.hero = Number(words[++k]);
    else if (words[k] === '--table') keeper.table = Number(words[++k]);
    else if (words[k] === '--seconds') keeper.seconds = Number(words[++k]);
    else if (words[k].startsWith('--')) throw new Error(`pose: no option ${words[k]} (README.md lists them)`);
    else asked.files.push(resolve(words[k]));
  }
  if (!asked.files.length && !asked.keeper && !asked.room) throw new Error('pose: a motion\'s file (tools/pose/motions/fire.json)');
  return asked;
}

/** The studio's page on a server and a browser of its own. */
async function openStudio(viewport) {
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    cacheDir: join(OUT, 'vite'),
    server: { port: 5290, hmr: false, watch: null, forwardConsole: false },
  });
  await server.listen();
  useLocalTemp(OUT);
  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => {
    if (line.type() === 'error') errors.push(`${line.text()} (${line.location().url})`);
  });
  page.on('response', (answer) => { if (answer.status() >= 400) errors.push(`${answer.status()} ${answer.url()}`); });
  const studio = { server, browser, page, errors };
  await openPage(studio);
  await lowerProcesses(browser);
  return studio;
}

/** The studio's page loaded, or loaded again with the code as it is now. */
async function openPage({ server, page, errors }) {
  await page.goto(`${server.resolvedUrls.local[0]}tools/pose/stage.html`, { timeout: MOST });
  const up = page.waitForFunction(() => window.poseStudio, null, { timeout: MOST });
  // (a file of the page's that doesn't parse says so at once: waited out, it took the whole time to say nothing)
  const broken = new Promise((_, fail) => { page.once('pageerror', (error) => fail(error)); });
  await Promise.race([up, broken]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  await page.evaluate(() => window.poseStudio.booted);
}

const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The motion `file` says played, its strip or film written, and what was read of it said. */
async function playFile({ page, errors }, file, asked) {
  const began = performance.now();
  errors.length = 0;
  const motion = JSON.parse(readFileSync(file, 'utf8'));
  const name = basename(file, '.json');
  const even = Array.from({ length: MOMENTS }, (_, k) => motion.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { views: asked.views, moments, film: asked.film ? FILM_RATE : undefined };
  const { pictures, read, took } = await page.evaluate(
    ([motionSaid, how]) => window.poseStudio.play(motionSaid, how), [motion, command],
  );
  const rows = asked.views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const line of saidOf(read, motion)) console.log(`  ${line}`);
  for (const error of errors) console.log(`  FAILED: ${error}`);
  const times = `built ${seconds(took.build)}, arms ${seconds(took.solve)}, played ${seconds(took.play)}`;
  console.log(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)} (${times})`);
}

/** The tavern's keeper at the task asked for (keeper.ts), his strip or film written. */
async function playKeeper({ page, errors }, asked) {
  const began = performance.now();
  const { keeper, views } = asked;
  const even = Array.from({ length: MOMENTS }, (_, k) => keeper.seconds * k / (MOMENTS - 1));
  const moments = asked.moments ?? even;
  const command = { ...keeper, views, moments, film: asked.film ? FILM_RATE : undefined };
  const { pictures, steps } = await page.evaluate((how) => window.poseStudio.keeper(how), command);
  const name = `keeper-${keeper.task}-${keeper.from}`.replaceAll(' ', '-');
  const rows = views.map((view) => pictures[view].map(bytesOf));
  const written = asked.film ? filmed(name, rows) : join(OUT, `${name}.jpg`);
  if (!asked.film) await joined(rows.flat(), { high: TILE_HIGH, across: moments.length }, written);
  for (const { at, step } of steps) console.log(`  ${at.toFixed(2)} s  ${step}`);
  for (const error of errors) console.log(`  FAILED: ${error}`);
  console.log(`${name}: ${relative(ROOT, written)} in ${seconds(performance.now() - began)}`);
}

/** A house's room pictured from its eyes (room.ts): each picture by its name, and a sheet of them all. */
async function pictureRoom({ page, errors }, { room, views, as }) {
  const began = performance.now();
  const ask = ([id, asked, view]) => window.poseStudio.room(id, asked, view);
  const pictures = await page.evaluate(ask, [room, views, as]);
  const into = join(OUT, `room-${room}`);
  mkdirSync(into, { recursive: true });
  for (const { name, picture } of pictures) {
    writeFileSync(join(into, `${name.replaceAll(' ', '-')}.jpg`), bytesOf(picture));
  }
  const sheet = join(into, 'sheet.jpg');
  await joined(pictures.map(({ picture }) => bytesOf(picture)), SHEET, sheet);
  pictures.forEach(({ name }, k) => console.log(`  ${k + 1}. ${name}`));
  for (const error of errors) console.log(`  FAILED: ${error}`);
  console.log(`${room}: ${relative(ROOT, sheet)} in ${seconds(performance.now() - began)}`);
}

/** What was read of a motion, a line each: each arm solved, and what's wrong with it (short of a place it only goes by
 *  is no fault: of one where it lets a piece go or takes it, it is). */
function saidOf({ solved, under }, { pieces = {} }) {
  const laid = new Set(Object.values(pieces).flat().map(([, where]) => where));
  const lines = solved.map(({ side, at, to, arm }) => {
    const wrong = [...arm.faults];
    if (arm.off > OFF && laid.has(to)) wrong.push('it drops the rest of the way');
    else if (arm.off > BY) wrong.push('his arm can\'t get there');
    if (arm.turned > TURNED) wrong.push('turned another way');
    const said = wrong.length ? `LOOK: ${wrong.join('; ')}` : 'fine';
    const off = `${(arm.off * 100).toFixed(0)} cm and ${arm.turned.toFixed(0)}° off`;
    return `arm ${side} at ${at} s to ${to}: ${said} (${off}) [${arm.angles.join(', ')}]`;
  });
  for (const [piece, { depth, at }] of Object.entries(under)) {
    if (depth <= UNDER) continue;
    lines.push(`LOOK: the ${piece} ${(depth * 100).toFixed(0)} cm under the ground at ${at.toFixed(2)} s`);
  }
  return lines;
}

/** The views' pictures side by side as an mp4 at the motion's own pace. */
function filmed(name, rows) {
  const file = join(OUT, `${name}.mp4`);
  const folder = join(OUT, `${name}-frames`);
  const inputs = rows.flatMap((frames, view) => {
    const into = join(folder, String(view));
    mkdirSync(into, { recursive: true });
    frames.forEach((frame, k) => writeFileSync(join(into, `${String(k).padStart(4, '0')}.jpg`), frame));
    return ['-framerate', String(FILM_RATE), '-i', join(into, '%04d.jpg')];
  });
  const beside = rows.length > 1 ? `hstack=inputs=${rows.length},` : '';
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${beside}scale=trunc(iw/2)*2:trunc(ih/2)*2`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', file,
  ]);
  rmSync(folder, { recursive: true, force: true });
  return file;
}

/** Each save of the game's code played again by `play`, the page loaded anew with it, till the command is stopped. */
function watchCode(studio, asked, play) {
  let busy = Promise.resolve();
  let timer = null;
  const again = () => {
    busy = busy.then(async () => {
      studio.server.moduleGraph.invalidateAll();
      await openPage(studio);
      await play(studio, asked);
    }).catch((error) => console.log(`FAILED ${error.message}`));
  };
  for (const folder of KEEPER_CODE) {
    watch(join(ROOT, folder), (_, file) => {
      if (!file?.endsWith('.ts')) return;
      clearTimeout(timer);
      timer = setTimeout(again, SAVED);
    });
  }
  console.log('watching the code: each save is played again (Ctrl+C ends it)');
}

/** Each save of a motion's file played again, till the command is stopped. */
function watchFiles(studio, asked) {
  let busy = Promise.resolve();
  for (const file of asked.files) {
    let timer = null;
    const again = () => {
      busy = busy.then(() => playFile(studio, file, asked)).catch((error) => console.log(`FAILED ${error.message}`));
    };
    watch(file, () => {
      clearTimeout(timer);
      timer = setTimeout(again, SAVED);
    });
  }
  console.log('watching: each save is played again (Ctrl+C ends it)');
}

const asked = readArguments(process.argv.slice(2));
lowerPriority();
mkdirSync(OUT, { recursive: true });
const began = performance.now();
const studio = await openStudio(asked.room ? ROOM_WINDOW : WINDOW);
console.log(`the studio's page in ${seconds(performance.now() - began)}`);
let failed = false;
for (const file of asked.files) {
  await playFile(studio, file, asked).catch((error) => {
    failed = true;
    console.log(`FAILED ${error.message}`);
  });
}
if (asked.keeper) {
  await playKeeper(studio, asked).catch((error) => {
    failed = true;
    console.log(`FAILED ${[error.message, ...studio.errors].join('\n')}`);
  });
}
if (asked.room) {
  await pictureRoom(studio, asked).catch((error) => {
    failed = true;
    console.log(`FAILED ${[error.message, ...studio.errors].join('\n')}`);
  });
}
if (asked.watch && asked.keeper) watchCode(studio, asked, playKeeper);
else if (asked.watch && asked.room) watchCode(studio, asked, pictureRoom);
else if (asked.watch) watchFiles(studio, asked);
else {
  await studio.browser.close();
  await studio.server.close();
  process.exit(failed ? 1 : 0);
}

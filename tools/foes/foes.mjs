// `npm run foes`: a foe's sculpt pictured in seconds, on a page with the engine and the foe alone (studio.ts), or kept
// up and pictured again on each save (`--watch`). README.md says how.
import { createServer } from 'vite';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { writeSheets } from './sheets.mjs';
import { writeTable } from './table.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
/** where the pictures go; those by the WebGL2 renderer beside them, in a folder of their own */
const OUT = join(HERE, 'out');
const OUT_WEBGL2 = join(OUT, 'webgl2');
const SCULPTS = join(ROOT, 'src/entities/models/sculpts');
/** the page: a picture's height in pixels is the window's */
const WINDOW = { width: 1200, height: 1080 };
/** how long a foe's pieces may take to sculpt, all told (ms, several made at once): at 9 s a foe, a first visit's
 *  loading bar stood 15 s where it had stood 3 */
const MOST_SCULPTED = 10_000;
/** how long a page may take to picture a foe (ms) */
const MOST = 90_000;
/** a save's files come in a burst, an edit script's a second apart: pictured once they've stopped for this long (ms) */
const SAVED = 900;
/** a foe's own modules outside its folder of sculpts */
const MODELS = { barkhulk: 'treant' };

const FOES = readdirSync(SCULPTS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name);

/** The command line: the foes named, and its switches (README.md). */
function readArguments(words) {
  const asked = {
    foes: [],
    watch: false,
    parts: false,
    webgl2: false,
    refs: join(ROOT, '.tmp/foe-refs'),
    before: '',
    table: '',
    without: [],
  };
  for (let k = 0; k < words.length; k++) {
    if (words[k] === '--watch') asked.watch = true;
    else if (['--parts', '--webgl2'].includes(words[k])) asked[words[k].slice(2)] = true;
    else if (['--refs', '--before', '--table'].includes(words[k])) asked[words[k].slice(2)] = resolve(words[++k]);
    else if (words[k] === '--without') asked.without = words[++k].split(',');
    else if (FOES.includes(words[k])) asked.foes.push(words[k]);
    else throw new Error(`foes: no foe or option "${words[k]}" (foes: ${FOES.join(', ')}; the options: README.md)`);
  }
  if (!asked.foes.length) asked.foes = FOES;
  return asked;
}

/** The studio's page on a server and a browser of its own. */
async function openStudio({ watch, webgl2 }) {
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    cacheDir: join(OUT, 'vite'),
    server: {
      port: 5190,
      hmr: false,
      watch: watch ? { ignored: ['**/.tmp/**', '**/.claude/worktrees/*/.claude/**', '**/out/**', '**/dist/**'] } : null,
      forwardConsole: false,
    },
  });
  await server.listen();
  useLocalTemp(OUT);
  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: WINDOW, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => { if (line.type() === 'error') errors.push(line.text()); });
  const address = `${server.resolvedUrls.local[0]}tools/foes/studio.html${webgl2 ? '?renderer=webgl2' : ''}`;
  const load = async () => {
    errors.length = 0;
    await page.goto(address);
    await page.waitForFunction(() => window.foeStudio, null, { timeout: MOST })
      .catch((error) => { throw new Error(errors.join('\n') || error.message); });
  };
  await load();
  await lowerProcesses(browser);
  return { server, browser, page, errors, load };
}

/** Foe `foe` pictured, its pictures and sheets written, and said in a few lines. */
async function pictureFoe({ page, errors }, foe, { refs, parts, webgl2, without }) {
  const out = webgl2 ? OUT_WEBGL2 : OUT;
  const began = performance.now();
  const read = await Promise.race([
    page.evaluate(([kind, left]) => window.foeStudio.picture(kind, left), [foe, without]),
    new Promise((_, fail) => {
      setTimeout(() => fail(new Error(`${foe}: no picture after ${MOST / 1000} s`)), MOST).unref();
    }),
  ]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  const pictures = Object.fromEntries(Object.entries(read.pictures)
    .map(([view, url]) => [view, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')]));
  for (const [view, picture] of Object.entries(pictures)) {
    writeFileSync(join(out, `${foe}-studio-${view}.png`), picture);
  }
  const sheets = await writeSheets(foe, pictures, refs, out);
  const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
  const times = Object.entries(read.took).map(([name, ms]) => `${name} ${seconds(ms)}`).join(', ');
  console.log(`${foe}: ${Math.round(read.triangles).toLocaleString('en')} triangles, `
    + `${Math.round(read.bytes / 1024).toLocaleString('en')} KB of geometry, pictured in `
    + `${seconds(performance.now() - began)} (${times})`);
  const sculpted = read.pieces.reduce((sum, { ms }) => sum + ms, 0);
  console.log(`  sculpted in ${seconds(sculpted)} of a worker's time${sculpted > MOST_SCULPTED ? ', OVER' : ''} `
    + `(${seconds(MOST_SCULPTED)} at most: a first visit's fight waits for every foe's)`);
  const heaviest = [...read.pieces].sort((a, b) => b.triangles - a.triangles).slice(0, parts ? undefined : 6);
  console.log(`  ${heaviest.map(({ name, triangles, ms }) => `${name} ${triangles} in ${seconds(ms)}`).join(', ')}`);
  const holed = read.pieces.filter(({ holes }) => holes.length);
  for (const { name, holes } of holed) {
    console.log(`  HOLES ${name}: ${holes.length}, ${holes.slice(0, 6).map(saidHole).join('; ')}`);
  }
  console.log(`  ${sheets.map((file) => relative(ROOT, file)).join('  ')}`);
}

const saidHole = ({ at, edge }) => `at ${at.map((v) => v.toFixed(2)).join(' ')}, ${(edge * 100).toFixed(1)} cm round`;

/** The foes a saved file is part of: its own foe's, else all of them. */
function foesOf(file, foes) {
  const folder = relative(SCULPTS, file).split(sep)[0];
  if (foes.includes(folder)) return [folder];
  const own = foes.filter((foe) => file.endsWith(`${sep}models${sep}${MODELS[foe] ?? foe}.ts`));
  return own.length ? own : foes;
}

/** Each save under the models pictured again, till the command is stopped. */
function watchSaves(studio, asked) {
  const { foes } = asked;
  const waiting = new Set();
  let timer = null;
  let busy = Promise.resolve();
  const again = async () => {
    const saved = [...waiting];
    waiting.clear();
    await studio.load();
    for (const foe of saved) await pictureFoe(studio, foe, asked);
  };
  studio.server.watcher.on('all', (_event, file) => {
    const path = resolve(file);
    if (!path.startsWith(join(ROOT, 'src/entities/models')) || !path.endsWith('.ts')) return;
    for (const foe of foesOf(path, foes)) waiting.add(foe);
    clearTimeout(timer);
    timer = setTimeout(() => {
      busy = busy.then(again).catch((error) => console.log(`FAILED ${error.message}`));
    }, SAVED);
  });
  console.log('watching: each save is pictured again (Ctrl+C ends it)');
}

const asked = readArguments(process.argv.slice(2));
lowerPriority();
mkdirSync(OUT_WEBGL2, { recursive: true });
const began = performance.now();
const studio = await openStudio(asked);
console.log(`the studio's page in ${((performance.now() - began) / 1000).toFixed(1)} s`);
let failed = false;
for (const foe of asked.foes) {
  await pictureFoe(studio, foe, asked).catch((error) => {
    failed = true;
    console.log(`FAILED ${error.message}`);
  });
}
if (asked.table && !failed) {
  const from = {
    before: asked.before || OUT,
    after: asked.webgl2 ? OUT_WEBGL2 : OUT,
    references: asked.refs,
    folder: asked.table,
  };
  const cells = await writeTable(asked.foes, from);
  console.log(`${cells.length} cells and table.md in ${relative(ROOT, asked.table)}`);
}
if (asked.watch) watchSaves(studio, asked);
else {
  await studio.browser.close();
  await studio.server.close();
  process.exit(failed ? 1 : 0);
}

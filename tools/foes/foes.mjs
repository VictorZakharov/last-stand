// `npm run foes`: a foe's sculpt pictured in seconds, on a page with the engine and the foe alone (studio.ts), or kept
// up and pictured again on each save (`--watch`). README.md says how.
import { createServer } from 'vite';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { watchingNothing } from '../lab/node/watchingNothing.mjs';
import { joined } from './joined.mjs';
import { writeOutlines } from './outlines.mjs';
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
/** a foe's own module outside its folder of sculpts, where it isn't named as it is */
const MODELS = {
  barkhulk: 'treant', bellwarden: 'bellWarden', colossus: 'brute', sentinel: 'deepstone', thornheart: 'treant',
  brigand: 'highwaymen', outlaw: 'highwaymen',
  twinreliquary: 'twins', twinslab: 'twins',
};

/** the bosses, pictured where they're named (`bosses` names them all) */
const BOSSES = [
  // sorted
  'bellwarden', 'cantor', 'colossus', 'deepstone', 'lunaveil', 'rootmother', 'sentinel', 'stag', 'thornheart',
  'twinreliquary', 'twinslab',
];
/** the regular foes: those with a folder of sculpts (the bosses' are in one of their own) */
const FOES = readdirSync(SCULPTS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== 'bosses')
  .map(({ name }) => name);
/** the village's folk (folk.ts), pictured only where they're asked for by name */
const FOLK = ['keeper', 'scholar'];
const ROAD = ['brigand', 'outlaw'];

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
    acts: [],
    close: null,
  };
  for (let k = 0; k < words.length; k++) {
    if (words[k] === '--watch') asked.watch = true;
    else if (['--parts', '--webgl2', '--grip'].includes(words[k])) asked[words[k].slice(2)] = true;
    else if (['--refs', '--before', '--table'].includes(words[k])) asked[words[k].slice(2)] = resolve(words[++k]);
    else if (words[k] === '--without') asked.without = words[++k].split(',');
    else if (words[k] === '--act') asked.acts = words[++k].split(',');
    else if (words[k] === '--close') asked.close = words[++k].split(',').map(Number);
    else if (words[k] === 'bosses') asked.foes.push(...BOSSES);
    else if ([...FOES, ...BOSSES, ...FOLK, ...ROAD].includes(words[k])) asked.foes.push(words[k]);
    else {
      const known = `foes: ${FOES.join(', ')}; bosses: ${BOSSES.join(', ')}; `
        + `folk: ${FOLK.join(', ')}; road: ${ROAD.join(', ')}`;
      throw new Error(`foes: no foe or option "${words[k]}" (${known}; the options: README.md)`);
    }
  }
  if (!asked.foes.length) asked.foes = asked.grip ? ROAD : FOES;
  if (asked.grip && asked.foes.some((foe) => !ROAD.includes(foe))) throw new Error('--grip needs a highwayman');
  return asked;
}

/** The studio's page on a server and a browser of its own. */
async function openStudio({ foes, watch, webgl2 }) {
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    // (a cache a boss, and the next free port: several bosses are sculpted side by side, each by its own agent)
    cacheDir: join(OUT, 'vite', foes.length === 1 && BOSSES.includes(foes[0]) ? foes[0] : 'foes'),
    server: {
      port: 5190,
      hmr: false,
      watch: { ignored: ['**/.tmp/**', '**/.claude/worktrees/*/.claude/**', '**/out/**', '**/dist/**'] },
      forwardConsole: false,
    },
    plugins: watch ? [] : [watchingNothing()],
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
    // (a boss's first time fills a cache of its own, beside others' at work)
    await page.goto(address, { timeout: MOST });
    await page.waitForFunction(() => window.foeStudio, null, { timeout: MOST })
      .catch((error) => { throw new Error(errors.join('\n') || error.message); });
  };
  await load();
  await lowerProcesses(browser);
  return { server, browser, page, errors, load };
}

/** Foe `foe` pictured, its pictures and sheets written, and said in a few lines. */
async function pictureFoe({ page, errors }, foe, { refs, parts, webgl2, without, acts, close, grip }) {
  const out = webgl2 ? OUT_WEBGL2 : OUT;
  const began = performance.now();
  const read = await Promise.race([
    page.evaluate(([kind, asked]) => window.foeStudio.picture(kind, asked), [foe, { without, acts, close, grip }]),
    new Promise((_, fail) => {
      setTimeout(() => fail(new Error(`${foe}: no picture after ${MOST / 1000} s`)), MOST).unref();
    }),
  ]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  if (grip) {
    if (!read.road || read.road.startsWith('FAULT')) throw new Error(`${foe}: ${read.road ?? 'no grip measured'}`);
    console.log(`${foe}: ${read.road}`);
    return;
  }
  const filesOf = (urls) => Object.fromEntries(Object.entries(urls)
    .map(([view, url]) => [view, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')]));
  const pictures = filesOf(read.pictures);
  for (const [view, picture] of Object.entries(pictures)) {
    writeFileSync(join(out, `${foe}-studio-${view}.png`), picture);
  }
  const sheets = await writeSheets(foe, pictures, refs, out);
  for (const [act, moments] of Object.entries(read.acting)) {
    sheets.push(join(out, `${foe}-act-${act}.jpg`));
    await joined(Object.values(filesOf(moments)), { high: 700, across: 6, crop: true }, sheets.at(-1));
  }
  const laid = join(out, `${foe}-outlines.jpg`);
  const outlines = await writeOutlines(pictures, join(refs, foe, 'sheet.png'), read.stands[1], laid);
  if (outlines.length) sheets.push(laid);
  const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
  const times = Object.entries(read.took).map(([name, ms]) => `${name} ${seconds(ms)}`).join(', ');
  const stands = read.stands.map((side) => side.toFixed(1)).join(' x ');
  console.log(`${foe}: ${Math.round(read.triangles).toLocaleString('en')} triangles, `
    + `${Math.round(read.bytes / 1024).toLocaleString('en')} KB of geometry, stands ${stands} m, `
    + `pictured in ${seconds(performance.now() - began)} (${times})`);
  const sculpted = read.pieces.reduce((sum, { ms }) => sum + ms, 0);
  console.log(`  sculpted in ${seconds(sculpted)} of a worker's time${sculpted > MOST_SCULPTED ? ', OVER' : ''} `
    + `(${seconds(MOST_SCULPTED)} at most: a first visit's fight waits for every foe's)`);
  const heaviest = [...read.pieces].sort((a, b) => b.triangles - a.triangles).slice(0, parts ? undefined : 6);
  console.log(`  ${heaviest.map(({ name, triangles, ms }) => `${name} ${triangles} in ${seconds(ms)}`).join(', ')}`);
  const slowest = [...read.pieces].sort((one, other) => other.ms - one.ms).slice(0, 14);
  console.log(`  slowest: ${slowest.map(({ name, ms }) => `${name} ${seconds(ms)}`).join(', ')}`);
  const holed = read.pieces.filter(({ holes }) => holes.length);
  for (const { name, holes } of holed) {
    console.log(`  HOLES ${name}: ${holes.length}, ${holes.slice(0, 6).map(saidHole).join('; ')}`);
  }
  for (const { name, faults } of read.pieces) {
    if (faults.length) console.log(`  FAULT ${name}: ${faults.join('; ')}`);
  }
  if (read.road) console.log(`  ${read.road}`);
  for (const line of outlines) console.log(`  ${line}`);
  console.log(`  ${sheets.map((file) => relative(ROOT, file)).join('  ')}`);
  if (read.apart.length) throw new Error(`${foe}'s fall differs from the keyframes: ${read.apart[0]}`);
  if (read.road?.startsWith('FAULT')) throw new Error(`${foe}: check the weapon grip`);
}

const saidHole = ({ at, edge }) => `at ${at.map((v) => v.toFixed(2)).join(' ')}, ${(edge * 100).toFixed(1)} cm round`;

/** The foes a saved file is part of: its own foe's, else all of them. */
function foesOf(file, foes) {
  const [top, below] = relative(SCULPTS, file).split(sep);
  const folder = top === 'bosses' ? below : top;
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

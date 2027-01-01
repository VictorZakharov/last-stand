// What `npm run castle` does once a server and a browser are up: pages opened, pictures, clips and piece sheets taken,
// the checks read. castle.mjs is the command, serve.mjs what keeps the two up between runs.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lowerProcesses } from '../lab/node/browser.mjs';
import { mapsCodeOf } from '../lab/node/mapsCode.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
/** The checkout used by the studio server. */
export const ROOT = resolve(HERE, '../..');
/** Directory for captures and encoded clips. */
export const OUT = join(HERE, 'out');
/** how long the page may take to be up, its folk seated (ms) */
const MOST = 240_000;
/** how large each piece is drawn, for its tile of the sheet (px) */
const PIECE = [1040, 800];
/** Match the 30 Hz used by studio.run and motionCheck. Starting a second
 * camera mid-walk must reproduce the same foot contacts as a full take. */
const RATE = 30;

/** What a run is given: what's asked, the server and the browser's context it's read on, and where its lines go.
 *  @typedef {{ asked: object, server: import('vite').ViteDevServer, context: object, browser: object,
 *    say: (line: string) => void }} Run */

/** A data URL's bytes. */
const bytesOf = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** Check the encoded stream to its last frame before replacing a previous take. */
function encode(frames, index, count, file) {
  const run = args => {
    const result = spawnSync('ffmpeg', ['-loglevel', 'error', '-xerror', ...args], {
      encoding: 'utf8', timeout: 15000 + Math.ceil(count * 35),
    });
    if (result.error || result.status !== 0) throw new Error(`castle: ffmpeg: ${result.error ?? result.stderr}`);
    return result.stdout;
  };
  const temp = join(frames, `${index}.mp4`);
  run(['-framerate', String(RATE), '-i', join(frames, `${index}-%05d.jpg`), '-frames:v', String(count),
    '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-threads', '4', '-profile:v', 'main',
    '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', temp]);
  const log = run(['-progress', 'pipe:1', '-threads', '3', '-i', temp, '-f', 'null', '-']);
  const decoded = Number([...log.matchAll(/^frame=(\d+)/gm)].at(-1)?.[1]);
  if (decoded !== count) throw Error(`castle: decoded ${decoded} frames, expected ${count}`);
  renameSync(temp, file);
}

/** All angles of a take share one clock. Fresh frame names keep an interrupted
 * longer clip from leaving its tail on the next take in a persistent server. */
async function film(page, views, seconds, stride, nameOf, say) {
  const steps = Math.ceil(seconds * RATE);
  const count = Math.ceil(steps / stride);
  if (!Number.isSafeInteger(count) || count < 1) throw Error('Give a positive film duration');
  const frames = mkdtempSync(join(OUT, 'frames-'));
  try {
    for (let k = 0; k < count; k++) {
      if (k && k % 300 === 0) say(`Filmed ${k} of ${count} frames`);
      const urls = await page.evaluate(async ([names, step]) => {
        const shots = [];
        for (const name of names) shots.push(await window.castleStudio.frame(name, shots.length ? 0 : step));
        return shots;
      }, [views, Math.min(stride, steps - k * stride) / RATE]);
      for (const [i, url] of urls.entries())
        writeFileSync(join(frames, `${i}-${String(k).padStart(5, '0')}.jpg`), bytesOf(url));
    }
    for (const [i, view] of views.entries()) {
      const file = join(OUT, `${nameOf(view)}.mp4`);
      encode(frames, i, count, file);
      say(`${relative(ROOT, file)}: ${count} frames decoded at ${RATE} fps`);
      if (statSync(file).size > 10_000_000) say('Over the GitHub attachment limit. Reduce the size or split the shot.');
    }
  } finally {
    rmSync(frames, { recursive: true });
  }
}

/** The page at `query`, up, and what goes wrong on it. */
async function pageAt({ context, server }, query, [width, height]) {
  const page = await context.newPage();
  // (the maps kept under a name for their code as it is now, which may have changed under a server kept up)
  await page.addInitScript((name) => {
    window.__labMapsAs = name;
  }, mapsCodeOf(ROOT));
  await page.setViewportSize({ width, height });
  page.setDefaultTimeout(MOST);
  const errors = [];
  // (what stops its modules loading at all leaves nothing to wait for)
  let stopped;
  const broken = new Promise((_, reject) => { stopped = reject; });
  broken.catch(() => {});
  // A failed Vite transform can return a script error response without firing pageerror.
  // Stop at that module instead of waiting four minutes for the studio it couldn't start.
  page.on('response', response => {
    if (response.status() >= 400 && response.request().resourceType() === 'script') {
      stopped(new Error(`Studio module ${response.status()}: ${response.url()}`));
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.stack || error.message || String(error));
    stopped(error);
  });
  page.on('console', (line) => { if (line.type() === 'error') errors.push(line.text()); });
  await page.goto(`${server.resolvedUrls.local[0]}tools/castle/studio.html?renderer=webgl2${query}`);
  await Promise.race([page.waitForFunction(() => window.castleStudio), broken]).catch((error) => {
    throw new Error(errors.join('\n') || error.message);
  });
  return { page, errors };
}

/** what each check looks for */
const CHECKS = {
  walk: 'the floor walked',
  faces: 'surfaces lying on each other',
  cloth: 'cloths in the wind',
  glare: 'lights too near',
  seats: "seats' heights and the ways in to them",
  posts: "guards' posts, something stood in one",
};

/** the page's address for a place, and what it's called */
const placed = (place) => (place === 'ward' ? '' : `&place=${place}`);
const CALLED = {
  ward: 'the ward', keep: 'the keep', high: "the keep's second floor", cellars: "the keep's cellars",
};

/** The ward and the keep checked (checks.ts), each on a page of its own at once, or the place asked for alone; true
 *  when clean. */
async function checked(run) {
  const { asked, say } = run;
  const half = async (place, which) => {
    const { page, errors } = await pageAt(run, `&check=1${placed(place)}`, [320, 180]);
    const found = await page.evaluate((asked) => window.castleStudio.check(asked), which)
      .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
    await page.close();
    return { found, errors };
  };
  // (the floor's walk takes as long as all the rest: a page for each at once)
  const read = async (place) => {
    const [walk, rest] = await Promise.all([half(place, 'walk'), half(place, 'rest')]);
    const { walk: lines, floor } = walk.found;
    const found = { ...rest.found, walk: lines, floor, blind: [...walk.found.blind, ...rest.found.blind] };
    return { place: CALLED[place], found, errors: [...walk.errors, ...rest.errors] };
  };
  let clean = true;
  const places = asked.place === 'ward' ? ['ward', 'keep'] : [asked.place];
  for (const { place, found, errors } of await Promise.all(places.map(read))) {
    const [open, reached] = found.floor;
    say(`\n${place}: ${reached.toFixed(0)} of ${open.toFixed(0)} m² of open floor walked`);
    for (const [check, what] of Object.entries(CHECKS)) {
      const lines = found[check];
      const blind = found.blind.includes(check);
      const verdict = lines.length ? `${lines.length} at fault` : 'clean';
      say(`  ${what}: ${verdict}${blind ? ', BLIND: its canary passed' : ''}`);
      for (const line of lines) say(`    ${line}`);
      if (lines.length || blind) clean = false;
    }
    for (const error of errors) say(`  ERROR ${error}`);
    if (errors.length) clean = false;
  }
  return clean;
}

/** The pieces asked for, or every one of the place's, each alone on one sheet, and what each is drawn with. */
async function piecesAlone(run) {
  const { asked, browser, say } = run;
  const began = performance.now();
  const query = `&pieces=1${placed(asked.place)}`;
  const { page, errors } = await pageAt(run, query, PIECE);
  const up = performance.now();
  await lowerProcesses(browser);
  const { url, said } = await page.evaluate((names) => window.castleStudio.pieces(names), asked.views)
    .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  const file = join(OUT, `pieces-${asked.tag || asked.place}.jpg`);
  writeFileSync(file, bytesOf(url));
  for (const line of said) say(line);
  say(relative(ROOT, file));
  say(`the page up in ${((up - began) / 1000).toFixed(1)} s`);
  for (const error of errors) say(`ERROR ${error}`);
  await page.close();
  return !errors.length;
}

/** What each kind of piece is drawn with (pieces.ts), nothing drawn. */
async function counted(run) {
  const { asked, say } = run;
  const { page, errors } = await pageAt(run, `&pieces=1${placed(asked.place)}`, [320, 180]);
  const said = await page.evaluate((names) => window.castleStudio.costs(names), asked.views)
    .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  for (const line of said) say(line);
  for (const error of errors) say(`ERROR ${error}`);
  await page.close();
  return !errors.length;
}

/** The views asked for pictured, or filmed. */
async function pictures(run) {
  const { asked, browser, say } = run;
  if (asked.film && asked.views.some(name => name.includes('@'))) throw new Error('Film with --at');
  const query = `${placed(asked.place)}${asked.empty ? '&empty=1' : ''}`;
  const isolated = asked.armour || asked.chancery || asked.grooming || asked.hawking || asked.service
    || asked.workshop || asked.porters || asked.freight || asked.delivery;
  const { page, errors } = await pageAt(run, isolated ? '&check=1' : query, asked.size);
  await lowerProcesses(browser);
  const { views, hour, at, hero, talk, task, him } = asked;
  if (isolated || asked.motion || asked.culls || asked.fewer || asked.yardshift) {
    const mode = ['armour', 'chancery', 'grooming', 'hawking', 'service', 'workshop', 'porters', 'freight',
      'delivery', 'motion', 'yardshift', 'culls', 'fewer'].find((name) => asked[name]);
    const result = await page.evaluate(([mode, names, state]) => window.castleStudio[mode](names, state),
      [mode, views, { hour, at }]).catch((error) => {
      throw new Error([error.message, ...errors].join('\n'));
    });
    for (const line of result.measured) say(line);
    for (const error of [...result.faults, ...errors]) say(`FAULT ${error}`);
    for (const [name, url] of Object.entries(result.pictures ?? {})) {
      writeFileSync(join(OUT, `${name}.png`), bytesOf(url));
    }
    await page.close();
    return !result.faults.length && !errors.length;
  }
  const tag = asked.tag || (asked.place === 'ward' ? '' : asked.place);
  const taken = await page.evaluate(([names, state]) => window.castleStudio.picture(names, state),
    [views, { hour, at, hero, talk, task, him,
      clock: asked.clock }]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  const nameOf = (view) => {
    // (a view of one's own by its numbers, so two runs side by side never write over each other's)
    const named = /^[a-z-]+(@\d+(\.\d+)?)?$/i.test(view);
    const name = named ? view.replace('@', '-') : `view_${view.replaceAll(/[^\d.-]+/g, '_')}`;
    return name + (tag ? '-' + tag : '');
  };
  for (const [view, url] of Object.entries(taken)) {
    const file = join(OUT, `${nameOf(view)}.png`);
    writeFileSync(file, bytesOf(url));
    say(`${relative(ROOT, file)}: ${await page.evaluate((name) => window.castleStudio.drawnWith(name), view)}`);
  }
  if (asked.film) await film(page, views, asked.film, asked.stride, nameOf, say);
  const unknown = await page.evaluate(() => window.castleStudio.unknown);
  for (const line of unknown) say(`FAULT ${line}`);
  if (asked.instances) for (const line of await page.evaluate(() => window.castleStudio.instances())) say(line);
  const counts = await page.evaluate(() => window.castleStudio.counts());
  const said = Object.entries(counts).map(([name, value]) => `${name} ${Math.round(value).toLocaleString('en')}`);
  say(said.join(', '));
  for (const error of errors) say(`ERROR ${error}`);
  await page.close();
  return !errors.length && !unknown.length;
}

/** One run, as asked; true when nothing was at fault. */
export async function runOnce(run) {
  const began = performance.now();
  let clean;
  if (run.asked.check) clean = await checked(run);
  else if (run.asked.pieces) clean = await piecesAlone(run);
  else if (run.asked.count) clean = await counted(run);
  else clean = await pictures(run);
  run.say(`in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  return clean;
}

// `lab pwa` (tools/lab): a deploy as a returning player meets it, the offline worker and all, which the lab's dev
// server never has. Another commit's production build (origin/main by default) is served as Pages serves the game and
// loaded twice in a fresh browser (its worker installed, then the page and its fonts fetched through it); then this
// tree's build is served in its place and the page reloaded as a player reloads it: under the old worker, again once
// the new one has taken over, and offline. Every load must show the game's own fonts, and every load after the swap
// this tree's build (a plain reload must show a new deploy: the root AGENTS.md). (The owner, of a preview whose font
// stylesheet was asked for with CORS: the old worker answered with the copy it kept from a request without, which
// can't answer one with, the stylesheet failed and the lobby showed the system's fonts, wider: "increasing font size
// had unintended side effects".) Then the next deploy met as #578 met it: its page slower than the worker waits (4 s),
// so the worker serves this tree's cached page, and the page, the player not having touched it, must reload onto the
// next build by itself (from play: "reloading or reopening the game does not always load the latest version").
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { exportCommit, exportedTreePaths } from './commits.mjs';
import { describeError } from './errors.mjs';
import { OUT, REPO } from './paths.mjs';
import { StaticHost } from './staticHost.mjs';

/** where the builds go */
const PWA_DIR = join(OUT, 'pwa');
/** the path the builds are served under, as Pages serves production */
const BASE = '/last-stand/';
/** the game's fonts, which a page that lost its font stylesheet shows the system's in place of */
const FAMILIES = ['Cinzel', 'Alegreya Sans'];
/** how long a load may take to show its fonts, and a worker to take the page (ms) */
const FONTS_WAIT = 15_000;
const WORKER_WAIT = 60_000;
/** how long this tree's page may take to load the labels' lining twin: until the lobby's first label (ms) */
const TWIN_WAIT = 30_000;
/** how often a wait looks again (ms) */
const POLL = 250;
/** the page's font stylesheet's address as it's written, and as the canary breaks it */
const FONT_SHEET = 'fonts.googleapis.com/css2?';
const BROKEN_SHEET = 'fonts.googleapis.com/css2-lab-canary?';
/** the next deploy's page held back this long (ms): past the worker's wait for the network (`PAGE_WAIT`, 4 s) */
const SLOW_PAGE = 6000;
/** how long a page untouched may take to reload onto the next deploy by itself (ms): the worker installed and taken
 *  over, then the reload, its page held back again */
const NEXT_WAIT = 90_000;
/** the commit the next deploy says it is: this tree built again, another bundle and another worker's cache */
const NEXT_SHA = 'feedface'.padEnd(40, '0');
/** two builds of one PR's preview, visited in turn (each a worker of its own, its caches beside production's) */
const PREVIEWS = ['pr-preview/pr-1/aaaaaaa/', 'pr-preview/pr-1/bbbbbbb/'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const seconds = (since) => `${((Date.now() - since) / 1000).toFixed(1)} s`;

/**
 * Builds the game in `root` for production into `outDir`; an exported tree finds its packages in this one's. `sha`,
 * when given, is the commit the build says it is (a preview's: its bundle and its worker's cache another build's).
 */
async function buildTree(root, outDir, exported, sha = null) {
  const { build } = await import('vite');
  const buildSha = process.env.BUILD_SHA;
  if (sha) process.env.BUILD_SHA = sha;
  // (in the tree's own folder: an older commit's PWA plugin read `public/` from the working directory, and built
  // there from another tree listed that one's files to precache, its worker never installing for a file it lacked)
  const workingDir = process.cwd();
  process.chdir(root);
  try {
    await build({
      root,
      configFile: join(root, 'vite.config.ts'),
      configLoader: 'runner',
      logLevel: 'error',
      ...(exported ? { plugins: [exportedTreePaths(root, REPO)] } : {}),
      build: { outDir, emptyOutDir: true },
    });
  } finally {
    process.chdir(workingDir);
    if (sha) restoreEnv('BUILD_SHA', buildSha);
  }
}

/** Puts an environment variable back as it was (`value` undefined: it wasn't set). */
function restoreEnv(name, value) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

/** A build: its name, folder, its page's entry script (which a load shows it by) and its worker's cache's name. */
function buildOf(name, dir) {
  const game = existsSync(join(dir, 'play.html')) ? 'play.html' : 'index.html';
  const page = readFileSync(join(dir, game), 'utf8');
  const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
  const entry = /<script type="module"[^>]*src="([^"]+)"/.exec(page)?.[1];
  // (named by the worker's scope since the previews' workers stopped deleting production's caches, before as a build)
  const scoped = /const CACHE = OWN \+ '([^']+)'/.exec(worker)?.[1];
  const cacheAt = (scope) => `last-stand:${scope}:${scoped}`;
  const cache = scoped ? cacheAt(BASE) : /const CACHE = '([^']+)'/.exec(worker)?.[1];
  if (!entry || !cache) throw new Error(`lab: pwa: the ${name} build has no entry script or no worker's cache`);
  return { name, dir, game, entry, cache, cacheAt: scoped ? cacheAt : () => cache };
}

/** A PR preview's commit, named by its folder (`pr-preview/pr-1/aaaaaaa/`: aaaaaaa000...). */
const previewSha = (folder) => folder.split('/').at(-2).padEnd(40, '0');

/**
 * The builds: `from`'s, exported, this tree's, and this tree's as each preview's commit (`previews`, by folder),
 * each another bundle with a worker's cache of its own, as a PR's builds are.
 */
async function buildAll(from) {
  mkdirSync(PWA_DIR, { recursive: true });
  const exported = exportCommit(REPO, OUT, from);
  const oldDir = join(PWA_DIR, 'from');
  const newDir = join(PWA_DIR, 'this');
  await buildTree(exported.dir, oldDir, true);
  await buildTree(REPO, newDir, false);
  const previews = new Map();
  for (const [index, folder] of PREVIEWS.entries()) {
    const dir = join(PWA_DIR, `preview-${index + 1}`);
    await buildTree(REPO, dir, false, previewSha(folder));
    previews.set(folder, buildOf(`the preview at ${folder}`, dir));
  }
  const nextDir = join(PWA_DIR, 'next');
  await buildTree(REPO, nextDir, false, NEXT_SHA);
  const old = buildOf(`${from} (${exported.sha.slice(0, 7)})`, oldDir);
  return { old, now: buildOf('this tree', newDir), next: buildOf('the next deploy', nextDir), previews };
}

/** The cache the page's worker serves (run in the page): its answer to 'cache', null with no worker. */
function workerCache() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return null;
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data);
    worker.postMessage('cache', [channel.port2]);
    setTimeout(() => resolve(null), 1000);
  });
}

/**
 * What the page shows (run in it): its entry script, the faces of each of the game's fonts loaded once its font
 * stylesheet has come (or `wait` has passed), whether the labels' lining twin loaded, and the loading screen's
 * failure if it failed (#856: a chunk of an older build the host no longer had stopped the boot).
 */
async function pageShown({ families, wait, twinWait, poll }) {
  const named = (face) => face.family.replace(/["']/g, '');
  const until = async (done, ms) => {
    const started = performance.now();
    while (!done() && performance.now() - started < ms) await new Promise((resolve) => setTimeout(resolve, poll));
    return done();
  };
  await until(() => [...document.fonts].some((face) => named(face) === families[0]), wait);
  const fonts = {};
  for (const family of families) {
    const faces = await document.fonts.load(`16px "${family}"`, 'Ag1').catch(() => []);
    fonts[family] = faces.filter((face) => named(face) === family).length;
  }
  // (made once the first label is painted, as the lobby boots: none is looked for in a build that makes none)
  const lining = (face) => named(face).endsWith(' Lining') && face.status === 'loaded';
  const twinLoaded = () => [...document.fonts].some(lining);
  const twin = twinWait ? await until(twinLoaded, twinWait) : twinLoaded();
  const entry = document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? null;
  const loading = document.getElementById('loading');
  const failed = loading?.classList.contains('failed') ? loading.querySelector('.ld-sub')?.textContent ?? '' : null;
  const sheet = document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com"]')?.href;
  return { entry, fonts, twin, failed, sheet };
}

/** Asks the page's worker for its cache as the page starts (run in every page before its own scripts), so a load is
 *  known by the worker that served it: a new one takes the page over a moment later. */
function noteWorkerAtLoad() {
  const worker = navigator.serviceWorker?.controller;
  window.__labWorkerAtLoad = !worker ? Promise.resolve(null) : new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data);
    worker.postMessage('cache', [channel.port2]);
    setTimeout(() => resolve(null), 1000);
  });
}

/** The page's state once it has loaded: what it shows, and the cache of the worker that served it. */
async function stateOf(page, load, fontRequests) {
  const twinWait = load.shows === 'now' ? TWIN_WAIT : 0;
  const shown = await page.evaluate(pageShown, { families: FAMILIES, wait: FONTS_WAIT, twinWait, poll: POLL });
  // Inspect the game's own reads. A later probe can get a fresh copy after the worker served an opaque one.
  const reads = fontRequests.filter(request => request.url() === shown.sheet);
  const responses = await Promise.all(reads.map(request => request.response()));
  const readable = responses.filter(response => response?.ok()).length;
  return { ...shown, reads: reads.length, readable, cache: await page.evaluate(() => window.__labWorkerAtLoad) };
}

/** Waits until the page's worker is the one with `cache` (null: any worker at all); throws after `WORKER_WAIT`. */
async function waitForWorker(page, cache, what) {
  const started = Date.now();
  while (Date.now() - started < WORKER_WAIT) {
    const now = await page.evaluate(workerCache);
    if (now && (cache === null || now === cache)) return;
    await sleep(POLL);
  }
  throw new Error(`lab: pwa: ${what} never took the page in ${WORKER_WAIT / 1000} s`);
}

/** Which of the builds `value` (an entry script or a cache's name) is, by `key`, for a line. */
function whichBuild(builds, key, value) {
  if (value === builds.now[key]) return 'this tree\'s';
  if (builds.next && value === builds.next[key]) return 'the next deploy\'s';
  if (value === builds.old[key]) return 'the old';
  return value ? 'an unknown' : 'no';
}

/** One load's line, and its problems: the game's fonts, and the build it should show. */
function judged(load, state, builds) {
  const fonts = FAMILIES.map((family) => `${family} ${state.fonts[family]}`).join(', ');
  const shown = whichBuild(builds, 'entry', state.entry);
  const under = whichBuild(builds, 'cache', state.cache);
  const twin = state.twin ? '; the labels\' lining twin loaded' : '';
  const reads = state.reads ? `font sheet fetches ${state.readable}/${state.reads} succeeded` : 'no font sheet fetches';
  const checked = load.shows === 'now' ? `; ${reads}` : '';
  const line = `  ${load.name}: ${shown} build, under ${under} worker; fonts' faces ${fonts}${twin}${checked}`;
  const problems = [];
  const missing = FAMILIES.filter((family) => !state.fonts[family]);
  if (missing.length) problems.push(`${load.name}: the page showed the system's fonts, no ${missing.join(' nor ')}`);
  if (state.failed !== null) problems.push(`${load.name}: the loading failed: ${state.failed}`);
  if (load.shows === 'now' && !state.twin) {
    problems.push(`${load.name}: the labels' lining twin never loaded (their digits old-style)`);
  }
  if (load.shows === 'now' && (!state.reads || state.readable !== state.reads)) {
    problems.push(`${load.name}: ${reads}`);
  }
  const wanted = builds[load.shows];
  if (state.entry !== wanted.entry) problems.push(`${load.name}: the page showed ${shown} build, not ${wanted.name}'s`);
  // (a load under another worker than it's for measured nothing of it)
  const worker = load.worker ? builds[load.worker] : null;
  if (worker && state.cache !== worker.cache) problems.push(`${load.name}: served by ${under} worker`);
  return { line, problems };
}

/**
 * The loads, in turn: what each is, the build it should show, what's served for it, whether a worker must have taken
 * the page first (`under`), offline or not. With the canary, a stale page is served for the first load after the swap
 * and the deploy's font stylesheet's address broken after it.
 */
function loadsOf(builds, canary) {
  const broken = (text) => text.replace(FONT_SHEET, BROKEN_SHEET);
  // (the deploy's own files, its worker with them, but the old page: a stale page met on a reload)
  const oldPage = readFileSync(join(builds.old.dir, builds.old.game), 'utf8');
  const stale = () => oldPage;
  return [
    { name: 'the old build, a first visit', shows: 'old', serve: [builds.old.dir], first: true },
    { name: 'the old build, under its worker', shows: 'old', serve: [builds.old.dir], under: 'any', worker: 'old' },
    {
      name: 'this tree deployed, a plain reload under the old worker',
      shows: 'now',
      serve: [builds.now.dir, canary ? stale : null],
      worker: 'old',
    },
    {
      name: 'a reload under this tree\'s worker',
      shows: 'now',
      serve: [builds.now.dir, canary ? broken : null],
      under: builds.now.cache,
      worker: 'now',
    },
    { name: 'a reload offline', shows: 'now', serve: [builds.now.dir], offline: true, worker: 'now' },
  ];
}

/** a closed PR's build, which a phone's app last showed: never served here */
const GONE = 'pr-preview/pr-2/ccccccc/';
/** how long a page may take to show the game, sent on by the 404 page or not (ms) */
const GAME_WAIT = 15_000;

/** Where the page is and the game's entry script once it shows (no entry: it never did in `GAME_WAIT`). */
async function gameShown(page) {
  const started = Date.now();
  let shown = { path: null, entry: null };
  while (Date.now() - started < GAME_WAIT) {
    // (the 404 page sends the page on: a look between the two finds no page to ask)
    shown = await page.evaluate(() => ({
      path: location.pathname,
      entry: document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? null,
    })).catch(() => shown);
    if (shown.entry) return shown;
    await sleep(POLL);
  }
  return shown;
}

/** Opens `url` as the installed app opens a page: what it shows, or the error it couldn't be loaded with. */
async function opened(page, url) {
  try {
    await page.goto(url);
  } catch (error) {
    return { path: null, entry: null, error: error.message.split('\n')[0] };
  }
  return gameShown(page);
}

/** The game an opening showed, for its line: another build's, this tree's, or none. */
function gameNamed(shows, other) {
  if (other) return `${other.name}'s game`;
  return shows ? 'this tree\'s game' : 'no game (Pages\' plain 404 or a browser error)';
}

/**
 * One opening's line, and its problem: a game must show, this tree's or one of `alike` (the builds it may show in its
 * place), at `path` when given.
 */
function judgedOpening(name, shown, builds, { path = null, alike = [] } = {}) {
  const at = shown.error ?? shown.path ?? 'nothing';
  const other = alike.find((build) => build.entry === shown.entry);
  const shows = shown.entry === builds.now.entry || Boolean(other);
  const game = gameNamed(shows, other);
  const line = `  ${name}: ${game}, at ${at}`;
  if (!shows) return { line, problem: `${name}: ${game}` };
  if (path && shown.path !== path) return { line, problem: `${name}: the game at ${shown.path}, not ${path}` };
  return { line, problem: null };
}

/**
 * The installed app, once this tree is deployed: a PR's preview builds visited in turn (each its own worker, its
 * caches beside production's on the one origin), then the app opened offline at its start, at a preview's build pruned
 * since (the page it last showed) and at a closed PR's (Pages' 404 for it). With the canary, production's cache is
 * deleted before the offline start, and a path with nothing is answered with a plain 404, not the build's page.
 */
async function playInstalled({ page, context, host, url, builds, canary }) {
  const lines = [];
  const problems = [];
  const note = (found) => {
    lines.push(found.line);
    if (found.problem) problems.push(found.problem);
  };
  await context.setOffline(false);
  for (const [folder, preview] of builds.previews) {
    console.log(`opening preview at ${folder}play`);
    host.mount(folder, preview.dir);
    await page.goto(url + folder + 'play');
    await waitForWorker(page, preview.cacheAt(BASE + folder), `the preview's worker at ${folder}`);
    lines.push(`  a preview visited, its worker installed: ${folder}`);
  }
  if (canary) await page.evaluate((name) => caches.delete(name), builds.now.cache);
  await context.setOffline(true);
  const manifest = JSON.parse(readFileSync(join(builds.now.dir, 'manifest.webmanifest'), 'utf8'));
  const start = new URL(manifest.start_url, url).href;
  note(judgedOpening('the app started offline', await opened(page, start), builds, { path: BASE + 'play' }));
  await context.setOffline(false);
  // (its worker may still show its own build from its cache; else the 404 page sends it on)
  const [pruned] = PREVIEWS;
  host.unmount(pruned);
  const prunedShown = await opened(page, url + pruned + 'play');
  const alike = [builds.previews.get(pruned)];
  note(judgedOpening(`the app at a pruned build (${pruned})`, prunedShown, builds, { alike }));
  host.answerMissingWithPage(!canary);
  const goneShown = await opened(page, url + GONE);
  note(judgedOpening(`the app at a closed PR's build (${GONE})`, goneShown, builds, { path: BASE + 'play' }));
  return { lines, problems };
}

/** The static Google callback works through the current worker without loading another game. */
async function googleReturn(page, context, url) {
  const attempt = 'c'.repeat(48);
  await page.evaluate((attempt) => {
    window.__labGoogleReply = new Promise((resolve) => {
      const channel = new BroadcastChannel('last-stand.google.' + attempt);
      const timeout = setTimeout(() => {
        channel.close();
        resolve(null);
      }, 5000);
      channel.onmessage = (event) => {
        clearTimeout(timeout);
        channel.postMessage({ type: 'close' });
        channel.close();
        resolve(event.data.fragment);
      };
    });
  }, attempt);
  const callback = await context.newPage();
  const scripts = [];
  callback.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  try {
    const fragment = '#cloud-google=' + 'd'.repeat(32);
    await callback.goto(url + 'google-signin.html?attempt=' + attempt + fragment);
    const received = await page.evaluate(() => window.__labGoogleReply);
    return received === fragment && scripts.length === 0;
  } finally {
    await callback.close();
  }
}

/** The loads played in a fresh browser: each one's line and problems. */
async function playLoads(builds, canary) {
  const host = new StaticHost(BASE);
  host.serve(builds.old.dir);
  const url = await host.start();
  const browser = await launchBrowser();
  const lines = [];
  const problems = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await context.addInitScript(noteWorkerAtLoad);
    const page = await context.newPage();
    page.on('pageerror', (error) => console.error(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400 && response.url().startsWith(url)) {
        console.log(`${response.status()} ${response.url()}`);
      }
    });
    const fontRequests = [];
    page.on('request', request => {
      if (request.resourceType() !== 'fetch') return;
      if (request.url().startsWith('https://fonts.googleapis.com/')) fontRequests.push(request);
    });
    for (const load of loadsOf(builds, canary)) {
      const awaited = load.under === 'any' ? null : load.under;
      if (load.under) await waitForWorker(page, awaited, `the worker for ${load.name}`);
      host.serve(...load.serve);
      await context.setOffline(Boolean(load.offline));
      fontRequests.length = 0;
      // A legacy game URL must still reload into play across the first deploy with a landing page.
      if (load.first) await page.goto(url + (builds.old.game === 'index.html' ? '?net=local' : 'play'));
      else await page.reload();
      const found = judged(load, await stateOf(page, load, fontRequests), builds);
      console.log(`checked ${load.name}`);
      lines.push(found.line);
      problems.push(...found.problems);
      if (load.shows === 'now' && !canary) {
        const returned = await googleReturn(page, context, url);
        lines.push(`    lightweight Google return: ${returned ? 'ok, no game scripts' : 'FAILED'}`);
        if (!returned) problems.push(`${load.name}: lightweight Google return failed`);
      }
    }
    lines.push('the installed app:');
    const installed = await playInstalled({ page, context, host, url, builds, canary });
    lines.push(...installed.lines);
    problems.push(...installed.problems);
  } finally {
    await browser.close();
    await host.close();
  }
  return { lines, problems };
}

/** The page's entry script now, or null while it's between pages (a reload under way). */
async function entryNow(page) {
  try {
    return await page.evaluate(() => document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? null);
  } catch {
    return null;
  }
}

/**
 * The next deploy met as #578 met it, in a browser of its own: this tree visited and its worker installed, then the next
 * deploy served with its page held back `SLOW_PAGE` (the worker gives up on the network after 4 s and serves this
 * tree's cached page) and the page reloaded, nothing touched on it. It must reload onto the next build by itself once
 * its worker has taken over. The canary marks the page as having just reloaded onto a new version (it does so at
 * most once a minute), so it stays on this tree's build, which must be caught.
 */
async function nextDeploy(builds, canary) {
  const host = new StaticHost(BASE);
  host.serve(builds.now.dir);
  const url = await host.start();
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.goto(url + 'play');
    await waitForWorker(page, builds.now.cache, 'this tree\'s worker, before the next deploy');
    host.serve(builds.next.dir);
    host.slowPages(SLOW_PAGE);
    if (canary) await page.evaluate(() => sessionStorage.setItem('last-stand.updated-at', String(Date.now())));
    const started = Date.now();
    await page.reload({ timeout: NEXT_WAIT });
    const first = await entryNow(page);
    let entry = first;
    while (entry !== builds.next.entry && Date.now() - started < NEXT_WAIT) {
      await sleep(POLL);
      entry = (await entryNow(page)) ?? entry;
    }
    const firstShown = whichBuild(builds, 'entry', first);
    const reached = entry === builds.next.entry;
    const line = `  the next deploy, its page ${SLOW_PAGE / 1000} s slow, the page untouched: first ${firstShown} build`
      + ` (served from the worker's cache), ${reached ? `the next deploy's after ${seconds(started)}, by itself` : `still ${whichBuild(builds, 'entry', entry)} after ${seconds(started)}`}`;
    const problems = reached ? [] : [`the page never reloaded onto the next deploy by itself (${whichBuild(builds, 'entry', entry)} build after ${NEXT_WAIT / 1000} s)`];
    return { lines: [line], problems };
  } finally {
    await browser.close();
    await host.close();
  }
}

/** The canary's verdict: the stale page, the broken font stylesheet, the lost cache and the plain 404 each found. */
function canaryVerdict(problems) {
  const stale = problems.some((problem) => problem.includes('not this tree'));
  const fonts = problems.some((problem) => problem.includes('the system\'s fonts'));
  const reads = problems.some((problem) => problem.includes('font sheet fetches'));
  const offline = problems.some((problem) => problem.startsWith('the app started offline'));
  const gone = problems.some((problem) => problem.startsWith('the app at a closed PR'));
  const kept = problems.some((problem) => problem.startsWith('the page never reloaded onto the next deploy'));
  const caught = [
    ['stale page', stale],
    ['old build kept on the next deploy', kept],
    ['broken font stylesheet', fonts],
    ['unreadable font stylesheet', reads],
    ['deleted production cache', offline],
    ['plain 404', gone],
  ];
  const lines = caught.map(([what, seen]) => `canary: the ${what} ${seen ? 'caught' : 'went unseen'}`);
  const missed = caught.filter(([, seen]) => !seen).map(([what]) => `the canary's ${what} went unseen`);
  return { lines, missed };
}

/** `lab pwa`: prints the loads and their problems; returns the exit code. */
export async function runPwa(options) {
  const from = typeof options.from === 'string' ? options.from : 'origin/main';
  const canary = Boolean(options.canary);
  const started = Date.now();
  try {
    const builds = await buildAll(from);
    console.log(`built ${builds.old.name}, this tree and its previews (${seconds(started)})`);
    const { lines, problems } = await playLoads(builds, canary);
    console.log('checking the next deploy');
    const next = await nextDeploy(builds, canary);
    lines.push('the next deploy (#578):', ...next.lines);
    problems.push(...next.problems);
    console.log([`from ${builds.old.name} to this tree:`, ...lines].join('\n'));
    const missed = canary ? canaryVerdict(problems) : { lines: [], missed: problems };
    if (missed.lines.length) console.log(missed.lines.join('\n'));
    if (missed.missed.length) console.log(`FAILED: ${missed.missed.join('; ')}`);
    console.log(`(${seconds(started)})`);
    return missed.missed.length ? 1 : 0;
  } catch (error) {
    console.log(describeError(error));
    return 1;
  }
}

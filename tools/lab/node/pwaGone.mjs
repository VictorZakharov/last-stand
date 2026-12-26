// `lab pwa`'s previews taken down: this tree's build at a PR's preview host, at a commit build's and at production's
// own, each name given to this PC, so the worker reads the host it would in play. A browser that has played the build
// there meets every way its page can fail. A failing server, no connection, a network slower than the worker waits and
// a path the build never had must all show the saved page, as in production. A 404 or 410 for the page must show the
// page that says the preview is gone, with nothing the browser saved of it left but the player's own, and that page
// must open the preview by itself once it answers again. Production, answered 404, must go on showing the saved game.
// (A merged PR's preview went on showing the build a browser had saved, with nothing said: most likely what #1724's was
// judged by after its merge, a villager's new head on his old coat, where the merged game had both right.)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { POLL, sleep, waitForWorker } from './pwaPage.mjs';
import { StaticHost } from './staticHost.mjs';

const PULL_HOST = 'pr-1.ls.wellscoped.dev';
const COMMIT_HOST = 'c-0123456789ab.ls.wellscoped.dev';
const PRODUCTION_HOST = 'last-stand.cc';
/** where the page of a gone preview sends the player */
const GAME = 'https://last-stand.cc/play';
/** a network slower than the worker waits for it (`PAGE_WAIT`, 4 s) (ms) */
const SLOW = 6000;
/** how long the game may take to keep what it makes as it boots, and the browser to let it all go (ms) */
const MADE_WAIT = 60_000;
const FORGET_WAIT = 15_000;
/** how long the page of a gone preview may take to open one that's back: it looks every 5 s (ms) */
const BACK_WAIT = 15_000;
/** the stores the game keeps what it makes in as it boots (the guide's, made once it opens, aside) */
const MADE = ['last-stand-kept', 'last-stand-village'];
/** a page of the build with no game in it: Google's sign-in comes back to it */
const LIGHT_PAGE = 'google-signin.html';
/** the player's own, which must outlive the preview's build */
const SAVED = { key: 'lab.players-own', value: 'kept' };

/** The canary's worker at each host: one of its lines made wrong. */
const CANARIES = {
  // a failing server taken for a preview that's gone, and a gone one for a failing server
  [PULL_HOST]: ['const GONE = [404, 410];', 'const GONE = [503];'],
  // nothing let go
  [COMMIT_HOST]: ['async function forgetPreview() {', 'async function forgetPreview() {\n  return;'],
  // production taken for a preview
  [PRODUCTION_HOST]: ['PREVIEW_HOST.test(location.hostname)', 'true'],
};

/** The canary's change to the worker served at `host`. */
function brokenWorker(host) {
  const [line, wrong] = CANARIES[host];
  return (text) => {
    if (!text.includes(line)) throw new Error(`lab: pwa: the canary finds no "${line}" in the worker`);
    return text.replace(line, wrong);
  };
}

/** What the page shows (run in it): the game's entry script, or what the page of a gone preview says and links to. */
function shownNow() {
  const gone = document.getElementById('preview-gone');
  return {
    entry: document.querySelector('script[type="module"][src]')?.getAttribute('src') ?? null,
    gone: gone ? { says: gone.innerText, link: gone.querySelector('a')?.href ?? null } : null,
  };
}

/** What the browser keeps of the page's origin (run in it): its caches, stores and workers, and the player's own. */
async function keptNow(key) {
  return {
    caches: await caches.keys(),
    stores: (await indexedDB.databases()).map((store) => store.name),
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    own: localStorage.getItem(key),
  };
}

/** One host's build in a browser of its own: opened, failed and taken down, each finding said as it's made. */
class Visitor {
  constructor({ page, context, host, origin, build, landing, name }) {
    Object.assign(this, { page, context, host, origin, build, landing, name });
    this.lines = [];
    this.problems = [];
  }

  note(line, problem = null) {
    this.lines.push(`  ${this.name}: ${line}`);
    if (problem) this.problems.push(`${this.name}: ${problem}`);
  }

  /** Opens `path` and says what it showed; an error where the browser could load nothing. */
  async open(path) {
    try {
      await this.page.goto(this.origin + path, { waitUntil: 'domcontentloaded' });
      return await this.page.evaluate(shownNow);
    } catch (error) {
      return { entry: null, gone: null, error: error.message.split('\n')[0] };
    }
  }

  /** The build visited once, with something of the player's own kept: its worker put in from a page of the build that
   *  loads no game. */
  async visit() {
    await this.open(LIGHT_PAGE);
    await this.page.evaluate(() => navigator.serviceWorker.register('./sw.js').then(() => null));
    await this.untilWorker();
    await this.page.evaluate(({ key, value }) => localStorage.setItem(key, value), SAVED);
  }

  untilWorker() {
    return waitForWorker(this.page, this.build.cacheAt('/'), `the worker at ${this.origin}`);
  }

  /** Waits until the game in the page has put its worker in and kept what it makes as it boots: letting it all go is
   *  tried on the real thing, from under a page still playing it. */
  async untilPlaying() {
    await this.untilWorker();
    const kept = await this.keptUntil((now) => MADE.every((store) => now.stores.includes(store)), MADE_WAIT);
    if (!kept.done) throw new Error(`lab: pwa: the game never kept ${MADE.join(' and ')} in ${MADE_WAIT / 1000} s`);
  }

  /** What the browser keeps, asked again until `done` says so or `wait` has passed. */
  async keptUntil(done, wait) {
    const started = Date.now();
    let now = await this.page.evaluate(keptNow, SAVED.key);
    while (!done(now) && Date.now() - started < wait) {
      await sleep(POLL);
      now = await this.page.evaluate(keptNow, SAVED.key);
    }
    return { ...now, done: done(now) };
  }

  /** The page's own scripts run or not from its next load on: the worker's answer is read off the page alone, and each
   *  saved page booted its game for the next check to wait out (115 s of a run's 184 on a lent PC). */
  async runScripts(on) {
    this.devtools ??= await this.context.newCDPSession(this.page);
    await this.devtools.send('Emulation.setScriptExecutionDisabled', { value: !on });
  }

  /** `what` happened to the network or the host: opened at `path`, the page must be the saved one (`entry`'s). */
  async mustShowSaved(what, path = 'play', entry = this.build.entry) {
    await this.runScripts(false);
    const shown = await this.open(path);
    await this.runScripts(true);
    const saved = shown.entry === entry;
    const instead = shown.gone ? 'the page of a gone preview' : shown.error ?? 'no game';
    const problem = saved ? null : `${what}: ${instead}, not the saved page`;
    this.note(`${what}: ${saved ? 'the saved page' : instead}`, problem);
  }

  /** `what` answers the page: it must say the preview is gone, in `words`, and leave nothing but the player's own. */
  async mustSayGone(what, words, path = 'play') {
    const { entry, gone, error } = await this.open(path);
    if (!gone) {
      const instead = entry ? 'the saved build' : error ?? 'the plain answer';
      this.note(`${what}: ${instead}`, `${what}: ${instead}, nothing said of the preview being gone`);
      return;
    }
    const right = gone.says.includes('This preview is gone') && gone.says.includes(words) && gone.link === GAME;
    this.note(`${what}: "${gone.says.replace(/\s+/g, ' ').trim()}" (${gone.link})`,
      right ? null : `${what}: the page of a gone preview says "${gone.says}" and links to ${gone.link}`);
    await this.mustForget(what);
  }

  /** Nothing the browser saved of the preview is left, but the player's own is. */
  async mustForget(what) {
    const empty = (now) => !now.caches.length && !now.stores.length && !now.workers;
    const kept = await this.keptUntil(empty, FORGET_WAIT);
    const left = [...kept.caches, ...kept.stores, ...(kept.workers ? ['its worker'] : [])];
    const said = left.join(', ') || 'nothing of the build';
    this.note(`${what}: left in the browser: ${said}; the player's own ${kept.own}`,
      left.length ? `${what}: the browser still keeps ${left.join(', ')}` : null);
    if (kept.own !== SAVED.value) this.problems.push(`${this.name}: ${what}: the player's own saves went too`);
  }

  /** The preview answers again: the page that says it's gone must open it by itself. */
  async mustComeBack() {
    const started = Date.now();
    let shown = await this.page.evaluate(shownNow);
    while (shown.entry !== this.build.entry && Date.now() - started < BACK_WAIT) {
      await sleep(POLL);
      // (between two pages there is none to ask)
      shown = await this.page.evaluate(shownNow).catch(() => shown);
    }
    const back = shown.entry === this.build.entry;
    const after = `${((Date.now() - started) / 1000).toFixed(1)} s`;
    this.note(`the preview answering again: ${back ? 'opened by itself' : 'still not opened'} after ${after}`,
      back ? null : 'the page of a gone preview never opened the one that came back');
    if (!back) await this.open('play');
  }
}

/** A PR's preview: every failure that isn't the preview going, then the preview gone, back, and gone for good. */
async function playPull(visitor, picture) {
  const { context, host } = visitor;
  await visitor.visit();
  host.answerAll(503);
  await visitor.mustShowSaved('a failing server (503)');
  host.answerAll(null);
  await context.setOffline(true);
  await visitor.mustShowSaved('no connection');
  await context.setOffline(false);
  await visitor.mustShowSaved('a path the build never had', 'nothing-here', visitor.landing);
  host.answerAll(404);
  host.slowPages(SLOW);
  await visitor.mustShowSaved(`an answer slower than the worker waits (${SLOW / 1000} s)`);
  host.slowPages(0);
  await visitor.mustSayGone('taken down (404)', 'PR #1 was merged or closed');
  await visitor.page.screenshot({ path: picture });
  host.answerAll(null);
  await visitor.mustComeBack();
  await visitor.untilPlaying();
  host.answerAll(410);
  const again = 'taken down again (410) as it plays, its home page opened';
  await visitor.mustSayGone(again, 'PR #1 was merged or closed', '');
}

/** A commit build, which no PR's merge takes down: gone once its time is up. */
async function playCommit(visitor) {
  await visitor.visit();
  visitor.host.answerAll(404);
  await visitor.mustSayGone('taken down (404)', 'a build of one commit');
}

/** Production, its page missing for a moment: the saved game, as before previews had a page of their own. */
async function playProduction(visitor) {
  await visitor.visit();
  visitor.host.answerAll(404);
  await visitor.mustShowSaved('its page missing (404)');
  const kept = await visitor.page.evaluate(keptNow, SAVED.key);
  const whole = kept.caches.includes(visitor.build.cacheAt('/')) && kept.workers === 1;
  visitor.note(`its page missing (404): its cache and worker ${whole ? 'kept' : 'gone'}`,
    whole ? null : 'its page missing (404): the browser let the saved game go');
}

const PLAYS = [
  { hostname: PULL_HOST, name: 'a PR\'s preview', play: playPull },
  { hostname: COMMIT_HOST, name: 'a commit build', play: playCommit },
  { hostname: PRODUCTION_HOST, name: 'production', play: playProduction },
];

/** Chrome's switches that give the three names to this PC, each at its server's port and trusted as https is (a worker
 *  needs it), and no other host of ours to anyone: the build would call the real relay from a preview's name. No proxy
 *  is asked, as a lent PC's jobs have one, which got the names in place of this PC and refused them (405). */
function hostSwitches(places) {
  const here = places.map(({ hostname }) => `MAP ${hostname} 127.0.0.1`);
  const rules = [...here, 'MAP *.wellscoped.dev ~NOTFOUND'];
  return [
    '--no-proxy-server',
    `--host-resolver-rules=${rules.join(',')}`,
    `--unsafely-treat-insecure-origin-as-secure=${places.map(({ origin }) => new URL(origin).origin).join(',')}`,
  ];
}

/** One host's play in a browser context of its own: its lines and problems. */
async function played(browser, { host, origin, name, play }, build, landing, picture) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const visitor = new Visitor({ page, context, host, origin, build, landing, name });
  const started = Date.now();
  await play(visitor, picture);
  visitor.note(`played in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  await context.close();
  return visitor;
}

/**
 * This tree's build (`build`, `buildOf`'s) played at every host side by side (each waits for its worker or its page
 * most of the time, and one alone boots the game); the page of a gone preview pictured into `picture`. With the canary
 * each host's worker has one line wrong (`CANARIES`).
 */
export async function previewsGone(build, picture, canary) {
  const home = readFileSync(join(build.dir, 'index.html'), 'utf8');
  const landing = /<script type="module"[^>]*src="([^"]+)"/.exec(home)?.[1];
  const places = [];
  for (const place of PLAYS) {
    const host = new StaticHost('/');
    host.serve(build.dir, null, canary ? brokenWorker(place.hostname) : null);
    const { port } = new URL(await host.start());
    places.push({ ...place, host, origin: `http://${place.hostname}:${port}/` });
  }
  const browser = await launchBrowser({ extraArgs: hostSwitches(places) });
  try {
    const visitors = await Promise.all(places.map((place) => played(browser, place, build, landing, picture)));
    return {
      lines: visitors.flatMap((visitor) => visitor.lines),
      problems: visitors.flatMap((visitor) => visitor.problems),
    };
  } finally {
    await browser.close();
    for (const { host } of places) await host.close();
  }
}

/** What the canary's wrong workers do, each with whether a problem says it (`canaryVerdict` in `pwa.mjs`). */
export function goneCanaryCaught(problems) {
  const said = (start) => problems.some((problem) => problem.startsWith(start));
  return [
    ['failing server taken for a gone preview', said('a PR\'s preview: a failing server (503)')],
    ['gone preview shown as saved', said('a PR\'s preview: taken down (404)')],
    ['gone preview\'s saved build kept', said('a commit build: taken down (404): the browser still keeps')],
    ['production taken for a preview', said('production: its page missing (404)')],
  ];
}

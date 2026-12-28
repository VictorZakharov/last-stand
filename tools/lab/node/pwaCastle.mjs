// `lab pwa`'s castle: Highwarden, a beta most players never open (src/core/betaFeatures.ts), met on this tree's
// production build as they meet it. A first visit must name it nowhere and fetch nothing of it, its worker's install
// included (scripts/castleFiles.ts). Switched on in the pause menu it must be there from the reload on, its files
// fetched only as he goes. With no connection its arch must say so and leave him where he stands, the other houses'
// doors opening still, and once the connection is back he must get in. Last, gone in once, he must get in again with no
// connection: what he fetched is kept. (From the owner: "check that castle is lazy loaded... so that main gameplay is
// not affected while we build it", "users can toggle in the menu".)
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { bootProgress, POLL, sleep, waitForWorker } from './pwaPage.mjs';
import { StaticHost } from './staticHost.mjs';

const BASE = '/last-stand/';
/** where the player's choice is kept (`betaEntry`) */
const CHOICE = 'last-stand.beta.castle.v1';
/** the arch as the village's map names it, and a house to go in beside it */
const ARCH = 'Highwarden';
const HOUSE = 'Library';
/** how long the village may take to show, and its map's names after it (ms) */
const VILLAGE_WAIT = 90_000;
/** how long a key is held (ms): a few of the game's frames, which read it */
const HELD = 120;
/** how long he may take to walk to a door and be let in or told he can't be (ms) */
const ENTER_WAIT = 90_000;
/** what the game says to the console as a place can't be opened (`cannotOpen`, src/game/rooms.ts) */
const REFUSED = 'couldn\'t be opened';
/** the browser's own line for a file it couldn't fetch, which the game never hears */
const NO_ANSWER = 'Failed to load resource';

/** The castle's files in a build, as its worker lists them. */
function castleFilesOf(dir) {
  const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
  const listed = /const CASTLE = new Set\((\[[^\]]*\])\)/.exec(worker);
  if (!listed) throw new Error('lab: pwa: the build\'s worker lists no files of the castle');
  return JSON.parse(listed[1]);
}

/** In the page: what it shows once the loading screen has gone: the heroes to choose from, or the village. */
function pageShown() {
  if (document.getElementById('loading')?.checkVisibility()) return null;
  if (document.querySelector('#heroes')?.checkVisibility()) return 'heroes';
  return document.querySelectorAll('.vm-name').length > 0 ? 'village' : null;
}

/** In the page: the place on the map called `name`, or named so with more after it. */
function onMap(name) {
  const names = [...document.querySelectorAll('.vm-name')];
  return names.some((item) => (item.getAttribute('aria-label') ?? item.textContent).startsWith(name));
}

/** In the page: `name` clicked on the map, so he walks there and goes in. */
function goTo(name) {
  document.querySelector('.tr-skip')?.click();
  performance.clearMarks();
  const names = [...document.querySelectorAll('.vm-name')];
  names.find((item) => (item.getAttribute('aria-label') ?? item.textContent).startsWith(name)).click();
}

/** In the page: the place shown since the last `goTo`, or null, and whether a loading bar is up. */
function entered() {
  const shown = performance.getEntriesByType('mark').find((mark) => /^room .*: shown$/.test(mark.name));
  return { room: shown?.name ?? null, bar: Boolean(document.querySelector('#readying')?.checkVisibility()) };
}

/** In the page: the pause menu's Settings opened, the castle's switch as it stands. */
function openSettings() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', bubbles: true }));
  document.querySelector('[data-pause-tab="settings"]').click();
}

/** In the page: the switch pressed on, and whether Reload shows then. */
function switchOn() {
  document.querySelector('#opt-beta-castle [data-g="on"]').click();
  return !document.querySelector('#btn-beta-reload').classList.contains('hidden');
}

/** A player at the build: his page, the host he's served by and what's found. */
class Player {
  constructor(parts) {
    Object.assign(this, parts);
    this.lines = [];
    this.problems = [];
    this.said = [];
    this.errors = [];
    this.page.on('console', (message) => {
      this.said.push(message.text());
      if (message.type() === 'error') this.errors.push(message.text());
    });
  }

  note(line, problem = null) {
    this.lines.push(`  ${line}${problem ? `: ${problem}` : ''}`);
    if (problem) this.problems.push(`the castle: ${line}: ${problem}`);
  }

  /** Waits for the village, a hero chosen where a first visit asks for one. */
  async village(what) {
    const started = Date.now();
    while (Date.now() - started < VILLAGE_WAIT) {
      const shown = await this.page.evaluate(pageShown).catch(() => null);
      if (shown === 'village') return;
      if (shown === 'heroes') await this.page.keyboard.press('Enter', { delay: HELD });
      await sleep(POLL);
    }
    await this.page.screenshot({ path: join(this.pictures, 'stuck.png') });
    const boot = await this.page.evaluate(bootProgress);
    throw new Error(`lab: pwa: the village never showed, ${what} (stuck.png), its boot at "${boot}"`);
  }

  /** He goes to `name`: the room shown, or null once the game has said he can't go in. */
  async goesTo(name) {
    this.said.length = 0;
    await this.page.evaluate(goTo, name);
    const started = Date.now();
    while (Date.now() - started < ENTER_WAIT) {
      const { room, bar } = await this.page.evaluate(entered);
      if (room) return { room };
      if (!bar && this.said.some((text) => text.includes(REFUSED))) return { room: null, refused: true };
      await sleep(POLL);
    }
    return { room: null, refused: false };
  }
}

/** A first visit, the castle never chosen: nothing of it named or fetched, the worker's install done. */
async function neverChosen(player) {
  const { page, host, files, url, build } = player;
  await page.goto(`${url}play`);
  await player.village('on a first visit');
  await waitForWorker(page, build.cache, 'this tree\'s worker, the castle off');
  const named = await page.evaluate(onMap, ARCH);
  player.note('a first visit: the arch on the map', named ? 'it stands there, and nobody switched it on' : null);
  const asked = host.askedOf(files);
  const count = `a first visit: ${asked.length} of the castle's ${files.length} files fetched`;
  player.note(count, asked.length ? asked.join(', ') : null);
}

/** Switched on in the menu (pictured), the page reloaded by its button: the arch there, nothing of it fetched.
 *  Whether he can go in at all. */
async function switchedOn(player) {
  const { page, host, files, pictures } = player;
  await page.evaluate(openSettings);
  await sleep(POLL * 4);
  const offers = await page.evaluate(switchOn);
  await sleep(POLL * 2);
  await page.screenshot({ path: join(pictures, 'switch.png') });
  player.note('switched on in the menu: Reload offered', offers ? null : 'no way to have it now');
  host.countFrom();
  await Promise.all([
    page.waitForNavigation(),
    page.evaluate(() => document.querySelector('#btn-beta-reload').click()),
  ]);
  await player.village('the castle switched on');
  const named = await page.evaluate(onMap, ARCH);
  player.note('reloaded: the arch on the map', named ? null : 'it isn\'t there, so nobody can go in');
  const asked = host.askedOf(files);
  player.note(`reloaded: ${asked.length} of its files fetched before he goes near it`, asked.join(', ') || null);
  return named;
}

/** With no connection: told so at the arch, let into another house, and into the castle once it's back. */
async function outOfReach(player) {
  const { page, context, pictures } = player;
  await context.setOffline(true);
  player.errors.length = 0;
  const refused = await player.goesTo(ARCH);
  await page.screenshot({ path: join(pictures, 'offline.png') });
  player.note('no connection: told at the arch that he can\'t go in', refused.refused ? null : 'nothing was said');
  const faults = player.errors.filter((text) => !text.startsWith(NO_ANSWER));
  player.note('no connection: no fault of the game\'s offered to report', faults[0] ?? null);
  const other = await player.goesTo(HOUSE);
  player.note(`no connection: ${HOUSE}'s door`, other.room ? null : 'it never opened after the arch\'s');
  await context.setOffline(false);
}

/** Gone in, then again with no connection from the files kept. */
async function goneIn(player) {
  const { page, context, host, files } = player;
  await page.reload();
  await player.village('before he goes in');
  const first = await player.goesTo(ARCH);
  const asked = host.askedOf(files);
  player.note(`gone in: ${asked.length} of its files fetched`, first.room ? null : 'he never got in');
  await context.setOffline(true);
  await page.reload();
  await player.village('with no connection');
  const again = await player.goesTo(ARCH);
  player.note('gone in again with no connection', again.room ? null : 'he never got in');
  await context.setOffline(false);
}

/**
 * This tree's build (`build`, `buildOf`'s) played with the castle off, switched on, out of reach and gone into;
 * pictures into `pictures`. The canary has the player's choice made before he comes, so a first visit shows it, and
 * one of its files fetched by the page.
 */
export async function castleLater(build, pictures, canary) {
  mkdirSync(pictures, { recursive: true });
  const host = new StaticHost(BASE);
  host.serve(build.dir);
  const url = await host.start();
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    if (canary) await context.addInitScript((key) => localStorage.setItem(key, 'on'), CHOICE);
    const page = await context.newPage();
    const player = new Player({ page, context, host, url, build, pictures, files: castleFilesOf(build.dir) });
    if (canary) await context.addInitScript((file) => fetch(file), BASE + player.files[0]);
    await neverChosen(player);
    if (!canary && await switchedOn(player)) {
      await outOfReach(player);
      await goneIn(player);
    }
    return { lines: player.lines, problems: player.problems };
  } finally {
    await browser.close();
    await host.close();
  }
}

/** The canary's faults, each with whether a problem says it (`canaryVerdict` in `pwa.mjs`). */
export function castleCanaryCaught(problems) {
  const said = (what) => problems.some((problem) => problem.includes(what));
  return [
    ['castle shown to a player who never chose it', said('nobody switched it on')],
    ['castle\'s file fetched on a first visit', said('files fetched: assets/')],
  ];
}

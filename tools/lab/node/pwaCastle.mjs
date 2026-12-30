// `lab pwa`'s castle: Highwarden, a beta most players never open (src/core/betaFeatures.ts), met on this tree's
// production build as they meet it. A first visit must fetch nothing of it, its worker's install included
// (scripts/castleFiles.ts), its arch dark on the green: told of it once and saying no, he's told at the arch where to
// switch it on, and is in no castle. Switched on in the pause menu it must be there with no reload, its files fetched
// only as he goes. With no connection its arch must say so and leave him where he stands, the other houses' doors
// opening still, and once the connection is back he must get in. Gone in once, he must get in again with no
// connection: what he fetched is kept. Last, switched off from within, he must be back in the village. (From the
// owner: "check that castle is lazy loaded... so that main gameplay is not affected while we build it", "users can
// toggle in the menu".)
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { bootProgress, POLL, sleep, waitForWorker } from './pwaPage.mjs';
import { StaticHost } from './staticHost.mjs';

const BASE = '/last-stand/';
/** where the player's choice is kept (`betaEntry`) */
const CHOICE = 'last-stand.beta.castle.v1';
/** the cookie that shows the small performance overlay, which counts the pipelines first asked for in play */
const OVERLAY = { name: 'last-stand-perf-hud', value: 'mini' };
/** how long the overlay may take to say what it counts now (ms) */
const OVERLAY_SAYS = 1200;
/** the page's own mark, gone with it if it's loaded again */
const SAME_PAGE = '__labSamePage';
/** the arch as the village's map names it, and a house to go in beside it */
export const ARCH = 'Highwarden';
const HOUSE = 'Library';
/** a thing out of doors far from the arch, what it opens put away by Escape */
const AWAY = 'Notice board';
/** how long the village may take to show, and its map's names after it (ms) */
const VILLAGE_WAIT = 90_000;
/** how long a key is held (ms): a few of the game's frames, which read it */
const HELD = 120;
/** how long he may take to walk to a door and be let in or told he can't be (ms) */
const ENTER_WAIT = 90_000;
/** how long the window that asks him once may take to come (ms), and how long a switch takes to show (ms) */
const TOLD_WAIT = 20_000;
const EASED_MS = 1500;
/** the village, as the minimap has it */
const VILLAGE = 'Wardenhollow';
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

/** In the page: every place on the map, as it's read out. */
function mapNames() {
  return [...document.querySelectorAll('.vm-name')].map((item) => item.getAttribute('aria-label') ?? item.textContent);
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

/** In the page: the pipelines first asked for in play so far, as the overlay has them ("812 (+0)"); or null. */
function latePipelines() {
  const says = /\(\+(\d+)\)/.exec(document.querySelector('#perf [data-p="progs"]')?.textContent ?? '');
  return says && Number(says[1]);
}

/** In the page: whether the notice board's window is up. */
function helpShown() {
  return !document.querySelector('#help').classList.contains('hidden');
}

/** In the page: the switch pressed `side`, and the menu left. */
function switchCastle(side) {
  document.querySelector(`#opt-beta-castle [data-g="${side}"]`).click();
  document.querySelector('#btn-resume').click();
}

/** In the page: what the card about the beta says, or null with it down. */
function noticeSays() {
  const box = document.querySelector('#beta-notice');
  if (!box || box.classList.contains('hidden')) return null;
  return ['.bn-title', '.bn-what', '.bn-where'].map((part) => box.querySelector(part).textContent).join(' ');
}

/** In the page: where the minimap says he is: its title, or that he's in a house it doesn't draw. */
function whereHeIs() {
  if (document.querySelector('#minimap-wrap').classList.contains('indoors')) return 'a house';
  return document.querySelector('#minimap-wrap .mm-title').textContent;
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

  /** What the card about the beta says once it's up, by `ms` at most; or null. */
  async noticed(ms) {
    const started = Date.now();
    while (Date.now() - started < ms) {
      const says = await this.page.evaluate(noticeSays);
      if (says) return says;
      await sleep(POLL);
    }
    return null;
  }

  /** He walks to `name`, out of doors, and what it opens is put away. */
  async walksTo(name) {
    await this.page.evaluate(goTo, name);
    const started = Date.now();
    while (Date.now() - started < ENTER_WAIT && !await this.page.evaluate(helpShown)) await sleep(POLL);
    await this.page.keyboard.press('Escape', { delay: HELD });
    await sleep(EASED_MS);
  }

  /** The castle switched `side` in the menu, pictured there as `name`; whether the page stayed the same. */
  async switches(side, name) {
    await this.page.evaluate((mark) => { window[mark] = true; }, SAME_PAGE);
    await this.page.evaluate(openSettings);
    await sleep(POLL * 4);
    await this.page.screenshot({ path: join(this.pictures, name) });
    await this.page.evaluate(switchCastle, side);
    await sleep(EASED_MS);
    return this.page.evaluate((mark) => window[mark] === true, SAME_PAGE);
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

/** A first visit, the castle never chosen: nothing of it fetched, the worker's install done. He's asked once whether to
 *  try it, and says no; its arch, dark, says where to switch it on. */
async function neverChosen(player) {
  const { page, host, files, url, build, pictures } = player;
  await page.goto(`${url}play`);
  await player.village('on a first visit');
  await waitForWorker(page, build.cache, 'this tree\'s worker, the castle off');
  await page.evaluate(() => document.querySelector('.tr-skip')?.click());
  const offered = await player.noticed(TOLD_WAIT);
  await page.screenshot({ path: join(pictures, 'asked.png') });
  player.note(`a first visit: asked "${offered}"`, /^Try the castle\?/.test(offered ?? '') ? null
    : 'not whether to try it');
  await page.evaluate(() => document.querySelector('#beta-notice .bn-no').click());
  player.said.length = 0;
  await page.evaluate(goTo, ARCH);
  const told = await player.noticed(ENTER_WAIT);
  await page.screenshot({ path: join(pictures, 'dark.png') });
  player.note(`the dark arch used: "${told}"`, /opt in.*Settings > Beta features > Castle/.test(told ?? '') ? null
    : 'not where to switch it on');
  await page.evaluate(() => document.querySelector('#beta-notice .bn-no')?.click());
  const asked = host.askedOf(files);
  const count = `a first visit: ${asked.length} of the castle's ${files.length} files fetched`;
  player.note(count, asked.length ? asked.join(', ') : null);
}

/** Switched on in the menu: the same page, its arch lit, nothing of it fetched before he goes near it. */
async function switchedOn(player) {
  const { page, host, files, pictures } = player;
  // (away from its arch, where he stood to be told: near it, its files are fetched as he'd go in)
  await player.walksTo(AWAY);
  host.countFrom();
  const same = await player.switches('on', 'switch.png');
  player.note('switched on in the menu: the page not loaded again', same ? null : 'it was');
  await page.screenshot({ path: join(pictures, 'switched.png') });
  const asked = host.askedOf(files);
  player.note(`switched on: ${asked.length} of its files fetched before he goes near it`, asked.join(', ') || null);
}

/** Its swirl drawn for the first time as he plays (a dev build has it lit from the boot, so the lab's page can't say):
 *  `before` of the pipelines first asked for in play, none more once he has stood before it. */
async function firstLit(player, before) {
  await sleep(OVERLAY_SAYS);
  const after = await player.page.evaluate(latePipelines);
  player.note(`its arch first lit as he plays: ${after - before} pipelines asked for`,
    before === null || after === null ? 'the overlay counts none' : after > before ? 'none was made ahead' : null);
}

/** Switched off from within: back in the village, on the same page; its arch dark again. */
async function switchedOff(player) {
  const { page, pictures } = player;
  const within = await page.evaluate(whereHeIs);
  const same = await player.switches('off', 'off-within.png');
  const after = await page.evaluate(whereHeIs);
  await page.screenshot({ path: join(pictures, 'back.png') });
  player.note(`switched off in ${within}: he's in ${after}`, same && after === VILLAGE && within !== VILLAGE ? null
    : 'not put back in the village');
}

/** With no connection: told so at the arch, let into another house, and into the castle once it's back. */
async function outOfReach(player) {
  const { page, context, pictures } = player;
  await sleep(OVERLAY_SAYS);
  const late = await page.evaluate(latePipelines);
  await context.setOffline(true);
  player.errors.length = 0;
  const refused = await player.goesTo(ARCH);
  await page.screenshot({ path: join(pictures, 'offline.png') });
  player.note('no connection: told at the arch that he can\'t go in', refused.refused ? null : 'nothing was said');
  await firstLit(player, late);
  const faults = player.errors.filter((text) => !text.startsWith(NO_ANSWER));
  player.note('no connection: no fault of the game\'s offered to report', faults[0] ?? null);
  const other = await player.goesTo(HOUSE);
  player.note(`no connection: ${HOUSE}'s door`, other.room ? null : 'it never opened after the arch\'s');
  await context.setOffline(false);
}

/** Gone in, then again with no connection from the files kept. */
async function goneIn(player) {
  const { page, context, host, files } = player;
  const live = await page.evaluate(mapNames);
  await page.reload();
  await player.village('before he goes in');
  const booted = await page.evaluate(mapNames);
  player.note(`switched on as he plays or before he comes: the map's ${booted.length} places`,
    live.join() === booted.join() ? null : `${live.join()} as he plays`);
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

/** `build` served and opened in a browser of its own, `play` with a player at it; what he found. With `castle` it's
 *  switched on before he comes. */
export async function playedAt(build, pictures, { viewport, castle }, play) {
  mkdirSync(pictures, { recursive: true });
  const host = new StaticHost(BASE);
  host.serve(build.dir);
  const url = await host.start();
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ viewport });
    await context.addCookies([{ ...OVERLAY, url }]);
    if (castle) await context.addInitScript((key) => localStorage.setItem(key, 'on'), CHOICE);
    const page = await context.newPage();
    const player = new Player({ page, context, host, url, build, pictures, files: castleFilesOf(build.dir) });
    await play(player);
    return { lines: player.lines, problems: player.problems };
  } finally {
    await browser.close();
    await host.close();
  }
}

/**
 * This tree's build (`build`, `buildOf`'s) played with the castle off, switched on, out of reach, gone into and
 * switched off from within; pictures into `pictures`. The canary has the player's choice made before he comes, so a
 * first visit is asked nothing and told nothing, and one of its files fetched by the page.
 */
export async function castleLater(build, pictures, canary) {
  return playedAt(build, pictures, { viewport: { width: 1280, height: 720 }, castle: canary }, async (player) => {
    if (canary) await player.context.addInitScript((file) => fetch(file), BASE + player.files[0]);
    await neverChosen(player);
    if (canary) return;
    await switchedOn(player);
    await outOfReach(player);
    await goneIn(player);
    await switchedOff(player);
  });
}

/** The canary's faults, each with whether a problem says it (`canaryVerdict` in `pwa.mjs`). */
export function castleCanaryCaught(problems) {
  const said = (what) => problems.some((problem) => problem.includes(what));
  return [
    ['castle switched on for a player who never chose it', said('not whether to try it')],
    ['castle\'s arch lit for him', said('not where to switch it on')],
    ['castle\'s file fetched on a first visit', said('files fetched: assets/')],
  ];
}

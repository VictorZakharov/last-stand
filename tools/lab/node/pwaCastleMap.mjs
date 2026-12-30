// `lab pwa`'s large map in the castle: brought closer by the wheel in the keep's great hall, on this tree's
// production build and in real time. It's drawn by a worker, which a build bundles in a way of its own (every other
// check of it plays the dev server's), and one that never came would leave bare parchment and say nothing. It's drawn
// ahead, so the map is sharp as the wheel stops, and as it's opened again as close as it was left; and no frame is held
// up for long as the map unfolds. (From the owner: "low detail when zoomed", then "you
// haven't fixed the blur yet ?" and "it should redraw without me seeing blur first".)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { tracedFrame } from './heldFrames.mjs';
import { ARCH, playedAt } from './pwaCastle.mjs';
import { sleep } from './pwaPage.mjs';

/** the keep on the ward's map, and how long the map may take to name it (ms) */
const KEEP = 'Keep';
const NAMED_WAIT = 15_000;
/** the worker that draws the castle's large map, by its file */
const PAINTER = /\/sheet\.worker[^/]*\.js/;
const BARE = 'nothing of the castle on it', SOFT = 'it was soft first';
const HELD_OFTEN = 'most times a frame is held up';
/** a player's whole screen (px) */
const SCREEN = { width: 1920, height: 1080 };
/** the middle of it, clear of the map's edges and the HUD: what's read (px) */
const READ = { x: 660, y: 240, width: 600, height: 600 };
/** how long a key is held (ms), how long he has stood in the keep, how long after the press a quick hand turns the
 *  wheel, and how long its last notch takes to ease */
const HELD = 120;
const SETTLED = 7000;
const UNFOLDED = 1500;
const EASED = 500;
/** the wheel's notches from the map lying whole to its closest, and the pause between two (ms) */
const NOTCHES = 14;
const NOTCH_MS = 30;
/** how long it's watched, and how often (ms) */
const WATCHED = 2500;
const EVERY = 100;
/** how many of the readings are said */
const SAID = 10;
/** the share of the most detail it comes to that it must have as it's first looked at */
const SHARP_LEAST = 0.95;
/** the longest a frame may be held up in one unfolding (ms): the browser's own garbage collection, which falls in any
 *  frame, takes up to 45 on the lent 4080 */
const HELD_MOST = 60;
/** how many more times it's opened to time its frames alone, and the longest its longest frame may be in most of them
 *  (ms): 17 there */
const OPENINGS = 5;
const OFTEN_MOST = 30;
/** a frame held up so long is named (ms): what fails says why */
const NAMED_FROM = OFTEN_MOST;
/** the canary's: the page held so long (ms), so long after the press */
const PLANTED = { held: 80, after: 300 };

/** How much `png` changes from a pixel to the next, across and down: a soft picture's is less. */
async function detailOf(png) {
  const image = await loadImage(png);
  const { width, height } = image;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  const light = (x, y) => {
    const at = (y * width + x) * 4;
    return 0.299 * data[at] + 0.587 * data[at + 1] + 0.114 * data[at + 2];
  };
  let sum = 0;
  for (let y = 0; y + 1 < height; y++) {
    for (let x = 0; x + 1 < width; x++) {
      const here = light(x, y);
      sum += Math.abs(here - light(x + 1, y)) + Math.abs(here - light(x, y + 1));
    }
  }
  return sum / (width * height);
}

/** In the page: whether what's drawn is bare parchment, the place not on it (`isBare` in src/ui/placeSheets.ts). */
function isBareNow() {
  return document.querySelector('.vm-paper').dataset.sheet.startsWith('bare');
}

/** In the page: every frame's time kept from now on, till `framesHeld` reads them. */
function timeFrames() {
  const times = window.__mapFrames = [performance.now()];
  const next = () => {
    if (window.__mapFrames !== times) return;
    times.push(performance.now());
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}

/** In the page: how many frames there were, and the longest from one to the next with when it was (ms). */
function framesHeld() {
  const times = window.__mapFrames;
  window.__mapFrames = null;
  const gaps = times.slice(1).map((time, nth) => ({ gap: time - times[nth], at: times[nth] - times[0] }));
  gaps.sort((one, other) => other.gap - one.gap);
  return { began: times[0], frames: times.length, longest: gaps.slice(0, 4) };
}

/** In the page: a frame held up as the map unfolds (the canary's). */
function holdFrame({ held, after }) {
  setTimeout(() => {
    const from = performance.now();
    while (performance.now() - from < held);
  }, after);
}

/** M pressed and the map unfolded: its frames meanwhile. */
async function unfolded(page) {
  await page.evaluate(timeFrames);
  await page.keyboard.press('m', { delay: HELD });
  await sleep(UNFOLDED);
  return page.evaluate(framesHeld);
}

/** The map as it's looked at from now on: its detail, each reading with when (ms). */
async function watched(page) {
  const started = Date.now();
  const readings = [];
  while (Date.now() - started < WATCHED) {
    const png = await page.screenshot({ clip: READ });
    const at = Date.now() - started;
    readings.push({ at, detail: await detailOf(png), bare: await page.evaluate(isBareNow), png });
    await sleep(EVERY);
  }
  return readings;
}

/** The map opened where he stands and brought as close as it comes: its frames as it unfolds, and its detail as it's
 *  looked at. */
async function watchedCloser(page) {
  const held = await unfolded(page);
  await page.mouse.move(SCREEN.width / 2, SCREEN.height / 2);
  for (let notch = 0; notch < NOTCHES; notch++) {
    await page.mouse.wheel(0, -120);
    await sleep(NOTCH_MS);
  }
  await sleep(EASED);
  return { held, readings: await watched(page) };
}

/** It put away and opened again, which brings it as close as it was. */
async function watchedAgain(page) {
  await page.keyboard.press('m', { delay: HELD });
  await sleep(UNFOLDED);
  const held = await unfolded(page);
  return { held, readings: await watched(page) };
}

/** In the page: whether the map shows `name`. */
function isNamed(name) {
  const names = [...document.querySelectorAll('.vm-name')];
  return names.some((item) => (item.getAttribute('aria-label') ?? item.textContent).startsWith(name));
}

/** He goes from the ward to the keep, by its name on the ward's map. */
async function goesToKeep(player) {
  const { page } = player;
  await page.keyboard.press('m', { delay: HELD });
  const started = Date.now();
  while (!await page.evaluate(isNamed, KEEP)) {
    if (Date.now() - started > NAMED_WAIT) return { room: null };
    await sleep(EVERY);
  }
  return player.goesTo(KEEP);
}

/** It put away and opened again: its longest frame as it unfolds, with when that began on the page's clock. */
async function openedOnce(page, canary) {
  await page.keyboard.press('m', { delay: HELD });
  await sleep(UNFOLDED);
  if (canary) await page.evaluate(holdFrame, PLANTED);
  const { began, longest: [{ gap, at }] } = await unfolded(page);
  return { from: began + at, gap, at };
}

/** It opened again and again, the longest frame of each time noted: a fault where most of them are held up, and what
 *  holds one up named even where few are. */
async function openedOften(player, canary) {
  const { page } = player;
  const openings = [];
  for (let opening = 0; opening < OPENINGS; opening++) openings.push(await openedOnce(page, canary));
  const said = openings.map(({ gap, at }) => `${gap.toFixed(0)} at ${at.toFixed(0)}`).join(', ');
  const usual = openings.map(({ gap }) => gap).sort((one, other) => one - other)[Math.floor(OPENINGS / 2)];
  player.note(
    `the keep's map opened ${OPENINGS} times more: the longest frame of each ${said} ms`,
    usual <= OFTEN_MOST ? null : `${HELD_OFTEN} ${usual.toFixed(0)} ms as it unfolds`,
  );
  if (openings.some(({ gap }) => gap > NAMED_FROM)) await namedWhatHolds(player, canary);
}

/** What held a frame up, by openings under a trace till one is held up so again. */
async function namedWhatHolds(player, canary) {
  const { page } = player;
  for (let opening = 0; opening < OPENINGS; opening++) {
    const { gap, at, by } = await tracedFrame(page, () => openedOnce(page, canary));
    if (gap <= NAMED_FROM && opening < OPENINGS - 1) continue;
    const what = `${gap.toFixed(0)} ms at ${at.toFixed(0)}, in it ${by.join('; ') || 'nothing long'}`;
    player.note(`the keep's map opened under a trace, the longest frame of opening ${opening + 1}: ${what}`);
    return;
  }
}

/** What the readings come to, noted: `what` was done, and what of it is looked at first (`from`). */
function judge(player, { held, readings }, what, from) {
  const [first] = readings;
  const most = Math.max(...readings.map(({ detail }) => detail));
  const said = readings.slice(0, SAID)
    .map(({ at, detail }) => `${(at / 1000).toFixed(1)} s ${detail.toFixed(1)}`).join(', ');
  const share = first.detail / most;
  const soft = share >= SHARP_LEAST ? null : SOFT;
  player.note(
    `the keep's map ${what}: ${(share * 100).toFixed(0)}% of its detail ${from} (${said})`,
    readings.some(({ bare }) => bare) ? BARE : soft,
  );
  const gaps = held.longest.map(({ gap, at }) => `${gap.toFixed(0)} at ${at.toFixed(0)}`).join(', ');
  player.note(
    `the keep's map ${what}: ${held.frames} frames as it unfolds, the longest ${gaps} ms`,
    held.longest[0].gap <= HELD_MOST ? null : `a frame held up ${held.longest[0].gap.toFixed(0)} ms as it unfolds`,
  );
}

/**
 * This tree's build (`build`, `buildOf`'s) played with the castle on: into the ward, into its keep, and the large map
 * there brought closer, then opened again and again. The canary has the worker that draws it never answered for, so the
 * parchment stays bare, and the page held as it unfolds.
 */
export async function castleMapLater(build, pictures, canary) {
  return playedAt(build, pictures, { viewport: SCREEN, castle: true }, async (player) => {
    const { page, context } = player;
    if (canary) await context.route(PAINTER, () => {});
    await page.goto(`${player.url}play`);
    await player.village('the castle on');
    const ward = await player.goesTo(ARCH);
    const keep = ward.room ? await goesToKeep(player) : ward;
    if (!keep.room) {
      await page.screenshot({ path: join(pictures, 'map-lost.png') });
      const reached = ward.room ? 'the ward' : 'no further than the arch';
      player.note(`from the village to the keep: ${reached}`, 'he never got in');
      return;
    }
    await sleep(SETTLED);
    const closer = await watchedCloser(page);
    writeFileSync(join(pictures, 'map-first.png'), closer.readings[0].png);
    writeFileSync(join(pictures, 'map-last.png'), closer.readings.at(-1).png);
    judge(player, closer, 'brought to its closest', 'as the wheel stops');
    const again = await watchedAgain(page);
    writeFileSync(join(pictures, 'map-again-first.png'), again.readings[0].png);
    judge(player, again, 'opened again', 'as it lies flat');
    await openedOften(player, canary);
  });
}

/** The canary's faults, each with whether a problem says it. */
export const castleMapCanaryCaught = (problems) => [
  ['worker that draws the castle\'s map never come', problems.some((problem) => problem.includes(BARE))],
  ['page held as the map unfolds', problems.some((problem) => problem.includes(HELD_OFTEN))],
];

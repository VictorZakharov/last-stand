// The pause menu's What's new tab in the installed Chrome (`--scenario news`; #1557, from the owner: "loading whats
// new take like 1-2sec, should be instant", and of the wheel over its columns: "moving back and forth with mouse
// wheel has a render glitch where it shows extra dates at the end", which the lab's fixed clock never showed). The
// pause menu is opened, then the tab, each a phase of its own, and the wheel is turned back and forth over the
// columns as a hand turns it, first on to the list's far end and then back and forth there. Both are filmed by
// Chrome's screencast, each frame as the compositor drew it: the tab's opening as a sheet of the whole screen, each
// frame with its time from the click; the wheel's as a sheet of the band the pager stands in. The page is read every
// frame too (`watchPager`): when the pager first showed its dates fitted, and through the wheel how many dates were
// shown at most against at rest and how often they were written afresh. A frame with more shown than at rest is
// the glitch, a problem.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { startFilm } from './film.mjs';
import { markPhase } from './page.mjs';

/** how long the menu shows before the tab is clicked (ms): a hand moving to it after Esc */
const MENU_BEFORE_TAB_MS = 1000;
/** how long each part is filmed (ms): the tab's opening, and the wheel turned, then let rest */
const OPENING_MS = 2500;
/** how long the menu stays shut before it's opened again on What's new (ms) */
const SHUT_MS = 1000;
const WHEEL_REST_MS = 1200;
/** the wheel's turns, each a way, a hand's pace apart (ms): a notch of 100 px, as a mouse's; on to the far end
 *  first, then back and forth there */
const TO_THE_END = 40;
const TURNS = [...Array(TO_THE_END).fill(1), -1, -1, 1, 1, -1, 1, -1, -1, -1, 1, 1, 1, -1, 1, -1];
const TURN_EVERY_MS = 70;
const NOTCH_PX = 100;
/** where over the window the wheel is turned: the columns' middle (shares of its width and height) */
const OVER_COLUMNS = { x: 0.5, y: 0.5 };
/** the band of the screen the pager stands in (shares of its height), cut out for the wheel's sheet */
const PAGER_BAND = { top: 0.76, bottom: 0.92 };
/** the sheets: tiles a row, and a tile's width (px) */
const OPENING_COLUMNS = 6;
const OPENING_TILE = 320;
const WHEEL_COLUMNS = 2;
const WHEEL_TILE = 900;
/** the frames a sheet holds at most: a film's first */
const SHEET_MOST = 120;

/** In the page: whether What's new shows (the menu open on its tab). */
const newsShown = () => !document.getElementById('pause')?.classList.contains('hidden')
  && !!document.querySelector('#pause .pb-news:not(.off)');

/** In the page: whether the pause menu is shown. */
const pauseShown = () => !document.getElementById('pause')?.classList.contains('hidden');

/** In the page: from now on, each frame, how many of the pager's dates are shown and how many lines are marked as
 *  starting a column, kept in `window.__pagerWatch` (`frames`, each its time and counts, and `writes`, the times the
 *  dates were written afresh). */
function watchPager() {
  const watch = { frames: [], writes: 0 };
  window.__pagerWatch = watch;
  const pages = () => document.querySelector('#pause .wn-pages');
  const shown = () => {
    const pager = document.querySelector('#pause .wn-pager');
    if (!pager || pager.classList.contains('none')) return 0;
    return pages()?.querySelectorAll('.wn-date:not(.none)').length ?? 0;
  };
  new MutationObserver(() => { watch.writes++; }).observe(pages(), { childList: true });
  const read = () => {
    const tops = document.querySelectorAll('#pause .wn-cell.top').length;
    const written = pages()?.children.length ?? 0;
    const news = !document.getElementById('pause')?.classList.contains('hidden')
      && !!document.querySelector('#pause .pb-news:not(.off)');
    watch.frames.push({ at: performance.now(), shown: shown(), tops, written, news });
    requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
}

/** In the page: the What's new tab's button clicked (the engine draws the menu; its button's own click is what a
 *  press on the drawn one runs). */
const clickNewsTab = () => document.querySelector('[data-pause-tab="news"]')?.click();

/** In the page: when the pager first showed after `clicked` (the page's clock, ms), its count of dates, and when it
 *  last changed that count. */
function openingSaid(clicked) {
  const all = window.__pagerWatch.frames;
  const frames = all.filter((frame) => frame.at >= clicked);
  const before = all.filter((frame) => frame.at < clicked).pop();
  const ahead = before
    ? `before the click ${before.tops} lines marked as starting a column, ${before.written} dates written; `
    : 'no frame read before the click; ';
  const first = frames.find((frame) => frame.shown > 0);
  if (!first) return `${ahead}What's new's pager never showed`;
  const rest = frames[frames.length - 1].shown;
  const changes = frames.filter((frame, index) => index > 0 && frame.shown !== frames[index - 1].shown);
  const settled = changes.length ? changes[changes.length - 1].at : first.at;
  const firstAfter = Math.round(first.at - clicked);
  return `${ahead}What's new's pager first showed ${first.shown} dates ${firstAfter} ms after the click`
    + `, ${rest} at rest from ${Math.round(settled - clicked)} ms`;
}

/** In the page: from `from` (ms) on, the frames after What's new first showed in which its column marks or its
 *  pager's dates changed (worked out where the player saw it: the lines moving into their columns, the pager filling
 *  in), each a problem; `what` names the opening. */
function changedAfterShown({ from, what }) {
  const frames = window.__pagerWatch.frames.filter((frame) => frame.at >= from);
  const first = frames.findIndex((frame) => frame.news);
  if (first < 0) return `problem: ${what}: What's new never showed`;
  const after = frames.slice(first);
  const moved = after.filter((frame, index) => index > 0
    && (frame.tops !== after[index - 1].tops || frame.shown !== after[index - 1].shown));
  const shownAfter = Math.round(after[0].at - from);
  const opened = `${shownAfter} ms after it, ${after[0].tops} column marks, ${after[0].shown} dates`;
  const said = `${what}: What's new first showed ${opened}; ${moved.length} frames changed after`;
  if (!moved.length) return said;
  const when = moved.map((frame) => `${Math.round(frame.at - from)} ms (${frame.tops}, ${frame.shown})`).join(', ');
  return `problem: ${said}: ${when}`;
}

/** In the page: through the wheel from `from` (ms), the most dates shown in a frame against at rest, and how often
 *  they were written afresh; a frame with more than at rest is a problem. */
function wheelSaid(from) {
  const watch = window.__pagerWatch;
  const frames = watch.frames.filter((frame) => frame.at >= from);
  const rest = frames[frames.length - 1]?.shown ?? 0;
  const over = frames.filter((frame) => frame.shown > rest);
  const most = Math.max(0, ...frames.map((frame) => frame.shown));
  const said = `the wheel: ${frames.length} frames, ${rest} dates at rest, ${most} at most, `
    + `the dates written ${watch.writes} times since the tab opened`;
  return over.length ? `problem: ${said}; ${over.length} frames showed more than at rest` : said;
}

/** A sheet of `frames` (each its time `at` and its JPEG), each cut to `band` of its height (shares), a tile
 *  `tileWidth` wide, `columns` a row, labelled with its time (ms) from `from`; written to `path`. */
async function writeSheet(frames, { path, from, band, columns, tileWidth }) {
  const shown = frames.slice(0, SHEET_MOST);
  if (!shown.length) return 0;
  const images = await Promise.all(shown.map((frame) => loadImage(Buffer.from(frame.jpeg, 'base64'))));
  const cutTop = Math.round(images[0].height * band.top);
  const cutHeight = Math.round(images[0].height * (band.bottom - band.top));
  const tileHeight = Math.round((cutHeight * tileWidth) / images[0].width);
  const rows = Math.ceil(images.length / columns);
  const canvas = createCanvas(columns * tileWidth, rows * tileHeight);
  const context = canvas.getContext('2d');
  context.font = '14px sans-serif';
  images.forEach((image, index) => {
    const x = (index % columns) * tileWidth;
    const y = Math.floor(index / columns) * tileHeight;
    context.drawImage(image, 0, cutTop, image.width, cutHeight, x, y, tileWidth, tileHeight);
    context.fillStyle = '#ff0';
    context.fillText(`${Math.round(shown[index].at - from)} ms`, x + 4, y + 16);
  });
  writeFileSync(path, canvas.toBuffer('image/png'));
  return shown.length;
}

/** The menu shut by Esc and opened again by Esc, on What's new, the tab it was left on: what changed after. */
async function reopened(page) {
  await page.evaluate(markPhase, 'reopen pause');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(SHUT_MS);
  const escaped = await page.evaluate(() => performance.now());
  await page.keyboard.press('Escape');
  await page.waitForFunction(pauseShown, null, { timeout: 15_000, polling: 'raf' });
  await page.waitForTimeout(OPENING_MS);
  return page.evaluate(changedAfterShown, { from: escaped, what: 'opened again by Esc' });
}

/** The film's frames from `from` on (the page's clock, ms; the film's are the wall's, set against it by `offset`). */
const framesFrom = (shots, offset, from) =>
  shots.map((shot) => ({ at: shot.wall - offset, jpeg: shot.jpeg })).filter((frame) => frame.at >= from);

/**
 * What's new opened from the lobby and its columns turned by the wheel: a fifth of `ms` in the lobby first (the
 * frames to beat), the pause menu opened, the tab clicked `MENU_BEFORE_TAB_MS` later (its film's sheet
 * `<end picture>-news-opening.png`), then the wheel turned back and forth `TURNS` (`-news-wheel.png`, the pager's
 * band). Its notes say when the tab's lines were laid out by the page's clock and where each sheet is.
 */
export async function news(page, ms, { picture }) {
  const notes = [];
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 5);
  await page.evaluate(watchPager);
  await page.evaluate(markPhase, 'open pause');
  const escaped = await page.evaluate(() => performance.now());
  await page.keyboard.press('Escape');
  await page.waitForFunction(pauseShown, null, { timeout: 15_000, polling: 'raf' });
  await page.waitForTimeout(MENU_BEFORE_TAB_MS);
  if (await page.evaluate(newsShown)) {
    notes.push(await page.evaluate(changedAfterShown, { from: escaped, what: 'opened by Esc' }));
  }
  const film = await startFilm(page, { full: true });
  const offset = await page.evaluate(() => Date.now() - performance.now());
  await page.evaluate(markPhase, 'open news');
  const clicked = await page.evaluate(() => performance.now());
  await page.evaluate(clickNewsTab);
  await page.waitForTimeout(OPENING_MS);
  notes.push(await page.evaluate(openingSaid, clicked));
  notes.push(await page.evaluate(changedAfterShown, { from: clicked, what: 'its tab clicked' }));
  await page.evaluate(markPhase, 'wheel back and forth');
  const viewport = page.viewportSize() ?? await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await page.mouse.move(viewport.width * OVER_COLUMNS.x, viewport.height * OVER_COLUMNS.y);
  const turning = await page.evaluate(() => performance.now());
  for (const way of TURNS) {
    await page.mouse.wheel(0, way * NOTCH_PX);
    await page.waitForTimeout(TURN_EVERY_MS);
  }
  await page.waitForTimeout(WHEEL_REST_MS);
  notes.push(await page.evaluate(wheelSaid, turning));
  const shots = await film.stop();
  const opening = framesFrom(shots, offset, clicked).filter((frame) => frame.at < turning);
  const openingPath = picture.replace(/\.png$/, '-news-opening.png');
  const openingCount = await writeSheet(opening, {
    path: openingPath, from: clicked, band: { top: 0, bottom: 1 }, columns: OPENING_COLUMNS, tileWidth: OPENING_TILE,
  });
  notes.push(`the tab's opening: ${openingCount} frames filmed, in ${openingPath}`);
  const wheel = framesFrom(shots, offset, turning);
  const wheelPath = picture.replace(/\.png$/, '-news-wheel.png');
  const wheelCount = await writeSheet(wheel, {
    path: wheelPath, from: turning, band: PAGER_BAND, columns: WHEEL_COLUMNS, tileWidth: WHEEL_TILE,
  });
  notes.push(`the wheel turned ${TURNS.length} times: ${wheelCount} frames filmed, the pager's band in ${wheelPath}`);
  notes.push(await reopened(page));
  await page.keyboard.press('Escape');
  return notes;
}

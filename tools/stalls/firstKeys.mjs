// The first keys pressed as the lobby shows (`--scenario keys`; from Victor's play of #1693: "z opens map etc", gone
// after a reload, with the CPU at 100%). Each key is pressed in turn at once, on a CPU held back by `--cpu-slowdown`,
// and the map must follow M alone: opened by it, shut by it, and moved by no other key. Beside each is how long the
// page took to be handed it (a page held in a long task gets every key pressed meanwhile at its end, all together, so
// an M pressed before a Z opens the map as Z goes down).
import { markPhase } from './page.mjs';

/** the keys in the order pressed: ones the map has nothing to do with, about its own */
const KEYS = ['KeyZ', 'KeyW', 'KeyM', 'KeyZ', 'KeyM', 'KeyX', 'KeyD', 'KeyM', 'KeyM', 'KeyZ'];
const MAP_KEY = 'KeyM';
/** how long a key is held, and how long after it the map may still answer it (ms) */
const HOLD_MS = 60;
/** how long the hero selection screen may take to go once a hero is chosen (ms) */
const HALL_MS = 60000;
const ANSWER_MS = 3000;
/** how long a key that isn't the map's is watched (ms) */
const WATCH_MS = 500;

/** In the page: each key's wait from its press to the page being handed it, into `window.__firstKeys`. */
function watchKeys() {
  window.__firstKeys = [];
  window.addEventListener('keydown', (event) => {
    if (!event.repeat) window.__firstKeys.push({ code: event.code, waited: performance.now() - event.timeStamp });
  }, true);
}

/** In the page: whether the village's map is open. */
const mapOpen = () => document.querySelector('#vmap').classList.contains('open');

/** In the page: whether the hero selection screen a first visit opens on is gone. */
const outOfHall = () => !document.querySelector('#heroes')?.checkVisibility();

/** One key pressed: whether the map is as it should be after it, and how long it took to be. */
async function press(page, code, open) {
  const expected = code === MAP_KEY ? !open : open;
  const pressedAt = Date.now();
  await page.keyboard.press(code, { delay: HOLD_MS });
  if (code !== MAP_KEY) await page.waitForTimeout(WATCH_MS);
  while (await page.evaluate(mapOpen) !== expected && Date.now() - pressedAt < ANSWER_MS) await page.waitForTimeout(10);
  const right = await page.evaluate(mapOpen) === expected;
  return { code, right, open: right ? expected : !expected, took: Date.now() - pressedAt };
}

/** The keys pressed in turn, and what the map did. */
export async function firstKeys(page) {
  await page.waitForFunction(outOfHall, null, { timeout: HALL_MS });
  await page.evaluate(markPhase, 'first keys');
  await page.evaluate(watchKeys);
  let open = await page.evaluate(mapOpen);
  const pressed = [];
  for (const code of KEYS) {
    const one = await press(page, code, open);
    open = one.open;
    pressed.push(one);
  }
  const handed = await page.evaluate(() => window.__firstKeys);
  return keysLines(pressed, handed);
}

/** What the keys did, said in lines: each wrong one named. */
export function keysLines(pressed, handed) {
  const slowest = Math.max(0, ...handed.map((key) => key.waited));
  const maps = pressed.filter((key) => key.code === MAP_KEY).map((key) => key.took);
  const wrong = pressed.filter((key) => !key.right);
  const lines = [
    `${pressed.length} first keys, ${handed.length} handed to the page, ${slowest.toFixed(0)} ms late at most; `
      + `the map answered M in ${maps.join(', ')} ms`,
  ];
  for (const { code } of wrong) {
    lines.push(code === MAP_KEY ? `WRONG: the map didn't answer ${code}`
      : `WRONG: the map moved as ${code} was pressed`);
  }
  if (handed.length !== pressed.length) lines.push('WRONG: a key never reached the page');
  return lines;
}

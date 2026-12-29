// The village walked from place to place as a player goes about it (tools/stalls, `--scenario walks`): the map
// opened with M and a place's name clicked, the hero walking there of himself and using it, then its card or screen
// put away and the next one picked. From the owner: "make sure to test walks to various areas, ensure no freezes".
import { markPhase } from './page.mjs';

/** the places walked to in turn, by the map's names (`data-use`), each across the village from the one before */
export const STOPS = ['yard', 'heroes', 'stash', 'portal:crypt', 'chronicle', 'coop', 'portal:forest', 'help', 'yard'];
/** In each document before its scripts: Highwarden switched on, as its player has it in the pause menu's Beta features
 *  (`betaEntry`, src/core/betaFeatures.ts): off in a production build, its arch is dark and takes him nowhere. */
export function castleOn() {
  try {
    localStorage.setItem('last-stand.beta.castle.v1', 'on');
  } catch {
    // storage blocked: he never gets in, which the walk says
  }
}

/** In each document before its scripts: the player told of the castle's beta already (`betaToldEntry`), whose window
 *  comes to a new one by itself a little after he's in the village, over whatever is measured there. */
export function toldOfCastle() {
  try {
    localStorage.setItem('last-stand.beta.castle.told.v1', '1');
  } catch {
    // storage blocked: the window comes, and a walk under it stands still
  }
}

/** the query the page is loaded with unless the command gives URLs: the hero walks of himself this many times his
 *  speed (`WALK_PACE` in `entities/player.ts`), so a round takes seconds where it took a minute and a half */
export const WALKS_QUERY = '?walkPace=3';
/** how long a walk may take to arrive (ms: the village is about 90 m across, the hero walks about 5 m a second) */
const ARRIVE_MS = 30_000;
/** how long the yard, which opens nothing, is walked towards (ms: across it at three times his pace) */
const YARD_MS = 3500;
/** a house walked into by its name on the map (`house:<name>`, the name as the map says it: `house:The Library`): how
 *  long he's given to walk there and through its door (ms), and how long he's then followed inside (ms). Nothing on a
 *  production page says he's in, so it's timed: from play on #702's preview, "When I enter the library, it lags out
 *  and game freezes" */
const HOUSE_WALK_MS = 20_000;
const HOUSE_INSIDE_MS = 15_000;
/** how long each place is stood at before its card is put away, and how long the map may take to lie flat (ms) */
const STAY_MS = 500;
const MAP_MS = 3000;
/** how long a key is held for a tap (ms), as a finger holds it */
const TAP_MS = 90;

/**
 * Walks the village from place to place (`STOPS`), each walk a phase of its own (`to <place>`), so the stalls of
 * each are listed apart: the yard and the hall of heroes, the chest, both portals, the chronicle, the campfire and
 * the notice board. A first visit's training is skipped first, as the portals wait for it. Its notes say how long
 * each walk took to arrive by the page's clock, and a place never reached.
 */
export async function walks(page, ms, options = {}) {
  if (!(await hasVillage(page))) return [`${NO_VILLAGE}: walked nothing`];
  await skipTraining(page);
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(Math.min(ms / 10, 3000));
  const notes = [];
  for (const stop of options.stops ?? STOPS) notes.push(await walkTo(page, stop));
  return notes;
}

/** what a scenario says of a page with no village on it: a `ref:` side from before the village was the only lobby,
 *  which showed it only when asked (`?village=1`) */
export const NO_VILLAGE = 'no village on this page (a tree from before it was the only lobby needs ?village=1)';

/** Whether the page's lobby is the village (its map is on the page). */
export const hasVillage = async (page) => Boolean(await page.$('#vmap'));

/** The training skipped where it's offered (its tracker's Skip), so the portals open. */
export async function skipTraining(page) {
  const skip = await page.$('.tr-skip');
  // (pressed as an element: the engine draws the tracker over its canvas now, and a click at its box lands on the
  // canvas, which Playwright waited 30 s for and gave up)
  if (skip) await skip.evaluate((button) => button.click());
}

/** The name on the map of what `use` names (`biome`'s portal, where given). */
const nameOnMap = (use, biome) => {
  const place = `.vm-name[data-use="${use}"]`;
  return biome ? `${place}[data-biome="${biome}"]` : place;
};

/**
 * The hero sent to `stop` by the map, as `walks` sends him, and what it opens left open for the scenario that asked
 * (the chest's panels, a portal's card, the hero selection screen): why he never got there, or nothing. The yard
 * opens nothing: he's given `yardMs` to walk into it.
 */
export async function goTo(page, stop, yardMs = YARD_MS) {
  const [use, biome] = stop.split(':');
  if (!(await hasVillage(page))) return NO_VILLAGE;
  if (await page.evaluate(arrived, use)) return '';
  await declineReport(page);
  const why = await openMap(page);
  if (why) return `never walked to ${stop}: ${why}`;
  await clickPastReport(page, nameOnMap(use, biome));
  if (use === 'yard') {
    await page.waitForTimeout(yardMs);
    return '';
  }
  const reached = await page.waitForFunction(arrived, use, { timeout: ARRIVE_MS, polling: 100 })
    .then(() => true, () => false);
  return reached ? '' : `never reached ${stop} in ${ARRIVE_MS / 1000} s`;
}

/** Walks to `stop` (a map name's `data-use`, `portal:<biome>` for a portal) and back out of what it opens. */
async function walkTo(page, stop) {
  if (stop.startsWith('house:')) return intoHouse(page, stop.slice('house:'.length));
  const [use, biome] = stop.split(':');
  let asked = await declineReport(page);
  const why = await openMap(page);
  if (why) return `never walked to ${stop}: ${why}`;
  const name = nameOnMap(use, biome);
  if (await page.evaluate(arrived, use)) {
    return `never walked to ${stop}: open already (${await page.evaluate(openNow)})`;
  }
  await page.evaluate(markPhase, `to ${stop}`);
  const clicked = await page.evaluate(() => performance.now());
  asked = (await clickPastReport(page, name)) || asked;
  if (use === 'yard') {
    await page.waitForTimeout(YARD_MS);
    return `walked towards the yard for ${YARD_MS / 1000} s`;
  }
  const reached = await page.waitForFunction(arrived, use, { timeout: ARRIVE_MS, polling: 100 })
    .then(() => true, () => false);
  if (!reached) return `never reached ${stop} in ${ARRIVE_MS / 1000} s`;
  const took = (await page.evaluate(() => performance.now())) - clicked;
  await page.evaluate(markPhase, `at ${stop}`);
  await page.waitForTimeout(STAY_MS);
  const left = await putAway(page, use);
  if (left) return `reached ${stop} in ${(took / 1000).toFixed(1)} s, then ${left}`;
  const note = `reached ${stop} in ${(took / 1000).toFixed(1)} s`;
  return asked ? `${note} (a slow game's report asked for first: Not now)` : note;
}

/** House `name` walked into by its name on the map (its door held of himself as he arrives), then stood in: each a
 *  phase of its own (`to <name>`, `in <name>`). */
async function intoHouse(page, name) {
  await declineReport(page);
  const why = await openMap(page);
  if (why) return `never walked to ${name}: ${why}`;
  await page.evaluate(markPhase, `to ${name}`);
  await clickPastReport(page, `.vm-name[aria-label="${name}: go in"]`);
  await page.waitForTimeout(HOUSE_WALK_MS);
  await page.evaluate(markPhase, `in ${name}`);
  await page.waitForTimeout(HOUSE_INSIDE_MS);
  return `walked to ${name} and in (${HOUSE_WALK_MS / 1000} s), stood in it ${HOUSE_INSIDE_MS / 1000} s`;
}

/** how long a click waits for its element before the report's prompt is looked for over it (ms) */
const CLICK_MS = 2000;

/** `selector` clicked, the slow game's prompt answered first if it came up over it meanwhile: whether it did. */
async function clickPastReport(page, selector) {
  const clicked = await page.click(selector, { timeout: CLICK_MS }).then(() => true, () => false);
  if (clicked) return false;
  // (pressed as an element where the engine draws it over its canvas, which takes the pointer at its box)
  const pressed = await page.$eval(selector, (element) => {
    element.click();
    return true;
  }).catch(() => false);
  if (pressed) return false;
  if (!(await declineReport(page))) throw new Error(`stalls: walks: ${selector} took no click`);
  await page.click(selector);
  return true;
}

/** The game's prompt to send a slow stretch's report answered Not now where it shows (a first visit's slow boot
 *  asks once the lobby is calm), as it lies over the map's names: whether it was asked. */
async function declineReport(page) {
  const later = await page.$('#perf-ask .pa-later');
  if (!later || !(await later.isVisible())) return false;
  await later.click();
  return true;
}

/** The map opened with M and waited for till it lies flat, its names taking clicks: why it didn't, if it didn't. */
async function openMap(page) {
  await tap(page, 'm');
  const flat = () => Boolean(document.querySelector('#vmap.flat:not(.ahead)'));
  const opened = await page.waitForFunction(flat, null, { timeout: MAP_MS, polling: 100 })
    .then(() => true, () => false);
  if (!opened) return `the map never opened (${await page.evaluate(openNow)})`;
  return '';
}

/** What's open on the page now, said for a map that didn't open. (Run in the page.) */
function openNow() {
  const ids = ['vmap', 'menu', 'pause', 'help', 'coop', 'vcard', 'heroes', 'perf-ask'];
  const shown = ids.filter((id) => document.getElementById(id)?.checkVisibility());
  const menu = document.getElementById('menu');
  return `shown: ${shown.join(', ') || 'none'}; the panels ${menu?.className ?? 'missing'}`;
}

/** Whether what `use` opens is shown: the hero arrived and used it. (Run in the page.) */
function arrived(use) {
  const open = (id) => {
    const element = document.getElementById(id);
    return Boolean(element) && !element.classList.contains('hidden') && element.checkVisibility();
  };
  if (use === 'portal' || use === 'chronicle') return open('vcard');
  // (stowed, the panels are still shown, slid aside)
  const menu = document.getElementById('menu');
  if (use === 'stash') return open('menu') && !menu.classList.contains('stowed') && menu.dataset.open === 'chest';
  if (use === 'coop') return open('coop');
  if (use === 'help') return open('help');
  if (use === 'heroes') return open('heroes');
  return false;
}

/** What `use` opened put away as a player does: the hero screen by Back, the rest by Esc: what went wrong, if
 *  anything did. */
async function putAway(page, use) {
  if (use === 'heroes') {
    await page.click('#heroes .hs-back');
    const gone = () => !document.getElementById('heroes').checkVisibility();
    await page.waitForFunction(gone, null, { timeout: ARRIVE_MS });
  } else {
    await tap(page, 'Escape');
  }
  await page.waitForTimeout(STAY_MS);
  // (a press the page missed as a panel slid: pressed again, and said)
  if (!(await page.evaluate(arrived, use))) return '';
  await tap(page, 'Escape');
  await page.waitForTimeout(STAY_MS);
  return `Esc closed nothing the first time (${await page.evaluate(openNow)})`;
  // (Esc with nothing left to close opens the pause menu: closed again)
  if (await page.evaluate(() => !document.getElementById('pause')?.classList.contains('hidden'))) {
    await tap(page, 'Escape');
  }
}

/** Taps `key` as a person does. */
const tap = (page, key) => page.keyboard.press(key, { delay: TAP_MS });

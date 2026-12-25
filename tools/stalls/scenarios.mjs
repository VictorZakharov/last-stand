// What the player does while the stalls are measured (tools/stalls), with the page's own controls alone (real key
// presses and mouse moves sent to the page, its buttons clicked): a production build has no dev hooks to drive it.
import { readFileSync } from 'node:fs';
import {
  chooseIfAsked, choiceClosed, deciding, focusHero, inRun, itemBoxes, markPhase,
  runOver, scoresShown,
} from './page.mjs';
import { latencyLine, pressInTurn, watchLatency } from './latency.mjs';
import { drag } from './drag.mjs';
import { firstKeys } from './firstKeys.mjs';
import { news } from './news.mjs';
import { goTo, skipTraining, walks } from './villageWalks.mjs';

/** the keys held in turn while walking round the lobby, and how long each */
const WALK_KEYS = ['w', 'd', 's', 'a', 'w', 'a', 's', 'd'];
const WALK_HOLD_MS = 1200;
/** a fight's beats: how long Steel Tempest (1) is held, the pause after it, and how often a second skill is used */
const TEMPEST_MS = 1600;
const BETWEEN_MS = 600;
const EXTRA_KEYS = ['3', '4', '2'];
/** how long the bank-or-continue choice stays up before Continue is pressed, and how long it may take to close */
const DECIDE_MS = 4000;
const CHOICE_CLOSE_MS = 10_000;
/** how far round the hero the mouse circles (px), and how fast (radians a beat) */
const MOUSE_RADIUS = 160;
const MOUSE_TURN = 1.3;
/** a storm's beats: the foes given this long to come at the mage first; then he walks away from them, a side of a
 *  square each beat (the key, and the way back behind him as the mouse's angle round the screen's middle: the foes
 *  follow him in a line there), and every other beat turns and casts Maelstrom (3, its cooldown 5 s) back at them,
 *  drinking the healing draught (q) whenever it's ready. (Standing, he was dead in 16 to 22 s.) */
const CLOSE_IN_MS = 4000;
const KITE = [['w', Math.PI / 2], ['d', Math.PI], ['s', -Math.PI / 2], ['a', 0]];
const KITE_MS = 2200;
const TURN_MS = 250;
const CAST_MS = 900;
/** a hover's beats: the mouse glides round the middle of a box (an item's slot) this long (ms), in this many moves
 *  (a hand's mouse sends one a frame or so), as far round as this share of the box's size */
const GLIDE_MS = 800;
const GLIDE_MOVES = 40;
const GLIDE_WANDER = 0.3;
/** the box the mouse glides round over the world, at the screen's middle (css px a side) */
const WORLD_BOX = 80;
/** a sweep over the stash: the mouse moved this often (ms: about a frame), and this long over each item unless the
 *  command says (`--item-ms`; ms, as a person running down a row for one item: the owner's hand is faster) */
const SWEEP_MOVE_MS = 16;
/** Time spent on each item during a sweep in milliseconds. */
export const SWEEP_ITEM_MS = 250;
/** how long a key is held for a tap, as a person's finger holds it (ms): a press down and up again at once is
 *  shorter than a frame */
const TAP_MS = 90;

/** Taps `key` as a person does. */
const tap = (page, key) => page.keyboard.press(key, { delay: TAP_MS });

/** Walks the hero round the lobby for `ms`: each of `WALK_KEYS` held in turn, as a player tries out a hero. */
async function walk(page, ms) {
  const started = Date.now();
  let step = 0;
  while (Date.now() - started < ms) {
    const key = WALK_KEYS[step % WALK_KEYS.length];
    await page.keyboard.down(key);
    await page.waitForTimeout(WALK_HOLD_MS);
    await page.keyboard.up(key);
    step++;
  }
}

/** The page's window size (css px): a page of a browser connected over CDP has no viewport of Playwright's own. */
async function windowSize(page) {
  return page.viewportSize() ?? (await page.evaluate(() => ({ width: innerWidth, height: innerHeight })));
}

/** The box over the world at the screen's middle, where the mouse hovers nothing. */
async function worldBox(page) {
  const { width, height } = await windowSize(page);
  return { x: (width - WORLD_BOX) / 2, y: (height - WORLD_BOX) / 2, width: WORLD_BOX, height: WORLD_BOX };
}

/** Puts the mouse at `angle` round the middle of the screen, where the top-down view has the hero. */
async function aimRound(page, angle) {
  const { width, height } = await windowSize(page);
  await page.mouse.move(width / 2 + Math.cos(angle) * MOUSE_RADIUS, height / 2 + Math.sin(angle) * MOUSE_RADIUS);
}

/** One beat of a fight: Steel Tempest held, the mouse swinging round and the left button down, now and then a
 *  skill. */
async function fightBeat(page, beat) {
  await aimRound(page, beat * MOUSE_TURN);
  await page.mouse.down();
  await page.keyboard.down('1');
  await page.waitForTimeout(TEMPEST_MS);
  await page.keyboard.up('1');
  await aimRound(page, beat * MOUSE_TURN + MOUSE_TURN / 2);
  if (beat % 3 === 2) await tap(page, EXTRA_KEYS[Math.floor(beat / 3) % EXTRA_KEYS.length]);
  await page.waitForTimeout(BETWEEN_MS);
  await page.mouse.up();
}

/** One beat of a storm: the mage walks a side of the square away from the foes, and every other beat casts
 *  Maelstrom back at those following him. */
async function stormBeat(page, beat) {
  const [key, behind] = KITE[beat % KITE.length];
  await page.keyboard.down(key);
  await page.waitForTimeout(KITE_MS);
  await page.keyboard.up(key);
  if (beat % 2 === 1) {
    // (turned to face them first: the storm goes the way he faces as it's cast)
    await aimRound(page, behind);
    await page.waitForTimeout(TURN_MS);
    await tap(page, '3');
    await page.waitForTimeout(CAST_MS);
  }
  await tap(page, 'q');
}

/** how long the scores are held up on Tab at a scenario's end to read its kills (ms) */
const SCORES_MS = 600;

/** The hero's kills and damage so far, read off the scores held up on Tab, as a note (the scenario's own check that it
 *  fought: a run whose storms caught nothing measured nothing). */
async function scoresNote(page) {
  await page.keyboard.down('Tab');
  await page.waitForTimeout(SCORES_MS);
  const scores = await page.evaluate(scoresShown);
  await page.keyboard.up('Tab');
  if (scores === null) return 'the scores never showed: kills unknown';
  return `${scores.kills} foes killed, ${scores.damage} damage dealt`;
}

/** how long the hero selection screen is given to open and to close (ms) */
const HEROES_MS = 10_000;

/** Whether the hero selection screen has gone. (Run in the page.) */
const heroesGone = () => !document.getElementById('heroes').checkVisibility();

/** The hero selection screen opened from the lobby and waited for: the village's hall of heroes picked on its map
 *  (M, its name clicked: he walks to its dais the first time, and uses it where he stands after). */
async function openHeroes(page) {
  const why = await goTo(page, 'heroes');
  if (why) throw new Error(why);
}

/** Whether the tree has a hero selection screen. */
const hasHeroes = async (page) => !!(await page.$('#heroes'));

/** `hero` picked in the lobby as a player picks him: on the hero selection screen the hall's dais opens (his name
 *  clicked, then Enter). */
export async function pickHero(page, hero) {
  await openHeroes(page);
  await page.evaluate(chooseIfAsked, hero);
  await page.waitForFunction(heroesGone, null, { timeout: HEROES_MS });
}

/** how long a run may take to begin once Enter is clicked on a portal's card (ms: a cold fight warms under its bar) */
const RUN_BEGUN_MS = 30_000;

/**
 * Starts a run as `hero` in `biome` from the village, as a player does: the hero picked in the hall, a first visit's
 * training skipped (the portals wait for it), the battleground's portal picked on the map and walked to, and Enter
 * clicked on its card. Returns once the run has begun; throws saying why he never reached the portal.
 */
async function startRun(page, hero, biome) {
  await pickHero(page, hero);
  await page.waitForTimeout(500);
  await skipTraining(page);
  const why = await goTo(page, `portal:${biome}`);
  if (why) throw new Error(`stalls: no run started: ${why}`);
  await page.click('#btn-start');
  await page.waitForFunction(inRun, null, { timeout: RUN_BEGUN_MS });
}

/**
 * Plays a run for `ms`, a `beat` at a time, through the end of a wave and its bank-or-continue choice (Continue after
 * a few seconds) into the next, until the time is up or the run is over. Returns what happened.
 */
async function playRun(page, ms, beat) {
  const notes = [];
  const started = Date.now();
  let count = 0;
  while (Date.now() - started < ms) {
    if (await page.evaluate(runOver)) {
      notes.push(`the run ended at ${((Date.now() - started) / 1000).toFixed(0)} s`);
      break;
    }
    if (await page.evaluate(deciding)) {
      notes.push(`a wave ended at ${((Date.now() - started) / 1000).toFixed(0)} s: Continue`);
      await page.waitForTimeout(DECIDE_MS);
      await tap(page, 'c');
      // (still up as it folds away: asked again at once, the choice was answered twice)
      await page.waitForFunction(choiceClosed, null, { timeout: CHOICE_CLOSE_MS });
      continue;
    }
    await beat(page, count++);
  }
  // (over in its last beat, it's seen only now)
  const ended = notes.some((note) => note.startsWith('the run ended'));
  if (!ended && (await page.evaluate(runOver))) notes.push('the run ended in the last beat');
  return notes;
}

/** Starts a run as the warrior and fights for `ms`: Steel Tempest and swings at whatever comes. */
async function fight(page, ms, { biome }) {
  await startRun(page, 'warrior', biome);
  const played = await playRun(page, ms, fightBeat);
  return [`a run started as the warrior by the ${biome}'s portal`, ...played, await scoresNote(page)];
}

/** how long the run is let settle before the first status effect, and how long each phase after it is watched (ms) */
const STATUS_SETTLE_MS = 3000;
const STATUS_WATCH_MS = 2500;

/**
 * The first status effect on the hero in a run (from play: "there is a lag when first status effect is applied, like
 * 0.5sec but noticeable"): the warrior's run started and let settle, then his war cry on 4 (Iron Bellow's ward, or
 * with empty hands Unchained), each an icon in the HUD's status row over the health bar, its first raster in the
 * fight. Read the phases' frames held up (`--listed 40`), `--url this,ref:<commit>` beside a commit before a change.
 */
async function status(page, ms, { biome }) {
  await startRun(page, 'warrior', biome);
  await page.evaluate(markPhase, 'settled in the run');
  await page.waitForTimeout(STATUS_SETTLE_MS);
  await page.evaluate(markPhase, 'first status effect');
  await tap(page, '4');
  await page.waitForTimeout(STATUS_WATCH_MS);
  await page.evaluate(markPhase, 'after it');
  await page.waitForTimeout(Math.max(0, ms - STATUS_SETTLE_MS - STATUS_WATCH_MS));
  return ['a run started as the warrior, his war cry (4) cast once it settled: the first status effect'];
}

/**
 * Starts a run as the mage and, once the foes have come at him, casts Maelstrom round him as often as it's ready for
 * `ms`: its storm draws the foes in and whirls what it kills (a storm with 7 or 8 bodies in it lagged for the owner).
 */
async function storm(page, ms, { biome }) {
  await startRun(page, 'mage', biome);
  await page.waitForTimeout(CLOSE_IN_MS);
  const notes = ['a run started as the mage, walking away from the foes and casting Maelstrom back at them'];
  const played = await playRun(page, ms - CLOSE_IN_MS, stormBeat);
  return [...notes, ...played, await scoresNote(page)];
}

/** Glides the mouse round the middle of `box` for `GLIDE_MS`, as a hand does over an item it reads. */
async function glideRound(page, box) {
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  for (let move = 0; move < GLIDE_MOVES; move++) {
    const angle = (move / GLIDE_MOVES) * 2 * Math.PI;
    const x = middle.x + Math.cos(angle) * box.width * GLIDE_WANDER / 2;
    const y = middle.y + Math.sin(angle) * box.height * GLIDE_WANDER / 2;
    await page.mouse.move(x, y);
    await page.waitForTimeout(GLIDE_MS / GLIDE_MOVES);
  }
}

/** Glides the mouse round one box after another for `ms`: `boxAt(beat)` the beat's. */
async function glideFor(page, boxAt, ms) {
  const started = Date.now();
  for (let beat = 0; Date.now() - started < ms; beat++) await glideRound(page, boxAt(beat));
}

/** the most stash items glided over in turn (the first in its view) */
const STASH_HOVERED = 10;

/**
 * Sweeps the mouse along the stash's items in view for `ms`, row after row and back to the first, `itemMs` over
 * each, as a person runs a row down looking for an item: a new item hovered several times a second.
 */
async function sweepFor(page, items, ms, itemMs) {
  const started = Date.now();
  const steps = Math.max(1, Math.round(itemMs / SWEEP_MOVE_MS));
  for (let index = 0; Date.now() - started < ms; index++) {
    const from = items[index % items.length];
    const to = items[(index + 1) % items.length];
    for (let step = 0; step < steps && Date.now() - started < ms; step++) {
      const share = step / steps;
      const x = from.x + from.width / 2 + (to.x - from.x) * share;
      const y = from.y + from.height / 2 + (to.y - from.y) * share;
      await page.mouse.move(x, y);
      await page.waitForTimeout(SWEEP_MOVE_MS);
    }
  }
}

/**
 * Hovers the items in the chest's panels (the chest picked on the village's map and walked to first), a quarter of
 * `ms` each phase: the mouse gliding over the world first (no tooltip: the
 * frames to beat), then over each of the hero's equipment slots and the stash's first items in turn, its tooltip
 * following; then swept along the stash's items, a new one every `itemMs`; then held still on one, its tooltip up (a
 * stash item's, if it has any: `--stash`). (Hovering the items dropped the owner's Chrome from 140 frames a second to
 * 44, #267, and moving between them to 34 once the glow was composited.)
 */
async function hover(page, ms, { itemMs }) {
  const why = await goTo(page, 'stash');
  if (why) return [`${why}: hovered nothing`];
  const { slots, items } = await page.evaluate(itemBoxes);
  const boxes = [...slots, ...items.slice(0, STASH_HOVERED)];
  if (boxes.length === 0) return ['no items shown in the chest\'s panels: hovered nothing'];
  const world = await worldBox(page);
  await page.evaluate(markPhase, 'away');
  await glideFor(page, () => world, ms / 4);
  await page.evaluate(markPhase, 'over items');
  await glideFor(page, (beat) => boxes[beat % boxes.length], ms / 4);
  await page.evaluate(markPhase, 'sweeping');
  await sweepFor(page, items.length ? items : slots, ms / 4, itemMs);
  await page.evaluate(markPhase, 'held still');
  const held = items[0] ?? slots[0];
  await page.mouse.move(held.x + held.width / 2, held.y + held.height / 2);
  await page.waitForTimeout(ms / 4);
  const stash = items.length ? `${Math.min(items.length, STASH_HOVERED)} of the stash's items` : 'no stash items';
  const sweptOver = items.length ? `the stash's ${items.length} items in view` : 'the equipment slots';
  const swept = `${sweptOver}, ${itemMs} ms each`;
  const on = items.length ? 'a stash item' : 'an equipment slot';
  return [`the mouse over the world, then over the ${slots.length} equipment slots and ${stash} in turn, swept along `
    + `${swept}, then held on ${on}`];
}

/** Sweeps the mouse along the stash's items in view, `hover`'s sweeping, for three quarters of `ms`: the moves
 *  between items that cost the most, measured three times as long. The first quarter the mouse glides over the world:
 *  the same run's frames to beat (a machine busy with something else slows both). */
async function sweep(page, ms, { itemMs }) {
  const why = await goTo(page, 'stash');
  if (why) return [`${why}: swept nothing`];
  const { slots, items } = await page.evaluate(itemBoxes);
  if (items.length === 0) return ['no stash items shown (--stash): swept nothing'];
  const world = await worldBox(page);
  await page.evaluate(markPhase, 'away');
  await glideFor(page, () => world, ms / 4);
  await page.evaluate(markPhase, 'sweeping');
  await sweepFor(page, items, (ms * 3) / 4, itemMs);
  return [`the mouse over the world, then swept along the stash's ${items.length} items in view, ${itemMs} ms each `
    + `(the ${slots.length} slots left alone)`];
}

/** First openings from one boot. Include the walk for the two places reached by the map.
 * Check the actual open and closed states even when the kit draws the screen off the page. */
async function openings(page, ms) {
  const stay = ms / 10;
  async function press(phase, key, selector) {
    await page.evaluate(markPhase, phase);
    await tap(page, key);
    await page.waitForSelector(selector, { state: 'attached', timeout: 5000 });
    await page.waitForTimeout(stay);
  }
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(stay);
  await press('open pause', 'Escape', '#pause:not(.hidden)');
  await press('resume', 'Escape', '#pause.hidden');
  await press('open inventory', 'i', '#menu:not(.stowed)[data-open="inventory"]');
  await press('close inventory', 'i', '#menu.stowed');
  await press('open guide', 'g', '#guide:not(.hidden)');
  await press('close guide', 'g', 'body:has(#guide.hidden) #pause.hidden');
  for (const place of ['stash', 'heroes']) {
    await page.evaluate(markPhase, `walk to and open ${place}`);
    const why = await goTo(page, place);
    if (why) throw new Error(why);
    await page.waitForTimeout(stay);
    if (place === 'stash') await press('close stash', 'Escape', '#menu.stowed');
  }
  return ['Opened pause, inventory, guide, stash and hero selection'];
}

/** how many times `heroes` opens the hero selection screen and goes back */
const HERO_TRIPS = 3;

/**
 * The hero selection screen opened from the lobby by the hall's name on the map and left by Back, `HERO_TRIPS` times
 * (from play:
 * "brief lag when reentering hero selection room"): a fifth of `ms` in the lobby first (the frames to beat), then
 * each trip's way in (the click, the hall built, the camera's flight) and way out a phase of its own, so the first
 * opening (its heroes perhaps warmed for it) is read apart from the ones after.
 */
async function heroes(page, ms) {
  if (!(await hasHeroes(page))) return ['no hero selection screen in this tree: opened nothing'];
  const world = await worldBox(page);
  await page.mouse.move(world.x + world.width / 2, world.y + world.height / 2);
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 5);
  const half = (ms * 4) / 5 / HERO_TRIPS / 2;
  for (let trip = 1; trip <= HERO_TRIPS; trip++) {
    await page.evaluate(markPhase, `opening ${trip}`);
    await openHeroes(page);
    await page.waitForTimeout(half);
    await page.evaluate(markPhase, `closing ${trip}`);
    await page.click('#heroes .hs-back');
    await page.waitForFunction(heroesGone, null, { timeout: HEROES_MS });
    await page.waitForTimeout(half);
  }
  return [`the lobby, then the hero selection screen opened by the map and left by Back ${HERO_TRIPS} times, `
    + `${(half / 1000).toFixed(1)} s each way`];
}

/** the heroes `switch` picks in turn, ending on the one it began with when that's the mage (`--hero`'s default) */
const SWITCHES = ['warrior', 'ranger', 'mage'];

/**
 * Another hero picked from the hero selection screen, each of `SWITCHES` in turn ("changing hero is a little
 * slow"): a fifth of `ms` in the lobby first, then each pick a phase of its own, from the hero clicked in the hall
 * to the lobby a while after. Its notes say how long each choice took to bring the lobby back, by the page's clock.
 */
async function switchHero(page, ms) {
  if (!(await hasHeroes(page))) return ['no hero selection screen in this tree: switched nothing'];
  const world = await worldBox(page);
  await page.mouse.move(world.x + world.width / 2, world.y + world.height / 2);
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 5);
  const each = (ms * 4) / 5 / SWITCHES.length;
  const notes = [];
  for (const hero of SWITCHES) {
    await openHeroes(page);
    await page.evaluate(focusHero, hero);
    await page.waitForTimeout(500);
    await page.evaluate(markPhase, `to the ${hero}`);
    const chosen = await page.evaluate(() => performance.now());
    await page.evaluate(chooseIfAsked);
    await page.waitForFunction(heroesGone, null, { timeout: HEROES_MS, polling: 'raf' });
    const back = await page.evaluate(() => performance.now());
    notes.push(`the ${hero}'s lobby back ${Math.round(back - chosen)} ms after his choice`);
    await page.waitForTimeout(each);
  }
  return notes;
}

/** how many times `pause` opens the pause menu and closes it, and how long the screen is pictured after each press
 *  (ms), a picture every `PAUSE_PICTURE_MS` */
const PAUSES = 2;
const PAUSE_FILMED_MS = 1500;
const PAUSE_PICTURE_MS = 150;

/**
 * The pause menu opened and closed with Esc, `PAUSES` times (from play on WebGPU: "after pressing esc dummies
 * disappear, and after pressing it again, they appear but first this hollow brown sphere appears", the menu shown
 * a second late): a fifth of `ms` in the lobby first, then each press a phase of its own, the screen pictured every
 * `PAUSE_PICTURE_MS` for `PAUSE_FILMED_MS` after it (`<end picture>-pause-<press>-<n>.png`). Its notes say how long
 * the menu took to show or go after each press, by the page's clock.
 */
async function pause(page, ms, { picture }) {
  const world = await worldBox(page);
  await page.mouse.move(world.x + world.width / 2, world.y + world.height / 2);
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 5);
  const notes = [];
  for (let press = 1; press <= PAUSES * 2; press++) {
    const opening = press % 2 === 1;
    await page.evaluate(markPhase, `${opening ? 'opening' : 'closing'} ${Math.ceil(press / 2)}`);
    const pressed = await page.evaluate(() => performance.now());
    await tap(page, 'Escape');
    const shownAt = page.waitForFunction(pauseShown, opening, { timeout: PAUSE_FILMED_MS * 4, polling: 'raf' })
      .then(() => page.evaluate(() => performance.now()));
    const pictures = [];
    for (let n = 0; n * PAUSE_PICTURE_MS < PAUSE_FILMED_MS; n++) {
      const path = picture.replace(/\.png$/, `-pause-${press}-${String(n).padStart(2, '0')}.png`);
      await page.screenshot({ path });
      pictures.push(path);
      await page.waitForTimeout(PAUSE_PICTURE_MS);
    }
    const took = (await shownAt) - pressed;
    notes.push(`press ${press}: the pause menu ${opening ? 'shown' : 'gone'} ${took.toFixed(0)} ms after Esc; `
      + `pictured ${pictures.length} times from ${pictures[0]}`);
    await page.waitForTimeout(ms / 5 / 2);
  }
  return notes;
}

/** Whether the pause menu is shown (`shown`) or gone (not). */
function pauseShown(shown) {
  const box = document.getElementById('pause');
  return Boolean(box) && box.classList.contains('hidden') !== shown;
}

/** Stands in the lobby, then walks round it, for `ms` in all. */
async function lobby(page, ms) {
  await page.waitForTimeout(ms / 4);
  await walk(page, (ms * 3) / 4);
  return ['stood in the lobby, then walked round it'];
}

/** how long a shot is held and how long between shots (ms), and how far the aim swings either way of the dummies */
const SHOT_HOLD_MS = 450;
const SHOT_GAP_MS = 60;
const DUMMIES_SWING = 0.45;

/** Shoots with the left button for `ms`, the aim swinging about `angle` round the screen's middle. */
async function shootAbout(page, ms, angle) {
  const started = Date.now();
  let shots = 0;
  while (Date.now() - started < ms) {
    await aimRound(page, angle + Math.sin(shots * MOUSE_TURN) * DUMMIES_SWING);
    await page.mouse.down();
    await page.waitForTimeout(SHOT_HOLD_MS);
    await page.mouse.up();
    await page.waitForTimeout(SHOT_GAP_MS);
    shots++;
  }
  return shots;
}

/** how long the hero is given to walk into the training yard, where alone the village lets him shoot (ms: the
 *  village is about 90 m across, he walks about 5 m a second) */
const YARD_WALK_MS = 20_000;

/** Shoots for `ms` in the village's training yard (picked on the map and walked into first), the aim about `angle`:
 *  how many shots, or why he never walked there. */
async function shootInYard(page, ms, angle) {
  const why = await goTo(page, 'yard', YARD_WALK_MS);
  if (why) return `${why}: 0`;
  return String(await shootAbout(page, ms, angle));
}

/** Shoots up the screen in the training yard, as the owner's "when I start firing at targets". */
async function firing(page, ms) {
  return [`${await shootInYard(page, ms, -Math.PI / 2)} shots up the screen in the training yard`];
}

/** The same shots down the screen: what `firing` costs over this is what its shots strike that these don't. */
async function firingPast(page, ms) {
  return [`${await shootInYard(page, ms, Math.PI / 2)} shots down the screen in the training yard`];
}

/** The scenarios by name: each plays the page for `ms` (as `options` say, those it reads) and returns notes of what
 *  happened. */
/**
 * Another hero chosen on the hero selection screen, and back, `HERO_TRIPS` times (from play: "choose hero in hall
 * freezes for like 10sec"): each trip's way in and its choice, the hero's tab clicked and then Choose, a phase of
 * its own.
 */
async function choosing(page, ms) {
  if (!(await hasHeroes(page))) return ['no hero selection screen in this tree: chose nothing'];
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 5);
  const half = (ms * 4) / 5 / HERO_TRIPS / 2;
  for (let trip = 1; trip <= HERO_TRIPS; trip++) {
    await page.evaluate(markPhase, `opening ${trip}`);
    await openHeroes(page);
    await page.waitForTimeout(half);
    await page.evaluate(markPhase, `choosing ${trip}`);
    await page.click(`#heroes .hs-tabs [data-c="${trip % 2 ? 'ranger' : 'warrior'}"]`);
    await page.click('#heroes .hs-choose');
    await page.waitForFunction(heroesGone, null, { timeout: HEROES_MS });
    await page.waitForTimeout(half);
  }
  return [`the lobby, then a hero chosen on the hero selection screen ${HERO_TRIPS} times`];
}

/**
 * The hero sent to the hall of heroes' dais by the village's map (M, its name clicked), through its door and down its
 * length, its screen opening as he gets there, then another hero chosen on it (from play: "as I entered heroes hall,
 * had an FPS drop", "choosing here freezes for 0.5-1sec ... first time only"), each a phase of its own. It starts with
 * a tenth of `ms` standing (the frames to beat), and gives each screen a tenth to settle.
 */
async function hall(page, ms) {
  await page.evaluate(markPhase, 'away');
  await page.waitForTimeout(ms / 10);
  await page.evaluate(markPhase, 'walking in');
  await openHeroes(page);
  await page.evaluate(markPhase, 'on the screen');
  await page.waitForTimeout(ms / 10);
  await page.evaluate(markPhase, 'choosing');
  const current = await page.evaluate(chosenClass);
  const other = await page.evaluate(otherHero, current);
  await page.evaluate(focusHero, other);
  await tap(page, 'Enter');
  await page.waitForFunction(heroesGone, null, { timeout: HEROES_MS });
  if (await page.evaluate(chosenClass) !== other) throw new Error(`stalls: hall: failed to switch to ${other}`);
  await page.waitForTimeout(ms / 10);
  return [`walked into the hall by the map, and switched from the ${current} to the ${other}`];
}

/** The fresh profile uses slot one. The tab in focus can be a different hero as the dais opens. */
const chosenClass = () => document.cookie.match(/(?:^|; *)last-stand-class=([^;]+)/)?.[1];

/** Another playable class, even if its tab is already in focus. (Run in the page.) */
const otherHero = (current) => {
  const tabs = [...document.querySelectorAll('#heroes .hs-tabs [data-c]')];
  if (!tabs.some((tab) => tab.dataset.c === current)) throw new Error('stalls: hall: missing current class');
  const other = tabs.find((tab) => tab.dataset.c !== current);
  return other.dataset.c;
};

/** Standing in the lobby, a key tapped every quarter second: each press timed to the GPU done with the frame that
 *  read it (latency.mjs). A/B Vsync with `--url "this?vsync=1,this?vsync=0"`. */
async function latency(page, ms) {
  await page.evaluate(markPhase, 'pressing');
  await page.evaluate(watchLatency);
  await pressInTurn(page, ms);
  return [latencyLine(await page.evaluate(() => window.__latency))];
}

/** The scene's resolution changed through the real menu (a quality level, each drawing the scene at its own share
 * of the screen's pixels), each followed by Escape back to play and another pause.
 * Event delay distinguishes a queued key from a game that deliberately ignores it. */
async function resolution(page, ms) {
  await page.evaluate(() => {
    const record = window.__resolution = { keys: [] };
    window.addEventListener('keydown', event => record.keys.push(performance.now() - event.timeStamp), true);
  });
  // Boot at Very low to measure the first jump to High before another level warms its shaders.
  const levels = ['high', 'medium', 'low', 'verylow'];
  await page.evaluate(markPhase, 'first pause opening');
  for (let pick = 0; pick < 12; pick++) {
    await tap(page, 'Escape');
    await page.waitForFunction(pauseShown, true, { timeout: 15_000 });
    // The engine draws the menu. Activate its DOM controls even when their layout is offscreen.
    if (pick === 0) await page.locator('[data-pause-tab="performance"]').evaluate(tab => tab.click());
    const level = levels[pick % levels.length];
    await page.evaluate(markPhase, `resolution of ${level} visit ${Math.floor(pick / levels.length) + 1}`);
    const button = `#opt-quality [data-q="${level}"]`;
    await page.locator(button).evaluate(option => option.click());
    await page.waitForSelector(`${button}.active`, { state: 'attached', timeout: 3000 });
    await tap(page, 'Escape');
    await page.waitForFunction(pauseShown, false, { timeout: 15_000 });
    await page.waitForTimeout(ms / 12);
  }
  const record = await page.evaluate(() => window.__resolution);
  return [`12 quality levels chosen, each resumed with Escape: ${record.keys.length} keys, `
    + `worst event dispatch delay ${Math.max(0, ...record.keys).toFixed(1)} ms`];
}

/** Named scenarios available to the trace runner. */
export const SCENARIOS = {
  fight, lobby, firing, firingPast, status, storm, hover, sweep, heroes, switch: switchHero, pause, choosing, hall,
  async house(page) {
    const walk = readFileSync(new URL('./walks/house.js', import.meta.url), 'utf8');
    const log = await page.evaluate(walk);
    if (!log.some((line) => line.includes(': shown'))) throw new Error(`Room never shown: ${log.join(', ')}`);
    return log;
  },
  walks, latency, openings, resolution, drag, news, keys: firstKeys,
};

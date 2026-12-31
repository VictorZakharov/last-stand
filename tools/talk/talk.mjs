// `npm run talk`: a talk pictured in his own room on a page with the engine and it alone (stage.ts), at every screen
// the UI is held to, in seconds, or filmed as it opens and answers (`--film`) or as he says a recording (`--say`).
// README.md says how.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { lowerPriority } from '../lab/node/priority.mjs';
import { watchingNothing } from '../lab/node/watchingNothing.mjs';
import { bytesOf, FILM_RATE, joined } from './film.mjs';
import { filmSaid, recordingsOf } from './said.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const OUT = join(HERE, 'out');
/** how long the page may take to come up (ms) */
const MOST = 90_000;
/** and the page to open: its modules are read one by one, and on a busy PC they took over a minute and a half (ms) */
const OPENS = 240_000;
/** how many screens are pictured side by side */
const AT_ONCE = 2;
/** the screens the UI is held to (src/ui/AGENTS.md): css px, the device's ratio, whether it's touched */
const SCREENS = {
  desktop: { width: 1920, height: 1080, ratio: 1, touch: false },
  small: { width: 1024, height: 700, ratio: 1, touch: false },
  phone: { width: 844, height: 390, ratio: 2, touch: true },
  upright: { width: 384, height: 832, ratio: 2, touch: true },
  tablet: { width: 1180, height: 820, ratio: 1, touch: true },
  'tablet-upright': { width: 820, height: 1180, ratio: 1, touch: true },
};

/** the quality levels (src/data/quality.ts) */
const LEVELS = ['high', 'medium', 'low', 'verylow'];

/** the talks shown, each in its room (what each holds: `scenes.ts`) */
const SCENES = {
  bertram: 'tavern', shift: 'tavern', 'bertram-away': 'tavern', hollis: 'library', 'hollis-away': 'library',
  castellan: 'castle', falconer: 'castle', gardener: 'castle', gateSergeant: 'castle', smith: 'castle',
    stablehand: 'castle',
  chronicler: 'castleKeep', housekeeper: 'castleKeep', quartermaster: 'castleKeep',
  hunt: 'library', medallion: 'library', odo: 'merchant', 'odo-away': 'merchant',
};

function readArguments(words) {
  const asked = {
    scenes: [], screens: Object.keys(SCREENS), film: false, canary: false, rounds: false,
      faces: null, sound: null, say: null, level: 'high', share: 1,
  };
  for (let k = 0; k < words.length; k++) {
    if (words[k] === '--film') asked.film = true;
    else if (words[k] === '--canary') asked.canary = true;
    else if (words[k] === '--rounds') asked.rounds = true;
    else if (words[k] === '--faces') asked.faces = (words[k + 1]?.startsWith('-') ?? true) ? [] : words[++k].split(',');
    else if (words[k] === '--sound') asked.sound = words[++k];
    else if (words[k] === '--say') asked.say = recordingsOf(words[++k]);
    else if (words[k] === '--level') asked.level = words[++k];
    else if (words[k] === '--share') asked.share = Number(words[++k]);
    else if (words[k] === '--screens') asked.screens = words[++k].split(',');
    else if (words[k].startsWith('--')) throw new Error(`talk: no option ${words[k]} (README.md lists them)`);
    else asked.scenes.push(words[k]);
  }
  const unknown = asked.screens.filter((name) => !SCREENS[name]);
  if (unknown.length) throw new Error(`talk: no screen ${unknown.join(', ')} (${Object.keys(SCREENS).join(', ')})`);
  if (!LEVELS.includes(asked.level)) throw new Error(`talk: no level ${asked.level} (${LEVELS.join(', ')})`);
  const lost = asked.scenes.filter((name) => !SCENES[name]);
  if (lost.length) throw new Error(`talk: no talk ${lost.join(', ')} (${Object.keys(SCENES).join(', ')})`);
  return asked;
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** A picture's name for the level and share it's of, where they aren't High's. */
const asLevel = () => (asked.level === 'high' ? '' :
  `-${asked.level}${asked.share === 1 ? '' : `-share${asked.share}`}`);

/** Each of `faults` said; how many there are. */
function sayFaults(faults) {
  for (const fault of faults) console.log(`  FAILED: ${fault}`);
  return faults.length;
}

/** what the page logs each step of its boot after (stage.ts' `STEP`) */
const STEP = 'talk step: ';

/** The stage's page at `screen` in `room`, booted, and what went wrong on it; `held`, its pipelines held back. */
async function openStage(browser, address, screen, room, held = false) {
  const { width, height, ratio, touch } = SCREENS[screen];
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, hasTouch: touch });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => { if (line.type() === 'error') errors.push(line.text()); });
  let step = 'loading its modules';
  page.on('console', (line) => { if (line.text().startsWith(STEP)) step = line.text().slice(STEP.length); });
  // (a module that doesn't load says so at once: waited out, it took the whole time to say nothing)
  const broken = new Promise((_, fail) => { page.once('pageerror', fail); });
  broken.catch(() => {});
  const look = `level=${asked.level}&share=${asked.share}`;
  await page.goto(`${address}tools/talk/stage.html?room=${room}&${look}${held ? '&held' : ''}`, { timeout: OPENS })
    .catch((error) => { throw new Error([`${error.message}\nwhile ${step}`, ...errors].join('\n')); });
  await Promise.race([page.waitForFunction(() => window.talkStage, null, { timeout: MOST }), broken])
    .catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  await inTime(page, errors, page.evaluate(() => window.talkStage.booted));
  return { page, errors };
}

/** `work` on `page` waited for no longer than `most`: past it, what the page was at and what it logged is the fault
 *  (waited for with no end, a room whose folk never came took a whole run's time to say nothing). */
async function inTime(page, errors, work, most = MOST) {
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(async () => {
      const at = await Promise.race([page.evaluate(() => window.talkStage.step()), delay(3000,
        'a step it never ends')]);
      fail(new Error([`the page was still ${at} after ${most / 1000} s`, ...errors].join('\n')));
    }, most);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The groom met on his round with his horse left to look round at the hero: a check that lets it pass is at fault. */
async function roundCanary(browser, address) {
  const { page, errors } = await openStage(browser, address, 'desktop', SCENES.stablehand);
  const work = page.evaluate(() => window.talkStage.onRound('stablehand', true));
  const met = await inTime(page, errors, work, 2 * MOST);
  await page.close();
  const caught = met.faults.filter((fault) => fault.includes('horse') || fault.includes('beasts')).length;
  console.log(`canary: ${met.talks} talks, the horse before his face in ${caught}: ${met.faults[0]
    ?? 'nothing found'}`);
  return sayFaults(caught ? [] : ['the horse across his face went by']);
}

/** Highwarden's `scenes` each met all along their round, nothing pictured; how many faults were found. */
async function metOnRounds(browser, address, scenes) {
  const rooms = [...new Set(scenes.map((name) => SCENES[name]))];
  const counts = await Promise.all(rooms.map(async (room) => {
    const { page, errors } = await openStage(browser, address, 'desktop', room);
    let faults = 0;
    for (const scene of scenes.filter((name) => SCENES[name] === room)) {
      const met = await inTime(page, errors, page.evaluate((id) => window.talkStage.onRound(id), scene), 2 * MOST);
      console.log(`${scene}: ${met.talks} talks along the round, the longest ${met.longest.toFixed(0)} ms to begin`);
      faults += sayFaults([...met.faults, ...errors.splice(0), ...(met.talks ? [] : ['nobody could be talked to'])]);
    }
    await page.close();
    return faults;
  }));
  return counts.reduce((sum, count) => sum + count, 0);
}

/** `scenes` with those met away from their places last: sent off first, Hollis was waited for some 60 s of the day. */
function awayLast(scenes) {
  const away = (name) => name.endsWith('-away');
  return [...scenes.filter((name) => !away(name)), ...scenes.filter(away)];
}

/** Each of `scenes`, all in `room`, pictured at `screen`; how many faults were found. */
async function pictureAt(browser, address, { screen, room, scenes }) {
  const { page, errors } = await openStage(browser, address, screen, room);
  let faults = 0;
  for (const scene of scenes) {
    const showing = page.evaluate(([name, touch]) => window.talkStage.show(name, touch), [scene,
      SCREENS[screen].touch]);
    const shown = await inTime(page, errors, showing, 2 * MOST);
    const name = `${scene}-${screen}${asLevel()}`;
    const file = join(OUT, `${name}.png`);
    writeFileSync(file, bytesOf(shown.picture));
    writeFileSync(join(OUT, `${name}-near.png`), bytesOf(shown.near));
    console.log(`${relative(ROOT, file)}`);
    faults += sayFaults([...shown.faults, ...errors.splice(0)]);
  }
  await page.close();
  return faults;
}

/** The first scene asked for opened and answered with the second, as an mp4; how many faults were found. */
async function filmed(browser, address, screen, [from = 'bertram', to = from]) {
  const { page, errors } = await openStage(browser, address, screen, SCENES[from]);
  const film = await page.evaluate(([one, other]) => window.talkStage.film(one, other), [from, to]);
  const { pictures: frames, faults } = film;
  const file = join(OUT, `${from}-${screen}.mp4`);
  joined(frames, file);
  await page.close();
  console.log(`${relative(ROOT, file)}: ${seconds((frames.length / FILM_RATE) * 1000)}`);
  return sayFaults([...faults, ...errors]);
}

/** Each of `recordings` (`recordingsOf`) said to the camera, filmed with his voice; how many faults were found. */
async function saidAll(browser, address, recordings) {
  let faults = 0;
  for (const scene of new Set(recordings.map((one) => one.scene))) {
    const { page, errors } = await openStage(browser, address, 'desktop', SCENES[scene]);
    for (const recording of recordings.filter((one) => one.scene === scene)) {
      const said = await inTime(page, errors, filmSaid(page, recording, OUT), 2 * MOST);
      console.log(`${relative(ROOT, said.file)}: `
        + `${said.inTalk ? 'as in his talk' : 'no line of his talk, its take\'s mood'}`);
      faults += sayFaults([...said.faults, ...errors.splice(0)]);
    }
    await page.close();
  }
  return faults;
}

/** each look's side in a sheet of them, how many to a row, and the height of its name (px) */
const FACE = { side: 420, across: 5, name: 30 };

/** Each of `scenes`' man in each of `moods` (none: every one there is), a sheet a man; how many faults were found. */
async function pictureFaces(browser, address, scenes, moods) {
  let faults = 0;
  for (const scene of scenes) {
    const { page, errors } = await openStage(browser, address, 'desktop', SCENES[scene]);
    const shown = await page.evaluate((args) => window.talkStage.faces(...args), [scene, moods, asked.sound]);
    const file = join(OUT, `${scene}-faces${asked.sound ? `-${asked.sound}` : ''}${asLevel()}.png`);
    writeFileSync(file, await sheetOf(shown.faces));
    console.log(relative(ROOT, file));
    faults += sayFaults([...shown.faults, ...errors]);
    await page.close();
  }
  return faults;
}

/** `faces` side by side, each under its mood's name. */
async function sheetOf(faces) {
  const { side, across, name } = FACE;
  const rows = Math.ceil(faces.length / across);
  const sheet = createCanvas(Math.min(faces.length, across) * side, rows * (side + name));
  const pen = sheet.getContext('2d');
  pen.fillStyle = '#16181c';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = '20px sans-serif';
  for (const [at, { mood, picture }] of faces.entries()) {
    const x = (at % across) * side;
    const y = Math.floor(at / across) * (side + name);
    pen.fillStyle = '#ffffff';
    pen.fillText(mood, x + 10, y + 21);
    pen.drawImage(await loadImage(bytesOf(picture)), x, y + name, side, side);
  }
  return sheet.toBuffer('image/png');
}

/** The check of what a picture lacks, checked: Bertram pictured with every pipeline held back, which must be said as
 *  a fault, and again once they're let go, which must not; how many of the two went wrong. */
async function canary(browser, address) {
  const { page } = await openStage(browser, address, 'desktop', SCENES.bertram, true);
  const picture = async (name) => {
    const shown = await page.evaluate(() => window.talkStage.show('bertram', false));
    const file = join(OUT, `canary-${name}.png`);
    writeFileSync(file, bytesOf(shown.picture));
    console.log(`${relative(ROOT, file)}: ${shown.faults.join('; ') || 'whole'}`);
    return shown.faults;
  };
  const wrong = [];
  const held = await picture('held');
  if (!held.some((fault) => fault.includes('left out'))) wrong.push('a picture without its room passed as whole');
  await page.evaluate(() => window.talkStage.release());
  const released = await picture('released');
  if (released.length) wrong.push('a picture with every pipeline made is said to be at fault');
  const misframed = await page.evaluate(() => window.talkStage.misframed());
  console.log(`the camera at his legs: ${misframed.join('; ') || 'nothing found'}`);
  if (!misframed.length) wrong.push('a talk with the camera at his legs passed as well framed');
  const unseen = await page.evaluate(() => window.talkStage.unseen());
  console.log(`the one talked to hidden: ${unseen.join('; ') || 'nothing found'}`);
  if (!unseen.length) wrong.push('a talk with nobody drawn in it passed');
  await page.close();
  return sayFaults(wrong);
}

const asked = readArguments(process.argv.slice(2));
lowerPriority();
mkdirSync(OUT, { recursive: true });
useLocalTemp(OUT);
const began = performance.now();
const server = await createServer({
  root: ROOT, logLevel: 'error', cacheDir: join(OUT, 'vite'), server: { port: 5291, hmr: false, forwardConsole: false },
  plugins: [watchingNothing()],
  // (its own page alone looked through for packages: every page in the tree, scratch among them, took 40 s)
  optimizeDeps: { entries: ['tools/talk/stage.html'] },
});
await server.listen();
const browser = await launchBrowser();
const address = server.resolvedUrls.local[0];
let faults = 0;
try {
  await lowerProcesses(browser);
  if (asked.canary && asked.rounds) faults = await roundCanary(browser, address);
  else if (asked.canary) faults = await canary(browser, address);
  else if (asked.faces) {
    faults = await pictureFaces(browser, address,
      asked.scenes.length ? asked.scenes : ['bertram', 'odo', 'hollis'], asked.faces);
  } else if (asked.say) faults = await saidAll(browser, address, asked.say);
  else if (asked.rounds) {
    const roaming = Object.keys(SCENES).filter((name) => ['castle', 'castleKeep'].includes(SCENES[name]));
    faults = await metOnRounds(browser, address, asked.scenes.length ? asked.scenes : roaming);
  } else if (asked.film) faults = await filmed(browser, address, asked.screens[0], asked.scenes);
  else {
    const scenes = asked.scenes.length ? asked.scenes : Object.keys(SCENES);
    const rooms = [...new Set(scenes.map((name) => SCENES[name]))];
    const left = asked.screens.flatMap((screen) => rooms.map((room) => ({ screen, room,
      scenes: awayLast(scenes.filter((name) => SCENES[name] === room)) })));
    const worker = async () => {
      while (left.length) {
        const found = await pictureAt(browser, address, left.shift());
        faults += found;
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }
  console.log(`${faults ? `${faults} faults` : 'no faults'}, in ${seconds(performance.now() - began)}`);
} catch (error) {
  faults = 1;
  console.log(`FAILED ${error.message}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(faults ? 1 : 0);

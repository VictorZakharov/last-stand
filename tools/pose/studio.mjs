// The studio's page on a server and a browser of its own, and loaded again with the code as it is now.
import { join } from 'node:path';
import { createServer } from 'vite';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { watchingNothing } from '../lab/node/watchingNothing.mjs';
import { HERE, OUT, ROOT } from './places.mjs';

/** the page's server's port (the next free one where another studio has it) */
const PORT = 5290;
/** the page: a picture's height in pixels is the window's */
const WINDOW = { width: 900, height: 720 };
/** how long the page may take to come up, and a motion to play (ms) */
const MOST = 90_000;
/** what a browser asks of any page by itself */
const NOT_OURS = /favicon\.ico$/;

/** The studio's page on a server and a browser of its own. */
export async function openStudio() {
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    cacheDir: join(OUT, 'vite'),
    server: { port: PORT, hmr: false, forwardConsole: false },
    plugins: [watchingNothing(), {
      // Only the studio can substitute a rough take for the game's keys.
      name: 'pose-weapon',
      enforce: 'pre',
      resolveId(source, importer) {
        if (source === './greataxe' && importer?.endsWith('/entities/models/warrior.ts'))
          return join(HERE, 'strikeWeapon.ts').replaceAll('\\', '/');
      },
      // The live rig only asks for a passing step and sliding grip on the Greataxe.
      // Let the studio try those tracks on a real Maul, keeping its own strike and grip geometry.
      transform(source, id) {
        if (!id.endsWith('/entities/models/warrior.ts')) return;
        const step = "cut.move.style === 'greataxe'", grip = "held && wielded === 'Greataxe'";
        if (!source.includes(step) || source.split(grip).length !== 3) {
          throw Error('The Warrior changed how he selects his step or grip. Check the pose studio override.');
        }
        return source.replace(step, `(${step} || cut.move.style === 'maul')`)
          .replaceAll(grip, "held && (wielded === 'Greataxe' || wielded === 'Maul')");
      },
    }],
  });
  await server.listen();
  useLocalTemp(OUT);
  // A long film can hang Edge's temporary profile cleanup. Each play still uses a fresh page.
  const profile = process.platform === 'win32' ? join(OUT, 'profile') : null;
  const browser = await launchBrowser({ profile });
  const page = await browser.newPage({ viewport: WINDOW, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? String(error)));
  page.on('console', (line) => {
    if (line.type() === 'error' && !NOT_OURS.test(line.location().url))
      errors.push(`${line.text()} (${line.location().url})`);
  });
  page.on('response', (answer) => {
    if (answer.status() >= 400 && !NOT_OURS.test(answer.url())) errors.push(`${answer.status()} ${answer.url()}`);
  });
  // (what the page says of its own time: `npm run pose -- --keep`'s output)
  page.on('console', (line) => { if (line.type() === 'info') console.log(`  ${line.text()}`); });
  const studio = { server, browser, page, errors };
  await openPage(studio);
  await lowerProcesses(browser);
  return studio;
}

/** The studio's page loaded, or loaded again with the code as it is now. */
export async function openPage({ server, page, errors }) {
  await page.goto(`${server.resolvedUrls.local[0]}tools/pose/stage.html`, { timeout: MOST });
  const up = page.waitForFunction(() => window.poseStudio, null, { timeout: MOST });
  // (a file of the page's that doesn't parse says so at once: waited out, it took the whole time to say nothing)
  const broken = new Promise((_, fail) => { page.once('pageerror', (error) => fail(error)); });
  await Promise.race([up, broken]).catch((error) => { throw new Error([error.message, ...errors].join('\n')); });
  await page.evaluate(() => window.poseStudio.booted);
}

/** The page loaded with the code as it is now. */
export async function reloadPage(studio) {
  studio.server.moduleGraph.invalidateAll();
  await openPage(studio);
}

/** Release the studio’s browser and server. */
export async function closeStudio(studio) {
  await studio.browser.close();
  await studio.server.close();
}

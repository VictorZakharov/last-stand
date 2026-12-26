// The castle studio's server and browser: brought up for a run, or kept up between runs by `npm run castle -- serve`.
// Kept up, a run reads again only the files changed since the last and finds its maps made, seconds where a run on its
// own spends most of a minute coming up on a busy machine.
import { createServer as createHttp } from 'node:http';
import { join } from 'node:path';
import { createServer } from 'vite';
import { launchBrowser, takeKeptContext } from '../lab/node/browser.mjs';
import { OUT, ROOT, runOnce } from './runs.mjs';

/** the page's port, one from run to run (what the browser keeps is that address's; beside another run, the next free
 *  one), and the port runs are asked for on, a worktree's own */
const PAGE_PORT = 5195;
const ASK_PORT = 5300 + ([...ROOT.toLowerCase()].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 600, 7));
/** what's never watched: what the tools write, and what isn't the page's */
const UNWATCHED = ['**/out/**', '**/.tmp/**', '**/.git/**', '**/dist/**', '**/docs/**', '**/server/**'];

/** The dev server, its files watched where it's kept up, and the browser on a profile kept from run to run, its maps
 *  with it (a second beside it has a fresh one). */
export async function broughtUp(watched) {
  const server = await createServer({
    root: ROOT, logLevel: 'error', cacheDir: join(OUT, 'vite'),
    server: { port: PAGE_PORT, hmr: false, watch: watched ? { ignored: UNWATCHED } : null, forwardConsole: false },
  });
  await server.listen();
  const browser = await launchBrowser({ profile: join(OUT, 'profile'), contextOptions: { deviceScaleFactor: 1 } });
  const context = takeKeptContext(browser) ?? await browser.newContext({ deviceScaleFactor: 1 });
  return { server, browser, context };
}

/** A request's whole body. */
async function bodyOf(request) {
  let text = '';
  for await (const part of request) text += part;
  return text;
}

/** Keeps a server and a browser up and does each run asked for, one after another, till it's stopped. */
export async function serve(readArguments) {
  const up = await broughtUp(true);
  let last = Promise.resolve();
  const asks = createHttp(async (request, response) => {
    if (request.url === '/stop') {
      response.end('stopping');
      await last;
      await up.browser.close();
      await up.server.close();
      process.exit(0);
    }
    const words = JSON.parse(await bodyOf(request));
    const say = (line) => response.write(`${line}\n`);
    last = last.then(async () => {
      let clean = false;
      try {
        clean = await runOnce({ asked: readArguments(words), ...up, say });
      } catch (error) {
        say(error.message);
        for (const page of up.context.pages()) await page.close();
      }
      response.end(`${clean ? 'CLEAN' : 'FAULTY'}`);
    });
  });
  asks.listen(ASK_PORT, '127.0.0.1');
  console.log(`castle: serving; runs use it till \`npm run castle -- stop\``);
}

/** A run done by the server kept up, its lines said as they come: whether it was clean, or null with none up. */
export async function forwarded(words, say) {
  const asked = { method: 'POST', body: JSON.stringify(words) };
  const answer = await fetch(`http://127.0.0.1:${ASK_PORT}/run`, asked).catch(() => null);
  if (!answer) return null;
  const lines = (await answer.text()).split('\n');
  const verdict = lines.pop();
  for (const line of lines) say(line);
  return verdict === 'CLEAN';
}

/** Stops the server kept up; false with none. */
export const stopServing = () => (
  fetch(`http://127.0.0.1:${ASK_PORT}/stop`, { method: 'POST' }).then(() => true, () => false)
);

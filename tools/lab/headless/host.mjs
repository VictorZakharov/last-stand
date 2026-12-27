// The game's TypeScript under test loaded in Node, as the dev server would serve it to a page, but only the modules a
// check asks for (and what they import), never `src/main.ts`: no UI, audio or warm-ups. Vite's module runner
// transforms each module with the game's own config (`vite.config.ts`: its aliases and defines) as it's first asked
// for; the page's globals are stood in for first (`page.mjs`).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, createServerModuleRunner } from 'vite';
import { watchingNothing } from '../node/watchingNothing.mjs';
import { standInPage } from './page.mjs';
import { servedPage, standInMarkup } from './markup.mjs';
import { webWorkerClass } from './webWorkers.mjs';

/** The game's root, three folders up from this one. */
export const ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));

/** A stylesheet's import, which Node never draws: the engine's kit draws the UI from its own sheets (`ui/kit/`). */
const STYLESHEET = /\.(s?css|sass)(\?.*)?$/;

/** The module every stylesheet's import is in Node. */
const NO_STYLE = '\0lab-headless-no-style';

/** The page's stylesheets loaded empty in Node: compiled under the module runner, one threw in Sass itself. */
const noStyles = () => ({
  name: 'lab-headless-no-styles',
  enforce: 'pre',
  resolveId: (id) => (STYLESHEET.test(id) ? NO_STYLE : undefined),
  load: (id) => (id === NO_STYLE ? 'export default "";' : undefined),
});

/**
 * The game's modules served to Node: `load('/src/...')` imports one (and what it imports) as the page would, once.
 * `PageWorker`: the page's `Worker`, for what is made in one where the host runs none (`seatFolk` in `stage.mjs`).
 * @typedef {{ load: (id: string) => Promise<any>, PageWorker: new (...args: any[]) => object,
 *   close: () => Promise<void> }} GameHost
 */

/**
 * A host for the game's modules, on a screen of `screen`'s size (css pixels, as the page's window); with
 * `markup`, the page's document is `play.html`'s own, for a boot of the whole game (`markup.mjs`), and the page's
 * workers are threads of Node's served by this host's Vite (`webWorkers.mjs`).
 * @param {{ width: number, height: number, ratio?: number, markup?: boolean }} screen
 * @returns {Promise<GameHost>}
 */
export async function gameHost(screen) {
  standInPage(screen);
  const server = await createServer({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.config.ts'),
    // (bundled to a file under node_modules, several hosts started at once read each other's half written)
    configLoader: 'runner',
    logLevel: 'warn',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [noStyles(), watchingNothing()],
  });
  const environment = server.environments.ssr;
  const PageWorker = webWorkerClass(ROOT, (payload) => environment.hot.handleInvoke(payload));
  if (screen.markup) {
    standInMarkup(await servedPage(server, ROOT));
    globalThis.Worker = PageWorker;
  }
  const runner = createServerModuleRunner(environment, { hmr: false });
  return {
    load: (id) => runner.import(id),
    PageWorker,
    close: async () => {
      await runner.close();
      await server.close();
    },
  };
}

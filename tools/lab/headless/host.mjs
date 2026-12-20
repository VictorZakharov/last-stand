// The game's TypeScript under test loaded in Node, as the dev server would serve it to a page, but only the modules a
// check asks for (and what they import), never `src/main.ts`: no UI, audio or warm-ups. Vite's module runner
// transforms each module with the game's own config (`vite.config.ts`: its aliases and defines) as it's first asked
// for; the page's globals are stood in for first (`page.mjs`).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, createServerModuleRunner } from 'vite';
import { standInPage } from './page.mjs';

/** The game's root, three folders up from this one. */
export const ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));

/**
 * The game's modules served to Node: `load('/src/...')` imports one (and what it imports) as the page would, once.
 * @typedef {{ load: (id: string) => Promise<any>, close: () => Promise<void> }} GameHost
 */

/**
 * A host for the game's modules, on a screen of `screen`'s size (css pixels, as the page's window).
 * @param {{ width: number, height: number, ratio?: number }} screen
 * @returns {Promise<GameHost>}
 */
export async function gameHost(screen) {
  standInPage(screen);
  const server = await createServer({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.config.ts'),
    logLevel: 'warn',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const runner = createServerModuleRunner(server.environments.ssr, { hmr: false });
  return {
    load: (id) => runner.import(id),
    close: async () => {
      await runner.close();
      await server.close();
    },
  };
}

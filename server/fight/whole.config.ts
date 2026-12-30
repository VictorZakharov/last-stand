// The fight's server build: the game's own fight modules bundled for Node (`src/headless/fight.ts`), with what draws,
// plays sounds or reads the page swapped out. A module at `src/headless/swap/<path>` stands in for `src/<path>` in this
// build alone; the game's build never sees it. A swap exports what the real module does (the bundler refuses an import
// it lacks) and types each export as the real one's, so the two can't drift apart unseen.
import { defineConfig, type Plugin } from 'vite';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative, resolve } from 'node:path';
import { bulwarkTrees, treeAliases } from '../../scripts/ezTree.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SRC = resolve(ROOT, 'src');
const SWAPS = resolve(SRC, 'headless', 'swap');

/** The swap standing in for the source module at `file`, if there is one. */
function swapOf(file: string): string | null {
  const inSrc = relative(SRC, file);
  if (inSrc.startsWith('..') || inSrc.startsWith('headless')) return null;
  const swap = resolve(SWAPS, inSrc);
  return existsSync(swap) ? swap : null;
}

/** Every import of a swapped module resolved to its swap. */
const headlessSwaps = (): Plugin => ({
  name: 'headless-swaps',
  async config(config, env) {
    // The whole reference worker has the same attack points, but keeps the real models.
    // runnerImport measures those models in serve mode and must never enter this hook.
    if (env.command !== 'build' || config.define?.__REACHES__) return;
    const { measured } = await import('./gameBodies.ts');
    return { define: await measured() };
  },
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!importer || source.startsWith('\0')) return null;
    const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
    if (!resolved || resolved.external) return resolved;
    const swap = swapOf(resolved.id.split('?')[0]);
    // (a swap may import the module it stands in for, to keep what the fight reads of it)
    return swap && swap !== resolve(importer.split('?')[0]) ? swap : resolved;
  },
  generateBundle(_, bundle) {
    // The runtime image receives dist alone. Check lazy boss chunks as well as the entry point.
    for (const file of Object.values(bundle)) {
      if (file.type !== 'chunk') continue;
      // A no-op spawn still evaluates all the random offsets, colours and
      // velocities. Reject even an untested emitter or corpse constructor.
      for (const marker of ['Server particle emitter', 'A server tried to animate a corpse']) {
        if (file.code.includes(marker)) this.error(`${file.fileName}: ${marker}. Keep the whole visual on the page.`);
      }
      for (const dep of [...file.imports, ...file.dynamicImports]) {
        if (!bundle[dep] && !dep.startsWith('node:')) this.error(`${file.fileName} needs an unpackaged dependency: ${dep}`);
      }
    }
  },
});

export default defineConfig({
  root: ROOT,
  logLevel: 'warn',
  publicDir: false,
  ssr: { noExternal: ['fflate'] },
  plugins: [bulwarkTrees(), headlessSwaps()],
  resolve: { alias: { ...treeAliases, 'meshoptimizer/simplifier': resolve(ROOT, 'server/fight/fullMesh.ts') } },
  define: { 'import.meta.env.FIGHT_SERVER': 'true', __BUILD__: JSON.stringify({ ref: 'fight', time: '' }), __DEV_TOOLS__: 'false' },
  build: {
    ssr: 'src/headless/fight.ts',
    outDir: resolve(ROOT, 'server/fight/dist'),
    emptyOutDir: true,
    target: 'node24',
    // (`FIGHT_READABLE=1`: unminified, its names kept, for `lab fight --weigh` to name what a room holds)
    minify: process.env.FIGHT_READABLE !== '1',
    sourcemap: true,
  },
});

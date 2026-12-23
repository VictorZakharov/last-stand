// The AI heroes' fights (aiFights.ts) built for Node with the Patch server's stand-ins for what draws
// (server/patch/presentation.ts), read and playable by the workers that share its jobs out (aiFightsWorker.mjs).
import { resolve } from 'node:path';
import { build, mergeConfig } from 'vite';

const ROOT = resolve(import.meta.dirname, '../../..');

/** Builds the fights into `out`; the file to import. @param {string} out */
export async function buildAiFights(out) {
  const { default: fight } = await import('../../../server/fight/whole.config.ts');
  const { omitPresentation } = await import('../../../server/patch/presentation.ts');
  const { measured } = await import('../../../server/fight/gameBodies.ts');
  const patch = mergeConfig(fight, {
    configFile: false,
    logLevel: 'error',
    plugins: [omitPresentation()],
    resolve: { alias: { './stumpPool': resolve(ROOT, 'server/fight/stumps.ts') } },
    define: { 'import.meta.env.DEV': 'false', ...await measured() },
    build: {
      ssr: 'tools/lab/headless/aiFights.ts',
      outDir: out,
      minify: false,
      sourcemap: false,
      rollupOptions: { output: { codeSplitting: false, entryFileNames: 'aiFights.js' } },
    },
  });
  await build(patch);
  return resolve(out, 'aiFights.js');
}

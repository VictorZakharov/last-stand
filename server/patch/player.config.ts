// Keep the game's page, renderer, boot scripts, styles and workers. Only the ordinary site has a
// landing page and an offline installer. The server build follows this one in dist/server.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import game from '../../vite.config.ts';

const here = (file: string) => resolve(import.meta.dirname, file);
const site = new Set(['last-stand-landing-art', 'last-stand-landing-skills', 'last-stand-pwa']);
const transport = normalizePath(here('../../src/net/transport.ts'));

const player: Plugin = {
  name: 'patch-player',
  enforce: 'pre',
  load(id) {
    if (normalizePath(id) === transport) return 'export * from "/server/patch/player.ts"';
  },
  transformIndexHtml: {
    order: 'pre',
    handler: html => html
      .replace(/^ *<meta (?:property="og:|name="twitter:).*$/gm, '')
      .replace(/^ *<link rel="manifest".*$/gm, '')
      .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2.*$/m, '<link rel="stylesheet" href="/server/patch/player.css" />')
      .replace(/^ *<link rel="preconnect" href="https:\/\/fonts\..*$/gm, ''),
  },
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['play.html'];
      if (page?.type !== 'asset') this.error('Missing the game page');
      delete bundle['play.html'];
      this.emitFile({ type: 'asset', fileName: 'index.html', source: page.source });
      const require = createRequire(import.meta.url);
      for (const family of ['alegreya-sans', 'cinzel']) {
        const source = readFileSync(require.resolve(`@fontsource/${family}/LICENSE`));
        this.emitFile({ type: 'asset', fileName: `licenses/${family}.txt`, source });
      }
      for (const fileName of ['loading-shield.webp', 'sword-16.png', 'sword-32.png']) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(here('../../public/' + fileName)) });
      }
    },
  },
};

export default defineConfig({
  ...game,
  plugins: [...game.plugins!.filter(p => !site.has((p as Plugin).name)), player],
  define: { ...game.define, __DEV_TOOLS__: 'false', 'import.meta.env.PATCH_BUILD': '"true"' },
  build: {
    ...game.build,
    outDir: here('dist'),
    copyPublicDir: false,
    rollupOptions: { input: here('../../play.html') },
  },
});

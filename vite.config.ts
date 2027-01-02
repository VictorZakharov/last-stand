import { defineConfig, normalizePath, transformWithOxc, type IndexHtmlTransformContext, type Plugin } from 'vite';
import { minifySync } from 'rolldown/utils';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readdirSync, readFileSync } from 'node:fs';
import { bulwarkTrees, treeAliases } from './scripts/ezTree.ts';
import { kept, KEEPS, madeBy } from './scripts/kept.ts';
import { landingArt, landingSkills } from './scripts/landing.ts';
import { panelCss } from './src/engine/pkg/bulwark.js';
import { artifact, inProgress, trials, SMALL_VIEW } from './src/ui/panelStyles.ts';
import { pwa } from './scripts/pwa.ts';
import { workerTurns } from './scripts/workerTurns.ts';

// The loading scene and gesture handler must both work before the first network-loaded module.
const bootScript = (name: string, id: string, start: string, injectTo: 'head' | 'body') => ({
  name: id,
  async transformIndexHtml(_html: string, context: IndexHtmlTransformContext) {
    if (context.path !== '/play.html') return;
    const file = fileURLToPath(new URL(`./src/ui/${name}.ts`, import.meta.url));
    const source = `${readFileSync(file, 'utf8').replace(/^export /gm, '')}\n${start}`;
    const { code } = await transformWithOxc(source, file);
    return [{ tag: 'script', attrs: { id }, children: `(() => {\n${code}\n})();`, injectTo }];
  },
});

// The page's panels, each a file of its own (src/ui/html/<id>.html), put back where play.html names it
// (`<!-- part: id -->`) as the page is served or built: the page the browser gets is the page as one file was. 53 of
// 300 PRs touched index.html for their own panel; a panel's markup in its own file touches no one else's.
const HTML_PARTS = fileURLToPath(new URL('./src/ui/html/', import.meta.url));
const PART = /^ {2}<!-- part: ([\w-]+) -->$/gm;

// The screens of their own, a folder each (src/ui/screens/<id>/, ui/screens.ts): every one's markup goes where
// play.html's `<!-- screens -->` line stands and every one's styles (`_<name>.scss`) where the stylesheets' index has
// its `// screens` line, each in its folder's name's order, so a new screen is a folder and touches no list.
const SCREENS = fileURLToPath(new URL('./src/ui/screens/', import.meta.url));
const SCREENS_HTML = /^ {2}<!-- screens -->$/m;
const SCREENS_SCSS = /^\/\/ screens$/m;
/** Each screen folder's files whose names `pick` takes, as paths from src/ui/screens/, in their folders' order. */
const screenFiles = (pick: (name: string) => boolean): string[] => readdirSync(SCREENS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .flatMap((dir) => readdirSync(`${SCREENS}${dir}`).filter(pick).sort().map((name) => `${dir}/${name}`));
/** Every screen's panels' markup, as play.html takes it. */
const screensHtml = (): string => screenFiles((name) => name.endsWith('.html'))
  .map((file) => readFileSync(`${SCREENS}${file}`, 'utf8').replace(/\r?\n$/, ''))
  .join('\n');
/** Every screen's stylesheet, `@use`d where the stylesheets' index asks (each found from its folder). */
const screensScss = (): string => screenFiles((name) => name.startsWith('_') && name.endsWith('.scss'))
  .map((file) => `@use '../screens/${file.replace(/\/_/, '/').replace(/\.scss$/, '')}';`)
  .join('\n') + '\n' + panelCss([...artifact, ...inProgress, ...trials], SMALL_VIEW, 'var(--ui, 1)');

/** The stylesheets' index with every screen's styles where its `// screens` line stands. */
const screenStyles = (): Plugin => ({
  name: 'screen-styles',
  enforce: 'pre',
  transform(code, id) {
    // (the dev server asks for it with a query, `?direct` from play.html's link: without its path alone matched, every
    // screen's styles were left out of the dev build, as the lab's pages showed)
    if (!slash(id).split('?')[0].endsWith('/src/ui/styles/index.scss')) return;
    return code.replace(SCREENS_SCSS, screensScss());
  },
});

// A build that keeps what it made (scripts/kept.ts) keeps the game's stylesheet too, a quarter of Vite's work and the
// same in nine builds of ten: taken as CSS, so Vite compiles nothing. No `url()` is in it (a picture's path would be
// read from the wrong folder), and one found there stops the build.
const STYLES = fileURLToPath(new URL('./src/ui/styles/', import.meta.url));
const keptStyles = (): Plugin => ({
  name: 'kept-styles',
  enforce: 'pre',
  apply: () => KEEPS,
  resolveId: (source) => source.endsWith('/src/ui/styles/index.scss') ? `${STYLES}index.css` : null,
  async load(id) {
    if (slash(id) !== slash(`${STYLES}index.css`)) return null;
    const index = readFileSync(`${STYLES}index.scss`, 'utf8').replace(SCREENS_SCSS, screensScss());
    const used = [...readdirSync(STYLES).filter((name) => name.endsWith('.scss')).sort().map((name) => STYLES + name),
      ...screenFiles((name) => name.endsWith('.scss')).map((name) => SCREENS + name)];
    const from = used.flatMap((file) => [slash(file), readFileSync(file)]);
    const css = await kept([madeBy('./kept.ts'), index, ...from], async () => {
      const { compileStringAsync } = await import('sass');
      const made = await compileStringAsync(index, { url: pathToFileURL(`${STYLES}index.scss`), loadPaths: [STYLES] });
      if (/url\((?!["']?data:)/.test(made.css)) {
        this.error('The game\'s stylesheet names a file: import it with the module that needs it');
      }
      return Buffer.from(made.css);
    });
    return css.toString();
  },
});
const htmlParts = (): Plugin => ({
  name: 'html-parts',
  transformIndexHtml: {
    order: 'pre',
    handler: (html: string) => html
      .replace(PART, (_line, id: string) => readFileSync(`${HTML_PARTS}${id}.html`, 'utf8').replace(/\r?\n$/, ''))
      .replace(SCREENS_HTML, () => screensHtml()),
  },
  // (a part changed reloads the page, as play.html itself does)
  handleHotUpdate({ file, server }) {
    const part = slash(file).startsWith(slash(HTML_PARTS));
    const screenPart = slash(file).startsWith(slash(SCREENS)) && file.endsWith('.html');
    if (!part && !screenPart) return;
    server.ws.send({ type: 'full-reload' });
    return [];
  },
});

const slash = (p: string): string => p.split('\\').join('/').toLowerCase();
// what the pause menu shows as the build: commit (a PR preview's head, set by its workflow) and time
function buildInfo(): { ref: string; time: string } {
  let sha = process.env.BUILD_SHA;
  try { sha ||= execSync('git rev-parse HEAD').toString().trim(); } catch { /* no git */ }
  const pr = process.env.BUILD_PR ? `PR #${process.env.BUILD_PR} · ` : '';
  return { ref: `${pr}${sha ? sha.slice(0, 7) : 'local'}`, time: new Date().toISOString() };
}
// A PR preview's build knows no commit or time (BUILD_STAMP=1): its pages set `STAMPED` before the game loads, from
// marks its image fills in after the build (server/game-preview/Dockerfile), so a push that changes none of the game's files
// (one in five) takes the last build of them as it is.
const STAMPED = 'globalThis.__LAST_STAND_BUILD__';
const STAMP = process.env.BUILD_STAMP === '1';
const BUILD = STAMP ? { ref: '@BUILD_REF@', time: '@BUILD_TIME@' } : buildInfo();
const buildStamp = (): Plugin => ({
  name: 'build-stamp',
  apply: () => STAMP,
  transformIndexHtml: () => [
    { tag: 'script', children: `${STAMPED} = ${JSON.stringify(BUILD)};`, injectTo: 'head-prepend' },
  ],
});

/** `version.json` beside the page, the build as `__BUILD__` has it: the pause menu reads it from the host to say whether
 *  it runs the newest build (src/ui/buildStatus.ts, #587). The dev server answers it too, with its own. */
function buildVersion(): Plugin {
  const source = JSON.stringify(BUILD);
  return {
    name: 'last-stand-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.split('?')[0].endsWith('/version.json')) return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(source);
      });
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source }); },
  };
}

// Vite builds each module worker independently. Keep the identical generated
// browser module in one content-addressed file for the page, workers and PWA.
// Emitted assets skip Vite's JS minifier. Strip generator comments (including
// documentation URLs) once for the whole build, before hashing the module.
let sharedBrowser: { input: string; source: string; file: string } | undefined;
function browserBindings(page: boolean): Plugin {
  const id = 'virtual:bulwark-browser';
  let file = '';
  return {
    name: 'shared-browser-bindings',
    apply: 'build',
    enforce: 'pre',
    transform(code, path) {
      if (!path.endsWith('/src/engine/pkg/bulwark.js')) return;
      const at = code.indexOf('// Generated browser bindings.');
      if (at < 0) throw Error('Missing generated Bulwark browser bindings');
      const input = code.slice(at);
      if (sharedBrowser?.input !== input) {
        const built = minifySync('bulwark-browser.js', input, { module: true });
        if (built.errors.length) throw Error(built.errors[0].message);
        const source = built.code;
        const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
        sharedBrowser = { input, source, file: 'bulwark-browser-' + hash + '.js' };
      }
      file = sharedBrowser.file;
      if (page) this.emitFile({ type: 'asset', fileName: 'assets/' + file, source: sharedBrowser.source });
      return code.slice(0, at) + `export * from '${id}';\n`;
    },
    resolveId(name) {
      if (name === id && file) return { id: './' + file, external: true };
    },
  };
}

// (four at a time: from 3.4 GB at the peak to 2.4, no slower; one at a time saves 0.2 more and takes 2 s longer)
const workerTurn = workerTurns(4);

export default defineConfig({
  base: './',              // relative asset paths so dist/ works on any static host (e.g. GitHub Pages)
  plugins: [browserBindings(true), htmlParts(), keptStyles(), screenStyles(), landingSkills(),
    bootScript('bootFullScreen', 'boot-fullscreen', 'installBootFullScreen();', 'head'),
    bootScript('loadingArt', 'boot-art', 'installLoadingArt();', 'body'),
    bulwarkTrees(), buildStamp(), buildVersion(), landingArt(), pwa(),
    {
      name: 'street-recording-urls', apply: 'serve', enforce: 'pre',
      resolveId(id, importer) {
        if (id === './streetFiles' && importer?.endsWith('/src/audio/streetClip.ts'))
          return normalizePath(fileURLToPath(new URL('./src/audio/streetFiles.dev.ts', import.meta.url)));
      },
    }],
  resolve: { alias: treeAliases },
  worker: { format: 'es', plugins: () => [browserBindings(false), bulwarkTrees(), workerTurn()] },
  // (a screen's styles, in its own folder, take the theme and the mixins by name as every other stylesheet does)
  css: { preprocessorOptions: { scss: { loadPaths: [fileURLToPath(new URL('./src/ui/styles/', import.meta.url))] } } },
  // (served from its source as it is, not pre-bundled: the dev server's pre-bundling is esbuild's and never meets the
  // stub above, so every dev boot fetched and decoded all of ez-tree's pictures)
  optimizeDeps: { exclude: ['ez-tree'] },
  // (`__DEV_TOOLS__`: the developer mode, src/dev, built in. Only a PR preview's Docker build sets BUILD_PREVIEW
  // (server/game-preview/Dockerfile); production's build doesn't, and its bundle has none of the mode)
  define: {
    // One invite for both pages and the game's menus, including the loading screen before scripts run.
    'import.meta.env.DISCORD_INVITE': JSON.stringify('https://discord.gg/m7Tyf8yKGt'),
    __BUILD__: STAMP ? STAMPED : JSON.stringify(BUILD),
    __DEV_TOOLS__: JSON.stringify(process.env.BUILD_PREVIEW === '1'),
  },
  build: {
    // (the music's chunks are always files, fetched as they play: a quiet one under the limit would be a data URL in the
    // bundle, downloaded by every visit)
    assetsInlineLimit: (file) => (file.endsWith('.webm') ? false : undefined),
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: ['index.html', 'heroes.html', 'pictures.html', 'play.html'].map((name) => fileURLToPath(new URL(name, import.meta.url))),
    },
  },
  // the tools' output is never the game's: the lab and stalls keep their browsers' profiles there (`tools/lab/out/tmp`),
  // and watched, a profile's locked file (its cookies) crashed the dev server with EBUSY as a lab command ran
  server: { port: 5173, open: false, watch: { ignored: ['**/tools/*/out/**'] } },
});

// Face harness: its Vite server and the lab's headless browser, and the analysis page that measures what the studio
// renders (tools/facelab/analysis: MediaPipe's landmarks, the comparison, the 3D rebuild, the sheets), all in the
// page: no Python. The page reads and writes the disk through a route of the harness's own (`/__facelab/file`), and
// takes MediaPipe's and onnxruntime's WebAssembly from their npm packages (`/__facelab/mediapipe`, `/__facelab/ort`).
import { createServer } from 'vite';
import { launchBrowser, lowerProcesses, useLocalTemp } from '../lab/node/browser.mjs';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, extname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
/** the face models' folder (`npm run facelab -- --setup`) */
export const MODELS = join(HERE, 'models');
// the WebAssembly the page loads, from the npm packages
const WASM_FOLDERS = {
  mediapipe: join(ROOT, 'node_modules/@mediapipe/tasks-vision/wasm'),
  ort: join(ROOT, 'node_modules/onnxruntime-web/dist'),
};
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
// what the dev server never watches: each run boots a fresh page (scratch, harness output, worktrees)
const IGNORED = ['**/.tmp/**', '**/.claude/**', '**/tools/facelab/**', '**/tools/lab/out/**', '**/tools/stalls/out/**',
  '**/dist/**'];
// MediaPipe's own log lines (its graph starting, its delegates), which say nothing of the analysis
const MEDIAPIPE_LOG = /^[WIE]\d{4} |^INFO: |^Graph successfully|gl_context/;
// the analysis page's packages, bundled as the server starts: found as the page imports them, Vite would bundle them
// then and reload the page under the harness
const ANALYSIS_DEPS = ['@mediapipe/tasks-vision', 'onnxruntime-web', 'delaunator'];

/**
 * A fresh Vite dev server (a long-running one serves stale modules after edits) and the lab's browser (Chromium in
 * its native headless mode, its profile under tools/facelab/out).
 * @returns {Promise<FacelabSession>}
 */
export async function startSession() {
  // (Vite's config merge can discard `watch: null`: those paths are excluded, and a worktree's links not followed)
  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    // (and the page's console kept off the server's output: the harness prints what the stages say itself)
    server: {
      port: 5198,
      strictPort: false,
      watch: { ignored: IGNORED, followSymlinks: false },
      forwardConsole: false,
    },
    optimizeDeps: { include: ANALYSIS_DEPS },
  });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  useLocalTemp(join(HERE, 'out'));
  const browser = await launchBrowser();
  return new FacelabSession(server, browser, url);
}

/** The harness's server and browser, and its analysis page once it's asked for. */
export class FacelabSession {
  constructor(server, browser, url) {
    this.server = server;
    this.browser = browser;
    this.url = url;
    this.analysisPage = null;
  }

  /** a new browser context of `size` square pixels */
  async newContext(size) {
    return this.browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  }

  /**
   * The analysis page, opened once: a page of its own with nothing of the game's, its stages' modules imported.
   * @returns {Promise<import('playwright-core').Page>}
   */
  async analysis() {
    if (this.analysisPage) return this.analysisPage;
    const context = await this.newContext(800);
    await context.route(`${this.url}__facelab/**`, (route) => answerRoute(route));
    const page = await context.newPage();
    page.on('console', (message) => {
      if (MEDIAPIPE_LOG.test(message.text())) return;
      // (a file a stage looks for and finds missing, an optional picture: its read gives null, as it should)
      if (message.text().startsWith('Failed to load resource') && message.text().includes('404')) return;
      if (message.type() === 'error' || message.type() === 'warning') console.error(`  (page) ${message.text()}`);
      else if (message.type() === 'log') console.log(message.text());
    });
    page.on('pageerror', (error) => console.error(`facelab: analysis page error: ${error}`));
    await page.goto(`${this.url}tools/facelab/analysis.html`, { timeout: 180000 });
    await lowerProcesses(this.browser);
    await page.evaluate(async (models) => {
      const stages = await import('/tools/facelab/analysis/index.ts');
      stages.useModels(models);
      window.__facelabStages = stages;
    }, MODELS);
    this.analysisPage = page;
    return page;
  }

  /**
   * A stage of the analysis page run with `options` (analysis/index.ts names them), its answer.
   * @param {string} stage
   * @param {unknown} options
   */
  async run(stage, options) {
    const page = await this.analysis();
    return page.evaluate(([name, given]) => window.__facelabStages[name](given), [stage, options]);
  }

  /** the browser and the server closed */
  async close() {
    await this.browser.close();
    await this.server.close();
  }
}

/** the harness's route: the WebAssembly from the packages, and files read from or written to the disk */
async function answerRoute(route) {
  const request = route.request();
  const address = new URL(request.url());
  const [, , kind, ...rest] = address.pathname.split('/');
  if (kind in WASM_FOLDERS) {
    const path = join(WASM_FOLDERS[kind], ...rest.map(decodeURIComponent));
    if (!existsSync(path)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, body: readFileSync(path), contentType: TYPES[extname(path)] ?? 'text/plain' });
  }
  if (kind !== 'file') return route.fulfill({ status: 404, body: '' });
  const path = address.searchParams.get('path');
  if (request.method() === 'POST') {
    mkdirSync(dirname(path), { recursive: true });
    const body = request.postDataBuffer() ?? Buffer.alloc(0);
    if (address.searchParams.get('append')) appendFileSync(path, body);
    else writeFileSync(path, body);
    return route.fulfill({ status: 200, body: 'ok' });
  }
  if (!existsSync(path)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ status: 200, body: readFileSync(path), contentType: 'application/octet-stream' });
}

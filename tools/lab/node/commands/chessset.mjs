// `npm run lab -- chessset`: the chess sets alone, drawn by the game's engine, its grade and its bloom with no game
// booted (page/chessset/), so a change to a piece is seen in seconds, on a machine with no GPU too.
import { existsSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { join, relative } from 'node:path';
import { OUT, REPO } from '../paths.mjs';
import { labError } from '../errors.mjs';

/** the sets and the views, as the page has them (page/chessset/stage.ts `SETS`, `VIEWS`) */
const SETS = ['tavern', 'odo', 'hollis', 'home', 'four'];
const VIEWS = ['seat', 'top', 'side', 'white', 'black', 'knights', 'corner'];
const PAGE = 'tools/lab/page/chessset';
/** how much brighter (of 255) bloom must make a block of pixels for it to count as glow, and the most of a view's blocks
 *  that may, in thousandths; a block's side in pixels (the grade's film grain moves a pixel by more than that alone) */
const GLOW = { least: 2, most: 8, block: 8 };
/** the views the glow is read in */
const GLOW_VIEWS = ['seat', 'white'];

/** A Vite server of the tree `root` (this one, or a commit exported by `--ab`). */
async function serve(root) {
  const { createServer } = await import('vite');
  const { exportedTreePaths } = await import('../commits.mjs');
  const server = await createServer({
    root,
    logLevel: 'error',
    configLoader: 'runner',
    configFile: join(root, 'vite.config.ts'),
    cacheDir: root === REPO ? join(OUT, 'vite-chessset') : join(root, '.lab-vite'),
    plugins: root === REPO ? [] : [exportedTreePaths(root, REPO)],
    server: { port: 5230, strictPort: false, hmr: false, fs: { strict: false }, watch: null, forwardConsole: false },
  });
  await server.listen();
  return server;
}

/** The brightness of each block of a PNG's pixels (`GLOW.block`), by the browser's own reading of it. */
const lumaOf = (page, png) => page.evaluate(async ([bytes, block]) => {
  const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${bytes}`)).blob());
  const canvas = new OffscreenCanvas(picture.width, picture.height), context = canvas.getContext('2d');
  context.drawImage(picture, 0, 0);
  const { data } = context.getImageData(0, 0, picture.width, picture.height);
  const wide = Math.ceil(picture.width / block), sums = new Array(wide * Math.ceil(picture.height / block)).fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const pixel = i / 4, x = pixel % picture.width, y = Math.floor(pixel / picture.width);
    sums[Math.floor(y / block) * wide + Math.floor(x / block)] += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
  }
  return sums.map((sum) => sum / block ** 2);
}, [png.toString('base64'), GLOW.block]);

/** One set on a page of its own, stood and ready to draw. */
class ChessPage {
  static async open(browser, server, set, options) {
    const context = await browser.newContext({ viewport: options.size, deviceScaleFactor: options.size.ratio ?? 1 });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(String(error?.stack ?? error)));
    const renderer = options.webgpu ? 'webgpu' : 'webgl2';
    await page.goto(`${server.resolvedUrls.local[0]}${PAGE}/index.html?driven&renderer=${renderer}`, { timeout: 120_000 });
    const ready = page.waitForFunction(() => window.__stageChess, null, { timeout: 120_000 });
    await ready.catch(() => { throw labError(`chessset: its page never loaded\n${errors.join('\n')}`); });
    await page.evaluate(async ([name, fen]) => { window.__set = await window.__stageChess(name, fen); }, [set, options.fen]);
    if (options.canary) await page.evaluate(() => window.__set.glow());
    return new ChessPage(context, page);
  }

  constructor(context, page) {
    this.context = context;
    this.page = page;
  }

  async picture(view, path) {
    await this.page.evaluate((name) => window.__set.draw(name), view);
    return this.page.screenshot(path ? { path } : {});
  }

  /** How many thousandths of `view` the bloom of the board and its pieces alone lights. */
  async glow(view) {
    await this.page.evaluate(() => window.__set.round(false));
    const lit = await lumaOf(this.page, await this.picture(view));
    await this.page.evaluate(() => window.__set.bloom(false));
    const plain = await lumaOf(this.page, await this.picture(view));
    await this.page.evaluate(() => { window.__set.bloom(true); window.__set.round(true); });
    return (lit.filter((luma, i) => luma - plain[i] >= GLOW.least).length / lit.length) * 1000;
  }
}

/** `set` drawn from a tree: its pictures' paths, and how much of it glows. */
async function drawn(browser, server, set, side, options) {
  const chess = await ChessPage.open(browser, server, set, options);
  try {
    const folder = join(OUT, 'chessset', side), pictures = [];
    mkdirSync(folder, { recursive: true });
    for (const view of options.views) {
      const path = join(folder, `${set}-${view}.png`);
      await chess.picture(view, path);
      pictures.push(path);
    }
    const glow = {};
    for (const view of GLOW_VIEWS) glow[view] = await chess.glow(view);
    return { set, side, pictures, glow };
  } finally {
    await chess.context.close();
  }
}

/** Says what each set drew, and answers how many glow past the limit. */
function report(results) {
  let failed = 0;
  for (const { set, side, pictures, glow } of results) {
    const read = Object.entries(glow).map(([view, share]) => `${view} ${share.toFixed(2)}`).join(', ');
    const over = side === 'here' && Object.values(glow).some((share) => share > GLOW.most);
    if (over) failed++;
    console.log(`${set}, ${side}: glow ${read} of a thousand parts of the view${over ? `, past ${GLOW.most}` : ''}`);
    for (const path of pictures) console.log(`  ${relative(process.cwd(), path)}`);
  }
  return failed;
}

/** `lab chessset`, as the command line reads it and runs it (node/commands/AGENTS.md). */
export default {
  summary: "the chess sets alone (Bertram's, Odo's, Hollis's, the Homestead's, the four-player tray), with their room's "
    + 'own lights, the game\'s engine, grade and bloom, and no game booted: pictures in seconds, on WebGL2, on a '
    + 'machine with no GPU too; `--open` keeps a page of it up to look round in',
  help: "the chess sets alone, lit by their own room's lights and drawn by the game's engine, grade and bloom at High "
    + "with no game booted: a picture a view in out/chessset, and how much of the set glows; --ab beside another "
    + "commit's; --open for a page to look round in",
  options: {
    set: { kind: 'list', choices: SETS, usage: SETS.join(','), help: 'the sets drawn (all of them)' },
    views: { kind: 'list', choices: VIEWS, usage: VIEWS.join(','), help: "the views: the chess screen's seat, top and side, and close ones (seat,top,white)" },
    fen: { kind: 'text', usage: '"r1bqk2r/..."', help: 'the position the pieces stand in (the start)' },
    size: { kind: 'screen', usage: 'WxH[@ratio]', help: 'the size of a picture (1600x900)' },
    ab: { kind: 'ref', usage: '[=ref]', help: "draw another commit's sets too (origin/main), through this tree's page" },
    webgpu: { kind: 'switch', help: 'draw on WebGPU, as most players do, and not on WebGL2 (a machine with no GPU takes minutes)' },
    open: { kind: 'switch', help: 'serve the page and say its address, till Ctrl+C: 1 to 7 a view each, drag to turn, wheel to come nearer, ?set= another set' },
    canary: { kind: 'switch', help: "light the board's jewels from within, as they once were: the glow must be caught" },
  },
  async run(asked) {
    const options = { ...asked, views: asked.views ?? ['seat', 'top', 'white'], size: asked.size ?? { width: 1600, height: 900 } };
    const server = await serve(REPO), servers = [server];
    if (options.open) {
      console.log(`${server.resolvedUrls.local[0]}${PAGE}/index.html?set=${options.set?.[0] ?? 'tavern'}&renderer=${options.webgpu ? 'webgpu' : 'webgl2'}`);
      await new Promise((resolve) => { process.once('SIGINT', resolve); });
      await server.close();
      return 0;
    }
    const { launchBrowser } = await import('../browser.mjs');
    const browser = await launchBrowser();
    try {
      const sides = [['here', server]];
      if (options.ab) {
        const { exportCommit } = await import('../commits.mjs');
        const { sha, dir } = exportCommit(REPO, OUT, options.ab === true ? 'origin/main' : options.ab);
        // (this tree's page in that one, whether or not it had one)
        if (existsSync(join(dir, PAGE))) rmSync(join(dir, PAGE), { recursive: true });
        cpSync(join(REPO, PAGE), join(dir, PAGE), { recursive: true });
        const other = await serve(dir);
        servers.push(other);
        sides.push([sha.slice(0, 8), other]);
      }
      const results = [];
      for (const set of options.set ?? SETS) {
        // (both sides at once: each is a page of its own)
        results.push(...await Promise.all(sides.map(([side, from]) => drawn(browser, from, set, side, options))));
      }
      const failed = report(results);
      if (options.canary) {
        if (failed) console.log('chessset: the canary was caught');
        else console.log('chessset: the canary was not caught');
        return failed ? 0 : 1;
      }
      return failed ? 1 : 0;
    } finally {
      await browser.close();
      for (const one of servers) await one.close();
    }
  },
};

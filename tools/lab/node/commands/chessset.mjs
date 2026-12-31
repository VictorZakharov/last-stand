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
/** how much brighter (of 255) bloom must make a block of pixels for it to
 * count as glow, and the most of a view's blocks
 *  that may, in thousandths; a block's side in pixels (the grade's film grain moves a pixel by more than that alone) */
const GLOW = { least: 2, most: 8, block: 8 };
/** how a set drawn from fewer triangles is judged: the parts of the board (blocks of `block` pixels a side) whose
 *  brightness is `least` of 255 or more apart, at `most` a share of those half a pixel's sway of the view changes with
 *  the set drawn whole (carving finer than a pixel lands otherwise on the pixels each frame he moves), and the
 *  triangles it must give up at least (a share) */
const FEWER = { least: 6, most: 0.6, block: 4, givesUp: 0.7 };
/** how far the view is turned aside for a set drawn whole to be held to itself (of a pixel) */
const SWAY = 0.5;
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
const lumaOf = (page, png, size = GLOW.block) =>
  page.evaluate(
    async ([bytes, block]) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${bytes}`)).blob());
      const canvas = new OffscreenCanvas(picture.width, picture.height),
        context = canvas.getContext('2d');
      context.drawImage(picture, 0, 0);
      const { data } = context.getImageData(0, 0, picture.width, picture.height);
      const wide = Math.ceil(picture.width / block),
        sums = new Array(wide * Math.ceil(picture.height / block)).fill(0);
      for (let i = 0; i < data.length; i += 4) {
        const pixel = i / 4,
          x = pixel % picture.width,
          y = Math.floor(pixel / picture.width);
        sums[Math.floor(y / block) * wide + Math.floor(x / block)] +=
          data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
      }
      return sums.map(sum => sum / block ** 2);
    },
    [png.toString('base64'), size]
  );

/** One set on a page of its own, stood and ready to draw. */
class ChessPage {
  static async open(browser, server, set, options) {
    const context = await browser.newContext({ viewport: options.size, deviceScaleFactor: options.size.ratio ?? 1 });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(String(error?.stack ?? error)));
    const renderer = options.webgpu ? 'webgpu' : 'webgl2';
    await page.goto(`${server.resolvedUrls.local[0]}${PAGE}/index.html?driven&renderer=${renderer}`, {
      timeout: 120_000,
    });
    const ready = page.waitForFunction(() => window.__stageChess, null, { timeout: 120_000 });
    await ready.catch(() => {
      throw labError(`chessset: its page never loaded\n${errors.join('\n')}`);
    });
    await page.evaluate(
      async ([name, fen]) => {
        window.__set = await window.__stageChess(name, fen);
      },
      [set, options.fen]
    );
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
    await this.page.evaluate(() => {
      window.__set.bloom(true);
      window.__set.round(true);
    });
    return (lit.filter((luma, i) => luma - plain[i] >= GLOW.least).length / lit.length) * 1000;
  }

  /** The set drawn from every triangle, twice, and from fewer, from where the game first draws it so (`near`: from
   *  the seat): the triangles of each, how many thousandths of the board's part look otherwise (and between the two
   *  alike, `itself`), and the pictures' paths; none where the tree draws no set from fewer. */
  async fewer(near, folder, set) {
    if (!await this.page.evaluate(() => window.__set.drawsFewer())) return null;
    const sides = [];
    for (const [few, aside] of [[false, 0], [false, SWAY], [true, 0]]) {
      const read = await this.page.evaluate((asked) => window.__set.fewer(...asked), [few, near, aside]);
      const name = few ? 'fewer' : aside ? 'swayed' : 'every';
      const path = join(folder, `${set}-${near ? 'seat' : 'line'}-${name}.png`);
      // (one part for all: the swayed view's own may start a pixel over, and every pixel read as moved)
      const clip = sides[0]?.part ?? read.part;
      const luma = await lumaOf(this.page, await this.page.screenshot({ path, clip }), FEWER.block);
      sides.push({ ...read, path, luma });
    }
    const [every, swayed, fewer] = sides;
    const apart = (from, to) =>
      (from.luma.filter((luma, i) => Math.abs(luma - to.luma[i]) >= FEWER.least).length / from.luma.length) * 1000;
    return { every, fewer, share: apart(every, fewer), sway: apart(every, swayed) };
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
    const fewer = await chess.fewer(options.canary === true, folder, set);
    return { set, side, pictures, glow, fewer };
  } finally {
    await chess.context.close();
  }
}

/** Whether a set's fewer triangles show, or give up too few. */
const fewerWrong = ({ every, fewer, share, sway }) =>
  share > sway * FEWER.most || fewer.triangles > every.triangles * (1 - FEWER.givesUp);

/** What a set drawn from fewer triangles read, in a line. */
function fewerLine(read) {
  const { every, fewer, share, sway } = read;
  const against = `${sway.toFixed(1)} whole, the view swayed ${SWAY} of a pixel`;
  return `  from ${fewer.triangles} triangles for ${every.triangles} where a pixel is ${fewer.pixelMm.toFixed(1)} mm: `
    + `${share.toFixed(1)} of a thousand parts of the board look otherwise (${against})`
    + (fewerWrong(read) ? ': WRONG' : '');
}

/** Says what each set drew, and answers how many glow past the limit and how many show their fewer triangles. */
function report(results) {
  let failed = 0, shown = 0;
  for (const { set, side, pictures, glow, fewer } of results) {
    const read = Object.entries(glow).map(([view, share]) => `${view} ${share.toFixed(2)}`).join(', ');
    const over = side === 'here' && Object.values(glow).some((share) => share > GLOW.most);
    if (over) failed++;
    console.log(`${set}, ${side}: glow ${read} of a thousand parts of the view${over ? `, past ${GLOW.most}` : ''}`);
    if (fewer) {
      if (side === 'here' && fewerWrong(fewer)) shown++;
      console.log(fewerLine(fewer));
      pictures.push(fewer.every.path, fewer.fewer.path);
    }
    for (const path of pictures) console.log(`  ${relative(process.cwd(), path)}`);
  }
  return { failed, shown };
}

/** `lab chessset`, as the command line reads it and runs it (node/commands/AGENTS.md). */
export default {
  summary:
    "the chess sets alone (Bertram's, Odo's, Hollis's, the Homestead's, the four-player tray), with their room's " +
    "own lights, the game's engine, grade and bloom, and no game booted: pictures in seconds, on WebGL2, on a " +
    'machine with no GPU too; `--open` keeps a page of it up to look round in',
  help:
    "the chess sets alone, lit by their own room's lights and drawn by the game's engine, grade and bloom at High " +
    'with no game booted: a picture a view in out/chessset, and how much of the set glows; --ab beside another ' +
    "commit's; --open for a page to look round in",
  options: {
    set: { kind: 'list', choices: SETS, usage: SETS.join(','), help: 'the sets drawn (all of them)' },
    views: {
      kind: 'list',
      choices: VIEWS,
      usage: VIEWS.join(','),
      help: "the views: the chess screen's seat, top and side, and close ones (seat,top,white)",
    },
    fen: { kind: 'text', usage: '"r1bqk2r/..."', help: 'the position the pieces stand in (the start)' },
    size: { kind: 'screen', usage: 'WxH[@ratio]', help: 'the size of a picture (1600x900)' },
    ab: {
      kind: 'ref',
      usage: '[=ref]',
      help: "draw another commit's sets too (origin/main), through this tree's page",
    },
    webgpu: {
      kind: 'switch',
      help: 'draw on WebGPU, as most players do, and not on WebGL2 (a machine with no GPU takes minutes)',
    },
    open: {
      kind: 'switch',
      help: 'serve the page and say its address, till Ctrl+C: 1 to 7 a view each, drag to turn, wheel to come ' +
        'nearer, ?set= another set',
    },
    canary: {
      kind: 'switch',
      help: "light the board's jewels from within, as they once were, and draw the set from fewer triangles at the "
        + 'seat: both must be caught',
    },
  },
  async run(asked) {
    const options = {
      ...asked,
      views: asked.views ?? ['seat', 'top', 'white'],
      size: asked.size ?? { width: 1600, height: 900 },
    };
    const server = await serve(REPO),
      servers = [server];
    if (options.open) {
      console.log(
        `${server.resolvedUrls.local[0]}${PAGE}/index.html?set=${options.set?.[0] ?? 'tavern'}&renderer=` +
        `${options.webgpu ? 'webgpu' : 'webgl2'}`
      );
      await new Promise(resolve => {
        process.once('SIGINT', resolve);
      });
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
      const { failed, shown } = report(results);
      if (options.canary) {
        console.log(`chessset: the glow's canary was ${failed ? '' : 'not '}caught`);
        console.log(`chessset: the fewer triangles' canary was ${shown ? '' : 'not '}caught`);
        return failed && shown ? 0 : 1;
      }
      return failed + shown ? 1 : 0;
    } finally {
      await browser.close();
      for (const one of servers) await one.close();
    }
  },
};

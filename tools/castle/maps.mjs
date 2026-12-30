// `npm run castle -- maps`: the minimap's own maps of Highwarden (src/world/castle/map/) painted alone in seconds, no
// game or engine booted: each floor as a PNG in out/, with how many steps it takes and the longest of them, as each is
// a part of a frame of his walking in. Indoors the plan alone: the engine's picture is laid between its walls in play.
// `maps sheets` paints the large map (M) instead, as it's unfolded with him on each floor: a worker's work in play, so
// its steps are said and not held to a frame's.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chromium } from 'playwright-core';
import { rolldown } from 'rolldown';
import { REPO } from '../lab/node/paths.mjs';
import { OUT } from './runs.mjs';

/** what each place is called, and how many of its floors paint a map (the ward's walls are on its one) */
const FLOORS = { ward: 1, keep: 2, high: 1, cellars: 1 };
/** the most a step may take of a frame (ms), and how many times a floor is painted: a step's time is
 *  its least of them, as a busy PC doubles any one */
const STEP_MOST = 7;
const PAINTED = 4;

/** The maps' modules in one script for a page: what Vite would give them (its globs, its base) stood in for. */
async function bundled() {
  const bundle = await rolldown({
    input: join(REPO, 'tools/castle/mapsPage.ts'),
    platform: 'browser',
    logLevel: 'silent',
    moduleTypes: { '.wasm': 'empty', '.webp': 'empty', '.png': 'empty' },
    transform: {
      define: {
        'import.meta.glob': '__glob',
        'import.meta.env.DEV': 'true',
        'import.meta.env.BASE_URL': '"/"',
        'import.meta.url': '"http://localhost/"',
      },
    },
  });
  const { output } = await bundle.generate({
    format: 'iife',
    codeSplitting: false,
    banner: 'var __glob = () => ({});',
  });
  return output[0].code;
}

/** how many of a painting's longest steps are said */
const LONGEST_SAID = 3;
/** A floor's painting in words. */
function stepsSaid({ side, steps }) {
  const whole = steps.reduce((sum, took) => sum + took, 0);
  const longest = steps.map((took, nth) => ({ took, nth: nth + 1 })).sort((one, other) => other.took - one.took);
  const named = longest.slice(0, LONGEST_SAID).map(({ took, nth }) => `${took.toFixed(1)} (step ${nth})`);
  return `${side} px across, ${steps.length} steps in ${whole.toFixed(0)} ms, longest ${named.join(', ')}`;
}

/** Which of `steps` were too long, each by its number and what it took ('' for none). */
const longSteps = (steps) => steps
  .map((took, nth) => ({ took, nth: nth + 1 }))
  .filter(({ took }) => took > STEP_MOST)
  .map(({ took, nth }) => `${nth} (${took.toFixed(0)})`)
  .join(', ');

/** `painted`'s picture written to `file`. */
function writePicture(file, { png }) {
  writeFileSync(file, Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
}

/** the engine's module, which outlines the large map's letters */
const ENGINE = join(REPO, 'src/engine/pkg/bulwark_bg.wasm');

/** The large map with him on each floor of each place, a page a place at once. */
async function paintSheets(browser, code, say) {
  const engine = readFileSync(ENGINE).toString('base64');
  await Promise.all(Object.entries(FLOORS).map(async ([name, floors]) => {
    const page = await browser.newPage();
    await page.addScriptTag({ content: code });
    await page.evaluate((base64) => window.loadEngine(base64), engine);
    for (let nth = 0; nth < floors; nth++) {
      const painted = await page.evaluate(([place, floor]) => window.paintSheet(place, floor), [name, nth]);
      const file = join(OUT, `sheet-${name}-${nth + 1}.png`);
      writePicture(file, painted);
      say(`the large map from ${name}, floor ${nth + 1}: ${stepsSaid(painted)}: ${relative(REPO, file)}`);
    }
  }));
}

/** The maps of `names` (every place's when empty) painted; whether every step was short enough. */
export async function paintMaps(names, say) {
  const sheets = names.includes('sheets');
  if (sheets && names.length > 1) throw new Error('castle: maps: `sheets` paints every place, and takes no other name');
  const unknown = sheets ? undefined : names.find((name) => !(name in FLOORS));
  if (unknown) throw new Error(`castle: maps: no place "${unknown}" (${Object.keys(FLOORS).join(', ')}, sheets)`);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  let clean = true;
  try {
    const code = await bundled();
    if (sheets) {
      await paintSheets(browser, code, say);
      return clean;
    }
    const page = await browser.newPage();
    await page.addScriptTag({ content: code });
    for (const name of names.length ? names : Object.keys(FLOORS)) {
      for (let nth = 0; nth < FLOORS[name]; nth++) {
        const painted = await page.evaluate(([place, floor]) => window.paintMap(place, floor), [name, nth]);
        for (let again = 1; again < PAINTED; again++) {
          const { steps } = await page.evaluate(([place, floor]) => window.paintMap(place, floor), [name, nth]);
          painted.steps = painted.steps.map((took, step) => Math.min(took, steps[step]));
        }
        const file = join(OUT, `map-${name}-${nth + 1}.png`);
        writePicture(file, painted);
        say(`${name}, floor ${nth + 1}: ${stepsSaid(painted)}: ${relative(REPO, file)}`);
        const long = longSteps(painted.steps);
        if (!long) continue;
        clean = false;
        say(`FAILED: ${name}, floor ${nth + 1}: steps over ${STEP_MOST} ms: ${long}`);
      }
    }
  } finally {
    await browser.close();
  }
  return clean;
}

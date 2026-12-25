// `lab minimap --redraws`: what the minimap draws again when a prop breaks and when its zoom steps, counted as the
// canvas is asked for it, and its pictures kept of props and trees held to the same drawn afresh. From the owner:
// "why is minimap draw 12700 calls ?", "fix the minimap and identify similar issue with all HUD we have in game". One
// prop breaking drew every prop again (12,800 calls, a frame of 94 to 114 ms), and each step of the zoom the whole
// village or every prop. `--canary` draws everything afresh (`MINIMAP_STAMPS.off`), which both counts must catch, and
// keeps each prop's picture too small (`tight`) and paints half of the patch where a prop broke (`short`), which the
// pictures must.
import { G } from '../../../src/state';
import type { Obstacle } from '../../../src/types';
import type { BiomeId } from '../../../src/data/biomes';
import { breakProp } from '../../../src/world/destructible';
import { drawArenaOnMinimap } from '../../../src/ui/minimapArena';
import { canvasOf, readCtx2d } from '../../../src/core/textures';
import { standAt } from './draws';
import type { Lab } from './lab';

/** The game's holds and its zoom, where the commit has them (an A/B's other side has no stamps). */
interface Stamps { MINIMAP_STAMPS: { off: boolean; tight: boolean; short: boolean } }
const STAMPS = Object.values(import.meta.glob<Stamps>('../../../src/ui/minimapStamps.ts', { eager: true }))[0];
interface Zoom { setMinimapAcross(metres: number): void }
const ZOOM = Object.values(import.meta.glob<Zoom>('../../../src/ui/minimapZoom.ts', { eager: true }))[0];

type Prop = NonNullable<Obstacle['prop']>;

/** the most canvas calls of one frame as a prop breaks (the patch it stood in: 80 to 100, where the Thornwood's
 *  props alone drawn afresh are some 2,000) and as the zoom steps (the marks over a kept picture) */
const BREAK_MOST = 400;
const ZOOM_MOST = 1500;
/** the metres across stepped through, from the whole place in */
const STEPS = [Infinity, 50, 40, 32, 25.6, 20.5, 16.4];
/** frames for a change to reach the minimap, and for the place to settle first */
const SHOWS = 30;
const SETTLES = 90;
/** the pictures held to each other: their size (px), and the most pixels of them that may differ by over `LEVELS_NEAR`
 *  levels (a picture laid is blended once more than its strokes, so a few of its edges do; one cut short, thousands) */
const SHEET = 1536;
const PIXELS_MOST = 300;
const LEVELS_NEAR = 4;

/** What the redraws found. */
export interface Redraws { lines: string[]; problems: string[] }

/** Runs `act` with every call of a 2D canvas counted: the most of any one frame `lab.step` ran in it. */
async function mostCalls(lab: Lab, act: () => void): Promise<number> {
  const proto = CanvasRenderingContext2D.prototype;
  const kept = Object.getOwnPropertyDescriptors(proto);
  let calls = 0;
  for (const [name, own] of Object.entries(kept)) {
    if (name === 'constructor' || typeof own.value !== 'function') continue;
    const drawn = own.value as (...given: unknown[]) => unknown;
    Object.defineProperty(proto, name, { ...own, value(this: unknown, ...given: unknown[]) {
      calls++;
      return drawn.apply(this, given);
    } });
  }
  let most = 0;
  try {
    act();
    for (let frame = 0; frame < SHOWS; frame++) {
      calls = 0;
      await lab.step(1);
      most = Math.max(most, calls);
    }
  } finally {
    Object.defineProperties(proto, kept);
  }
  return most;
}

/** The most calls of a frame as the zoom steps through `STEPS` where the hero stands. */
async function zoomCalls(lab: Lab, planted: boolean): Promise<number> {
  // (each stepped to once before: its pictures are painted under the loading bar, which the lab goes in without)
  if (!planted) for (const metres of STEPS) await mostCalls(lab, () => ZOOM.setMinimapAcross(metres));
  let most = 0;
  for (const metres of STEPS) most = Math.max(most, await mostCalls(lab, () => ZOOM.setMinimapAcross(metres)));
  return most;
}

/** The battleground's picture as the minimap has it, on a sheet of its own; with `afresh` painted again whole, no
 *  prop laid from its kept picture. */
function sheet(afresh: boolean): Uint8ClampedArray {
  if (STAMPS) STAMPS.MINIMAP_STAMPS.off = afresh;
  const c = readCtx2d(canvasOf(SHEET, SHEET));
  c.scale(SHEET / 200, SHEET / 200);
  c.translate(100, 100);
  drawArenaOnMinimap(c, 200, 200 / 64);
  if (STAMPS) STAMPS.MINIMAP_STAMPS.off = false;
  return c.getImageData(0, 0, SHEET, SHEET).data;
}

/** How two sheets differ: the most (levels), and how many pixels differ by more than `LEVELS_NEAR`. */
function sheetsOff(afresh: Uint8ClampedArray, laid: Uint8ClampedArray): { most: number; pixels: number } {
  let most = 0;
  let pixels = 0;
  for (let at = 0; at < afresh.length; at += 4) {
    const off = Math.max(...[0, 1, 2].map((part) => Math.abs(afresh[at + part] - laid[at + part])));
    most = Math.max(most, off);
    if (off > LEVELS_NEAR) pixels++;
  }
  return { most, pixels };
}

/** How the picture laid from the props' kept pictures differs from it painted afresh. */
function pictureOff(): { most: number; pixels: number } {
  const afresh = sheet(true);
  return sheetsOff(afresh, sheet(false));
}

/** How the picture differs from it painted afresh once `prop` has broken and only its patch was painted. */
function patchOff(prop: Prop): { most: number; pixels: number } {
  // (all of it laid anew first, whatever was held before)
  sheet(true);
  sheet(false);
  breakProp(prop);
  const patched = sheet(false);
  return sheetsOff(sheet(true), patched);
}

/** The props of the fight still whole. */
function wholeProps(): Prop[] {
  return [...new Set(G.arena.obstacles.flatMap((each) => (each.prop && !each.prop.broken ? [each.prop] : [])))];
}

/** One round: `where`'s zoom, and in a fight a prop broken and the pictures. */
async function redrawsAt(lab: Lab, biome: BiomeId, village: boolean, planted: boolean, found: Redraws): Promise<void> {
  const where = village ? 'the village' : `the ${biome}`;
  const tag = planted ? ' (planted)' : '';
  const say = (what: string, most: number, limit: number): void => {
    if (!planted) found.lines.push(`${where}, ${what}: ${most} calls in a frame at most`);
    if (most > limit) found.problems.push(`${where}, ${what}: ${most} canvas calls in a frame, over ${limit}${tag}`);
  };
  say('the zoom stepped', await zoomCalls(lab, planted), ZOOM_MOST);
  if (village) return;
  const [prop, next] = wholeProps();
  if (!prop || !next) throw new Error(`lab: minimap: no two props to break in ${where}`);
  say('a prop broken', await mostCalls(lab, () => breakProp(prop)), BREAK_MOST);
  const held = STAMPS?.MINIMAP_STAMPS;
  const judge = (what: string, off: { most: number; pixels: number }): void => {
    if (!planted) found.lines.push(`${where}, ${what}: within ${off.most} levels of it painted afresh, ${off.pixels} `
      + `pixels over ${LEVELS_NEAR}`);
    if (off.pixels > PIXELS_MOST) {
      found.problems.push(`${where}, ${what}: ${off.pixels} pixels off it painted afresh${tag}`);
    }
  };
  if (planted && held) held.tight = true;
  judge("the props' kept pictures", pictureOff());
  if (planted && held) Object.assign(held, { tight: false, short: true });
  judge('the patch where a prop broke', patchOff(next));
  if (planted && held) held.short = false;
}

/** The redraws read in both battlegrounds and the village; with `canary` each again as it was. */
export async function minimapRedraws(lab: Lab, canary: boolean): Promise<Redraws> {
  const found: Redraws = { lines: [], problems: [] };
  for (const [biome, village] of [['crypt', false], ['forest', false], ['crypt', true]] as const) {
    await standAt(lab, { biome, view: 'third', village });
    lab.drawing = true;
    await lab.step(SETTLES);
    await redrawsAt(lab, biome, village, false, found);
    if (!canary || !STAMPS) continue;
    STAMPS.MINIMAP_STAMPS.off = true;
    try {
      await redrawsAt(lab, biome, village, true, found);
    } finally {
      STAMPS.MINIMAP_STAMPS.off = false;
    }
  }
  return found;
}

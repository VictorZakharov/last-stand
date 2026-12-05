// `lab foeplates` (#964): the library's bestiary plates (src/world/foePlate.ts), one for every foe that can be studied.
// Each foe's plate is drawn flat as the game draws it, from the guide's picture of its own model, and read off its
// layout: every foe has its words, every part named finds the figure's edge, and each part's line is short, near
// level, and crosses none of the figure (read against the picture's matte). Then the plate as it hangs in the library
// (`foePlatesRoom.ts`): its sharpness and its words' size and contrast where the player reads it. `--canary` starts
// each part's line at the figure's middle and writes the plate at the old hand-drawn plate's size, 600 by 700.
import type { Lab, Pictured, Report, Tile } from './lab';
import { realWait } from './lab';
import { INSIGHT_DEFS } from '../../../src/data/insights';
import { FOE_PLATES } from '../../../src/data/foePlates';
import type { EnemyId } from '../../../src/data/enemies';
import { portraitAlone, portraitMade } from '../../../src/ui/guide/portraits';
import { engravingSource, type Source } from '../../../src/world/foeEngraving';
import {
  drawFoePlate, PAGE, plateLayout, platePlant, PLATE_PAD, type PartLaid, type Placed,
} from '../../../src/world/foePlate';
import { parchment } from '../../../src/world/rooms';
import { canvasOf as canvasSized, ctx2d } from '../../../src/core/textures';
import { platesInRoom } from './foePlatesRoom';

/** What `lab foeplates` asks: its canary. */
export interface FoePlatesOptions { canary: boolean }

/** how long a foe's picture may take to be made (ms of the browser's own time) */
const PICTURE_MS = 60_000;
/** a part's line: the most it may run (page px), the most it may slope off level (rad), and how far from its dot the
 *  figure is looked for along it (page px: the dot sits a few px into the figure's edge) */
const LEADER = { longest: 220, steepest: 0.45, from: 7 };
/** the matte's value counted as the figure under a line */
const UNDER = 0.5;
/** the most of a line's length that may lie over the figure (page px) */
const OVER_MOST = 2;
/** the problems the canary's line from the middle must raise, by their start */
const CROSS_SAID = 'crosses the figure';

/** Frames on, with a little of the browser's own time each, till `foe`'s picture is made (the guide's). */
async function pictureOf(lab: Lab, foe: EnemyId): Promise<HTMLCanvasElement> {
  const giveUp = window.__labClock.realNow() + PICTURE_MS;
  void portraitAlone(foe);
  while (!portraitMade(foe)) {
    if (window.__labClock.realNow() > giveUp) throw new Error(`lab: foeplates: the picture of ${foe} was never made`);
    await lab.step(1);
    await realWait(5);
  }
  return portraitMade(foe)!;
}

/** `foe`'s plate drawn flat as the game draws it, on a canvas of the page's size. */
function drawnFlat(foe: EnemyId, source: Source | null): HTMLCanvasElement {
  const canvas = canvasSized(PAGE.w, PAGE.h);
  const cx = ctx2d(canvas);
  parchment(cx, PAGE.w, PAGE.h, 91);
  drawFoePlate(cx, PAGE.w, PAGE.h, foe, source);
  return canvas;
}

/** The matte under the page's point (x, y), as the figure is placed. */
function matteAt(source: Source, at: Placed, x: number, y: number): number {
  const { grids, box } = source;
  const sx = Math.floor(box.x + (x - at.x - PLATE_PAD) / at.scale);
  const sy = Math.floor(box.y + (y - at.y - PLATE_PAD) / at.scale);
  if (sx < 0 || sy < 0 || sx >= grids.w || sy >= grids.h) return 0;
  return grids.alpha[sy * grids.w + sx];
}

/** How much of a part's line lies over the figure (page px), from `LEADER.from` past its dot. */
function overFigure(source: Source, at: Placed, part: PartLaid): number {
  const [x0, y0] = part.from;
  const [x1, y1] = part.to;
  const length = Math.hypot(x1 - x0, y1 - y0);
  let over = 0;
  for (let d = LEADER.from; d <= length; d++) {
    const t = d / length;
    if (matteAt(source, at, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) > UNDER) over++;
  }
  return over;
}

/** One foe's plate read off its layout: its words, each part found and its line judged. */
function judgedLayout(foe: EnemyId, source: Source, lines: string[], problems: string[]): void {
  const words = FOE_PLATES[foe];
  if (!words) {
    problems.push(`${foe}: no words for its plate (data/foePlates.ts)`);
    return;
  }
  const layout = plateLayout(ctx2d(canvasSized(4, 4)), foe, source);
  const at = layout.figure!;
  const inner = { left: PAGE.border.inner, right: PAGE.w - PAGE.border.inner };
  if (layout.title.box.left < inner.left || layout.title.box.right > inner.right) {
    problems.push(`${foe}: its title runs past the plate's border`);
  }
  if (layout.parts.length < words.parts.length) {
    const found = new Set(layout.parts.map((p) => p.text));
    const lost = words.parts.filter((p) => !found.has(p.text)).map((p) => p.text);
    problems.push(`${foe}: no edge of the figure found for ${lost.join(', ')}`);
  }
  const said: string[] = [];
  for (const part of layout.parts) {
    const length = Math.hypot(part.to[0] - part.from[0], part.to[1] - part.from[1]);
    const slope = Math.abs(Math.atan2(part.to[1] - part.from[1], Math.abs(part.to[0] - part.from[0])));
    const over = overFigure(source, at, part);
    said.push(`${part.text} ${length.toFixed(0)} px${slope > 0.05 ? ` at ${(slope * 180 / Math.PI).toFixed(0)}°` : ''}`
      + `${over ? `, ${over} px over it` : ''}`);
    if (over > OVER_MOST) problems.push(`${foe}: the line to "${part.text}" ${CROSS_SAID} for ${over} px`);
    if (length > LEADER.longest) problems.push(`${foe}: the line to "${part.text}" runs ${length.toFixed(0)} px`);
    if (slope > LEADER.steepest) {
      problems.push(`${foe}: the line to "${part.text}" slopes ${(slope * 180 / Math.PI).toFixed(0)}° off level`);
    }
    if (part.box.left < inner.left || part.box.right > inner.right) {
      problems.push(`${foe}: "${part.text}" runs past the plate's border`);
    }
  }
  lines.push(`  ${foe}: "${layout.title.lines[0]}" at ${layout.title.size} px, the figure ${at.width.toFixed(0)}x`
    + `${at.height.toFixed(0)} px (${at.scale.toFixed(2)} px a picture's pixel); parts: ${said.join('; ')}`);
}

/** A plate as a picture's tile, under its foe's id. */
function tileOf(foe: EnemyId, canvas: HTMLCanvasElement): Tile {
  return { view: foe, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** Every foe's plate laid out and judged, drawn flat; the canary's lines from the middle must be caught. */
async function platesFlat(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<{
  moments: Pictured[]; sources: Map<EnemyId, Source>;
}> {
  const foes = Object.keys(INSIGHT_DEFS) as EnemyId[];
  const sources = new Map<EnemyId, Source>();
  const tiles: Tile[] = [];
  lines.push(`the plates, ${foes.length} foes (page ${PAGE.w}x${PAGE.h} px):`);
  for (const foe of foes) {
    const source = engravingSource(await pictureOf(lab, foe));
    if (!source) {
      problems.push(`${foe}: its picture shows nothing to engrave`);
      continue;
    }
    sources.set(foe, source);
    judgedLayout(foe, source, lines, problems);
    tiles.push(tileOf(foe, drawnFlat(foe, source)));
  }
  for (const foe of foes) if (!FOE_PLATES[foe]) problems.push(`${foe} can be studied and has no plate's words`);
  const moments: Pictured[] = [];
  for (let k = 0; k < tiles.length; k += 5) {
    moments.push({ label: `foeplates-flat-${k / 5 + 1}`, tiles: tiles.slice(k, k + 5),
      notes: [`the plates flat: ${foes.slice(k, k + 5).join(', ')}`] });
  }
  if (canary) {
    platePlant.fromMiddle = true;
    const found: string[] = [];
    try {
      for (const [foe, source] of sources) judgedLayout(foe, source, [], found);
    } finally {
      platePlant.fromMiddle = false;
    }
    const caught = found.filter((p) => p.includes(CROSS_SAID)).length;
    lines.push(`the canary: each part's line from the figure's middle, ${caught} lines caught crossing it`);
    if (caught < sources.size) problems.push(`the canary: lines from the figure's middle went uncaught (${caught})`);
  }
  return { moments, sources };
}

/** `lab foeplates`: every plate flat and judged, then the plate in the library where it's read. */
export async function foePlates(lab: Lab, options: FoePlatesOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const flat = await platesFlat(lab, options.canary, lines, problems);
  const room = await platesInRoom(lab, options.canary, lines, problems);
  return { text: lines.join('\n'), problems, moments: [...flat.moments, ...room] };
}

// `lab knownlands`: the library's framed chart of the Known Lands (src/world/knownLands.ts, Kenneth's own map), read
// where the player reads it: stood before it, through the eyes and over the shoulder pulled in close, at every
// quality level. Read there: whether the picture was on the wall as the room was built (nothing to pop in); its
// sharpness, the chart's texels to each of the screen's pixels it covers (under one it's drawn blurred); and what the
// room's light does to its colour: the frame as drawn against the same frame with the chart lit by its own glow alone
// (its colour black), its warmth (red over blue) and brightness. Read against the picture's own, through the eyes
// it's warmer and dimmer with no room light at all (the grade's warm highlights, the eye adapting to a screen it
// fills), which is said beside. Pictured close and with the wall round it. Its
// canaries: the chart written at half its size (blurred),
// and its material tinted the firelight's orange (washed).
import { Mesh, Vec3, type Texture } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { screenArea } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { outsideOf } from '../../../src/data/houses';
import type { QualityLevel } from '../../../src/data/quality';
import { useQuality } from '../../../src/core/quality';
import { enterRoom } from '../../../src/game/rooms';
import { groundHeight } from '../../../src/world/ground';
import { canvasOf, ctx2d } from '../../../src/core/textures';
import { readOpaque } from './pixels';
import { intoView } from './insightsEyes';
import { levelDrawn } from './levelDrawn';
import { drawnWhole } from './gpuTurns';
import { libraryMapsPlant, libraryMapsRead, type LibraryMap } from './libraryMaps';

/** What `lab knownlands` asks: its canary. */
export interface KnownLandsOptions { canary: boolean }

/** the chart's module where the commit has it (an A/B's older commit drew its chart by hand) */
const CHART_MODULE = import.meta.glob<{ knownLands: { mesh: Mesh | null; pictured: boolean; shownBare?: boolean } }>(
  '../../../src/world/knownLands.ts', { eager: true });
/** the hand-drawn chart's canvas, how it's found where the module isn't */
const OLD_CANVAS = { w: 320, h: 400 };
/** the levels it's read at */
const LEVELS: QualityLevel[] = ['high', 'medium', 'low', 'verylow'];
/** how far before the chart he stands (m: the armchair before it leaves a body no further out), the frames a stand
 * settles for, those the eye adapts in after a view's change, and the rounds the camera is aimed in */
const BEFORE = 1.05;
const ADAPT = 180;
const SETTLE = 10;
const AIM_ROUNDS = 6;
/** wheel notches enough to pull the camera over the shoulder in to its closest */
const CLOSEST_NOTCHES = 30;
/** the least texels a screen's pixel where it's read */
const SHARP_LEAST = 1;
/** the part of the chart its colour is read over (u, v: 0 to 1 from its top left): its right half inside its
 *  border, clear of the bow and the hand through the eyes, which stand over its left */
const READ = { left: 0.5, top: 0.12, right: 0.88, bottom: 0.88 };
/** what the room's light may do: its warmth (red over blue, of the brightness) no more than this over the chart lit
 *  by its glow alone, its brightness no more than these times that; and the chart as drawn no darker than this of
 *  the picture's own */
const COLOUR = { warmer: 0.12, brightest: 1.5, darkest: 0.4 };
/** the most the chart may take on the GPU with its mips (MB: 1024 by 1304 is 6.8) */
const CHART_BUDGET_MB = 7;
/** the canary's tint, the firelight's orange */
const ORANGE = 0xff9a40;

/** The chart's mesh: the module's, else the hand-drawn chart's, found by its canvas. */
function chartMesh(): Mesh {
  const module = Object.values(CHART_MODULE)[0];
  if (module?.knownLands.mesh) return module.knownLands.mesh;
  let found: Mesh | null = null;
  G.scene.traverse((object) => {
    const image = ((object as Mesh).material as { map?: Texture } | undefined)?.map?.image as HTMLCanvasElement;
    if (image?.width === OLD_CANVAS.w && image.height === OLD_CANVAS.h) found = object as Mesh;
  });
  if (!found) throw new Error('lab: knownlands: the library has no chart hung');
  return found;
}

/** The chart's map. */
const chartMap = (): Texture => (chartMesh().material as unknown as { map: Texture }).map;

/** The chart's size on the wall (m), from its plane's box. */
function chartSize(): { w: number; h: number } {
  const geometry = chartMesh().geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  return { w: box.max.x - box.min.x, h: box.max.y - box.min.y };
}

/** The chart's point (u, v: 0 to 1 from its top left) in the world. */
function onChart(u: number, v: number): Vec3 {
  const size = chartSize();
  return chartMesh().localToWorld(new Vec3((u - 0.5) * size.w, (0.5 - v) * size.h, 0));
}

/** The chart's point on the screen (css px). */
function onScreen(u: number, v: number): { x: number; y: number } {
  const ndc = onChart(u, v).project(G.camera);
  return { x: (ndc.x + 1) / 2 * innerWidth, y: (1 - ndc.y) / 2 * innerHeight };
}

/** The library walked into, the hero stood `BEFORE` m before the chart, facing it. */
async function beforeTheChart(lab: Lab): Promise<void> {
  if (G.arena.room !== 'library') {
    const out = outsideOf('library');
    G.player.place(new Vec3(out.x, groundHeight(out.x, out.z), out.z), out.facing + Math.PI);
    await lab.step(SETTLE);
    enterRoom('library');
    await lab.until(() => G.arena.room === 'library', 900, 'the library never opened');
  }
  const middle = onChart(0.5, 0.5);
  const normal = new Vec3(0, 0, 1).transformDirection(chartMesh().matrixWorld);
  const x = middle.x + normal.x * BEFORE;
  const z = middle.z + normal.z * BEFORE;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), Math.atan2(-normal.x, -normal.z));
  await lab.step(SETTLE);
}

/** The hero stood before the chart again and the camera aimed at it (`lab knownlands`'s maps read again). */
async function chartInView(lab: Lab): Promise<void> {
  await beforeTheChart(lab);
  await aimAtChart(lab);
}

/** The camera turned by the mouse's look till the chart's middle is at the screen's middle. */
async function aimAtChart(lab: Lab): Promise<void> {
  const target = onChart(0.5, 0.5);
  for (let round = 0; round < AIM_ROUNDS; round++) {
    await lab.step(2);
    const local = G.camera.worldToLocal(target.clone());
    const yaw = Math.atan2(local.x, -local.z);
    const pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
    renderer.lookBy(yaw / CAMERA.lookSpeed, -pitch / CAMERA.lookSpeed);
  }
  await lab.step(SETTLE);
}

/** A colour's brightness (the mean of its channels, 0 to 1) and warmth (red less blue, of the brightness). */
interface Colour { bright: number; warm: number }

/** The mean colour of `data`'s pixels. */
function colourOf(data: Uint8ClampedArray): Colour {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const n = data.length / 4;
  const bright = (r + g + b) / (3 * n * 255);
  return { bright, warm: (r - b) / (n * 255) / Math.max(bright, 1e-3) };
}

/** The picture's own colour, read off the chart's canvas over the same part. */
function pictureColour(): Colour {
  const canvas = chartMap().image as HTMLCanvasElement;
  const left = Math.round(canvas.width * READ.left);
  const top = Math.round(canvas.height * READ.top);
  const width = Math.round(canvas.width * READ.right) - left;
  const height = Math.round(canvas.height * READ.bottom) - top;
  return colourOf(ctx2d(canvas).getImageData(left, top, width, height).data);
}

/** The chart's colour as drawn, read off the engine's frame over that part. */
function drawnColour(lab: Lab): Colour {
  const was = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = was;
  }
  const corners = [onScreen(READ.left, READ.top), onScreen(READ.right, READ.bottom)];
  const left = Math.max(0, Math.min(corners[0].x, corners[1].x));
  const top = Math.max(0, Math.min(corners[0].y, corners[1].y));
  const right = Math.min(innerWidth, Math.max(corners[0].x, corners[1].x));
  const bottom = Math.min(innerHeight, Math.max(corners[0].y, corners[1].y));
  return colourOf(readOpaque({ left, top, width: right - left, height: bottom - top }).data);
}

/** The chart's colour drawn by its own glow alone, the room's light taken off it (its colour black), put back. */
function ownColour(lab: Lab): Colour {
  const material = chartMesh().material as unknown as { color: { getHex(): number; setHex(hex: number): void } };
  const was = material.color.getHex();
  material.color.setHex(0);
  try {
    return drawnColour(lab);
  } finally {
    material.color.setHex(was);
  }
}

/** What's read of the chart in a view: as drawn, and by its own glow alone. */
interface Reading { texels: number; ratio: number; tallCss: number; drawn: Colour; own: Colour }

/** The chart read where the camera looks at it now. */
function readChart(lab: Lab): Reading {
  const tallCss = Math.abs(onScreen(0.5, 1).y - onScreen(0.5, 0).y);
  const ratio = renderer.frameRect().width / innerWidth;
  const canvas = chartMap().image as HTMLCanvasElement;
  const drawn = drawnColour(lab);
  return { texels: canvas.height / (tallCss * ratio), ratio, tallCss, drawn, own: ownColour(lab) };
}

/** A reading said in a line, against the picture's colour. */
function said(reading: Reading, picture: Colour): string {
  const { drawn, own } = reading;
  return `${reading.texels.toFixed(2)} texels a pixel (${reading.tallCss.toFixed(0)} css px tall); the room's light `
    + `x${(drawn.bright / own.bright).toFixed(2)} brightness, warmth ${own.warm.toFixed(2)} to `
    + `${drawn.warm.toFixed(2)}; as drawn x${(drawn.bright / picture.bright).toFixed(2)} the picture's brightness, `
    + `its warmth ${picture.warm.toFixed(2)}`;
}

/** A reading judged: sharp, and its colours the picture's, neither dark nor washed orange. */
function judged(reading: Reading, picture: Colour, where: string): string[] {
  const problems: string[] = [];
  if (reading.texels < SHARP_LEAST) {
    problems.push(`${where}: the chart has ${reading.texels.toFixed(2)} texels a screen's pixel (blurred)`);
  }
  const { drawn, own } = reading;
  const dark = drawn.bright / picture.bright;
  if (dark < COLOUR.darkest) problems.push(`${where}: the chart is drawn dark, x${dark.toFixed(2)} the picture`);
  const lit = drawn.bright / own.bright;
  if (lit > COLOUR.brightest) problems.push(`${where}: the room's light washes the chart out, x${lit.toFixed(2)}`);
  if (drawn.warm - own.warm > COLOUR.warmer) {
    problems.push(`${where}: the room's light washes the chart orange, warmth ${own.warm.toFixed(2)} to `
      + `${drawn.warm.toFixed(2)}`);
  }
  return problems;
}

/** `level` put to use as the pause menu puts it, drawn by its own making and whole. */
async function atLevel(lab: Lab, level: QualityLevel): Promise<void> {
  useQuality(level);
  await levelDrawn(lab);
  await drawnWhole(() => renderer.render());
  await lab.step(SETTLE);
}

/** The canaries: the chart written at half its size, and its material tinted orange, each read and put back. */
async function canaries(lab: Lab, picture: Colour, lines: string[], problems: string[]): Promise<void> {
  const map = chartMap();
  const canvas = map.image as HTMLCanvasElement;
  const half = canvasOf(canvas.width / 2, canvas.height / 2);
  ctx2d(half).drawImage(canvas, 0, 0, half.width, half.height);
  map.image = half;
  map.needsUpdate = true;
  let found: string[];
  try {
    await lab.step(3);
    found = judged(readChart(lab), picture, 'the canary at half size');
  } finally {
    map.image = canvas;
    map.needsUpdate = true;
  }
  lines.push(`  ${found.join('; ') || 'the canary at half size: nothing found'}`);
  if (!found.some((p) => p.includes('texels'))) problems.push('the canary: the chart at half size read sharp');
  const material = chartMesh().material as unknown as { color: { getHex(): number; setHex(hex: number): void } };
  const own = material.color.getHex();
  material.color.setHex(ORANGE);
  try {
    await lab.step(3);
    found = judged(readChart(lab), picture, 'the canary tinted');
  } finally {
    material.color.setHex(own);
  }
  lines.push(`  ${found.join('; ') || 'the canary tinted: nothing found'}`);
  if (!found.some((p) => p.includes('orange') || p.includes('washes'))) {
    problems.push('the canary: the chart tinted orange read as the picture');
  }
  await lab.step(3);
}

/** The chart's wall over the shoulder at the view's own distance, as one walks up to it, pictured. */
async function wallAsItOpens(lab: Lab, moments: Pictured[]): Promise<void> {
  await lab.step(ADAPT);
  await aimAtChart(lab);
  const wall = [onChart(-1.2, -0.6), onChart(2.2, 1.6)];
  moments.push(await lab.screen('knownlands-wall-far', ['the chart\'s wall over the shoulder, unzoomed'],
    screenArea(wall, 0)));
}

/** `lab knownlands`: the chart read before it at each level, through the eyes and over the shoulder, and pictured. */
export async function knownLandsMeasure(lab: Lab, options: KnownLandsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const module = Object.values(CHART_MODULE)[0];
  if (module) {
    // (the picture comes beside the boot, written onto the chart as it does: blank only if the room was shown first)
    const bare = module.knownLands.shownBare ?? !module.knownLands.pictured;
    lines.push(`the picture on the wall as the room first showed: ${bare ? 'no' : 'yes'}`);
    if (bare) problems.push('the library was shown before the chart\'s picture came (it pops in)');
  } else {
    lines.push('the chart is drawn by hand on this commit');
  }
  await beforeTheChart(lab);
  const canvas = chartMap().image as HTMLCanvasElement;
  const size = chartSize();
  const bytes = canvas.width * canvas.height * 4;
  lines.push(`the chart: ${canvas.width}x${canvas.height} px on ${size.w.toFixed(3)} by ${size.h.toFixed(3)} m `
    + `(the canvas ${(canvas.width / canvas.height).toFixed(3)}, the frame ${(size.w / size.h).toFixed(3)}), `
    + `${(bytes / 2 ** 20).toFixed(1)} MB on the GPU, ${(bytes * 4 / 3 / 2 ** 20).toFixed(1)} MB with its mips`);
  if (Math.abs(canvas.width / canvas.height - size.w / size.h) > 0.01) problems.push('the chart is stretched');
  const picture = pictureColour();
  for (const view of ['first', 'third'] as const) {
    await intoView(lab, view);
    if (view === 'third') await wallAsItOpens(lab, moments);
    if (view === 'third') renderer.zoomBy(-CLOSEST_NOTCHES);
    await lab.step(ADAPT);
    const where = view === 'first' ? 'through the eyes' : 'over the shoulder';
    for (const level of LEVELS) {
      await atLevel(lab, level);
      await aimAtChart(lab);
      const reading = readChart(lab);
      lines.push(`  ${level} ${where}: ${said(reading, picture)}`);
      problems.push(...judged(reading, picture, `${level} ${where}`));
      const corners = [onChart(0, 0), onChart(1, 1)];
      moments.push(await lab.screen(`knownlands-${level}-${view}`, [`the chart ${where}, ${level}`],
        screenArea(corners, 12)));
      if (level === 'high') {
        const wall = [onChart(-0.6, -0.4), onChart(1.6, 1.4)];
        moments.push(await lab.screen(`knownlands-wall-${view}`, [`the chart's wall ${where}`], screenArea(wall, 0)));
      }
      if (options.canary && level === 'high' && view === 'first') await canaries(lab, picture, lines, problems);
    }
  }
  await atLevel(lab, 'high');
  const maps: LibraryMap[] = [{ name: 'the chart', texture: chartMap(), budgetMB: CHART_BUDGET_MB }];
  libraryMapsPlant.kept = options.canary;
  try {
    const found: string[] = [];
    await libraryMapsRead(lab, maps, () => chartInView(lab), lines, found);
    if (options.canary) {
      const caught = found.some((p) => p.includes('library left'));
      lines.push(`the canary, the chart's map kept as the library is left: ${caught ? 'caught' : 'missed'}`);
      if (!caught) problems.push('the canary: the chart kept on the GPU outside the library went unseen');
    } else problems.push(...found);
  } finally {
    libraryMapsPlant.kept = false;
  }
  return { text: lines.join('\n'), problems, moments };
}

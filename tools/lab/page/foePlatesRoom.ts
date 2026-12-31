// `lab foeplates`' plate in the library (`foePlates.ts`): a study's foe shown on the study corner's plate
// (src/world/plateShown.ts), read where the player reads it: stood at the scroll shelf, looking up at it through the
// eyes and over the shoulder. Read there: its sharpness, the plate's texels to each of the screen's pixels it covers
// (under one, the screen asks for more than the plate has, and it's drawn blurred), and its words, the title and the
// parts' names, by their size in the screen's own pixels and their contrast as drawn (the ink's against the
// parchment's, read off the engine's frame). Its canary writes the plate at
// the old hand-drawn plate's size, 600 by 700, which
// must read under a texel a pixel on a screen of 2160 px or more.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { realWait, screenArea } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { groundHeight } from '../../../src/world/ground';
import { plateShown, showPlate, PLATE_SIZE } from '../../../src/world/plateShown';
import { PAGE, plateLayout, type PageBox } from '../../../src/world/foePlate';
import { PLATE_HUNG } from '../../../src/world/scrollShelf';
import { engravingSource } from '../../../src/world/foeEngraving';
import { portraitMade } from '../../../src/ui/guide/portraits';
import { canvasOf, ctx2d } from '../../../src/core/textures';
import type { EnemyId } from '../../../src/data/enemies';
import type { Texture } from '../../../src/engine/api/index.ts';
import { readOpaque } from './pixels';
import { intoView } from './insightsEyes';
import { libraryMapsPlant, libraryMapsRead, type LibraryMap } from './libraryMaps';

/** the foes whose plates are read in the library: a winged one, a tree, a wide beast and a tall boss */
const FOES: EnemyId[] = ['imp', 'barkhulk', 'stag', 'cantor'];
/** the frames a stand settles for, the most a plate's figure is waited for, and the rounds the camera is aimed in */
const SETTLE = 10;
const PLATE_FRAMES = 3000;
const AIM_ROUNDS = 6;
/** wheel notches enough to pull the camera over the shoulder in to its closest */
const CLOSEST_NOTCHES = 30;
/** the least the plate may have of texels to a screen's pixel where it's read */
const SHARP_LEAST = 1;
/** where it's read through the eyes, the least size of its words in the screen's own pixels (device px: the title's
 *  capitals, a part's name's x-height, some half its size), enough for their strokes to be drawn apart, and their
 *  least contrast as drawn (WCAG's ratio). In device px, not css: a phone's css px are 3 of its pixels, and the
 *  plate's words, 2.2 css px high there, are drawn as sharply as a desktop's 6 (their size on a phone's small screen
 *  is said, not judged: the stand's distance sets it) */
const WORDS_LEAST = { title: 12, part: 5, contrast: 3 };
/** the share of a box's pixels counted as its ink (the darkest) and its paper (the lightest) */
const INK_SHARE = 0.1;
/** the old plate's canvas, the canary's */
const OLD = { w: 600, h: 700 };
/** the most the plate may take on the GPU with its mips (MB: 896 by 1040 is 4.7) */
const PLATE_BUDGET_MB = 5;

/** The plate's mesh on the wall. */
function plateMesh(): Mesh {
  const mesh = plateShown.page?.mesh;
  if (!mesh) throw new Error('lab: foeplates: the library has no plate hung');
  return mesh;
}

/** The plate's map. */
const plateMap = (): Texture => (plateMesh().material as unknown as { map: Texture }).map;

/** The page's point (page px) in the world, on the plate. */
function onWall(x: number, y: number): Vec3 {
  const local = new Vec3((x / PAGE.w - 0.5) * PLATE_HUNG.w, (0.5 - y / PAGE.h) * PLATE_HUNG.h, 0);
  return plateMesh().localToWorld(local);
}

/** The page's point (page px) on the screen (css px). */
function onScreen(x: number, y: number): { x: number; y: number } {
  const ndc = onWall(x, y).project(G.camera);
  return { x: (ndc.x + 1) / 2 * innerWidth, y: (1 - ndc.y) / 2 * innerHeight };
}

/** The hero put at (x, z) facing `facing`, settled. */
async function stand(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  await lab.step(SETTLE);
}

/** The library walked into, the hero at the scroll shelf facing its wall. */
async function atTheShelf(lab: Lab): Promise<void> {
  if (G.arena.room !== 'library') {
    const out = outsideOf('library');
    await stand(lab, out.x, out.z, out.facing + Math.PI);
    enterRoom('library');
    await lab.until(() => G.arena.room === 'library', 900, 'the library never opened');
  }
  const shelf = villageObject('studyShelf')!;
  await stand(lab, shelf.stand[0], shelf.stand[1], -Math.PI / 2);
}

/** The hero stood at the scroll shelf again and the camera aimed at the plate (`lab foeplates`'s maps read again). */
async function plateInView(lab: Lab): Promise<void> {
  await atTheShelf(lab);
  await aimAtPlate(lab);
}

/** The camera turned by the mouse's look till the plate's middle is at the screen's middle (or as near as the view's
 *  pitch lets it). */
async function aimAtPlate(lab: Lab): Promise<void> {
  const target = onWall(PAGE.w / 2, PAGE.h / 2);
  for (let round = 0; round < AIM_ROUNDS; round++) {
    await lab.step(2);
    const local = G.camera.worldToLocal(target.clone());
    const yaw = Math.atan2(local.x, -local.z);
    const pitch = Math.atan2(local.y, Math.hypot(local.x, local.z));
    renderer.lookBy(yaw / CAMERA.lookSpeed, -pitch / CAMERA.lookSpeed);
  }
  await lab.step(SETTLE);
}

/** `foe`'s plate shown, waited for till its figure is drawn. */
async function plateOf(lab: Lab, foe: EnemyId): Promise<void> {
  showPlate(foe);
  for (let frame = 0; frame < PLATE_FRAMES && !(plateShown.foe === foe && plateShown.figure); frame++) {
    await lab.step(1);
    await realWait(2);
  }
  if (plateShown.foe !== foe || !plateShown.figure) throw new Error(`lab: foeplates: ${foe}'s plate never came`);
  await lab.step(2);
}

/** WCAG's relative luminance of an sRGB pixel. */
function luminance(r: number, g: number, b: number): number {
  const linear = (v: number): number => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** A page box's contrast as drawn: its darkest tenth (the ink) against its lightest (the parchment), WCAG's ratio. */
function contrastOf(box: PageBox): number {
  const corners = [onScreen(box.left, box.top), onScreen(box.right, box.bottom)];
  const left = Math.max(0, Math.min(corners[0].x, corners[1].x));
  const top = Math.max(0, Math.min(corners[0].y, corners[1].y));
  const right = Math.min(innerWidth, Math.max(corners[0].x, corners[1].x));
  const bottom = Math.min(innerHeight, Math.max(corners[0].y, corners[1].y));
  if (right - left < 2 || bottom - top < 2) return 0;
  const image = readOpaque({ left, top, width: right - left, height: bottom - top });
  const values: number[] = [];
  for (let i = 0; i < image.data.length; i += 4) {
    values.push(luminance(image.data[i], image.data[i + 1], image.data[i + 2]));
  }
  values.sort((a, b) => a - b);
  const ink = values[Math.floor(values.length * INK_SHARE)];
  const paper = values[Math.floor(values.length * (1 - INK_SHARE))];
  return (paper + 0.05) / (ink + 0.05);
}

/** The frame drawn, as the lab's pictures draw it, for its pixels to be read in this task. */
function drawnNow(lab: Lab): void {
  const was = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = was;
  }
}

/** What's read of the plate in a view. */
interface Reading {
  texels: number; ratio: number; titleCss: number; partCss: number; titleContrast: number; partContrast: number;
}

/** The plate read where the camera looks at it now. */
function readPlate(lab: Lab, foe: EnemyId): Reading {
  const top = onScreen(PAGE.w / 2, 0);
  const bottom = onScreen(PAGE.w / 2, PAGE.h);
  const tallCss = Math.abs(bottom.y - top.y);
  const ratio = renderer.frameRect().width / innerWidth;
  const map = plateMap();
  const texels = (map.image as HTMLCanvasElement).height / (tallCss * ratio);
  const picture = portraitMade(foe);
  const layout = plateLayout(ctx2d(canvasOf(4, 4)), foe, picture ? engravingSource(picture) : null);
  const cssPerPage = tallCss / PAGE.h;
  drawnNow(lab);
  const part = layout.parts[0];
  return {
    texels,
    ratio,
    titleCss: (layout.title.box.bottom - layout.title.box.top) * cssPerPage,
    partCss: part ? part.size * 0.5 * cssPerPage : 0,
    titleContrast: contrastOf(layout.title.box),
    partContrast: part ? contrastOf(part.box) : 0,
  };
}

/** A reading said in a line. */
function said(reading: Reading): string {
  const device = (css: number): string => `${css.toFixed(1)} css px (${(css * reading.ratio).toFixed(1)} device px)`;
  return `${reading.texels.toFixed(2)} texels a pixel; the title's capitals ${device(reading.titleCss)} at `
    + `${reading.titleContrast.toFixed(1)}:1, a part's name's x-height ${device(reading.partCss)} at `
    + `${reading.partContrast.toFixed(1)}:1`;
}

/** A reading judged: sharp everywhere it's read, its words large and dark enough through the eyes. */
function judged(reading: Reading, where: string, eyes: boolean): string[] {
  const problems: string[] = [];
  if (reading.texels < SHARP_LEAST) {
    problems.push(`${where}: the plate has ${reading.texels.toFixed(2)} texels a screen's pixel (blurred)`);
  }
  if (!eyes) return problems;
  const title = reading.titleCss * reading.ratio;
  const part = reading.partCss * reading.ratio;
  if (title < WORDS_LEAST.title) problems.push(`${where}: the title is ${title.toFixed(1)} device px`);
  if (part < WORDS_LEAST.part) problems.push(`${where}: a part's name is ${part.toFixed(1)} device px`);
  if (reading.titleContrast < WORDS_LEAST.contrast) {
    problems.push(`${where}: the title's contrast is ${reading.titleContrast.toFixed(1)}:1`);
  }
  if (reading.partContrast < WORDS_LEAST.contrast) {
    problems.push(`${where}: a part's name's contrast is ${reading.partContrast.toFixed(1)}:1`);
  }
  return problems;
}

/** The canary: the plate's canvas swapped for a copy at the old plate's size while it's read, then put back. */
async function readOld(lab: Lab, foe: EnemyId): Promise<string[]> {
  const map = plateMap();
  const canvas = map.image as HTMLCanvasElement;
  const old = canvasOf(OLD.w, OLD.h);
  ctx2d(old).drawImage(canvas, 0, 0, OLD.w, OLD.h);
  map.image = old;
  map.needsUpdate = true;
  try {
    await lab.step(3);
    return judged(readPlate(lab, foe), `the canary (${OLD.w}x${OLD.h})`, true);
  } finally {
    map.image = canvas;
    map.needsUpdate = true;
    await lab.step(3);
  }
}

/** The plate read in the library for each of `FOES`, through the eyes and over the shoulder, pictured as the player
 *  sees it; with the canary, again at the old size. */
export async function platesInRoom(
  lab: Lab,
  canary: boolean,
  lines: string[],
  problems: string[]
): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  await atTheShelf(lab);
  const canvas = plateMap().image as HTMLCanvasElement;
  const bytes = PLATE_SIZE.w * PLATE_SIZE.h * 4;
  lines.push(
    `the plate in the library: its canvas ${canvas.width}x${canvas.height}, ${(bytes / 2 ** 20).toFixed(1)} MB ` +
      `on the GPU, ${((bytes * 4) / 3 / 2 ** 20).toFixed(1)} MB with its mip levels; one plate, written again a foe`
  );
  if (canvas.width !== PLATE_SIZE.w || canvas.height !== PLATE_SIZE.h)
    problems.push('the plate is not its own size');
  for (const view of ['first', 'third'] as const) {
    await intoView(lab, view);
    // (over the shoulder, the camera pulled in as far as the wheel takes it, as one reads by it)
    if (view === 'third') renderer.zoomBy(-CLOSEST_NOTCHES);
    const eyes = view === 'first';
    const where = eyes ? 'through the eyes' : 'over the shoulder';
    for (const foe of FOES) {
      await plateOf(lab, foe);
      await aimAtPlate(lab);
      const reading = readPlate(lab, foe);
      lines.push(`  ${foe} ${where}: ${said(reading)}`);
      problems.push(...judged(reading, `${foe} ${where}`, eyes));
      const corners = [onWall(0, 0), onWall(PAGE.w, PAGE.h)];
      moments.push(await lab.screen(`foeplates-${foe}-${view}`, [`${foe}'s plate ${where}, close`],
        screenArea(corners, 12)));
      if (foe === FOES[0]) moments.push(await lab.screen(`foeplates-${view}`, [`the plate ${where}, the screen`]));
      if (canary && foe === FOES[0] && eyes) {
        const found = await readOld(lab, foe);
        const caught = found.some((p) => p.includes('texels'));
        lines.push(`  the canary at the old size: ${found.join('; ') || 'nothing found'}`);
        if (!caught) problems.push('the canary: the old 600x700 plate read sharp');
      }
    }
  }
  const maps: LibraryMap[] = [{ name: 'the plate', texture: plateMap(), budgetMB: PLATE_BUDGET_MB }];
  libraryMapsPlant.kept = canary;
  try {
    const found: string[] = [];
    await libraryMapsRead(lab, maps, () => plateInView(lab), lines, found);
    if (canary) {
      const caught = found.some((p) => p.includes('library left'));
      lines.push(`the canary, the plate's map kept as the library is left: ${caught ? 'caught' : 'missed'}`);
      if (!caught) problems.push('the canary: the plate kept on the GPU outside the library went unseen');
    } else problems.push(...found);
  } finally {
    libraryMapsPlant.kept = false;
  }
  return moments;
}

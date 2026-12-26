// `lab ladder`: the hero as the ladder of detail draws him (src/entities/models/heroLadder.ts), at the sizes a crowd of
// partners stands on the screen. At each height he's framed from the front by the game's own camera, as far off as
// makes him that many pixels tall, and drawn whole, on the rung the ladder picks there and on every rung, each frame
// read round him and held to the whole one: the pixels apart past a frame's grain, as a share of the pixels he covers.
// The rung picked must differ from the whole by under `PICKED_APART` of him; the coarsest rung at the largest height
// must differ by more (its canary: a measure that reads nothing passes every rung). Each height's pictures are a row
// of the sheet, his box made larger pixel for pixel so a small hero is seen as the screen shows him.
import type { Lab, Pictured, Report, Tile } from './lab';
import type { Fixture } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { HERO_LADDER, RUNG_ERRORS, TOP_RUNG, pixelsPerMetre, rungAt } from '../../../src/entities/models/heroLadder';
import { drawFrame, type Canvas, type CanvasBox } from './light';
import { canvasOf } from './pixels';
import { drawnSlide, type Slide } from './rungSlide';

/** What `lab ladder` is asked. */
export interface LadderOptions {
  fixture: Fixture;
  /** the heights he's pictured at (the canvas's pixels) */
  heights: number[];
}

/** a hero's height (m), as the census takes it */
const HERO_TALL = 1.8;
/** a man's silhouette's width against his height: the pixels he covers are his height squared times this */
const SILHOUETTE = 0.3;
/** how far apart a pixel's channels must be to count as apart (levels of 255, the most of three): past the grain */
const APART_LEVELS = 12;
/** the most of his pixels the rung picked may differ from the whole in */
const PICKED_APART = 0.03;
/** how far before him the camera stands (m), its lens narrowed for each height */
const CAMERA_OFF = 4;
/** frames stood before the first picture: the wave's banner gone from the screen's top */
const SETTLE_FRAMES = 300;
/** the room round his box in a picture, a share of his height */
const ROOM = 0.15;
/** a picture's height on the sheet (px): a small hero's box is made larger pixel for pixel up to it */
const TILE_TALL = 320;

/** How two frames of one box differ: pixels apart past `APART_LEVELS`, and the most a channel is apart. */
function apartOf(one: Canvas, other: Canvas): { pixels: number; most: number } {
  let pixels = 0;
  let most = 0;
  for (let at = 0; at < one.pixels.length; at += 4) {
    let pixel = 0;
    for (let channel = 0; channel < 3; channel++) {
      pixel = Math.max(pixel, Math.abs(one.pixels[at + channel] - other.pixels[at + channel]) * 255);
    }
    most = Math.max(most, pixel);
    if (pixel > APART_LEVELS) pixels++;
  }
  return { pixels, most: Math.round(most) };
}

/** The game's camera set `CAMERA_OFF` before the hero, its lens narrowed to make him `tall` pixels high; his box on
 *  the canvas, and the distance at the game's own lens he'd be that tall at (what the ladder reads, the lens and all).
 *  Stood off as far as that, the camera stood behind the crypt's wall. */
function frameHim(lab: Lab, tall: number): { box: CanvasBox; distance: number } {
  const hero = lab.player.obj;
  const facing = hero.getWorldDirection(new Vec3());
  G.camera.zoom = 1;
  const distance = (HERO_TALL * pixelsPerMetre(1)) / tall;
  G.camera.zoom = CAMERA_OFF / distance;
  G.camera.updateProjectionMatrix();
  const middle = hero.position.clone().add(new Vec3(0, HERO_TALL / 2, 0));
  G.camera.position.copy(middle).addScaledVector(facing, CAMERA_OFF);
  G.camera.lookAt(middle);
  G.camera.updateMatrixWorld();
  const canvas = G.renderer.domElement;
  const room = tall * ROOM;
  const high = Math.round(tall + room * 2);
  const wide = Math.round(tall * 0.6 + room * 2);
  const box = {
    left: Math.round(canvas.width / 2 - wide / 2),
    bottom: Math.round(canvas.height / 2 - high / 2),
    width: wide,
    height: high,
  };
  return { box, distance };
}

/** The frame round him drawn with him on rung `rung` (-1: the one the ladder picks). */
function drawnOn(lab: Lab, rung: number, box: CanvasBox, distance: number): Canvas {
  HERO_LADDER.force = rung;
  // (his pieces drawn on their own take their rung as he updates, his merged ones as the frame is drawn)
  lab.player.farDetail.update(distance);
  drawFrame(lab, box);
  lab.player.farDetail.update(distance);
  return drawFrame(lab, box);
}

/** The rung the ladder picks for a hero `distance` off at the game's own lens (the camera's zoom put back for it). */
function pickedAt(distance: number): number {
  const zoom = G.camera.zoom;
  G.camera.zoom = 1;
  try {
    return rungAt(0, distance, 'merged');
  } finally {
    G.camera.zoom = zoom;
  }
}

/** `frame` as a sheet's picture, made larger pixel for pixel up to `TILE_TALL`, rows from the top. */
export function tileOf(frame: Canvas, view: string): Tile {
  const image = new ImageData(frame.width, frame.height);
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const from = ((frame.height - 1 - y) * frame.width + x) * 4;
      const to = (y * frame.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        image.data[to + channel] = Math.min(255, Math.round(frame.pixels[from + channel] * 255));
      }
      image.data[to + 3] = 255;
    }
  }
  const scale = Math.max(1, Math.floor(TILE_TALL / frame.height));
  const canvas = document.createElement('canvas');
  canvas.width = frame.width * scale;
  canvas.height = frame.height * scale;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(canvasOf(image), 0, 0, canvas.width, canvas.height);
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** Where `frame` is apart from `whole` past `APART_LEVELS`: those pixels red over the whole frame darkened. */
function apartPicture(frame: Canvas, whole: Canvas): Canvas {
  const pixels = new Float32Array(whole.pixels.length);
  for (let at = 0; at < pixels.length; at += 4) {
    let most = 0;
    for (let channel = 0; channel < 3; channel++) {
      most = Math.max(most, Math.abs(frame.pixels[at + channel] - whole.pixels[at + channel]) * 255);
    }
    const apart = most > APART_LEVELS;
    pixels[at] = apart ? 1 : whole.pixels[at] * 0.35;
    pixels[at + 1] = apart ? 0 : whole.pixels[at + 1] * 0.35;
    pixels[at + 2] = apart ? 0 : whole.pixels[at + 2] * 0.35;
    pixels[at + 3] = 1;
  }
  return { ...whole, pixels };
}

/** One height's reading: its line, its pictures, and how far the picked and the coarsest rungs are from whole. */
function atHeight(lab: Lab, tall: number): { line: string; tiles: Tile[]; picked: number; coarsest: number } {
  const { box, distance } = frameHim(lab, tall);
  const covers = tall * tall * SILHOUETTE;
  const whole = drawnOn(lab, 0, box, distance);
  const again = drawnOn(lab, 0, box, distance);
  const tiles = [tileOf(whole, `${tall} px: whole`)];
  const shares: string[] = [];
  const aparts: Tile[] = [];
  const apartShares: number[] = [0];
  for (let rung = 1; rung <= TOP_RUNG; rung++) {
    const frame = drawnOn(lab, rung, box, distance);
    const apart = apartOf(frame, whole);
    const share = apart.pixels / covers;
    apartShares.push(share);
    shares.push(`${rung} ${(share * 100).toFixed(1)}%`);
    tiles.push(tileOf(frame, `rung ${rung} (${RUNG_ERRORS[rung] * 100} cm)`));
    aparts.push(tileOf(apartPicture(frame, whole), `rung ${rung}: apart`));
  }
  HERO_LADDER.force = -1;
  const picked = pickedAt(distance);
  const noise = apartOf(again, whole);
  const line = `  ${tall} px tall (${distance.toFixed(1)} m off): the ladder picks rung ${picked}; `
    + `each rung's pixels apart from whole, a share of his ${Math.round(covers)}: ${shares.join(', ')} `
    + `(whole drawn twice: ${noise.pixels})`;
  return { line, tiles: [...tiles, ...aparts], picked: apartShares[picked], coarsest: apartShares[TOP_RUNG] };
}

/** Each painted merged slot's slide as drawn on each rung, the hero framed at 100 px. */
function drawnSlides(lab: Lab): Slide[] {
  const { box, distance } = frameHim(lab, 100);
  const merged = lab.player.heroAsOne;
  drawnOn(lab, 0, box, distance);
  const meshes = merged.drawnMeshes();
  const wholes = meshes.map((mesh) => mesh.geometry);
  const slides: Slide[] = [];
  for (let rung = 1; rung <= TOP_RUNG; rung++) {
    drawnOn(lab, rung, box, distance);
    meshes.forEach((mesh, at) => {
      const slide = drawnSlide(mesh, wholes[at], mesh.geometry, rung);
      if (slide && slide.slid > 0.01) slides.push(slide);
    });
  }
  HERO_LADDER.force = -1;
  return slides;
}

/** `lab ladder`: the hero at each height whole and on every rung, the rung picked held near whole. */
export async function ladderLook(lab: Lab, options: LadderOptions): Promise<Report> {
  await lab.setup(options.fixture);
  await lab.step(SETTLE_FRAMES);
  const lines = [`${lab.player.cls.id}, pixels apart past ${APART_LEVELS} levels of 255:`];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const largest = Math.max(...options.heights);
  try {
    for (const tall of options.heights) {
      const reading = atHeight(lab, tall);
      lines.push(reading.line);
      moments.push({ label: `${lab.player.cls.id} ${tall} px tall`, tiles: reading.tiles, notes: [] });
      if (reading.picked > PICKED_APART) {
        problems.push(`${tall} px: the rung picked differs from whole in ${(reading.picked * 100).toFixed(1)}% `
          + `of his pixels (at most ${PICKED_APART * 100}%)`);
      }
      if (tall === largest && reading.coarsest <= PICKED_APART) {
        problems.push(`${tall} px: the coarsest rung read as near whole (the canary): the measure reads nothing`);
      }
    }
    lines.push('the painted merged slots as drawn on each rung, their maps\' slide (median, most, in shares of it):');
    for (const slide of drawnSlides(lab)) {
      lines.push(`  ${slide.piece} rung ${slide.rung}: ${slide.mean.toFixed(4)}, ${slide.most.toFixed(4)}, `
        + `${(slide.slid * 100).toFixed(1)}% slid`);
    }
  } finally {
    HERO_LADDER.force = -1;
    G.camera.zoom = 1;
    G.camera.updateProjectionMatrix();
  }
  return { text: lines.join('\n'), problems, moments };
}

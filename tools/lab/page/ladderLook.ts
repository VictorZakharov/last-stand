// `lab ladder`: the hero as the ladder of detail draws him (src/entities/models/heroLadder.ts), at the sizes a crowd
// of partners stands on the screen. At each height he's framed from the front by the game's own camera, as far off as
// makes him that many pixels tall, and drawn whole, as the game draws him there and on every rung, each frame read
// round him and held to the whole one: the pixels apart past a frame's grain, as a share of the pixels he covers. The
// rung the ladder picks, and him as played, must differ from the whole by no more than his height's limit
// (`ladderLimits.ts`). Its canaries: at every height him whole but for the parts of him that show most (`PARTS_LOST`)
// must read past that height's limit (at 50 px the coarsest rung doesn't), and the coarsest rung at the largest
// height past `COARSE_APART` of him (a measure that reads nothing passes every rung). Each height's pictures are a
// row of the sheet, his box made larger pixel for pixel so a small hero is seen as the screen shows him, and his face
// in a row of its own.
// As played, the engine's pool of clusters draws most of his slots at levels of its own (`heroClusters.ts`), and a
// slot it draws takes no rung: whole and each rung are drawn with the pool off, or "whole" was the pool's level there
// and a rung forced reached the few slots it leaves.
import type { Lab, Pictured, Report, Tile } from './lab';
import type { Fixture } from './lab';
import { G } from '../../../src/state';
import { Vec3, type Mesh } from './sceneApi.ts';
import { HERO_LADDER, RUNG_ERRORS, TOP_RUNG, pixelsPerMetre, rungAt } from '../../../src/entities/models/heroLadder';
import { drawFrame, type Canvas, type CanvasBox } from './light';
import { canvasOf } from './pixels';
import { drawnSlide, type Slide } from './rungSlide';
import { HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { WORLD_LAYER } from '../../../src/core/layers';
import { limitAt } from './ladderLimits';
import { heroSettled, poolSaidOf } from './heroSettled';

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
/** how many parts of his merged body the canary goes without: without one alone the ranger read 10.9% at 50 px */
const PARTS_LOST = 2;
/** the least of his pixels the coarsest rung must differ from the whole in, at any height */
const COARSE_APART = 0.03;
/** how far before him the camera stands (m), its lens narrowed for each height */
const CAMERA_OFF = 4;
/** frames stood before the first picture: the wave's banner gone from the screen's top */
const SETTLE_FRAMES = 300;
/** the room round his box in a picture, a share of his height */
const ROOM = 0.15;
/** a picture's height on the sheet (px): a small hero's box is made larger pixel for pixel up to it */
const TILE_TALL = 320;
/** his head's box in his own (`frameHim`): how far its foot is up his height, and its height and width, shares of it */
const HEAD = { foot: 0.84, tall: 0.18, wide: 0.2 };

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

/** The frame round him as the game draws him there: the ladder's own rung and the pool's levels, settled. */
async function drawnAsPlayed(lab: Lab, box: CanvasBox): Promise<Canvas> {
  // (from whole: a hero already on a coarser rung keeps it a little nearer than he steps down to it)
  drawnOn(lab, 0, box, CAMERA_OFF);
  HERO_CLUSTERS.on = 1;
  HERO_LADDER.force = -1;
  await heroSettled(lab);
  return drawFrame(lab, box);
}

/** The frame round him drawn with every slot and piece of his on rung `rung`, none by the pool. */
function drawnOn(lab: Lab, rung: number, box: CanvasBox, distance: number): Canvas {
  HERO_CLUSTERS.on = 0;
  HERO_LADDER.force = rung;
  // (his pieces drawn on their own take their rung as he updates, his merged ones as the frame is drawn)
  lab.player.farDetail.update(distance);
  drawFrame(lab, box);
  lab.player.farDetail.update(distance);
  return drawFrame(lab, box);
}

/** The frame round him whole but for `parts` of his merged body, not drawn (a canary's): out of the scene. Hidden by
 *  its own `visible` a part was drawn all the same: the engine shows it as the hero's node is (`userData.drawnOn`). */
function drawnWithout(lab: Lab, parts: Mesh[], box: CanvasBox, distance: number): Canvas {
  const holders = parts.map((part) => part.parent!);
  for (const part of parts) part.removeFromParent();
  try {
    return drawnOn(lab, 0, box, distance);
  } finally {
    parts.forEach((part, at) => holders[at].add(part));
  }
}

/** The `PARTS_LOST` parts of his merged body that show most: those without which the most of `whole`'s pixels
 *  change. */
function widestParts(lab: Lab, whole: Canvas, box: CanvasBox, distance: number): Mesh[] {
  const shown = lab.player.heroAsOne.drawnMeshes();
  if (!shown.length) throw new Error('lab: ladder: he isn\'t drawn merged, so no part of him can be lost');
  const reads = shown.map((part) => ({
    part, pixels: apartOf(drawnWithout(lab, [part], box, distance), whole).pixels,
  }));
  reads.sort((one, other) => other.pixels - one.pixels);
  return reads.slice(0, PARTS_LOST).map((read) => read.part);
}

/** How many triangles he's drawn from now, his merged slots' and his pieces' drawn on their own. */
function trianglesOf(lab: Lab): number {
  const drawn: Mesh[] = [...lab.player.heroAsOne.drawnMeshes()];
  lab.player.obj.traverseVisible((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && !mesh.userData.bodyOf && !notDrawnAlone(mesh)) drawn.push(mesh);
  });
  const corners = (mesh: Mesh): number => mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
  return Math.round(drawn.reduce((sum, mesh) => sum + corners(mesh), 0) / 3);
}

/** Whether `mesh` of his isn't drawn on its own: merged into his slots (on no camera's layer), or a caster alone. */
function notDrawnAlone(mesh: Mesh): boolean {
  if (mesh.layers.mask !== 1 << WORLD_LAYER) return true;
  return !Array.isArray(mesh.material) && mesh.material.colorWrite === false;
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

/** His head's part of `frame`, him `tall` pixels high in it. */
function headOf(frame: Canvas, tall: number): Canvas {
  const width = Math.round(tall * HEAD.wide);
  const height = Math.round(tall * HEAD.tall);
  const left = Math.round((frame.width - width) / 2);
  const bottom = Math.round((frame.height - tall) / 2 + tall * HEAD.foot);
  const pixels = new Float32Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = ((bottom + row) * frame.width + left) * 4;
    pixels.set(frame.pixels.subarray(from, from + width * 4), row * width * 4);
  }
  return { ...frame, pixels, width, height };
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

/** One height's reading: its line, its pictures, and how far from whole he is as played, on the rung the ladder
 *  picks, on the coarsest and without the parts that show most (shares of him). */
interface HeightRead {
  line: string;
  moments: Pictured[];
  played: number;
  picked: number;
  coarsest: number;
  partsLost: number;
}

/** Him at one height: whole, as played and on every rung. */
async function atHeight(lab: Lab, tall: number): Promise<HeightRead> {
  const { box, distance } = frameHim(lab, tall);
  const covers = tall * tall * SILHOUETTE;
  const shareOf = (frame: Canvas): number => apartOf(frame, whole).pixels / covers;
  const asPlayed = await drawnAsPlayed(lab, box);
  const pool = poolSaidOf(lab);
  const whole = drawnOn(lab, 0, box, distance);
  const rungs = new Map<number, Canvas>();
  const triangles = [trianglesOf(lab)];
  for (let rung = 1; rung <= TOP_RUNG; rung++) {
    rungs.set(rung, drawnOn(lab, rung, box, distance));
    triangles.push(trianglesOf(lab));
  }
  const without = drawnWithout(lab, widestParts(lab, whole, box, distance), box, distance);
  // (after the canary: he's whole again, the parts it took back in him)
  const again = drawnOn(lab, 0, box, distance);
  HERO_LADDER.force = -1;
  const partsLost = shareOf(without);
  const picked = pickedAt(distance);
  const played = shareOf(asPlayed);
  const apartShares = [0, ...[...rungs.values()].map(shareOf)];
  const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;
  const shares = apartShares.slice(1).map((share, at) => `${at + 1} ${percent(share)}`);
  const line = `  ${tall} px tall (${distance.toFixed(1)} m off): as played ${percent(played)} apart from whole `
    + `(${pool} slots by the pool); the ladder picks rung ${picked}, each rung's share of his ${Math.round(covers)} `
    + `pixels apart: ${shares.join(', ')} (whole drawn twice: ${apartOf(again, whole).pixels}); `
    + `his triangles, whole and on each: ${triangles.join(', ')}; `
    + `the canary, the ${PARTS_LOST} parts that show most not drawn: ${percent(partsLost)}`;
  const label = `${lab.player.cls.id} ${tall} px tall`;
  const tiles = [tileOf(whole, 'whole'), tileOf(asPlayed, 'as played')];
  const faces = [tileOf(headOf(whole, tall), 'whole'), tileOf(headOf(asPlayed, tall), 'as played')];
  const aparts = [tileOf(apartPicture(asPlayed, whole), 'as played: apart')];
  for (const [rung, frame] of rungs) {
    const name = `rung ${rung} (${RUNG_ERRORS[rung] * 100} cm${rung === picked ? ', picked' : ''})`;
    tiles.push(tileOf(frame, name));
    faces.push(tileOf(headOf(frame, tall), name));
    aparts.push(tileOf(apartPicture(frame, whole), `rung ${rung}: apart`));
  }
  aparts.push(tileOf(without, 'the canary: parts lost'));
  const moments = [{ label, tiles: [...tiles, ...aparts], notes: [line] },
    { label: `${label}: his face`, tiles: faces, notes: [] }];
  return { line, moments, played, picked: apartShares[picked], coarsest: apartShares[TOP_RUNG], partsLost };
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
  const pool = HERO_CLUSTERS.on;
  const lines = [`${lab.player.cls.id}, pixels apart past ${APART_LEVELS} levels of 255:`];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const largest = Math.max(...options.heights);
  try {
    for (const tall of options.heights) {
      const reading = await atHeight(lab, tall);
      lines.push(reading.line);
      moments.push(...reading.moments);
      const held: [string, number][] = [['he as played', reading.played], ['the rung picked', reading.picked]];
      for (const [name, share] of held) {
        if (share <= limitAt(tall)) continue;
        problems.push(`${tall} px: ${name} differs from whole in ${(share * 100).toFixed(1)}% `
          + `of his pixels (at most ${Math.round(limitAt(tall) * 100)}%)`);
      }
      if (reading.partsLost <= limitAt(tall)) {
        problems.push(`${tall} px: him with parts not drawn read within his limit (the canary)`);
      }
      if (tall === largest && reading.coarsest <= COARSE_APART) {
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
    HERO_CLUSTERS.on = pool;
    G.camera.zoom = 1;
    G.camera.updateProjectionMatrix();
  }
  return { text: lines.join('\n'), problems, moments };
}

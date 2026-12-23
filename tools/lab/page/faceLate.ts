// tools/lab herolooks --late: each hero's face handed to the engine before it's painted, as a first visit's (or a new
// deploy's) is while a worker still paints it: on blank canvases a pixel wide, sized and painted after with no word to
// their textures (`paint` in core/textures.ts). It must come out as the face painted before he was drawn. From play:
// "something happened to ranger's face", "like he became a ghoul or something", "reloaded and its fine now". The
// canary keeps the engine's materials by their maps' ids alone (`rust.mapsAsHanded=0`): each face must stay blank.
import { CanvasTexture, Material, Mesh, Texture } from './sceneApi.ts';
import type { Lab, Pictured, Report, Tile } from './lab';
import { cameraOn, shoot, studio } from './studio';
import { headBox, heroIn, meshesNamed } from './heroLooks';
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { looksOf, type HeroLook } from '../../../src/data/heroLooks';
import { readyLook } from '../../../src/game/looks';

/** a face's three pictures, as its material names them */
const SLOTS = ['map', 'normalMap', 'roughnessMap'] as const;
type FaceMaterial = Material & Record<(typeof SLOTS)[number], Texture>;

/** how far a pixel's channel must be off to count as another (0-255), the most share of the picture that may be
 *  once the face is painted, and the least that must be while it's blank */
const OFF = 12;
const PAINTED_MOST = 0.002;
const BLANK_LEAST = 0.05;

/** A tile's pixels. */
async function pixelsOf(tile: Tile): Promise<Uint8ClampedArray> {
  const image = new Image();
  image.src = tile.png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = tile.width;
  canvas.height = tile.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, tile.width, tile.height).data;
}

/** The share of two pictures' pixels that differ by more than `OFF` in a channel. */
async function shareOff(one: Tile, other: Tile): Promise<number> {
  const [a, b] = [await pixelsOf(one), await pixelsOf(other)];
  let off = 0;
  for (let at = 0; at < a.length; at += 4) {
    if ([0, 1, 2].some((channel) => Math.abs(a[at + channel] - b[at + channel]) > OFF)) off++;
  }
  return off / (a.length / 4);
}

/** A texture read as `like` is, on a canvas of its own nothing has painted yet. */
function blankLike(like: Texture): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const blank = new CanvasTexture(canvas);
  blank.colorSpace = like.colorSpace;
  blank.anisotropy = like.anisotropy;
  blank.wrapS = like.wrapS;
  blank.wrapT = like.wrapT;
  return blank;
}

/** `canvas` sized as `picture` and painted with it, as a map that has come is. */
function paintWith(canvas: HTMLCanvasElement, picture: HTMLCanvasElement): void {
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')!.drawImage(picture, 0, 0);
}

/** Hero `id`'s face pictured as painted before he's drawn, handed over blank, and painted after. */
async function readFace(lab: Lab, id: string, canary: boolean): Promise<{ line: string; problems: string[]; moment: Pictured }> {
  const def = looksOf(CLASSES[id].model)[0];
  const look: HeroLook = { preset: def.id, hair: null };
  await readyLook(id, look);
  const scene = studio(true);
  const player = heroIn(id, look, G.player.pos.clone());
  // (his batch hangs outside the root that moves into the studio)
  player.heroAsOne.pause();
  const root = player.model.root, home = root.parent;
  scene.add(root);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const face = meshesNamed(root, 'face')[0] as Mesh;
  const material = face.material as FaceMaterial;
  const own = SLOTS.map((slot) => material[slot]);
  const blanks = own.map(blankLike);
  const wear = (textures: Texture[]): void => {
    SLOTS.forEach((slot, at) => { material[slot] = textures[at]; });
    material.needsUpdate = true;
  };
  const camera = cameraOn(headBox(player), [0.45, 0, 0.9]);
  const picture = async (name: string): Promise<Tile> => (await shoot(lab, scene, [{ name, camera }])).tiles[0];
  try {
    const whole = await picture('painted before he is drawn');
    if (canary) RUST.tune.mapsAsHanded = 0;
    wear(blanks);
    const blank = await picture('handed over blank');
    blanks.forEach((texture, at) => paintWith(texture.image as HTMLCanvasElement, own[at].image as HTMLCanvasElement));
    const late = await picture('then painted');
    const [blankOff, lateOff] = [await shareOff(whole, blank), await shareOff(whole, late)];
    const percent = (share: number): string => `${(share * 100).toFixed(2)}%`;
    const problems: string[] = [];
    if (blankOff < BLANK_LEAST) problems.push(`${id}: his blank face read as his own (${percent(blankOff)} off): nothing tried`);
    if (lateOff > PAINTED_MOST) problems.push(`${id}: his face painted after it was handed over is not his own (${percent(lateOff)} off)`);
    const line = `${id} ${def.id}: blank ${percent(blankOff)} of the picture off his own face, painted after ${percent(lateOff)}`;
    return { line, problems, moment: { label: `${id}: his face painted late`, tiles: [whole, blank, late], notes: [line] } };
  } finally {
    RUST.tune.mapsAsHanded = 1;
    wear(own);
    for (const texture of blanks) texture.dispose();
    home?.add(root);
    player.dispose();
  }
}

/** Each of `ids`' faces handed over blank and painted after, held to the same face painted before. */
export async function facesPaintedLate(lab: Lab, ids: readonly string[], canary: boolean): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  for (const id of ids) {
    const read = await readFace(lab, id, canary);
    lines.push(read.line);
    moments.push(read.moment);
    if (!canary) problems.push(...read.problems);
    else if (!read.problems.some((problem) => problem.includes('not his own'))) problems.push(`the canary went unseen on the ${id}`);
    else lines.push(`the canary was caught on the ${id}: ${read.problems.join('; ')}`);
  }
  return { text: lines.join('\n'), problems, moments };
}

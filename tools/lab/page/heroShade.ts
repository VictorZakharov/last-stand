// `lab heroshade`: the heroes' skin as their merged meshes draw it (models/heroAsOne.ts), round 24. Kenneth's close-up
// of the mage's neck from before and below showed black ragged blocks over his collar: the neck's plain skin (no
// vertex colours) was merged into one slot with the ears' (vertex colours), the slot kept its first material's
// colours, and the neck's were left 0, drawn black where it shows under the head's own skin. Each class is built and
// merged as a hero is (`HeroAsOne`), and every merged slot that reads vertex colours is held to have none left black;
// and the side's own hero is pictured close up round his neck from the front, as the game draws him,
// the neck's pixels (found by the `parts` look) held to be lit. `--canary` merges vertex colours and none into one
// slot again (`HERO_AS_ONE.colours` 0): both reads must fail.
import { Node, type Material, type Mesh } from './sceneApi.ts';
import type { Drawn, Lab, Pictured, Report, ViewName } from './lab';
import { meshesOf, partAt, readyLook } from './looks';
import { G } from '../../../src/state';
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { buildModel } from '../../../src/entities/models/index';
import { HeroAsOne, HERO_AS_ONE } from '../../../src/entities/models/heroAsOne';
import type { Gear, Model } from '../../../src/types';

/** What `lab heroshade` is asked. */
export interface HeroShadeOptions {
  /** plant the fault: vertex colours and none merged into one slot again */
  canary: boolean;
}

/** the views of the neck close up (his collar hides it from his sides and below), and how far off its joint (m) */
const VIEWS: ViewName[] = ['front'];
const DISTANCE = 0.9;
/** a pixel of the neck this dark in every channel (0-255) counts as black */
const BLACK = 24;
/** the least of the neck's pixels a picture must show to be read */
const NECK_LEAST = 2000;
/** the most share of the neck's pixels in a picture that may be black */
const BLACK_MOST = 0.05;
/** frames to step after a rebuild is asked for, past its delay (`REBUILD_DELAY_FRAMES` is 24) */
const REBUILD_FRAMES = 30;
/** where a class's hero stands while his slots are merged: out of everyone's sight */
const ASIDE = { x: 400, z: 400 };

/** A hero dressed as he's most seen: his chest item, no weapon. */
const DRESSED: Gear = {
  weapon: null,
  twoHanded: false,
  shield: false,
  offWeapon: null,
  helm: false,
  chest: true,
  hands: false,
  rarity: {},
};

/** A merged slot's vertices whose colour is black in every channel, if its material reads vertex colours. */
function blackVertices(mesh: Mesh): number {
  const material = mesh.material as Material & { vertexColors?: boolean };
  const colour = mesh.geometry.attributes.color;
  if (!material.vertexColors || !colour) return 0;
  let black = 0;
  for (let i = 0; i < colour.count; i++) {
    const r = colour.getX(i);
    const g = colour.getY(i);
    const b = colour.getZ(i);
    if (r === 0 && g === 0 && b === 0) black++;
  }
  return black;
}

/** The merged meshes made for the hero whose root is `obj`. */
function mergedOf(obj: Node): Mesh[] {
  const found: Mesh[] = [];
  G.scene.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && mesh.userData.bodyOf === obj) found.push(mesh);
  });
  return found;
}

/** Class `id`'s hero built and merged as a player's is, and his slots' black vertices counted. */
function classSlots(id: string): { slots: number; black: number } {
  const model: Model = buildModel(CLASSES[id].model);
  model.setGear?.(DRESSED);
  const obj = new Node();
  obj.name = `heroshade ${id}`;
  obj.position.set(ASIDE.x, 0, ASIDE.z);
  obj.add(model.root);
  G.scene.add(obj);
  const merged = new HeroAsOne(obj, model);
  try {
    merged.sync(0);
    const slots = mergedOf(obj);
    return { slots: slots.length, black: slots.reduce((sum, mesh) => sum + blackVertices(mesh), 0) };
  } finally {
    merged.dispose();
    obj.removeFromParent();
    model.dispose();
  }
}

/** The pixels of a `parts` picture that show his neck (any of the meshes named `neck`), as a mask. */
function neckMask(drawn: Drawn, meshes: Mesh[]): Uint8Array {
  const image = drawn.canvas.getContext('2d')!.getImageData(0, 0, drawn.canvas.width, drawn.canvas.height);
  const parts = partAt(image, drawn.shown ?? []);
  const mask = new Uint8Array(parts.length);
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] >= 0 && meshes[parts[i]].name === 'neck') mask[i] = 1;
  }
  return mask;
}

/** The share of `mask`'s pixels black in `lit`, and how many it holds. */
function blackShare(lit: HTMLCanvasElement, mask: Uint8Array): { share: number; pixels: number } {
  const image = lit.getContext('2d')!.getImageData(0, 0, lit.width, lit.height).data;
  let pixels = 0;
  let black = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    pixels++;
    const dark = image[i * 4] < BLACK && image[i * 4 + 1] < BLACK && image[i * 4 + 2] < BLACK;
    if (dark) black++;
  }
  return { share: pixels ? black / pixels : 0, pixels };
}

/** The side's own hero merged again with what's tuned now: asked to rebuild and stepped past the rebuild's delay. */
function mergeAgain(lab: Lab): void {
  G.player.heroAsOne.invalidate();
  lab.step(REBUILD_FRAMES);
}

/** What a read of the neck found: its lines, its problems and its pictures. */
interface NeckRead { lines: string[]; problems: string[]; moment: Pictured }

/** The side's hero's neck pictured close up in each view, the neck's black share read. */
async function neckPictures(lab: Lab, what: string): Promise<NeckRead> {
  const lines: string[] = [];
  const problems: string[] = [];
  const meshes = meshesOf(lab.model.root);
  await readyLook('parts', meshes);
  const lit = lab.drawn(VIEWS, { focus: 'neck', distance: DISTANCE });
  const parts = lab.drawn(VIEWS, { focus: 'neck', distance: DISTANCE, look: 'parts' });
  for (let at = 0; at < VIEWS.length; at++) {
    const read = blackShare(lit[at].canvas, neckMask(parts[at], meshes));
    if (read.pixels < NECK_LEAST) {
      problems.push(`${what}, ${VIEWS[at]}: ${read.pixels} pixels of his neck in the picture: nothing read`);
      continue;
    }
    const percent = (read.share * 100).toFixed(1);
    lines.push(`${what}, ${VIEWS[at]}: ${percent}% of the neck's ${read.pixels} pixels black`);
    if (read.share > BLACK_MOST) problems.push(`${what}, ${VIEWS[at]}: ${percent}% of his neck black`);
  }
  const moment = { label: what, tiles: lab.capture(VIEWS, { focus: 'neck', distance: DISTANCE }), notes: lines };
  return { lines, problems, moment };
}

/** Every class's merged slots and the side's hero's neck as drawn, and with `canary` both again with the fault. */
export async function heroShade(lab: Lab, options: HeroShadeOptions): Promise<Report> {
  await lab.setup({ wear: ['chest'], view: 'third' });
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const read = async (label: string): Promise<{ problems: string[] }> => {
    const found: string[] = [];
    for (const id of CLASS_IDS) {
      const { slots, black } = classSlots(id);
      lines.push(`${label}: the ${id}'s ${slots} merged slots, ${black} vertices black`);
      if (black > 0) found.push(`${label}: the ${id}'s merged slots have ${black} vertices black`);
    }
    mergeAgain(lab);
    const pictured = await neckPictures(lab, `${label}, the ${G.player.cls.id}`);
    lines.push(...pictured.lines);
    found.push(...pictured.problems);
    moments.push(pictured.moment);
    return { problems: found };
  };
  problems.push(...(await read('as built')).problems);
  if (options.canary) {
    HERO_AS_ONE.colours = 0;
    try {
      const planted = await read('canary');
      const caught = planted.problems.length > 0;
      lines.push(`canary (vertex colours and none in one slot): ${caught ? 'caught' : 'MISSED'}`);
      if (!caught) problems.push('canary: vertex colours and none merged into one slot went unseen');
    } finally {
      HERO_AS_ONE.colours = 1;
      mergeAgain(lab);
    }
  }
  return { text: lines.join('\n'), problems, moments };
}

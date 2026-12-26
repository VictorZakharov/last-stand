// `lab heroshade`: the heroes' skin as their merged meshes draw it (models/heroAsOne.ts), round 24. Kenneth's close-up
// of the mage's neck from before and below showed black ragged blocks over his collar: the neck's plain skin (no
// vertex colours) was merged into one slot with the ears' (vertex colours), the slot kept its first material's
// colours, and the neck's were left 0, drawn black where it shows under the head's own skin. Each class is built and
// merged as a hero is (`HeroAsOne`), and every merged slot that reads vertex colours is held to have none left black;
// and the side's own hero is pictured close up round his neck from the front, the neck's pixels (found by the `parts`
// look) held to be lit: as he's played, where enough of it shows, and bared, all of him but his neck and ears hidden
// and he merged so. The ranger's standing collar and beard hide every pixel of his neck whatever he wears (what shows
// between them is his head's own skin), so as he's played there is nothing of it to read. The lit pictures are of him
// merged, and the neck is found in him taken apart at the same moment: merged, his pieces are on a layer no camera
// draws, and the `parts` look found none of any hero's neck. No panel of the UI is drawn over him: the wave's banner
// lay across the neck. `--canary` merges vertex colours and none into one slot again (`HERO_AS_ONE.colours` 0): the
// slots and the bared neck must both read black, never have read nothing.
import { Node, type LitMaterial, type Material, type Mesh } from './sceneApi.ts';
import type { Drawn, Lab, Pictured, Report, Tile, ViewName } from './lab';
import { meshesOf, partAt, readyLook } from './looks';
import { G } from '../../../src/state';
import { CLASSES, CLASS_IDS } from '../../../src/data/classes/index';
import { buildModel } from '../../../src/entities/models/index';
import { HeroAsOne, HERO_AS_ONE } from '../../../src/entities/models/heroAsOne';
import { everyLayer } from '../../../src/ui/kit/panelLayers';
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
/** what of him is left shown as his neck is bared: the skins the fault merged, by their meshes' names */
const BARED = ['neck', 'ear'];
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

/** Every mesh named `name` under `root`. */
function named(root: Node, name: string): Mesh[] {
  const found: Mesh[] = [];
  root.traverse((node) => {
    if ((node as Mesh).isMesh && node.name === name) found.push(node as Mesh);
  });
  return found;
}

/** His neck given his ears' skin but for its vertex colours, as both were when his neck was drawn black: what gives it
 *  its own back. (The necks have a colour and a pigment of their own since, so no two pieces of a hero differ by their
 *  vertex colours alone: a merge that mixed them again read as whole, and the canary went unseen.) */
function neckAsEars(root: Node): () => void {
  const ear = named(root, 'ear')[0]?.material as LitMaterial | undefined;
  const necks = new Set(named(root, 'neck').map((mesh) => mesh.material as LitMaterial));
  if (!ear?.vertexColors) throw new Error('lab: heroshade: his ears have no vertex colours to give his neck none of');
  if (!necks.size) throw new Error('lab: heroshade: he has no neck');
  const own = [...necks].map((skin) => (
    { skin, colour: skin.color.clone(), map: skin.map, roughness: skin.roughness }));
  for (const { skin } of own) {
    skin.color.copy(ear.color);
    skin.map = ear.map;
    skin.roughness = ear.roughness;
    skin.needsUpdate = true;
  }
  return () => {
    for (const { skin, colour, map, roughness } of own) {
      skin.color.copy(colour);
      skin.map = map;
      skin.roughness = roughness;
      skin.needsUpdate = true;
    }
  };
}

/** Class `id`'s hero built and merged as a player's is, his neck in his ears' skin where `alike`, and his slots'
 *  black vertices counted. */
function classSlots(id: string, alike: boolean): { slots: number; black: number } {
  const model: Model = buildModel(CLASSES[id].model);
  model.setGear?.(DRESSED);
  if (alike) neckAsEars(model.root);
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
async function mergeAgain(lab: Lab): Promise<void> {
  G.player.heroAsOne.invalidate();
  await lab.step(REBUILD_FRAMES);
}

/** All of him that shows but his neck and ears hidden: what shows it again. */
function neckBared(root: Node): () => void {
  const hidden = meshesOf(root).filter((mesh) => !BARED.includes(mesh.name));
  for (const mesh of hidden) mesh.visible = false;
  return () => {
    for (const mesh of hidden) mesh.visible = true;
  };
}

/** `draw` run with no panel of the UI over the frame. */
async function withoutPanels<T>(draw: () => Promise<T>): Promise<T> {
  const shown = everyLayer().map(([, panel]) => panel).filter((panel) => panel.styled.display !== 'none');
  for (const panel of shown) panel.show(false);
  try {
    return await draw();
  } finally {
    for (const panel of shown) panel.show(true);
  }
}

/** Him close up round his neck in each view, merged as he's played; and at the same moment in his own pieces, each in
 *  a colour of its own, his meshes in the order the colours are read by. */
async function closeUps(lab: Lab): Promise<{ lit: Drawn[]; parts: Drawn[]; meshes: Mesh[] }> {
  const hero = G.player.heroAsOne;
  const frame = { focus: 'neck', distance: DISTANCE } as const;
  const lit = lab.drawn(VIEWS, frame);
  if (!hero.merged) throw new Error('lab: heroshade: he was not merged in the picture his skin is read from');
  hero.pause();
  try {
    const meshes = meshesOf(lab.model.root);
    await readyLook('parts', meshes);
    return { lit, parts: lab.drawn(VIEWS, { ...frame, look: 'parts' }), meshes };
  } finally {
    hero.resume();
  }
}

/** A picture as a sheet's tile, named `view`. */
function tileOf({ canvas }: Drawn, view: string): Tile {
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** What a read of the neck found: its lines, its problems and its pictures. */
interface NeckRead {
  lines: string[];
  problems: string[];
  /** whether his neck was read as black in any view */
  black: boolean;
  tiles: Tile[];
}

/** The side's hero merged again as he now is and pictured close up round his neck in each view (`how` he's shown), its
 *  black share read; a picture that shows too little of it to read is a problem where `shown` says it must show. */
async function readNeck(lab: Lab, what: string, how: string, shown: boolean): Promise<NeckRead> {
  await mergeAgain(lab);
  const lines: string[] = [];
  const problems: string[] = [];
  let black = false;
  const { lit, parts, meshes } = await withoutPanels(() => closeUps(lab));
  for (let at = 0; at < VIEWS.length; at++) {
    const read = blackShare(lit[at].canvas, neckMask(parts[at], meshes));
    const said = `${what}, ${how}, ${VIEWS[at]}`;
    if (read.pixels < NECK_LEAST) {
      const none = `${said}: ${read.pixels} pixels of his neck in the picture`;
      if (shown) problems.push(`${none}: nothing read`);
      else lines.push(`${none}: hidden, not judged`);
      continue;
    }
    const percent = (read.share * 100).toFixed(1);
    lines.push(`${said}: ${percent}% of the neck's ${read.pixels} pixels black`);
    if (read.share <= BLACK_MOST) continue;
    black = true;
    problems.push(`${said}: ${percent}% of his neck black`);
  }
  const tiles = [...lit.map((one) => tileOf(one, `${how}, ${one.view}`)),
    ...parts.map((one) => tileOf(one, `${how}, ${one.view}: parts`))];
  return { lines, problems, black, tiles };
}

/** The side's hero's neck read as he's played and bared. */
async function neckPictures(lab: Lab, what: string): Promise<{ played: NeckRead; bared: NeckRead }> {
  const played = await readNeck(lab, what, 'as played', false);
  const putBack = neckBared(lab.model.root);
  try {
    return { played, bared: await readNeck(lab, what, 'bared', true) };
  } finally {
    putBack();
  }
}

/** What one read of every class's slots and the side's hero's neck found. */
interface SkinRead {
  lines: string[];
  problems: string[];
  /** the classes whose slots have a black vertex */
  blackSlots: string[];
  /** whether the side's hero's neck, bared, was read as black */
  blackNeck: boolean;
  moment: Pictured;
}

/** Every class's merged slots and the side's hero's neck as drawn, each neck in its ears' skin where `alike`. */
async function readSkins(lab: Lab, label: string, alike: boolean): Promise<SkinRead> {
  const lines: string[] = [];
  const problems: string[] = [];
  const blackSlots: string[] = [];
  for (const id of CLASS_IDS) {
    const { slots, black } = classSlots(id, alike);
    lines.push(`${label}: the ${id}'s ${slots} merged slots, ${black} vertices black`);
    if (!black) continue;
    blackSlots.push(id);
    problems.push(`${label}: the ${id}'s merged slots have ${black} vertices black`);
  }
  const putBack = alike ? neckAsEars(lab.model.root) : () => {};
  try {
    const what = `${label}, the ${G.player.cls.id}`;
    const { played, bared } = await neckPictures(lab, what);
    lines.push(...played.lines, ...bared.lines);
    problems.push(...played.problems, ...bared.problems);
    const moment = { label: what, tiles: [...played.tiles, ...bared.tiles], notes: [...played.lines, ...bared.lines] };
    return { lines, problems, blackSlots, blackNeck: bared.black, moment };
  } finally {
    putBack();
  }
}

/** The fault planted (`HERO_AS_ONE.colours` 0) and read: both reads must see black. */
async function readCanary(lab: Lab): Promise<{ read: SkinRead; missed: string[] }> {
  HERO_AS_ONE.colours = 0;
  try {
    const read = await readSkins(lab, 'canary', true);
    const missed = CLASS_IDS.filter((id) => !read.blackSlots.includes(id))
      .map((id) => `canary: vertex colours and none in one slot of the ${id}'s went unseen in his vertices`);
    const unseen = 'canary: vertex colours and none in one slot went unseen in the picture of his neck';
    if (!read.blackNeck) missed.push(unseen);
    return { read, missed };
  } finally {
    HERO_AS_ONE.colours = 1;
  }
}

/** Every class's merged slots and the side's hero's neck as drawn: as built, and his neck in his ears' skin but for
 *  its vertex colours; with `canary` that again with the fault. */
export async function heroShade(lab: Lab, options: HeroShadeOptions): Promise<Report> {
  await lab.setup({ wear: ['chest'], view: 'third' });
  const reads = [await readSkins(lab, 'as built', false), await readSkins(lab, 'his neck in his ears\' skin', true)];
  const problems = reads.flatMap((read) => read.problems);
  if (options.canary) {
    const { read, missed } = await readCanary(lab);
    read.lines.push(`canary (vertex colours and none in one slot): ${missed.length ? 'MISSED' : 'caught'}`);
    reads.push(read);
    problems.push(...missed);
  }
  await mergeAgain(lab);
  return { text: reads.flatMap((read) => read.lines).join('\n'), problems, moments: reads.map((read) => read.moment) };
}

// tools/lab foelook: a foe judged as a model. Alone in the plain, lit studio from fixed cameras (its front,
// three-quarters, side and back, from above as the game's camera looks down, and its head close), then stood in its own
// battleground in the player's three views, with what it is drawn with (triangles, meshes, materials) and how long its
// geometry took to make. The cameras stand by `FRAMES`, a foe's own fixed measures, never by its model's bounds: a
// horn grown or an arm thickened moved a camera framed on the bounds, and two sides of an A/B were pictures from two
// places. A reference's pictures (`--ref`: a folder of `<foe>-<view>.png`) lie in a row under ours, view by view, so a
// foe is judged beside what it is aimed at and not beside its last version alone. `clay` draws it all in one grey, for
// its form alone: a colour's match hides a wrong shape.
import {
  LitMaterial, Material, Mesh, Node, Vec3, World,
} from './sceneApi.ts';
import { G } from '../../../src/state';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { ENEMIES, type EnemyId } from '../../../src/data/enemies';
import { BIOMES, BIOME_IDS, type BiomeId } from '../../../src/data/biomes';
import { loadFoe } from '../../../src/entities/bosses';
import { buildModel } from '../../../src/entities/models';
import type { Enemy } from '../../../src/entities/enemy';
import type { Model } from '../../../src/types';
import type { ViewMode } from '../../../src/core/renderer';
import { drawFrame } from './light';
import { screenArea, type Lab, type Pictured, type Report, type Tile } from './lab';
import { atEase, BOSS_FRAMES, FRAMES, framedFrom, viewsOf, type Frame } from './foeFrames';
import { copiesLines, copiesOf, copiesProblems } from './foeCopies';
import { filmFoe } from './foeFilm';
import { bytesOf, countsOf, shoot, studio, type Shot } from './studio';
import { readOpaque, canvasOf } from './pixels';

/** Lighting and framing for the isolated enemy model. */
export interface FoeLookOptions {
  /** film from ahead to see a boss unfold its wings */
  front?: boolean;
  /** the foes pictured, by id (the regular ones by default) */
  foes: string[];
  /** which pictures are taken: the studio's, the player's views, a film of it in motion; or its copies' count */
  shots: string[];
  /** the references, by `<foe>-<view>` (each a picture's data URL) */
  references: Record<string, string>;
  /** every part drawn in one grey, for its form alone */
  clay?: boolean;
  /** the triangles and meshes by joint and material */
  parts?: boolean;
  /** an empty studio pictured too, and a foe hidden in the player's views: each must read as not drawn */
  canary?: boolean;
  /** the page booted cold: its pipelines waited for here, as each foe is first drawn */
  quick?: boolean;
}

/** The player's views a foe is met in: where the hero stands off it (m), and what the picture is called. */
const PLAYED: readonly { view: ViewMode; name: string; off: number }[] = [
  { view: 'top', name: 'top-down', off: 4 },
  { view: 'third', name: 'over the shoulder', off: 5 },
  { view: 'first', name: 'through the eyes', off: 2.6 },
];
/** a player's view's tile (css px: the studio's shape), and how much taller than the foe the crop round it is */
const PLAYED_TILE = { width: 340, height: 560 };
const PLAYED_ROOM = 1.3;
/** where the foe is met (m: off the dais, clear of the props in both battlegrounds) */
const FOE_AT: [number, number] = [12, 22];
/** frames a foe is given to rise, and a view to settle */
const RISE_FRAMES = 1200;
const VIEW_FRAMES = 60;
/** the pace a foe is held at, m/s */
const HELD_PACE = 0.001;
/** the least share of a studio's picture a foe must cover, and the least pixels of a player's view it must change (a
 *  share of the frame) to count as drawn */
const LEAST_DRAWN = 0.03;
const LEAST_SEEN = 0.0004;
/** how far a pixel must move with the foe hidden to be its own (0-255 a channel) */
const OWN_PIXEL = 10;
/** the grey of `clay` */
const CLAY = new LitMaterial({ color: 0xa8a49c, roughness: 0.85 });

/** The battleground a foe is met in, by its roster. */
function biomeOf(id: EnemyId): BiomeId {
  return BIOME_IDS.find((biome) => BIOMES[biome].pool(100).some(([foe]) => foe === id)
    || BIOMES[biome].bosses.some((rung) => rung.id === id)
    || BIOMES[biome].bossWaves?.some((wave) => wave.id === id || wave.twin === id)) ?? 'crypt';
}

/** Foe `id`'s model standing at rest, a moment into its idle, facing +z. */
function atRest(id: EnemyId): Model {
  return atEase(buildModel(ENEMIES[id].model));
}

/** Every mesh shown under `root`. */
function meshesOf(root: Node): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverseVisible((node) => {
    if ((node as Mesh).isMesh) meshes.push(node as Mesh);
  });
  return meshes;
}

const materialOf = (mesh: Mesh): Material => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);

/** `root`'s meshes all drawn in the grey of `clay`. */
function inClay(root: Node): void {
  for (const mesh of meshesOf(root)) mesh.material = CLAY;
}

/** The materials a foe is drawn with: the records a body of it costs a frame (models/bodyAsOne.ts). */
const materialsOf = (root: Node): number => new Set(meshesOf(root).map(materialOf)).size;

/** Its triangles by the joint each piece hangs from and its material's colour, the most first. */
function partsOf(model: Model): string[] {
  const names = new Map<Node, string>();
  for (const [name, joint] of Object.entries(model.joints ?? {})) {
    if (joint instanceof Node) names.set(joint, name);
  }
  const rows = new Map<string, number>();
  for (const mesh of meshesOf(model.root)) {
    let at: Node | null = mesh.parent;
    while (at && !names.has(at)) at = at.parent;
    const colour = (materialOf(mesh) as LitMaterial).color?.getHexString() ?? '?';
    const key = `${at ? names.get(at) : 'root'} · #${colour}`;
    const geometry = mesh.geometry;
    const triangles = (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    rows.set(key, (rows.get(key) ?? 0) + triangles);
  }
  return [...rows].sort((a, b) => b[1] - a[1])
    .map(([key, triangles]) => `    ${Math.round(triangles).toLocaleString('en').padStart(7)}  ${key}`);
}

/** A reference's picture fitted whole and centred into a tile the size of `like`. */
async function referenceTile(url: string, like: Tile): Promise<Tile> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = like.width;
  canvas.height = like.height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#5a5f66';
  context.fillRect(0, 0, like.width, like.height);
  const scale = Math.min(like.width / image.naturalWidth, like.height / image.naturalHeight);
  const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
  context.drawImage(image, (like.width - width) / 2, (like.height - height) / 2, width, height);
  const png = canvas.toDataURL('image/png');
  return { view: `${like.view} (reference)`, png, width: like.width, height: like.height };
}

/** The references of foe `id` under `ours`, each under its view of ours, an empty tile where there is none. */
async function referenceRow(id: string, ours: readonly Tile[], references: Record<string, string>): Promise<Tile[]> {
  const row: Tile[] = [];
  for (const tile of ours) {
    const url = references[`${id}-${tile.view}`];
    row.push(url ? await referenceTile(url, tile) : { ...tile, view: `${tile.view} (none)`, png: blank(tile) });
  }
  return row;
}

/** An empty tile's picture. */
function blank(like: Tile): string {
  const canvas = document.createElement('canvas');
  canvas.width = like.width;
  canvas.height = like.height;
  return canvas.toDataURL('image/png');
}

/** What the command read: its lines, its problems, its pictures. */
interface Read {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** how long a cold page's pipelines are waited for (browser ms), and between looks */
const PIPELINES_MOST = 20_000;
const PIPELINES_LOOK = 60;

/** `scene` drawn over and over until every pipeline it asks for is made (one not ready is left out of a frame). */
async function pipelinesMade(lab: Lab, scene: World, shots: Shot[]): Promise<void> {
  const until = window.__labClock.realNow() + PIPELINES_MOST;
  do {
    await shoot(lab, scene, shots.slice(0, 1));
    await new Promise((resolve) => setTimeout(resolve, PIPELINES_LOOK));
    if (window.__labClock.realNow() > until) throw new Error('lab: foelook --quick: pipelines still compiling');
  } while (PIPELINES.compiling > 0);
}

/** Foe `id` alone in the studio from each of its views, its counts, and its references under it. */
async function inStudio(lab: Lab, id: EnemyId, frame: Frame, options: FoeLookOptions, read: Read): Promise<void> {
  const scene: World = studio(true);
  const began = window.__labClock.realNow();
  const model = atRest(id);
  const took = window.__labClock.realNow() - began;
  const { triangles, meshes } = countsOf(model.root);
  const counts = `${Math.round(triangles).toLocaleString('en')} triangles, ${meshes} pieces, `
    + `${materialsOf(model.root)} materials, ${Math.round(bytesOf(model.root) / 1024)} KB of geometry`;
  read.lines.push(`${ENEMIES[id].name} (${id}): ${counts}, stood in ${took.toFixed(0)} ms`);
  if (options.parts) read.lines.push(...partsOf(model));
  if (options.clay) inClay(model.root);
  scene.add(model.root);
  scene.updateMatrixWorld(true);
  const shots: Shot[] = framedFrom(frame);
  try {
    if (options.quick) await pipelinesMade(lab, scene, shots);
    const { tiles, least } = await shoot(lab, scene, shots);
    if (least < LEAST_DRAWN) read.problems.push(`${id}: covers ${(least * 100).toFixed(1)}% of a picture: not drawn`);
    read.moments.push({ label: `${id}: ${options.clay ? 'clay' : 'studio'}`, tiles, notes: [counts] });
    if (viewsOf(frame).some((view) => options.references[`${id}-${view.name}`])) {
      const row = await referenceRow(id, tiles, options.references);
      read.moments.push({ label: `${id}: reference`, tiles: row, notes: [] });
    }
    if (options.canary) {
      scene.remove(model.root);
      const { most } = await shoot(lab, scene, shots);
      const line = `canary: ${id}'s empty studio read as ${(most * 100).toFixed(1)}% drawn`;
      if (most >= LEAST_DRAWN) read.problems.push(line);
      else read.lines.push(line);
    }
  } finally {
    scene.remove(model.root);
    model.dispose();
  }
}

/** Foe `foe` held where it stands, facing the hero, while a view settles. */
async function heldStill(lab: Lab, foe: Enemy, frames: number): Promise<void> {
  await lab.step(frames, () => {
    foe.cd = 99;
    foe.pos.set(FOE_AT[0], foe.pos.y, FOE_AT[1]);
    (foe as { speed: number }).speed = HELD_PACE;
    foe.facing = foe.targetFacing = Math.atan2(G.player.pos.x - foe.pos.x, G.player.pos.z - foe.pos.z);
    G.player.life = G.player.stats.maxLife;
    return {};
  });
}

/** The frame's share that changes with `foe` hidden: how much of it is drawn. Both frames are of one moment, no step
 *  between them, and each is drawn twice (the engine shows a body's `visible` a frame late). */
function seenShare(lab: Lab, foe: Enemy, hide: boolean): number {
  const settled = (): Float32Array | Uint8Array | Uint8ClampedArray => {
    drawFrame(lab);
    return drawFrame(lab).pixels.slice();
  };
  const shown = settled();
  foe.obj.visible = !hide;
  const without = settled();
  foe.obj.visible = true;
  let own = 0;
  for (let k = 0; k < shown.length; k += 4) {
    const off = Math.max(Math.abs(shown[k] - without[k]), Math.abs(shown[k + 1] - without[k + 1]),
      Math.abs(shown[k + 2] - without[k + 2]));
    if (off * 255 > OWN_PIXEL) own++;
  }
  return own / (shown.length / 4);
}

/** The frame round `foe` as the player sees it, at the frame's own pixels (a foe taller than the tile shrunk to it):
 *  a tile of the studio's shape named `name`. */
function frameTile(lab: Lab, foe: Enemy, name: string): Tile {
  drawFrame(lab);
  const { x, y, z } = foe.obj.position;
  const area = screenArea([new Vec3(x, y, z), new Vec3(x, y + foe.height, z)], 0);
  const [middleX, middleY] = [area.x + area.width / 2, area.y + area.height / 2];
  const height = Math.min(innerHeight, Math.max(PLAYED_TILE.height, area.height * PLAYED_ROOM));
  const width = height * PLAYED_TILE.width / PLAYED_TILE.height;
  const left = Math.min(Math.max(0, middleX - width / 2), innerWidth - width);
  const top = Math.min(Math.max(0, middleY - height / 2), innerHeight - height);
  const image = readOpaque({ left, top, width, height });
  return { view: name, png: canvasOf(image).toDataURL('image/png'), width: image.width, height: image.height };
}

/** Foe `id` stood in its battleground before the hero, pictured in each of the player's views. */
async function asPlayed(lab: Lab, id: EnemyId, options: FoeLookOptions, read: Read): Promise<void> {
  const biome = biomeOf(id);
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  const tiles: Tile[] = [];
  for (const { view, name, off } of PLAYED) {
    await lab.setup({ at: [FOE_AT[0], FOE_AT[1] - off - ENEMIES[id].radius], facing: 0, view, yaw: 0 });
    lab.drawing = true;
    const foe = lab.spawnFoe(id, new Vec3(FOE_AT[0], 0, FOE_AT[1]));
    for (let frames = 0; frames < RISE_FRAMES && foe.spawning > 0; frames += 10) await heldStill(lab, foe, 10);
    await heldStill(lab, foe, VIEW_FRAMES);
    tiles.push(frameTile(lab, foe, name));
    const share = seenShare(lab, foe, !options.canary);
    const line = `${id}, ${name}: ${(share * 100).toFixed(2)}% of the frame is its own`;
    read.lines.push(line);
    const seen = share >= LEAST_SEEN;
    if (options.canary && seen) read.problems.push(`canary missed: ${line} with nothing hidden`);
    if (!options.canary && !seen) read.problems.push(`${line}: not drawn`);
  }
  read.moments.push({ label: `${id}: as played (${biome})`, tiles, notes: [] });
}

/** What foe `id`'s copies in a crowd are drawn from (foeCopies.ts); the canary's most is a triangle. */
async function asCopies(lab: Lab, id: EnemyId, options: FoeLookOptions, read: Read): Promise<void> {
  await lab.setup({ at: [FOE_AT[0], FOE_AT[1] - 8], facing: 0 });
  lab.spawnFoe(id, new Vec3(FOE_AT[0], 0, FOE_AT[1]));
  const copies = await copiesOf(lab, id);
  read.lines.push(...copiesLines(id, copies));
  const problems = copiesProblems(id, copies, options.canary ? { near: 1, far: 1 } : undefined);
  if (!options.canary) read.problems.push(...problems);
  else if (problems.length === 2) read.lines.push(`canary caught: ${problems.join('; ')}`);
  else read.problems.push(`canary missed: ${id}'s copies held to a triangle`);
}

/** Foe `id` filmed in its battleground (foeFilm.ts); the canary's, held still and unhurt, must miss its every
 *  moment. */
async function inMotion(lab: Lab, id: EnemyId, options: FoeLookOptions, read: Read): Promise<void> {
  const biome = biomeOf(id);
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  const { moments, line, problems } = await filmFoe(lab, id, Boolean(options.canary), options.front);
  read.lines.push(line);
  if (!options.canary) read.problems.push(...problems);
  else if (problems.length) read.lines.push(`canary caught: ${problems.join('; ')}`);
  else read.problems.push(`canary missed: ${id} held still and unhurt filmed as if it moved`);
  read.moments.push(...moments);
}

/** Each foe asked for pictured (`FoeLookOptions`), its counts said. */
export async function foeLook(lab: Lab, options: FoeLookOptions): Promise<Report> {
  const read: Read = { lines: [], problems: [], moments: [] };
  const wanted = options.foes.length ? options.foes : Object.keys(FRAMES);
  await lab.setup({});
  for (const id of wanted) {
    const frame = FRAMES[id] ?? BOSS_FRAMES[id];
    if (!frame) {
      const known = Object.keys({ ...FRAMES, ...BOSS_FRAMES }).join(', ');
      throw new Error(`lab: foelook: no frame for ${id} (${known})`);
    }
    if (BOSS_FRAMES[id]) await loadFoe(id as EnemyId);
    if (options.shots.includes('studio')) await inStudio(lab, id as EnemyId, frame, options, read);
    if (options.shots.includes('played')) await asPlayed(lab, id as EnemyId, options, read);
    if (options.shots.includes('copies')) await asCopies(lab, id as EnemyId, options, read);
    if (options.shots.includes('film')) await inMotion(lab, id as EnemyId, options, read);
  }
  return { text: read.lines.join('\n'), problems: read.problems, moments: read.moments };
}

// What the large map holds on the GPU, for `uiMapZoom.ts`. From the owner, of its paint kept as pixels: "it should be
// 1.27MB not 127MB", "we cannot waste VRAM like that". It's drawn from its shapes (`src/engine/shapePictures.ts`), so
// brought to its closest it holds no more than lying whole:
// - open, what the page's devices hold beyond what they held with it put away: its shapes, and his floor's photo;
// - the labels' atlas as large as before, whatever its names take of it;
// - put away, all of it let go again. The atlas grown since is said, no fault: every label of the UI is in it, and the
//   bottom bar's coming back as the map goes grew it on a laptop's screen (15 MB, read as the map's).
// What the village hands over meanwhile is no part of it (0.4 MB of someone's skinned meshes read as left behind): its
// meshes are told from the map's by their names, and said. Nor is what it lets go: a kind of thing counts only where
// one more of it has come, so 43 MB of a hero's gone meanwhile doesn't pay for the map's (it read as -42.1 MB).
// The canary has the shapes held twice over. In WebGL2 the ledger has nothing of the engine's: the shapes' own count is
// the least it holds.
import { MESHES_ADDED } from '../../../src/engine/slowMeshes';
import { putShapes, SHAPES, shapesBytes, shapesOf, type ShapesId } from '../../../src/engine/shapePictures';
import { ATLAS_HELD, atlasLive, atlasSide, atlasUse } from '../../../src/ui/overlay/atlas';
import { placeMapHere } from '../../../src/ui/placeMinimap';
import { heldNow, largestLines, ledgerKept, megabytes, type HeldThing } from './gpuHeld';
import type { Finds } from './mapFinds';

const MB = 1024 * 1024;
/** the most it may hold open (bytes): the village's shapes are 0.9 MB, Highwarden's 1.3 and its floor's photo 0.3 */
const OPEN_MOST = { village: 1.2 * MB, place: 1.9 * MB };
/** and once it's put away */
const SHUT_MOST = 0.1 * MB;
/** a second place for them, the canary's */
const TWICE = (SHAPES.map + 1) as ShapesId;
/** the lines said of what it holds, the largest first */
const SAID = 4;
/** the ledger's label of the labels' atlas */
const ATLAS = 'overlay atlas';
/** the ledger's labels of a mesh's buffers, and what the map's own meshes are named by (`villageMapLeaves.ts`) */
const MESH_BUFFERS = new Set(['vertices', 'vertex colors', 'skin', 'indices']), MAP_MESHES = 'village map leaves';

/** What was held before it was opened: each thing by itself, the bytes of each kind by its label, the atlas's side,
 *  and the meshes handed over by then (bytes by name). */
export interface HeldBefore {
  things: WeakSet<object>;
  kinds: Map<string, number>;
  side: number;
  meshes: Map<string, number>;
}

/** What's held but for meshes and the labels' atlas (`saidGrown`). */
const heldBeside = (): HeldThing[] => heldNow().filter(({ label }) => !MESH_BUFFERS.has(label) && label !== ATLAS);

/** The bytes held of each kind of thing, by its label. */
function kindsHeld(): Map<string, number> {
  const kinds = new Map<string, number>();
  for (const { label, bytes } of heldBeside()) kinds.set(label, (kinds.get(label) ?? 0) + bytes);
  return kinds;
}

/** What has come since `before`, but for meshes. */
const comeSince = (before: HeldBefore): HeldThing[] =>
  heldBeside().filter(({ thing }) => !before.things.has(thing.deref()!));

/** The bytes more than `before` held of the kinds that something has come of. */
function bytesSince(before: HeldBefore): number {
  const own = shapesBytes();
  if (!ledgerKept()) return own;
  const now = kindsHeld();
  const come = [...new Set(comeSince(before).map(({ label }) => label))];
  return Math.max(own, come.reduce((sum, label) => sum + now.get(label)! - (before.kinds.get(label) ?? 0), 0));
}

const meshesHanded = (): Map<string, number> => new Map([...MESHES_ADDED].map(([name, { bytes }]) => [name, bytes]));

/** The meshes handed over since `before`: the map's own (bytes), and the village's by name. */
function meshesSince({ meshes }: HeldBefore): { own: number; others: string[] } {
  const come = [...meshesHanded()].filter(([name, bytes]) => bytes > (meshes.get(name) ?? 0));
  const isOwn = ([name]: [string, number]): boolean => name.includes(MAP_MESHES);
  const own = come.filter(isOwn).reduce((sum, [name, bytes]) => sum + bytes - (meshes.get(name) ?? 0), 0);
  return { own, others: come.filter((one) => !isOwn(one)).map(([name]) => name) };
}

/** What the map holds beyond `before` (bytes), and the village's meshes come meanwhile, in words. */
function takenSince(before: HeldBefore): { taken: number; meanwhile: string } {
  const { own, others } = meshesSince(before);
  const named = `${others.length} meshes (${others.slice(0, SAID).join(', ')})`;
  const meanwhile = others.length ? `; the village's own meanwhile: ${named}` : '';
  return { taken: bytesSince(before) + own, meanwhile };
}

/** How full the atlas is, in words. */
const atlasRoom = (): string => {
  const percent = (share: number): string => `${Math.round(share * 100)}%`;
  return `${percent(atlasUse())} of its rows taken, ${percent(atlasLive())} of it in use`;
};

/** What's held with the map put away. */
export function heldShut(): HeldBefore {
  const things = heldNow().map(({ thing }) => thing.deref()).filter((thing) => thing !== undefined);
  return { things: new WeakSet(things), kinds: kindsHeld(), side: atlasSide(), meshes: meshesHanded() };
}

/** The atlas's growth since `before`, with what's in it now: whether it grew. */
function saidGrown({ lines }: Finds, name: string, when: string, { side }: HeldBefore): boolean {
  if (atlasSide() <= side) return false;
  const grown = `grown to ${atlasSide()} px a side, from ${side}, ${atlasRoom()}`;
  lines.push(`  ${name}: ${when}, the atlas has ${grown}: ${ATLAS_HELD.by()}`);
  return true;
}

/** What it holds open, `closer` times its size, beyond `before`. `plant`, the canary's: its shapes held twice. */
export function readHeldOpen(finds: Finds, name: string, before: HeldBefore, plant: boolean): void {
  const { lines, problems } = finds;
  if (plant) putShapes(TWICE, shapesOf(SHAPES.map)!.slice());
  const { taken, meanwhile } = takenSince(before);
  lines.push(`  ${name}: open it holds ${megabytes(taken)} MB more on the GPU than put away, `
    + `its shapes ${megabytes(shapesBytes())} MB; the atlas ${atlasSide()} px a side, from ${before.side} `
    + `(${atlasRoom()})${meanwhile}`);
  lines.push(...largestLines(comeSince(before), SAID).map((line) => `  ${line}`));
  if (plant) putShapes(TWICE, new Uint32Array(0));
  if (!shapesBytes()) problems.push(`mapZoom: ${name}: no shapes held with it open: nothing read`);
  const most = placeMapHere() ? OPEN_MOST.place : OPEN_MOST.village;
  if (taken > most) problems.push(`mapZoom: ${name}: open it holds ${megabytes(taken)} MB, over its budget`);
  if (saidGrown(finds, name, 'open', before)) problems.push(`mapZoom: ${name}: open, it had the atlas grow`);
}

/** What's left of it once it's put away. */
export function readHeldShut(finds: Finds, name: string, before: HeldBefore): void {
  const { lines, problems } = finds;
  const { taken: left, meanwhile } = takenSince(before);
  const shapes = megabytes(shapesBytes());
  lines.push(`  ${name}: put away it leaves ${megabytes(left)} MB, its shapes ${shapes} MB${meanwhile}`);
  if (left > SHUT_MOST) lines.push(...largestLines(comeSince(before), SAID).map((line) => `  ${line}`));
  if (left > SHUT_MOST || shapesBytes()) {
    problems.push(`mapZoom: ${name}: put away it still holds ${megabytes(left)} MB`);
  }
  saidGrown(finds, name, 'put away', before);
}

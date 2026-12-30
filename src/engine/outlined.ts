// Outlines round what the page names (a held skill's foes, the seat E would sit on, a hidden partner:
// ui/overlay/outline.ts), drawn by the engine (Bulwark's gpu/outline.rs) in up to four styles at once, each its own
// colour, opacity, line and glow. The page names nodes (`outline_node`: the node and everything drawn under it), a
// crowd's instances (`outline_instances`: a pose-banked foe, drawn by its kind's one counted draw, with no rig of its
// own), and an instanced mesh's one instance (its records again beside the frame's, flagged for the mask alone). The
// engine finds where on the screen they are, draws them into its mask from the camera's view whatever stands before
// them, and each style's edge over its finished frame. The page once handed it a box on the screen and every outlined
// mesh's records again each frame, and outlined a crowd's foe only by giving it a rig of its own first (0.08 ms a
// foe a frame, held over a thousand foes 4 ms).
import { Color, InstancedMesh, Mat4, Mesh, type Node } from './api/index.ts';
import { NONE } from './api/index.ts';
import { RECORD, type Core } from './core';
import { overChanged } from './frameChanged';

/** how many styles the engine outlines in at once */
export const OUTLINE_STYLES = 4;
/** the style of what stands before the page's pictures (`beforePictures`), no line of its own round it */
const BEFORE_STYLE = 3;
/** the engine's style for no outline (`outline_node`) */
const NO_STYLE = 0xffffffff;
/** A record's flags (Bulwark's plan.rs): drawn into the outline's mask alone, in no view; its style's place */
const OUTLINED = 2048;
const STYLE_SHIFT = 15;
/** A record's flag: the hero's arms, drawn by their own view (the outline's mask is the camera's). */
const ARMS = 8;
/** where a record's flags and its instance set are, and its matrix from */
const FLAGS_AT = 6;
const SET_AT = 4;
const MATRIX_AT = 8;
/** a crowd's instance outlined: its number, its style, its sphere's middle and radius */
export const INSTANCE_FLOATS = 6;

/** One instance of an instanced mesh outlined (a stone among the biome's boulders). */
export interface OutlinedMesh {
  mesh: Mesh;
  instance?: number;
}

/** A style the page outlines in this frame: what's in it, its colour (as the screen shows it) and strength (0 to 1),
 *  its line's width and its glow's reach past it (pixels of the screen). */
export interface OutlineAsked {
  nodes: readonly Node[];
  instances: readonly OutlinedMesh[];
  color: Color;
  strength: number;
  line: number;
  glow: number;
}

const asked: (OutlineAsked | null)[] = new Array(OUTLINE_STYLES).fill(null);

/** What the engine outlines in `style` from the next frame on; null, nothing. */
export function outlineForEngine(style: number, next: OutlineAsked | null): void {
  // (an outline shown is drawn every frame: its glow may move; one put away, the frame after too)
  if (next || asked[style]) overChanged('the outline');
  asked[style] = next;
}

/** what stands before the page's pictures of shapes, how far from the eye it may be (m), and how far the engine was told */
let before: readonly Node[] = [], within = 0, withinTold = 0;

/** The pictures of shapes that have a `cut` (`uiCutPicture`) are left out from the next frame on where `nodes` show, pixel by
 *  pixel: his hands, which hold one of them, drawn in the scene under it. Of his arms through his eyes, only what's nearer than
 *  `nearer` m: the thumb before a sheet and not the fingers behind it. None: nothing stands before them. */
export function beforePictures(nodes: readonly Node[], nearer: number): void {
  if (nodes.length || before.length) overChanged("what's before a picture");
  before = nodes;
  within = nodes.length ? nearer : 0;
}

/** Nothing outlined from the next frame on, in any style. */
export function noOutlines(): void {
  for (let style = 0; style < OUTLINE_STYLES; style++) outlineForEngine(style, null);
}

/** the members of a crowd outlined (an id the crowd knows them by: a foe's), by their style: set by the page as it
 *  names what's outlined, read by the crowd as it writes its instances (`outlineCrowdInstance`) */
export const crowdMembers = new Map<number, number>();

/** each crowd mesh's instances outlined this frame (`INSTANCE_FLOATS` each), and those told the engine last */
const crowdAsked = new Map<Mesh, number[]>();
const crowdTold = new Set<Mesh>();

/** Instance `instance` of `mesh`'s counted draw (a crowd's kind) outlined in `style` this frame, its sphere at
 *  (x, y, z), `radius` wide: told as the crowd writes its instances, each frame it's outlined. */
export function outlineCrowdInstance(mesh: Mesh, instance: number, style: number, x: number, y: number, z: number,
  radius: number): void {
  let list = crowdAsked.get(mesh);
  if (!list) {
    list = [];
    crowdAsked.set(mesh, list);
  }
  list.push(instance, style, x, y, z, radius);
}

/** Instances of `mesh`'s counted draw outlined this frame as the engine's kept crowd packed them
 *  (`INSTANCE_FLOATS` each, its own list: `SwarmKept.kind_outlined_ptr`). */
export function outlineCrowdInstances(mesh: Mesh, floats: Float32Array): void {
  let list = crowdAsked.get(mesh);
  if (!list) {
    list = [];
    crowdAsked.set(mesh, list);
  }
  for (let at = 0; at < floats.length; at++) list.push(floats[at]);
}

/** The crowd's instances let go: as it starts writing a frame's. */
export function clearCrowdOutlines(): void {
  for (const list of crowdAsked.values()) list.length = 0;
}

/** what each node outlined was told: its style, by the engine's id it had then */
const nodesTold = new Map<Node, { id: number; style: number }>();
const nodesNow = new Map<Node, number>();

/** The nodes outlined now told the engine, and those outlined no more let go. */
function tellNodes(core: Core): void {
  nodesNow.clear();
  for (let style = 0; style < OUTLINE_STYLES; style++) {
    const each = asked[style];
    if (!each || each.strength <= 0) continue;
    // (a node named in two styles keeps the first: the styles are in the page's order of what matters)
    for (const node of each.nodes) if (!nodesNow.has(node)) nodesNow.set(node, style);
  }
  for (const node of before) if (!nodesNow.has(node)) nodesNow.set(node, BEFORE_STYLE);
  for (const [node, told] of nodesTold) {
    if (nodesNow.has(node) && node.engineId === told.id) continue;
    // (a node that left the world was let go by the engine with its outline; its id may be another's since)
    if (node.engineId === told.id && told.id !== NONE) core.engine.outline_node(told.id, NO_STYLE);
    nodesTold.delete(node);
  }
  for (const [node, style] of nodesNow) {
    const id = node.engineId;
    if (id === NONE) continue;
    const told = nodesTold.get(node);
    if (told && told.id === id && told.style === style) continue;
    core.engine.outline_node(id, style);
    nodesTold.set(node, { id, style });
  }
}

/** Each crowd mesh's outlined instances told the engine (`meshId`: its mesh's id there), and those outlined no more
 *  let go. */
function tellCrowd(core: Core, meshId: (mesh: Mesh) => number): void {
  for (const mesh of crowdTold) {
    if (crowdAsked.get(mesh)?.length) continue;
    const id = meshId(mesh);
    if (id) core.engine.outline_instances(id, new Float32Array(0));
    crowdTold.delete(mesh);
  }
  for (const [mesh, list] of crowdAsked) {
    if (!list.length) continue;
    const id = meshId(mesh);
    if (!id) continue;
    core.engine.outline_instances(id, Float32Array.from(list));
    crowdTold.add(mesh);
  }
}

const instanceMatrix = new Mat4();
const placed = new Mat4();

/** An instance's records written by `add`, then made the outline's: flagged for its mask alone in `style`, and out of
 *  its set at its own place. */
function writeInstance(core: Core, add: (mesh: Mesh) => void, each: OutlinedMesh, style: number): void {
  const from = core.count;
  add(each.mesh);
  const records = core.records;
  (each.mesh as InstancedMesh).getMatrixAt(each.instance ?? 0, instanceMatrix);
  placed.multiplyMatrices(each.mesh.matrixWorld, instanceMatrix);
  for (let record = from; record < core.count; record++) {
    const at = record * RECORD;
    records[at + FLAGS_AT] = (records[at + FLAGS_AT] | OUTLINED | (style << STYLE_SHIFT)) & ~ARMS;
    records[at + SET_AT] = 0;
    records.set(placed.elements, at + MATRIX_AT);
  }
}

/**
 * The frame's outlines told the engine: each style's look, the nodes and crowd instances in it, and the instanced
 * meshes' instances' records written beside the frame's (`add`: the bridge's, which writes a mesh's records).
 */
export function writeOutlined(core: Core, add: (mesh: Mesh) => void, meshId: (mesh: Mesh) => number): void {
  for (let style = 0; style < OUTLINE_STYLES; style++) {
    const each = asked[style];
    if (!each || each.strength <= 0) {
      core.engine.no_outline_style(style);
      continue;
    }
    const { color } = each;
    core.engine.outline_style(style, color.r, color.g, color.b, Math.min(1, each.strength), each.line, each.glow);
    for (const instance of each.instances) writeInstance(core, add, instance, style);
  }
  if (within !== withinTold) core.engine.before_pictures(within ? BEFORE_STYLE : NO_STYLE, within);
  withinTold = within;
  tellNodes(core);
  tellCrowd(core, meshId);
}

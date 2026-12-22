// The Homestead's still furniture drawn as one a material across its pieces. Each piece is kept out of the room's
// merge so it can be moved (`movable`, furnitureKit.ts), and merged within itself paid a draw a material of its own:
// the home drew 321 times facing in at High where it drew 177 with its furniture merged into the room (#1463,
// `lab village --only sweepWithinBudgets`). Here, once a layout is shown, every placed piece's still meshes are laid
// into one mesh a material in the room's frame, and the pieces' own meshes hidden; made again when the layout or the
// pieces' looks change. Left drawn on their own: what moves (`userData.moving`), a tabletop's preset (shown and hidden
// by the curio on it), the chess set and the stash's chest (their pieces and lid move), a seat (outlined as he nears
// it, `entities/sitting.ts`: the engine outlines a node by what it draws) and the pieces built apart (stools, Odo's
// orders, their meshes never frozen). While Arrange is open every piece is drawn on its own: it outlines any piece,
// and drags them (`holdFurnitureApart`).
import { Geometry, Material, mergeGeometries, Mesh, Node } from '../../engine/api/index.ts';
import {
  byVertexColour, colouredBy, colourOf, coloursDiffer, coloursInVertices, lookButColour, looksRead,
} from '../../world/mergeColours';
import { placedPart } from '../../world/stillMerge';
import { furnishing, type FurnitureId, type Layout } from '../data/furniture';
import { position } from '../game/furniture';
import { pieces } from './furnitureKit';

/** What's laid as one under a parent of pieces: its merged meshes, those of the loft's apart (shown with its deck),
 *  the meshes they hide and what they were made of. */
interface AsOne {
  floor: Node;
  loft: Node;
  hidden: Mesh[];
  made: string;
  /** the materials its merges draw by, each a copy whose colour is in the vertices */
  materials: Material[];
}

/** each parent of pieces' merge (the joined house's room group) */
const asOne = new Map<Node, AsOne>();
/** whether every piece is drawn on its own (Arrange open) */
let heldApart = false;
/** whether the loft's pieces are shown (`showDeckPieces`) */
let loftShown = true;

/** The pieces never laid as one: their parts move, or the engine outlines them by what they draw. */
const ALWAYS_APART: ReadonlySet<FurnitureId> = new Set<FurnitureId>(['chess', 'chest']);

/** Whether a piece is laid as one where it's placed. */
function laysAsOne(id: FurnitureId, layout: Layout): boolean {
  const piece = pieces.get(id)!;
  const f = furnishing(id);
  if (ALWAYS_APART.has(id) || piece.seat || f.stool || f.ordered || piece.unpack) return false;
  // (its node merged within itself by the room's merge: what wasn't kept its parts as built, never frozen)
  if (!piece.node.userData.mergeWithin) return false;
  return !position(layout, id).stored;
}

/** Whether `mesh` is drawn as it stands, nothing of it or over it within its piece moving or shown by a curio. */
function still(mesh: Mesh, piece: Node): boolean {
  if (!mesh.isMesh || mesh.matrixAutoUpdate || !mesh.visible || mesh.children.length || mesh.onBeforeRender) return false;
  if ((mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return false;
  if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh || Array.isArray(mesh.material)) return false;
  const geometry = mesh.geometry;
  if (Object.keys(geometry.morphAttributes).length || geometry.drawRange.count !== Infinity) return false;
  for (let at: Node | null = mesh; at && at !== piece; at = at.parent) {
    if (at.userData.moving || at.userData.tabletop || !at.visible) return false;
  }
  return true;
}

/** What sets a mesh's merge apart: how its material draws, but for its colour where that goes into the vertices
 *  (each piece's materials are copies of their own and 97 of 142 colours differ, a stain or a fabric's:
 *  `mergeColours.ts`), its attributes' kinds, its index, its shadows, its order and layers. By the material itself,
 *  75 meshes were laid into 28 and the home drew 421 times for 434. */
function keyOf(mesh: Mesh): string {
  const geometry = mesh.geometry;
  const attributes = Object.keys(geometry.attributes).sort().map((name) => {
    const attribute = geometry.attributes[name];
    return `${name}${attribute.itemSize}${attribute.array.constructor.name}${attribute.normalized}`;
  });
  const material = mesh.material as Material;
  const look = coloursInVertices(mesh) ? `by vertex|${lookButColour(material)}` : material.uuid;
  return `${look}|${attributes.join(',')}|${geometry.index ? 'i' : 'f'}|${mesh.receiveShadow}|${mesh.castShadow}|`
    + `${mesh.renderOrder}|${mesh.layers.mask}`;
}

/** Every still mesh of the pieces laid as one, by their parent and floor, each with what tells its look. */
function gathered(layout: Layout): Map<Node, { floor: Mesh[]; loft: Mesh[] }> {
  const byParent = new Map<Node, { floor: Mesh[]; loft: Mesh[] }>();
  for (const [id, piece] of pieces) {
    const parent = piece.node.parent;
    if (!parent || !laysAsOne(id, layout)) continue;
    const meshes = byParent.get(parent) ?? { floor: [], loft: [] };
    byParent.set(parent, meshes);
    const into = position(layout, id).loft ? meshes.loft : meshes.floor;
    piece.node.updateMatrixWorld(true);
    piece.node.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh && still(mesh, piece.node)) into.push(mesh);
    });
  }
  return byParent;
}

/** What a set of meshes was laid from: each one, its look and where it stands. */
function madeOf(meshes: readonly Mesh[]): string {
  // (its colour among them: the finishes recolour a fabric in place, and its vertices must be laid again)
  return meshes.map((mesh) => {
    const tint = (mesh.material as { color?: unknown }).color ? colourOf(mesh) : '';
    return `${mesh.id}:${keyOf(mesh)}:${tint}:${mesh.matrixWorld.elements.join(',')}`;
  }).join(';');
}

/** how wide a cell of the floor the pieces are laid as one in is (m): each merge is culled by its own sphere, and laid
 *  across the house (both its rooms, joined in one scene) none ever was: the home facing in drew 17 thousand
 *  triangles more, of pieces behind the camera and in the Hall of Records. At 3 m no stand of the sweep draws over what
 *  it did piece by piece but by 0.3% of its triangles; at 4 the home facing in drew 13 thousand more */
const CELL = 3;

/** The cell of the floor `mesh` is drawn in, by its sphere's middle: a piece built with the room has its node at the
 *  room's middle and its parts out where it stands, and by the node's place the cabinet and the table by two walls
 *  were one cell, a merge 6.1 m round drawn behind the camera at the Hall of Records' door (5 draws more). */
function cellOf(mesh: Mesh): string {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const middle = mesh.geometry.boundingSphere!.center.clone().applyMatrix4(mesh.matrixWorld);
  return `${Math.floor(middle.x / CELL)},${Math.floor(middle.z / CELL)}`;
}

/** `meshes` laid as one a look under `into`, in its parent's frame; the meshes each laid hidden. */
function layInto(into: Node, meshes: readonly Mesh[], hidden: Mesh[], materials: Material[]): void {
  const parent = into.parent!;
  parent.updateMatrixWorld(true);
  const fromParent = parent.matrixWorld.clone().invert();
  const groups = new Map<string, Mesh[]>();
  for (const mesh of meshes) {
    const key = `${keyOf(mesh)}|${cellOf(mesh)}`;
    const group = groups.get(key) ?? [];
    groups.set(key, group);
    group.push(mesh);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const first = group[0];
    const byVertex = coloursInVertices(first) && coloursDiffer(group);
    const parts: Geometry[] = group.map((mesh) => {
      const part = placedPart(mesh.geometry, fromParent.clone().multiply(mesh.matrixWorld));
      return byVertex ? colouredBy(part, mesh) : part;
    });
    const merged = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!merged) continue;
    let material = first.material as Material;
    if (byVertex) {
      material = byVertexColour(material);
      materials.push(material);
    }
    const one = new Mesh(merged, material);
    one.name = `furniture as one: ${(first.material as Material).name || first.name || 'merged'}`;
    one.receiveShadow = first.receiveShadow;
    one.castShadow = first.castShadow;
    one.renderOrder = first.renderOrder;
    one.layers.mask = first.layers.mask;
    one.userData.noBake = true;
    one.userData.mergedOf = group.length;
    // (its node at its sphere's middle, so the engine culls it by its own sphere: `mergeUnderSteps`)
    merged.computeBoundingSphere();
    const middle = merged.boundingSphere!.center.clone();
    merged.translate(-middle.x, -middle.y, -middle.z);
    one.position.copy(middle);
    into.add(one);
    one.updateMatrixWorld(true);
    one.matrixAutoUpdate = false;
    for (const mesh of group) {
      mesh.visible = false;
      hidden.push(mesh);
    }
  }
}

/** A parent's merge let go: its meshes disposed, the pieces' own shown again. */
function letGo(parent: Node, made: AsOne): void {
  for (const mesh of made.hidden) mesh.visible = true;
  for (const material of made.materials) material.dispose();
  for (const node of [made.floor, made.loft]) {
    node.traverse((object) => (object as Mesh).isMesh && (object as Mesh).geometry.dispose());
    node.removeFromParent();
  }
  asOne.delete(parent);
}

/** Every merge let go, each piece drawn on its own again. */
function partAll(): void {
  for (const [parent, made] of [...asOne]) letGo(parent, made);
}

/** The pieces placed as `layout` has them laid as one a look, unless they already are (called as it's shown,
 *  `showFurniture`). */
export function joinStillFurniture(layout: Layout): void {
  if (heldApart) return;
  looksRead();
  // (each piece's own meshes counted as they'd be drawn: the merge's hidden shown first)
  const before = new Map(asOne);
  for (const made of before.values()) for (const mesh of made.hidden) mesh.visible = true;
  const byParent = gathered(layout);
  for (const [parent, made] of before) {
    const now = byParent.get(parent);
    const same = now && made.made === madeOf([...now.floor, ...now.loft]) && made.floor.parent === parent;
    if (same) {
      for (const mesh of made.hidden) mesh.visible = false;
      byParent.delete(parent);
      continue;
    }
    letGo(parent, made);
  }
  for (const [parent, { floor, loft }] of byParent) {
    const made: AsOne = {
      floor: new Node(), loft: new Node(), hidden: [], made: madeOf([...floor, ...loft]), materials: [],
    };
    made.floor.name = 'furniture as one';
    made.loft.name = 'furniture as one (loft)';
    parent.add(made.floor, made.loft);
    made.loft.visible = loftShown;
    layInto(made.floor, floor, made.hidden, made.materials);
    layInto(made.loft, loft, made.hidden, made.materials);
    asOne.set(parent, made);
  }
}

/** Every piece drawn on its own while `on` (Arrange open: it outlines and drags any piece); off, laid as one again
 *  at the next layout shown. */
export function holdFurnitureApart(on: boolean): void {
  heldApart = on;
  if (on) partAll();
}

/** The loft's pieces laid as one shown or hidden with its deck (`showDeckPieces`). */
export function showLoftAsOne(shown: boolean): void {
  loftShown = shown;
  for (const made of asOne.values()) made.loft.visible = shown;
}

/** A harness's: the meshes laid as one now and those they hide. */
export function furnitureAsOneSaid(): { merged: number; hidden: number } {
  let merged = 0;
  let hidden = 0;
  for (const made of asOne.values()) {
    merged += made.floor.children.length + made.loft.children.length;
    hidden += made.hidden.length;
  }
  return { merged, hidden };
}

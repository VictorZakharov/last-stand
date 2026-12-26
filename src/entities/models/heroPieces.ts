// The pieces a hero's merged slots (`heroAsOne.ts`) are made of: what each was merged from, the bones it has of its own
// in its slots' skins, and a piece taken out of them as his gear changes. Its bones there are put on a node of no size,
// so its triangles close up to a point and the slot draws the rest of him as before: no buffer is written, no index
// made again. Taken apart whole for a gear change, every piece of him was drawn at its full detail for the frames till
// he was merged again, and the small parts of him that had nothing to do with it changed and changed back.
import {
  Bone, Mat4, Node, type Color, type Geometry, type Material, type Mesh, type Skeleton, type SkinnedMesh,
} from '../../engine/api/index.ts';
import { CROWD_LAYER } from '../../core/layers';

/** A piece as a slot is merged of it. */
export interface HeroPart {
  mesh: Mesh;
  casts: boolean;
  wholeGeo: Geometry;
  /** a rigid piece's bone in its slot, or -1 for a SkinnedMesh */
  joint: number;
  /** for a SkinnedMesh: its slot's bone for each of its own that moves a point of it */
  boneMap: Int32Array | null;
  color: Color;
  hasVertexColor: boolean;
  uvRx: number;
  uvRy: number;
  uvOx: number;
  uvOy: number;
}

/** A piece as it lies in a merged slot: its vertices there, and its bones, `bones` of them from `firstBone`. */
export interface SlotPart {
  mesh: Mesh;
  wholeGeo: Geometry;
  baseVertex: number;
  vCount: number;
  mirrored: boolean;
  firstBone: number;
  bones: number;
}

/** What of a slot a piece is taken out of. */
interface SlotSkin {
  mesh: SkinnedMesh;
  skeleton: Skeleton;
  parts: readonly SlotPart[];
  /** its bones as built, while any of its pieces is taken out */
  bonesBuilt: Bone[] | null;
}

/** A piece of him drawn by his slots now, off every camera's layer: what it was as it was merged. */
export interface MergedPiece {
  mesh: Mesh;
  /** what it was merged from (`partKey`, and its slot's look) */
  key: string;
  layers: number;
  casts: boolean;
  material: Material;
  /** whether it's left unplaced while merged */
  unplaced: boolean;
}

/** the size of what stands for a piece taken out (never 0: a zero scale's inverse is NaN) */
const NO_SIZE = 1e-6;
/** how high in him it stands (m) */
const GONE_AT = 1;

/** The node a piece taken out hangs on, under a hero's own `root`. */
export function goneNode(root: Node): Node {
  const gone = new Node();
  gone.name = 'taken out of his merged body';
  gone.position.y = GONE_AT;
  gone.scale.setScalar(NO_SIZE);
  root.add(gone);
  return gone;
}

/** `mesh`'s part taken out of `slot`, where it has one: hung on `gone`. */
export function takeOutOfSlot(slot: SlotSkin, mesh: Mesh, gone: Node): void {
  const part = slot.parts.find((one) => one.mesh === mesh);
  if (!part) return;
  slot.bonesBuilt ??= slot.skeleton.bones.slice();
  slot.skeleton.hang(part.firstBone, new Array<Bone>(part.bones).fill(gone as Bone));
  slot.mesh.redraw();
}

/** Every piece taken out of `slot` back in it, as built. */
export function putBackInSlot(slot: SlotSkin): void {
  if (!slot.bonesBuilt) return;
  slot.skeleton.hang(0, slot.bonesBuilt);
  slot.bonesBuilt = null;
  slot.mesh.redraw();
}

/** `piece` on the layer it had, and placed, as before it was merged. */
export function restorePiece({ mesh, layers, unplaced }: MergedPiece): void {
  if (unplaced) {
    delete mesh.userData.unplaced;
    mesh.matrixWorldNeedsUpdate = true;
  }
  // Only restore if the piece is still on CROWD_LAYER (avoid clobbering HIDDEN_LAYER/ARMS_LAYER set by viewArms).
  if (mesh.layers.mask === 1 << CROWD_LAYER) mesh.layers.mask = layers;
}

/** A stable number for each skeleton a hero's skinned piece is bound to (for a slot's signature). */
const skeletonIds = new WeakMap<Skeleton, number>();
let nextSkeletonId = 0;
function skeletonId(skeleton: Skeleton): number {
  let id = skeletonIds.get(skeleton);
  if (id === undefined) skeletonIds.set(skeleton, id = ++nextSkeletonId);
  return id;
}

/** The numbers of `matrix` rounded, for a signature (by `Math.round`, which says -0 as 0: `toFixed` wrote a
 *  rounding's sign, and a piece's place read -0.00000 one frame and 0.00000 the next, so no slot was ever kept). */
function matrixKey(matrix: Mat4): string {
  let key = '';
  for (const value of matrix.elements) key += `${Math.round(value * 1e4)},`;
  return key;
}

/** The node a rigid piece moves with (its joint, or itself where nothing says it hangs still on one), null for a
 *  skinned piece. */
export function jointOf(mesh: Mesh): Node | null {
  if ((mesh as SkinnedMesh).isSkinnedMesh) return null;
  return mesh.userData.sculpted && mesh.parent ? mesh.parent : mesh;
}

const scratchPlace = new Mat4();

/** Where `mesh` lies on the joint it hangs on: read off its own place, as a merged piece's world matrix is left as it
 *  was. */
function placeOnJoint(mesh: Mesh, joint: Node): Mat4 {
  if (joint === mesh) return scratchPlace.identity();
  if (!mesh.matrixAutoUpdate) return mesh.matrix;
  return scratchPlace.compose(mesh.position, mesh.quaternion, mesh.scale);
}

/** What a piece is merged from, for a slot's signature: the mesh, its geometry, its material, its look in the merge and
 *  where it hangs from its joint (a rigid piece) or its bind (a skinned one). Two slots of the same signatures are the
 *  same vertices, so a slot whose pieces are all still there as they were is kept as it was built. */
export function partKey(part: HeroPart): string {
  const { mesh, wholeGeo, color } = part;
  const mat = mesh.material as Material;
  let key = `${mesh.id}:${wholeGeo.id}.${wholeGeo.version}:${mat.id}:${part.casts ? 1 : 0}`
    + `:${color.r.toFixed(4)},${color.g.toFixed(4)},${color.b.toFixed(4)}:${part.hasVertexColor ? 1 : 0}`
    + `:${part.uvRx},${part.uvRy},${part.uvOx},${part.uvOy}`;
  const joint = jointOf(mesh);
  if (joint) {
    key += `|r${joint.id}:${matrixKey(placeOnJoint(mesh, joint))}`;
  } else {
    const { skeleton, bindMatrix } = mesh as SkinnedMesh;
    key += `|s${skeletonId(skeleton)}.${skeleton.version}:${matrixKey(bindMatrix)}`;
  }
  return key;
}

/** each skinned geometry's bones that move a point of it, in order, found once */
const movedBy = new WeakMap<Geometry, number[]>();

/** The bones of its own that move a point of `geometry`. */
function bonesMoving(geometry: Geometry): number[] {
  let used = movedBy.get(geometry);
  if (used) return used;
  const { skinIndex, skinWeight } = geometry.attributes;
  const found = new Set<number>();
  for (let point = 0; point < skinIndex.count; point++) {
    for (let at = 0; at < 4; at++) {
      if (skinWeight.getComponent(point, at) > 0) found.add(skinIndex.getComponent(point, at));
    }
  }
  used = [...found].sort((a, b) => a - b);
  movedBy.set(geometry, used);
  return used;
}

/** The bones one slot's vertices are skinned to, gathered as its pieces are, each piece's its own so it can be taken
 *  out alone (`takeOutOfSlot`): a rigid piece's joint (bound where it stands now, in the hero root's space), a skinned
 *  one's bones that move it. */
export class SlotBones {
  readonly bones: Bone[] = [];
  readonly inverses: Mat4[] = [];

  constructor(private readonly rootInv: Mat4) {}

  /** `part` with its bones in the slot. */
  boned(part: HeroPart): HeroPart {
    const joint = jointOf(part.mesh);
    if (joint) return { ...part, joint: this.rigidJoint(joint), boneMap: null };
    return { ...part, joint: -1, boneMap: this.skinMap((part.mesh as SkinnedMesh).skeleton, part.wholeGeo) };
  }

  /** The slot's bone for a rigid piece hanging on `node`. */
  private rigidJoint(node: Node): number {
    this.bones.push(node as unknown as Bone);
    this.inverses.push(new Mat4().multiplyMatrices(this.rootInv, node.matrixWorld).invert());
    return this.bones.length - 1;
  }

  /** The slot's bones for a skinned piece's skeleton, by the piece's own bone indices. */
  private skinMap(skeleton: Skeleton, geometry: Geometry): Int32Array {
    const map = new Int32Array(skeleton.bones.length).fill(-1);
    for (const bone of bonesMoving(geometry)) {
      map[bone] = this.bones.length;
      this.bones.push(skeleton.bones[bone]);
      this.inverses.push(skeleton.boneInverses[bone].clone());
    }
    return map;
  }
}

/** The bones `part` has in its slot: its first, and how many. */
export function bonesOf(part: HeroPart): { firstBone: number; bones: number } {
  if (!part.boneMap) return { firstBone: part.joint, bones: 1 };
  const own = part.boneMap.filter((bone) => bone >= 0);
  return { firstBone: Math.min(...own), bones: own.length };
}

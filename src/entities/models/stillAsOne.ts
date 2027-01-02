// A hero who stands still drawn as a few meshes, his alike parts merged where they stand (WebGL). The hall of heroes'
// heroes stand on their plinths unposed while the camera is outside (`holdStill` in game/hall.ts), yet each was drawn
// part by part: from the square the two were 133 of the frame's 439 draws, about 2.9 ms of the render's CPU in a dev
// build, for 0.03% of the frame's pixels seen through the door. Here his shown parts are laid into meshes of his own
// space, one for each set of parts drawn alike (the same look: a skinned part's copy of a material and the rigid
// parts' material it was copied from are one), each vertex where his pose puts it (a skinned part's posed on the CPU
// as three's shader poses it, its normals with it), and drawn in the parts' place, which are taken off every layer meanwhile. Nothing
// new compiles: a set with a rigid part is drawn as a plain mesh with that part's material, whose program is the rigid
// parts'; a set of skinned parts alone is drawn as a skinned mesh on one bone that never moves, with the first part's
// material. The row shares a slice per frame (`STILL_SLICE_MS`), with each set drawn in its parts' place as
// it's made (its upload a frame of its own), and made again from the start as soon as a part it was made of changes
// (his far detail, his gear shown or hidden). `?stillAsOne=0` draws each part on its own.
import {
  AttachedBindMode, Attribute, Bone, Color, DetachedBindMode, FIELDS, Geometry, InstancedMesh, LookMaterial, Mat3,
  Mat4, Material, Mesh, Node, Skeleton, SkinnedMesh, StaticDrawUsage, TypedArray, Vec3,
} from '../../engine/api/index.ts';
import { layCopied, layTriangles, layTurned, usedVertices, type Used, type BoneMatrices } from '../../engine/pkg/bulwark.js';
import { perfClock } from '../../core/perfClock';
import { kitMarkOf } from './kitTwin';

/** Whether a still hero is drawn as a few meshes (`?stillAsOne=0`: each part on its own), read at each step. Off on
 *  WebGPU while it drew a hero as one its own way (`drawAsOne.ts`), and left off when that went with three's drawing
 *  of the scene: under the engine no hero was merged, 48 draws more from the square (`lab village --only
 *  heroesStillAsOne`). */
export const stillAsOne = {
  on: typeof location === 'undefined' || !/[?&]stillAsOne=0/.test(location.search),
  /** the lab's canary: normals laid as they were made, not turned as their parts are drawn (`lab village --only
   *  heroesStillAsOne`) */
  unturned: false,
};

/** how long a frame's slice of the merge goes on (ms, by `perfClock`): two heroes' parts are some 60k vertices */
export const STILL_SLICE_MS = 1.5;

/** A part as it was merged: the mesh, what it drew and the layers it was drawn on (it's taken off every layer while
 *  merged: hidden, what hangs from it would go with it). */
interface Merged {
  readonly mesh: Mesh;
  readonly geometry: Geometry;
  readonly material: Material;
  readonly layers: number;
}

/** The attributes a part is merged with: what its material reads (a skinned part's bones are laid in its vertices). */
const attributesOf = (geometry: Geometry): string[] => Object.keys(geometry.attributes)
  .filter((name) => name !== 'skinIndex' && name !== 'skinWeight')
  .sort();

/** Whether `mesh` can be merged: one opaque material drawn by three as it stands (no work of its own before its draw,
 *  no glow, no hood's shade, which read its own space), casting no shadow, its shape fixed and its attributes plain. */
function mergeable(mesh: SkinnedMesh): boolean {
  if (!mesh.isMesh || (mesh as unknown as InstancedMesh).isInstancedMesh) return false;
  if (mesh.onBeforeRender || mesh.renderOrder !== 0 || mesh.castShadow) return false;
  if (mesh.userData.drawsAlone || mesh.layers.mask === 0) return false;
  if (mesh.isSkinnedMesh && !mesh.skeleton) return false;
  const material = mesh.material;
  if (Array.isArray(material) || material.transparent || (material as LookMaterial).isLookMaterial) return false;
  if (readsOwnSpace(material)) return false;
  const geometry = mesh.geometry;
  if (geometry.groups.length > 1 || geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return false;
  if (Object.keys(geometry.morphAttributes).length || geometry.attributes.tangent || !geometry.attributes.normal) return false;
  for (const name of Object.keys(geometry.attributes)) {
    const attribute = geometry.attributes[name];
    if (!(attribute instanceof Attribute)) return false;
  }
  const position = geometry.attributes.position as Attribute;
  const normal = geometry.attributes.normal as Attribute;
  return position.usage === StaticDrawUsage && position.array instanceof Float32Array
    && normal.array instanceof Float32Array;
}

/** what the kit's patch gives a material (`core/materials.ts`): its looks read off it */
interface KitLooked {
  kitLooks?: { aura: { value: Color }; rim: { value: Color }; near: { value: number };
    hair: { value: Vec3 } };
}

/** Whether `material` draws by the place in its mesh's own space (a worn item's glow), which a merge moves. */
function readsOwnSpace(material: Material): boolean {
  const aura = (material as KitLooked).kitLooks?.aura.value;
  return !!aura && (aura.r > 0 || aura.g > 0 || aura.b > 0);
}

/** ids of the objects a material holds that are compared by what they are (a hook, a map) */
const ids = new WeakMap<object, number>();
let lastId = 0;
const idOf = (thing: object): number => {
  let id = ids.get(thing);
  if (id === undefined) ids.set(thing, id = ++lastId);
  return id;
};

/** the properties of a material that don't change how it draws */
const UNDRAWN = new Set(['id', 'uuid', 'name', 'version', 'userData', 'kitLooks', '_listeners']);

/** One property's value as its look's key: a number or a flag as it is, a colour or a vector by its numbers, anything
 *  else by what it is. */
function valueKey(value: unknown): string {
  if (value === null || typeof value !== 'object') return String(value);
  const numbers = value as { isColor?: boolean; isVec2?: boolean; isVec3?: boolean; isVec4?: boolean;
    toArray?: () => number[] };
  if (numbers.isColor || numbers.isVec2 || numbers.isVec3 || numbers.isVec4) return numbers.toArray!().join(',');
  return `#${idOf(value)}`;
}

/** What `material` draws as: its kind, the kit material it is or was copied from (models/kitTwin.ts), and every
 *  property and look it draws by. Two materials of one key draw the same (a skinned part's copy and the rigid parts'
 *  material it was copied from). Its fields are the API's store (`FIELDS`: its colour, maps, sides...), read beside
 *  its own properties: they're accessors on its class, and read by its own keys alone the parts of every dye of one
 *  kit material were merged under the first one's colour (`lab village --only heroesStillAsOne` close, 0.40%). */
export function lookOf(material: Material): string {
  const mark = kitMarkOf(material);
  const words = [material.type, mark ? String(idOf(mark)) : '-'];
  const fields = material[FIELDS];
  for (const name of Object.keys(fields).sort()) words.push(`${name}=${valueKey(fields[name])}`);
  const own = material as unknown as Record<string, unknown>;
  for (const name of Object.keys(material).sort()) {
    if (UNDRAWN.has(name) || name.startsWith('_')) continue;
    words.push(`${name}=${valueKey(own[name])}`);
  }
  const looks = (material as KitLooked).kitLooks;
  if (looks) words.push(valueKey(looks.rim.value), String(looks.near.value), valueKey(looks.hair.value));
  words.push(JSON.stringify(material.userData));
  return words.join('|');
}

/** What parts must share to be merged: their look, their layers, their shadows taken, their attributes' kinds. */
function keyOf(mesh: Mesh, looks: Map<Material, string>): string {
  const material = mesh.material as Material;
  let look = looks.get(material);
  if (look === undefined) looks.set(material, look = lookOf(material));
  const geometry = mesh.geometry;
  const attributes = attributesOf(geometry).map((name) => {
    const attribute = geometry.attributes[name] as Attribute;
    return `${name}${attribute.itemSize}${attribute.array.constructor.name}${attribute.normalized}`;
  });
  return `${look}|${mesh.layers.mask}|${mesh.receiveShadow}|${attributes.join(',')}`;
}

/** Whether `object` is shown as far up as `root`. */
function shownUnder(object: Node, root: Node): boolean {
  for (let at: Node | null = object; at; at = at.parent) {
    if (!at.visible) return false;
    if (at === root) return true;
  }
  return false;
}

const _world = new Mat4();
const _bone = new Mat4();
const _unbind = new Mat4();
const _holderInverse = new Mat4();
const _normals = new Mat3();
const _turn = new Mat3();

/**
 * Where a part's vertices go in the holder's space, by bone: each bone's matrix for positions (16 numbers) and for
 * normals (9), a rigid part's one. A skinned vertex is drawn by three at Σ wₖ B⁻¹ Mₖ B p (B its bind matrix, Mₖ its
 * bones' matrices), turned to the world by its mesh's W; here each bone's is H⁻¹ W B⁻¹ Mₖ B (H the holder's world
 * matrix), so a vertex lands at the weighted sum of its bones' places. Normals: three turns a skinned normal by the
 * same blend, then by W's normal matrix; drawn by H's, the merged one is Hᵀ W⁻ᵀ of it.
 */
function boneMatricesOf(mesh: Mesh, holder: Node): BoneMatrices {
  _holderInverse.copy(holder.matrixWorld).invert();
  _world.multiplyMatrices(_holderInverse, mesh.matrixWorld);
  _normals.getNormalMatrix(mesh.matrixWorld);
  _turn.setFromMatrix4(holder.matrixWorld).transpose();
  _normals.premultiply(_turn);
  const skinned = mesh as SkinnedMesh;
  if (!skinned.isSkinnedMesh) {
    return { places: Float32Array.from(_world.elements), normals: Float32Array.from(_normals.elements) };
  }
  const bones = skinned.skeleton.bones;
  const places = new Float32Array(bones.length * 16);
  const normals = new Float32Array(bones.length * 9);
  const blend = new Mat3();
  // (bound where it stands, its bind's inverse is its world's now, as the engine draws it and three kept it: the API
  // keeps the inverse as bound, and by it a hero placed after his bind had his merged sleeves and boots off his own,
  // 0.40% of the close look apart)
  const unbind = skinned.bindMode === AttachedBindMode
    ? _unbind.copy(mesh.matrixWorld).invert()
    : skinned.bindMatrixInverse;
  for (let b = 0; b < bones.length; b++) {
    // (a bone's matrix as three's skeleton makes it, from its world matrix and its inverse at the bind)
    _bone.multiplyMatrices(bones[b].matrixWorld, skinned.skeleton.boneInverses[b]);
    _bone.premultiply(unbind).multiply(skinned.bindMatrix);
    blend.setFromMatrix4(_bone).premultiply(_normals);
    _bone.premultiply(_world);
    places.set(_bone.elements, b * 16);
    normals.set(blend.elements, b * 9);
  }
  return { places, normals };
}

/** A set of parts as it's merged: its parts, what each draws, and the arrays laid so far. */
interface Laying {
  readonly parts: Mesh[];
  readonly used: Used[];
  readonly names: string[];
  arrays: Map<string, TypedArray>;
  index: Uint32Array | Uint16Array;
  vertex: number;
  corner: number;
}

/** Part `k` of `laying` laid into its arrays, in the holder's space. */
function layPart(laying: Laying, k: number, holder: Node): void {
  const mesh = laying.parts[k];
  const used = laying.used[k];
  const geometry = mesh.geometry;
  const bones = boneMatricesOf(mesh, holder);
  const skin = (mesh as SkinnedMesh).isSkinnedMesh ? geometry.attributes : null;
  const from = laying.vertex;
  for (const name of laying.names) {
    const source = geometry.attributes[name] as Attribute;
    const into = laying.arrays.get(name)!;
    if (name === 'position' || (name === 'normal' && !stillAsOne.unturned)) {
      layTurned(source, into, from, used.vertices, name === 'position', bones, skin);
    } else layCopied(source, into, from, used.vertices);
  }
  // (a part drawn mirrored turns its faces as three would; the merged mesh is drawn as its holder is)
  const mirrored = (mesh.matrixWorld.determinant() < 0) !== (holder.matrixWorld.determinant() < 0);
  layTriangles(laying.index, laying.corner, used, from, mirrored);
  laying.vertex += used.vertices.length;
  laying.corner += used.index.length;
}

/** A set's arrays made, each the size of every part's vertices it draws. */
function begin(parts: Mesh[]): Laying {
  const used = parts.map(({ geometry: g }) => usedVertices(g.attributes.position.count, g.index?.array ?? null));
  const vertices = used.reduce((sum, u) => sum + u.vertices.length, 0);
  const corners = used.reduce((sum, u) => sum + u.index.length, 0);
  const names = attributesOf(parts[0].geometry);
  const arrays = new Map<string, TypedArray>();
  for (const name of names) {
    const attribute = parts[0].geometry.attributes[name] as Attribute;
    const kind = attribute.array.constructor as new (length: number) => TypedArray;
    arrays.set(name, new kind(vertices * attribute.itemSize));
  }
  const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  return { parts, used, names, arrays, index, vertex: 0, corner: 0 };
}

/** The mesh a laid set is drawn as: a plain one with a rigid part's material, else a skinned one on `skeleton`'s
 *  one bone that never moves, with a skinned part's (their programs are theirs). */
function meshOf(laying: Laying, skeleton: Skeleton): Mesh {
  const first = laying.parts[0];
  const geometry = new Geometry();
  for (const name of laying.names) {
    const attribute = first.geometry.attributes[name] as Attribute;
    geometry.setAttribute(name, new Attribute(laying.arrays.get(name)!, attribute.itemSize, attribute.normalized));
  }
  geometry.setIndex(new Attribute(laying.index, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  const rigid = laying.parts.find((part) => !(part as SkinnedMesh).isSkinnedMesh);
  let mesh: Mesh;
  if (rigid) mesh = new Mesh(geometry, rigid.material);
  else {
    // (every vertex wholly on the one bone: indices as floats, as the heroes' are, `Sculpt.skin`)
    const vertices = laying.vertex;
    geometry.setAttribute('skinIndex', new Attribute(new Float32Array(vertices * 4), 4));
    const weights = new Float32Array(vertices * 4);
    for (let v = 0; v < vertices; v++) weights[v * 4] = 1;
    geometry.setAttribute('skinWeight', new Attribute(weights, 4));
    const skinned = new SkinnedMesh(geometry, first.material);
    skinned.bindMode = DetachedBindMode;
    skinned.bind(skeleton, new Mat4());
    mesh = skinned;
  }
  mesh.name = 'still as one';
  mesh.layers.mask = first.layers.mask;
  mesh.receiveShadow = first.receiveShadow;
  mesh.castShadow = false;
  return mesh;
}

/** Whether `part` is hidden or draws another geometry or material than it was merged with. */
const changedSince = (part: Merged, holder: Node): boolean => !shownUnder(part.mesh, holder)
  || part.mesh.geometry !== part.geometry || part.mesh.material !== part.material;

/** A hero standing still drawn as a few meshes: `step` each frame he stands (a slice of the merge, then its meshes in
 *  his parts' place, made again if a part changes), `undo` as he moves again or leaves. */
export class StillAsOne {
  private steps: Generator<void, boolean, undefined> | null = null;
  /** whether every set is merged and shown */
  private done = false;
  private meshes: Mesh[] = [];
  private merged: Merged[] = [];
  /** the bone the sets of skinned parts alone are drawn on, never moved (out of the scene: its matrix is none) */
  private readonly skeleton = new Skeleton([new Bone()]);

  constructor(private readonly holder: Node) {}

  /** how many times a merge was let go, and why the last was (a lab's report of a hero never merged) */
  private undone = 0;
  private lastUndone = '';
  /** how many frames it was stepped */
  private stepped = 0;

  /** Where his merge stands, said: merged, under way or not begun, the parts merged, and what last let one go. */
  said(): string {
    const where = this.done ? 'merged' : this.steps ? 'merging' : 'not merging';
    const why = this.undone ? `, let go ${this.undone} times (last: ${this.lastUndone})` : '';
    const on = stillAsOne.on ? '' : ', merging held off';
    return `${where}, ${this.merged.length} parts merged, stepped ${this.stepped} times${why}${on}`;
  }

  /** Always release stale pieces. Return the time left in the row's merge slice. */
  step(left: number): number {
    this.stepped++;
    // (read each step: the lab draws a frame merged and one not, `lab village`)
    if (!stillAsOne.on) this.letGo('held off');
    // Fog can hide a whole plinth while the row is active. A hidden root would
    // invalidate every part, then finish an empty merge. Recheck on reveal.
    else if (!this.holder.visible) return left;
    else if (this.stale()) this.letGo(this.staleWhy());
    if (left <= 0 || !stillAsOne.on || this.done) return left;
    this.steps ??= this.merge();
    const since = perfClock.now();
    // (one merged mesh shown a frame at most: each is a mesh the engine takes whole in the frame it's first drawn, and
    // shown in one slice together they were frames of 50 to 80 ms with the CPU 4 times slower, `slowMeshes.ts`)
    const shown = this.meshes.length;
    while (perfClock.now() - since < left && this.meshes.length === shown) {
      const step = this.steps.next();
      if (!step.done) continue;
      this.steps = null;
      // (a part changed as it was merged: begun again next frame)
      if (step.value) this.done = true;
      else this.letGo('a part changed as it was merged');
      break;
    }
    return left - (perfClock.now() - since);
  }

  /** `undo`, counted with why, where something but his leaving lets the merge go. */
  private letGo(why: string): void {
    if (this.merged.length === 0 && !this.steps && !this.done) return;
    this.undone++;
    this.lastUndone = why;
    this.undo();
  }

  /** Why the merge is stale: the first part merged that changed, and how. */
  private staleWhy(): string {
    const part = this.merged.find((one) => one.mesh.layers.mask !== 0 || changedSince(one, this.holder));
    if (!part) return 'nothing';
    const how = part.mesh.layers.mask !== 0 ? 'put on a layer'
      : !shownUnder(part.mesh, this.holder) ? 'hidden'
        : part.mesh.geometry !== part.geometry ? 'another geometry' : 'another material';
    return `${part.mesh.name || 'a part'} ${how}`;
  }

  /** His parts drawn again, the merged meshes let go of; a merge under way dropped. */
  undo(): void {
    this.steps = null;
    this.done = false;
    for (const part of this.merged) part.mesh.layers.mask = part.layers;
    this.merged = [];
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.meshes = [];
  }

  /** Whether a part merged changed since: hidden, put on a layer, drawing another geometry or material. */
  private stale(): boolean {
    return this.merged.some((part) => part.mesh.layers.mask !== 0 || changedSince(part, this.holder));
  }

  /** The merge, a set or a part a step, each set shown in its parts' place as it's made (their uploads a frame
   *  apart); false once a part changed as it was merged. */
  private *merge(): Generator<void, boolean, undefined> {
    const parts: Mesh[] = [];
    this.holder.traverse((object) => {
      const mesh = object as SkinnedMesh;
      if (mesh.isMesh && shownUnder(mesh, this.holder) && mergeable(mesh)) parts.push(mesh);
    });
    const looks = new Map<Material, string>();
    const sets = new Map<string, Merged[]>();
    for (const mesh of parts) {
      const key = keyOf(mesh, looks);
      const part = { mesh, geometry: mesh.geometry, material: mesh.material as Material, layers: mesh.layers.mask };
      const set = sets.get(key);
      if (set) set.push(part);
      else sets.set(key, [part]);
    }
    yield;
    for (const set of sets.values()) {
      // (a set of one part is drawn as it was: merging it saves no draw)
      if (set.length < 2) continue;
      const laying = begin(set.map((part) => part.mesh));
      yield;
      for (let k = 0; k < set.length; k++) {
        layPart(laying, k, this.holder);
        yield;
      }
      const mesh = meshOf(laying, this.skeleton);
      if (set.some((part) => part.mesh.layers.mask !== part.layers || changedSince(part, this.holder))) {
        mesh.geometry.dispose();
        return false;
      }
      this.show(mesh, set);
      yield;
    }
    return true;
  }

  /** `mesh` drawn in the place of the parts of `set`, which are taken off every layer. */
  private show(mesh: Mesh, set: readonly Merged[]): void {
    for (const part of set) part.mesh.layers.mask = 0;
    this.merged.push(...set);
    this.holder.add(mesh);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.matrixWorld.copy(this.holder.matrixWorld);
    this.meshes.push(mesh);
  }
}

/** Whether `mesh` can be laid into a figure's still copy (`stillCopySteps`): one material of its own, its vertices in
 *  arrays. What the live merge leaves out for a hero who moves again (a caster, a part with a hook) is laid too. */
function copyable(mesh: SkinnedMesh): boolean {
  if (!mesh.isMesh || (mesh as unknown as InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) return false;
  if (mesh.layers.mask === 0 || (mesh.isSkinnedMesh && !mesh.skeleton) || !mesh.geometry.attributes.normal) return false;
  if (mesh.material.transparent) return false;
  return Object.values(mesh.geometry.attributes).every((attribute) => attribute instanceof Attribute);
}

/**
 * The figure under `holder` as it stands, laid into a few meshes in its own space that hold nothing of it but its
 * materials: a statue to stand elsewhere (the watchtowers' archers, game/watchtowers.ts), the figure itself left as
 * it was. A part a step.
 */
export function* stillCopySteps(holder: Node): Generator<void, Mesh[], undefined> {
  const looks = new Map<Material, string>(), sets = new Map<string, Mesh[]>();
  holder.updateMatrixWorld(true);
  holder.traverse((object) => {
    const mesh = object as SkinnedMesh;
    if (!mesh.isMesh || !shownUnder(mesh, holder) || !copyable(mesh)) return;
    const key = keyOf(mesh, looks), set = sets.get(key);
    if (set) set.push(mesh);
    else sets.set(key, [mesh]);
  });
  const skeleton = new Skeleton([new Bone()]), copy: Mesh[] = [];
  for (const parts of sets.values()) {
    yield;
    const laying = begin(parts);
    for (let k = 0; k < parts.length; k++) {
      layPart(laying, k, holder);
      yield;
    }
    copy.push(meshOf(laying, skeleton));
  }
  return copy;
}

/** Another of a still copy's meshes: the same geometry and material drawn again elsewhere. */
export function sameStill(mesh: Mesh): Mesh {
  let twin: Mesh;
  if ((mesh as SkinnedMesh).isSkinnedMesh) {
    const skinned = new SkinnedMesh(mesh.geometry, mesh.material);
    skinned.bindMode = DetachedBindMode;
    skinned.bind((mesh as SkinnedMesh).skeleton, new Mat4());
    twin = skinned;
  } else twin = new Mesh(mesh.geometry, mesh.material);
  twin.name = mesh.name;
  twin.layers.mask = mesh.layers.mask;
  twin.receiveShadow = mesh.receiveShadow;
  return twin;
}

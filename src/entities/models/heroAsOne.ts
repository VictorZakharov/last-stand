// Animated heroes drawn as merged indexed skinned meshes under Bulwark (`draw_on_node` + `add_skin`, matching
// `bodyAsOne.ts`): a hero's 60-81 rigid and skinned pieces are merged per compatible look into indexed skinned meshes on
// one unified skeleton, plus 1-2 unified `SHADOW_ONLY` caster meshes (`colorWrite: false`) for all opaque shadow-casting
// pieces. Reuses each piece's already-cached `farIndex` / `ribbonIndex` / `coarseIndex` from `shadowDetail.ts` directly
// over shared vertex buffers (zero re-simplification of merged meshes).
// Materials that share identical non-color, non-repeat PBR state collapse via linear vertex colors and pre-scaled UVs.
// Dynamic cloths (`DynamicDrawUsage`), hands (`drawsAlone` / dual-quaternion), swaying fur (`drawsAlone`), hooded faces
// reading local space (`shade`), transparent parts, and first-person / `StillAsOne` states remain untouched.
import {
  AttachedBindMode, Attribute, Bone, Color, DetachedBindMode, Geometry, InstancedMesh, LitMaterial, LookMaterial,
  Mat3, Mat4, Material, Mesh, Node, RepeatWrapping, Side, Skeleton, SkinnedMesh, Sphere, StaticDrawUsage, Texture, Vec2, Vec3,
  Vec4,
} from '../../engine/api/index.ts';
import { G } from '../../state';
import {
  appendAttributes, assemble, canAssemble, delivery, detailTriangles, geometry as assembleNow, streams as skinStreams,
  type SkinPart, type Streams,
} from '../../engine/pkg/bulwark.js';
import { rustCalls } from '../../engine/rustCalls';
import { CROWD_LAYER, WORLD_LAYER } from '../../core/layers';
import { sameLooks, type KitLooks } from '../../core/materials';
import { tunable } from '../../core/tuning';
import { mulberry } from '../../util';
import type { Model } from '../../types';
import { shadowOnlyMaterial } from './bodyAsOne';
import { farDetailOn, farPool } from './farDetail';
import { wholeGeometryOf } from './wholeGeometry';
import { clusterSlot, clusterWanted, HERO_CLUSTERS, slotClustered, slotPooled, unclusterSlot } from './heroClusters';
import { pieceRung, rungAt, rungSettled, shadowPieceRung, shadowRungSettled, sunRung, TOP_RUNG } from './heroLadder';
import {
  bonesOf, goneNode, partKey, putBackInSlot, restorePiece, SlotBones, takeOutOfSlot, type HeroPart, type MergedPiece,
  type SlotPart,
} from './heroPieces';
import { coarseIndex, detailSettled, shadowDetailVersion, shadowsWhole, tickDetail } from './shadowDetail';
import { isViewModelActive } from '../viewModel';
import { speakingHeroes } from '../heroEmote';

/** Whether animated heroes merge rigid+skinned parts under Bulwark (`--tune heroAsOne.on=0` draws piece by piece;
 *  `colorMerge=0` merges only identical material instances without vertex-color/UV-repeat collapsing; `keep=0` merges
 *  every slot again at each rebuild; `stale=1`, `lab village --only heroKeptThroughSwap`'s canary, keeps a slot by its
 *  material alone, whatever its pieces now are; `colours=0`, `lab heroshade`'s canary, merges materials with vertex
 *  colours and without into one slot again; `apart=1`, `lab bothways`' canary, draws him in his pieces whole while a
 *  gear change waits to be merged). */
export const HERO_AS_ONE = tunable('heroAsOne', { on: 1, colorMerge: 1, keep: 1, stale: 0, colours: 1, apart: 0 });

/** The slot's signature up to its pieces: what `stale` keeps a slot by. */
const headOf = (signature: string): string => signature.slice(0, signature.indexOf('#'));

interface BuiltSlot {
  mesh: SkinnedMesh;
  casts: boolean;
  wholeGeo: Geometry;
  /** each rung's geometry of the ladder (`heroLadder.ts`), its vertices under fewer triangles: none at 0 (whole),
   *  nor where no piece has fewer */
  rungs: (Geometry | null)[];
  parts: readonly SlotPart[];
  totalVertices: number;
  alphaTest: number;
  shadowOnly: boolean;
  /** what it was merged from (`partKey`s), by which a rebuild keeps it */
  signature: string;
  /** its own bones: the joints and skins of its pieces alone, each piece's its own */
  skeleton: Skeleton;
  /** its bones as built, while a piece of it is taken out (`takeOutOfSlot`) */
  bonesBuilt: Bone[] | null;
  /** a merged material and its textures, its own */
  materials: Material[];
  textures: Texture[];
  /** the detail its far or shadow index was made at, whether whole, and whether every piece's was settled then */
  shadowInputs?: ShadowInputs;
  indexVersion: number;
  indexWhole: boolean;
  indexSettled: boolean;
}

const IDENTITY = new Mat4();
const SHADOW_MARGIN = 8;
const REACH_SLACK = 1.5;
/** Frames a gear, dye or hair change's own pieces are drawn on their own after `invalidate()`, the rest of him merged as
 *  he was, so rapid stash edits never trigger a synchronous merged-mesh rebuild and GPU buffer stall on the drop frame
 *  (`lab village --only itemsDragged`). */
const REBUILD_DELAY_FRAMES = 24;
const scratchPlace = new Mat4();
const scratchNormal = new Mat3();
const ownRandom = mulberry(0x4e20a51);

let holder: Node | null = null;
let heroSyncHeld = 0;
function holderOf(): Node {
  if (!holder) {
    holder = madeAside(() => new Node());
    holder.name = 'heroes as one';
    holder.matrixAutoUpdate = false;
    G.scene.add(holder);
  }
  return holder;
}

function madeAside<T>(make: () => T): T {
  const random = Math.random;
  Math.random = ownRandom;
  try {
    return make();
  } finally {
    Math.random = random;
  }
}

/** Stable numeric ID for texture image objects so clones sharing one image match cleanly. */
const imageIds = new WeakMap<object, number>();
let nextImageId = 0;
function imageId(tex: Texture | null | undefined): number {
  if (!tex) return 0;
  const img = tex.image as object | null | undefined;
  if (!img) return -tex.id;
  let id = imageIds.get(img);
  if (id === undefined) imageIds.set(img, id = ++nextImageId);
  return id;
}

function shownUnder(object: Node, root: Node): boolean {
  for (let at: Node | null = object; at; at = at.parent) {
    if (!at.visible) return false;
    if (at === root) return true;
  }
  return false;
}

function readsOwnSpace(material: Material): boolean {
  const looks = (material as { kitLooks?: KitLooks }).kitLooks;
  const shade = (material.userData.shade as { value?: Vec4 } | undefined)?.value ?? looks?.shade.value;
  if (shade && shade.x > 0) return true;
  if (material.userData.triplanar) return true;
  return false;
}

/** Why `mesh` can't be merged into a hero's unified skinned meshes, or null where it can (the lab's census says it
 *  beside a piece drawn apart); `layer`: the one it's to be on. */
export function apartBecause(mesh: Mesh, layer = WORLD_LAYER): string | null {
  if (!mesh.isMesh || (mesh as unknown as InstancedMesh).isInstancedMesh) return 'instanced';
  if (mesh.onBeforeRender) return 'its own draw hook';
  if (mesh.renderOrder !== 0) return 'a draw order';
  if (mesh.userData.drawsAlone) return 'drawn alone';
  // (merged, it and what it crosses are one slot, which the pool draws in any order: `pieceWanted`, heroClusters.ts)
  if (mesh.userData.crossesItsLook) return 'crosses its own look';
  if (mesh.layers.mask !== (1 << layer)) return 'its layers';
  const skinned = mesh as SkinnedMesh;
  if (skinned.isSkinnedMesh && (!skinned.skeleton || skinned.bindMode !== AttachedBindMode)) return 'its skin\'s bind';
  const material = mesh.material;
  if (Array.isArray(material)) return 'several materials';
  if (!material.visible) return 'a hidden material';
  if (material.transparent) return 'see-through';
  if ((material as LookMaterial).isLookMaterial) return 'a look';
  if (readsOwnSpace(material)) return 'reads its own space';
  const geometry = wholeGeometryOf(mesh);
  if (geometry.groups.length > 1) return 'groups';
  if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return 'a draw range';
  if (Object.keys(geometry.morphAttributes).length) return 'morphs';
  if (geometry.attributes.tangent) return 'tangents';
  const position = geometry.attributes.position as Attribute | undefined;
  const normal = geometry.attributes.normal as Attribute | undefined;
  if (!position || !normal) return 'no normals';
  if (position.usage !== StaticDrawUsage) return 'points written as it moves';
  if (!(position.array instanceof Float32Array && normal.array instanceof Float32Array)) return 'not float points';
  return null;
}

// (the pool draws a piece of a hero's only where it's drawn on its own, in the world's layer: a piece merged into
// his slots is moved to the crowd's layer, which no camera draws, heroClusters.ts)
farPool.drawnApart = (mesh: Mesh): boolean => mesh.layers.mask === (1 << WORLD_LAYER) && !!apartBecause(mesh);

/** Whether `mesh` is eligible to be merged into a hero's unified skinned meshes. */
const mergeable = (mesh: Mesh): boolean => !apartBecause(mesh);

const MAP_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'emissiveMap', 'alphaMap'] as const;

interface SlotKeyResult {
  key: string;
  canColorMerge: boolean;
  uvRx: number;
  uvRy: number;
  uvOx: number;
  uvOy: number;
}

/** Grouping key for a mergeable hero mesh: collapses identical-PBR LitMaterials that differ only in `color` and
 *  uniform tiled `repeat`/`offset`, while keeping emissive/special materials in exact-material buckets. */
function slotKeyOf(mesh: Mesh, material: Material): SlotKeyResult {
  const exact: SlotKeyResult = {
    key: `exact|${material.id}|${mesh.receiveShadow ? 1 : 0}`,
    canColorMerge: false,
    uvRx: 1, uvRy: 1, uvOx: 0, uvOy: 0,
  };
  if (!HERO_AS_ONE.colorMerge) return exact;
  if (!(material instanceof LitMaterial)) return exact;
  // Keep genuinely emissive / per-record glowing / alpha-tested materials in exact buckets, while allowing default
  // LitMaterials (`emissive = #000`, `emissiveIntensity = 1`) to color-merge cleanly.
  const hasEmissive = material.emissiveIntensity > 0
    && (material.emissive.r > 0 || material.emissive.g > 0 || material.emissive.b > 0 || !!material.emissiveMap);
  if (hasEmissive || material.alphaTest > 0 || mesh.userData.glowScale !== undefined) return exact;

  let rx = 1, ry = 1, ox = 0, oy = 0, haveTransform = false;
  const mapParts: string[] = [];
  for (const name of MAP_SLOTS) {
    const tex = material[name];
    if (!tex) {
      mapParts.push('0');
      continue;
    }
    const nonIdentity = tex.repeat.x !== 1 || tex.repeat.y !== 1 || tex.offset.x !== 0 || tex.offset.y !== 0;
    if (nonIdentity && (tex.wrapS !== RepeatWrapping || tex.wrapT !== RepeatWrapping)) return exact;
    if (!haveTransform) {
      rx = tex.repeat.x; ry = tex.repeat.y; ox = tex.offset.x; oy = tex.offset.y;
      haveTransform = true;
    } else if (tex.repeat.x !== rx || tex.repeat.y !== ry || tex.offset.x !== ox || tex.offset.y !== oy) {
      return exact;
    }
    mapParts.push(`${imageId(tex)}:${tex.colorSpace}:${tex.flipY ? 1 : 0}:${tex.wrapS}:${tex.wrapT}`);
  }

  const looks = (material as { kitLooks?: KitLooks }).kitLooks;
  const ns = material.normalScale as Vec2;
  const lookPart = looks
    ? `k:${looks.near.value}|${looks.rim.value.r.toFixed(4)},${looks.rim.value.g.toFixed(4)},${looks.rim.value.b.toFixed(4)}`
      + `|${looks.aura.value.r.toFixed(4)},${looks.aura.value.g.toFixed(4)},${looks.aura.value.b.toFixed(4)}`
      + `|${looks.hairTinted ? 1 : 0}|${looks.hair.value.x.toFixed(4)},${looks.hair.value.y.toFixed(4)},${looks.hair.value.z.toFixed(4)}`
    : 'p';

  const key = [
    'lit',
    mesh.receiveShadow ? 1 : 0,
    material.side,
    material.flatShading ? 1 : 0,
    // (a slot keeps its first material's vertex colours: the ears' plain skin has them and the neck's hasn't, and
    // merged into one slot the neck's colours were left 0, drawn black under the jaw, round 24)
    HERO_AS_ONE.colours && material.vertexColors ? 1 : 0,
    material.roughness.toFixed(4),
    material.metalness.toFixed(4),
    material.clearcoat.toFixed(4),
    material.clearcoatRoughness.toFixed(4),
    material.depthWrite ? 1 : 0,
    material.polygonOffset ? `${material.polygonOffsetFactor},${material.polygonOffsetUnits}` : '0',
    `${ns.x.toFixed(4)},${ns.y.toFixed(4)}`,
    material.bumpScale.toFixed(4),
    lookPart,
    mapParts.join(';'),
  ].join('|');

  return { key, canColorMerge: true, uvRx: rx, uvRy: ry, uvOx: ox, uvOy: oy };
}

/** What a piece is merged from: its slot's look and its own part (`partKey`). */
const pieceKey = (look: SlotKeyResult, signature: string): string => `${look.key}@${signature}`;

/** Builds a merged index attribute for `parts` using `'whole'`, a rung of the ladder (a number, `pieceRung`), or
 *  `'shadow'` (`coarseIndex`) indices, preserving triangle winding for mirrored rigid parts. Returns `null` for a rung
 *  when no part simplified. */
function buildMergedIndex(
  parts: readonly { wholeGeo: Geometry; baseVertex: number; vCount: number; mirrored: boolean }[],
  totalVertices: number,
  mode: 'whole' | number | 'shadow',
  alphaTest: number,
  shadowRung = 0,
): Attribute | null {
  const shadow = mode === 'shadow' && !shadowsWhole();
  const index = detailTriangles(parts, totalVertices, p => p.wholeGeo.index?.array ?? null,
    typeof mode === 'number' ? p => pieceRung(p.wholeGeo, mode, alphaTest > 0)
      : shadow ? p => (shadowRung ? shadowPieceRung(p.wholeGeo, shadowRung) : null) ?? coarseIndex(p.wholeGeo)
      : null, typeof mode === 'number');
  return index && new Attribute(index, 1);
}

type ShadowInputs = (ArrayLike<number> | undefined)[];

interface MergedGeometry {
  shadowInputs?: ShadowInputs;
  geometry: Geometry;
  parts: SlotPart[];
  totalVertices: number;
}

/** Vertices between stops in a large scene or shadow slot. No extra draw or cut through a triangle. */
const MERGE_TURN = 1024;

// One Bulwark kernel assembles an immediate gear change or a background build.
// Keep a local fallback for boot and attributes whose encoding can't be handed over losslessly.
function* preparedSkin(list: HeroPart[], rootInv: Mat4, count: number, channels: number, bake: boolean,
  meta: SlotPart[], mode: 'whole' | 'shadow', background: boolean):
  Generator<void | Promise<void>, (Streams & { shadowInputs?: ShadowInputs }) | undefined, undefined> {
  const wasm = rustCalls();
  if (!wasm) return;
  const parts: SkinPart[] = [];
  let baseVertex = 0;
  for (const part of list) {
    const { mesh, wholeGeo, joint, boneMap, uvRx, uvRy, uvOx, uvOy, color } = part;
    const a = wholeGeo.attributes;
    const c = channels && (!bake || part.hasVertexColor) ? a.color : undefined;
    const skin = joint < 0 ? mesh as SkinnedMesh : undefined;
    const indices = skin ? a.skinIndex : undefined, weights = skin ? a.skinWeight : undefined;
    if (!(a.position.array instanceof Float32Array) || a.position.itemSize !== 3 ||
      !(a.normal?.array instanceof Float32Array) || a.normal.itemSize !== 3 ||
      (a.uv && (!(a.uv.array instanceof Float32Array) || a.uv.itemSize !== 2)) ||
      (c && (!(c.array instanceof Float32Array) || c.itemSize !== channels)) ||
      (skin && (!boneMap || !indices || !weights)) ||
      (indices && (!(indices.array instanceof Uint16Array || indices.array instanceof Float32Array) ||
        indices.normalized || indices.itemSize !== 4)) ||
      (weights && (!(weights.array instanceof Float32Array) || weights.itemSize !== 4))) return;
    const place = skin ? scratchPlace.copy(skin.bindMatrix) : scratchPlace.multiplyMatrices(rootInv, mesh.matrixWorld);
    const mirrored = !skin && place.determinant() < 0;
    const matrix = [...place.elements, ...scratchNormal.getNormalMatrix(place).elements, uvRx, uvRy, uvOx, uvOy];
    if (bake) matrix.push(color.r, color.g, color.b);
    const vCount = a.position.count;
    const triangles = mode === 'shadow' && !shadowsWhole() ? coarseIndex(wholeGeo) : null;
    parts.push({ baseVertex, vCount, mirrored, triangles: triangles ?? wholeGeo.index?.array,
      place: matrix, joint, map: boneMap, position: a.position.array, normal: a.normal.array,
      uv: a.uv?.array as Float32Array | undefined, color: c?.array as Float32Array | undefined,
      joints: indices?.array as Uint16Array | Float32Array | undefined,
      weights: weights?.array as Float32Array | undefined });
    meta.push({ mesh, wholeGeo, baseVertex, vCount, mirrored, ...bonesOf(part) });
    baseVertex += vCount;
    if (parts.length % 32 === 0) yield;
  }
  if (!background || count < MERGE_TURN || !canAssemble()) return assembleNow(wasm.SkinBatch, parts, count, channels);
  let waiting = true, result: Streams | undefined;
  const ready = assemble(parts, count, channels, delivery.webgl).then(streams => {
    result = streams;
    waiting = false;
  });
  while (waiting) yield ready;
  if (result && mode === 'shadow') return { ...result, shadowInputs: parts.map(p => p.triangles) };
  return result;
}

/** Merges a hero slot's rigid and skinned parts into one indexed skinned `Geometry` in hero-root space, returning the
 *  base geometry plus per-part offsets for fast LOD/shadow index rebuilding over the exact same vertex buffers. */
function* mergeHeroSlotIndexed(
  list: HeroPart[],
  rootInv: Mat4,
  bakeColor: boolean,
  keepExistingColors: boolean,
  mode: 'whole' | 'shadow',
  alphaTest: number,
  background: boolean,
): Generator<void | Promise<void>, MergedGeometry, undefined> {
  let count = 0;
  for (let n = 0; n < list.length; n++) count += list[n].wholeGeo.attributes.position.count;
  const colourSize = bakeColor ? 3 : keepExistingColors ? (list[0].wholeGeo.attributes.color?.itemSize ?? 0) : 0;
  const partMeta: SlotPart[] = [];
  const merged = yield* preparedSkin(list, rootInv, count, colourSize, bakeColor, partMeta, mode, background);
  if (!merged) partMeta.length = 0;
  const { position, normal, uv, colour, skinIndex, skinWeight } = merged
    ?? (yield* localSkin(list, rootInv, count, colourSize, bakeColor, partMeta));

  if (count > MERGE_TURN) yield;
  const out = new Geometry();
  out.setAttribute('position', new Attribute(position, 3));
  out.setAttribute('normal', new Attribute(normal, 3));
  out.setAttribute('uv', new Attribute(uv, 2));
  if (colourSize && colour) out.setAttribute('color', new Attribute(colour, colourSize));
  out.setAttribute('skinIndex', new Attribute(skinIndex, 4));
  out.setAttribute('skinWeight', new Attribute(skinWeight, 4));
  if (merged) {
    out.setIndex(new Attribute(merged.triangles, 1));
    const [x, y, z, radius] = merged.bounds;
    out.boundingSphere = new Sphere(new Vec3(x, y, z), radius);
  } else {
    const idx = buildMergedIndex(partMeta, count, mode, alphaTest);
    if (idx) out.setIndex(idx);
    if (count > MERGE_TURN) yield;
    out.computeBoundingSphere();
  }
  return { geometry: out, parts: partMeta, totalVertices: count, shadowInputs: merged?.shadowInputs };
}

function* localSkin(list: HeroPart[], rootInv: Mat4, count: number, colourSize: number,
  bakeColor: boolean, partMeta: SlotPart[]) {
  const out = skinStreams(count, colourSize);
  let at = 0;
  let since = 0;

  for (let n = 0; n < list.length; n++) {
    const part = list[n];
    const { mesh, wholeGeo, joint, boneMap, color, hasVertexColor, uvRx, uvRy, uvOx, uvOy } = part;
    const vCount = wholeGeo.attributes.position.count;
    if (at > since && at - since + vCount > MERGE_TURN) {
      yield;
      since = at;
    }
    const skin = joint < 0 ? (mesh as SkinnedMesh) : null;
    const place = skin ? scratchPlace.copy(skin.bindMatrix) : scratchPlace.multiplyMatrices(rootInv, mesh.matrixWorld);
    const mirrored = !skin && place.determinant() < 0;
    partMeta.push({ mesh, wholeGeo, baseVertex: at, vCount, mirrored, ...bonesOf(part) });

    const { position, normal, uv, color: vertexColor, skinIndex, skinWeight } = wholeGeo.attributes;
    yield* appendAttributes(out, at, { position, normal, uv, color: vertexColor, skinIndex, skinWeight },
      place, scratchNormal.getNormalMatrix(place), colourSize, bakeColor ? [color.r, color.g, color.b] : null,
      !bakeColor || hasVertexColor, joint, boneMap, uvRx, uvRy, uvOx, uvOy, MERGE_TURN);
    at += vCount;
  }
  return out;
}

/** Creates a far-LOD `Geometry` sharing all vertex attributes with `whole` under a coarser index attribute. */
function makeFarTwin(whole: Geometry, farIdx: Attribute): Geometry {
  const twin = new Geometry();
  for (const name of Object.keys(whole.attributes)) twin.setAttribute(name, whole.attributes[name]);
  twin.setIndex(farIdx);
  twin.boundingSphere = whole.boundingSphere;
  twin.boundingBox = whole.boundingBox;
  return twin;
}

/** Clones `base` into a white vertex-colored `LitMaterial` with unit UV repeat/offset on tiled maps. */
function makeMergedMaterial(base: LitMaterial): { material: LitMaterial; textures: Texture[] } {
  const mat = base.clone();
  sameLooks(mat, base);
  mat.color.setRGB(1, 1, 1);
  mat.vertexColors = true;
  const textures: Texture[] = [];
  for (const name of MAP_SLOTS) {
    const tex = mat[name];
    if (!tex) continue;
    if (tex.repeat.x !== 1 || tex.repeat.y !== 1 || tex.offset.x !== 0 || tex.offset.y !== 0) {
      const copy = tex.clone();
      copy.repeat.set(1, 1);
      copy.offset.set(0, 0);
      mat[name] = copy;
      textures.push(copy);
    }
  }
  return { material: mat, textures };
}

const activeHeroes = new Set<HeroAsOne>();
const castersByRoot = new WeakMap<Node, SkinnedMesh[]>();
const EMPTY_CASTERS: readonly SkinnedMesh[] = [];
const scratchHeroPos = new Vec3();

/** Syncs every live animated hero merge right before scene/lamp shadow rendering (after `viewArms`, death, remote,
 *  and Hall updates have settled). */
export function syncHeroesAsOne(camPos: Vec3): void {
  if (heroSyncHeld > 0) return;
  for (const hero of activeHeroes) {
    hero.sync(hero.worldDistanceTo(camPos));
  }
}

/** Runs `fn` with every merged hero hidden and `syncHeroesAsOne` paused (for offscreen snapshots like `roomShot`:
 *  hiding `player.model.root` while `syncHeroesAsOne` ran destroyed and rebuilt every merged hero slot twice on
 *  Homestead entry, ~140 ms of geometry merges and WebGL2 buffer uploads). By the node each is drawn on (`drawnOn`):
 *  the slots' holder and the model hidden, he was still drawn, and stood in every floor's picture where it was taken (`leave`, a
 *  harness's: he's left in it). */
export function withHeroesHidden(fn: () => void, leave = false): void {
  const shown = leave ? [] : [...activeHeroes].map((hero) => hero.obj).filter((node) => node.visible);
  heroSyncHeld++;
  for (const node of shown) node.visible = false;
  try {
    fn();
  } finally {
    for (const node of shown) node.visible = true;
    heroSyncHeld--;
  }
}

/** Active replacement shadow-caster meshes for a merged hero root (`lampShadows.moved`). */
export function heroCastersOf(root: Node): readonly SkinnedMesh[] {
  return castersByRoot.get(root) ?? EMPTY_CASTERS;
}

/** Manages the merged Bulwark indexed skinned meshes and unified shadow casters for one animated hero. Each slot has a
 *  skeleton of its own, so a gear change rebuilds only the slots whose pieces changed: merged again whole, a swap of
 *  the worn weapon took 40 to 70 ms of merging and the engine's uploads of every slot in the frame after the drop. */
export class HeroAsOne {
  private slots: BuiltSlot[] = [];

  /** Original hero pieces currently hidden onto `CROWD_LAYER` and represented by `this.slots`. */
  private mergedPieces: MergedPiece[] = [];
  /** A complete, still-unworn copy. A look, gear or dye change cancels this shortcut. */
  private prepared?: MergedPiece[];
  /** what a piece taken out of his slots hangs on there, made with his first slots */
  private gone: Node | null = null;

  private dirty = true;
  /** whether a gear change is to be looked for in every merged piece at the next `sync` */
  private gearChanged = false;
  private deferFrames = 0;
  private paused = false;
  private parked = false;
  private muted: Set<Node> | null = null;
  private detailVersion = -1;
  private detailSettled = false;
  private wasShadowsWhole = false;
  /** the rung his shadow is cast from (`sunRung`), 0 its own */
  private sun = 0;
  /** the rung of the ladder he's drawn from (`heroLadder.ts`): 0 whole */
  private rung = 0;
  private built = false;
  /** the last rebuild's slots kept from the build before and merged anew (read by `lab village`) */
  readonly lastRebuild = { kept: 0, made: 0 };

  constructor(readonly obj: Node, private readonly model: Model) {
    activeHeroes.add(this);
  }

  /** The merged meshes he's drawn by now, the shadow's own left out (the lab's census counts their triangles). */
  drawnMeshes(): SkinnedMesh[] {
    if (!this.built) return [];
    return this.slots.filter((slot) => !slot.shadowOnly && slot.mesh.parent).map((slot) => slot.mesh);
  }

  /** A harness's: each drawn slot's own geometry and the one it's drawn from now (a rung's, or its own). */
  slotsDrawn(): { name: string; whole: Geometry; drawn: Geometry }[] {
    const drawn = this.built ? this.slots.filter((slot) => !slot.shadowOnly && slot.mesh.parent) : [];
    return drawn.map((slot) => ({ name: slot.mesh.name, whole: slot.wholeGeo, drawn: slot.mesh.geometry }));
  }

  /** A harness's: his drawn slots' triangles whole and on each rung (a slot with no such rung counted whole). */
  rungTriangles(): number[] {
    const drawn = this.built ? this.slots.filter((slot) => !slot.shadowOnly) : [];
    const count = (geometry: Geometry | null | undefined): number => Math.floor((geometry?.index?.count ?? 0) / 3);
    const on = (rung: number): number => drawn.reduce((sum, slot) => sum + count(slot.rungs[rung] ?? slot.wholeGeo), 0);
    return [0, 1, 2, 3, 4].map(on);
  }

  /** A harness's: his drawn slots' pieces heaviest on the top rung, each its name, its triangles whole and there
   *  (a piece with no index of its own counted by its points). */
  heaviestOnTop(most: number): { name: string; whole: number; top: number }[] {
    const drawn = this.built ? this.slots.filter((slot) => !slot.shadowOnly) : [];
    const pieces = drawn.flatMap((slot) => slot.parts.map((part) => {
      const whole = Math.floor((part.wholeGeo.index?.count ?? part.vCount) / 3);
      const top = pieceRung(part.wholeGeo, TOP_RUNG, slot.alphaTest > 0);
      const named = part.wholeGeo.name || String(part.wholeGeo.userData.kind ?? '');
      const name = `${slot.mesh.name}: ${named || 'unnamed'}${part.wholeGeo.index ? '' : ' (no index)'}`;
      return { name, whole, top: top ? Math.floor(top.length / 3) : whole };
    }));
    return pieces.sort((a, b) => b.top - a.top).slice(0, most);
  }

  /** The rung of the ladder he's drawn from now (`heroLadder.ts`; 0 whole): the lab's census says it. */
  get rungNow(): number {
    return this.built ? this.rung : 0;
  }

  /** World-space distance from this hero root to `camPos` (handles nested Hall plinths as well as scene roots). */
  worldDistanceTo(camPos: Vec3): number {
    // A spare has no screen distance. Still sync visibility to release its old casters.
    if (!this.obj.parent || !this.obj.visible) return 0;
    return this.obj.getWorldPosition(scratchHeroPos).distanceTo(camPos);
  }

  /** Marks the merge dirty (e.g. gear, dye, or hair change). What changed is drawn on its own from the next frame,
   *  found there among his pieces (`takeOutChanged`), and the rest of him goes on as he was merged; he's merged again
   *  once edits settle, so the change renders with no frame stall. Drawn in his pieces whole till then, he lost the
   *  rung he's drawn from, and what had nothing to do with the change flickered: his eyes, the wraps on his wrists. */
  invalidate(defer = true): void {
    this.prepared = undefined;
    // A look change keeps the outfit. Reuse its slots at the very next draw:
    // the glow samples local coordinates, which differ on unmerged pieces.
    if (!defer) {
      this.setAside();
      this.deferFrames = 0;
    } else if (this.built || this.deferFrames > 0) {
      if (HERO_AS_ONE.apart) this.setAside();
      this.gearChanged = true;
      this.deferFrames = REBUILD_DELAY_FRAMES;
    }
    this.dirty = true;
  }

  /** Whether his merged body is what's drawn this frame, a change waiting to join it or not (read by `lab sit`). */
  get drawnAsOne(): boolean {
    return this.built;
  }

  /** The pieces of him drawn by his merged body now (a harness's: a gear change takes out what changed alone). */
  get piecesMerged(): number {
    return this.built ? this.mergedPieces.length : 0;
  }

  /** Whether he's drawn merged now, with no change waiting out its rebuild's delay (read by `lab village`). */
  get merged(): boolean {
    return this.built && !this.dirty && this.deferFrames === 0;
  }

  /** Whether he is held unmerged now (`pause`): who pauses him lets him go again, and no one else. */
  get isPaused(): boolean {
    return this.paused;
  }

  /** Restore original pieces for stowing and StillAsOne. Keep slots so that
   *  resuming merges only the pieces that changed. */
  pause(): void {
    this.paused = true;
    this.deferFrames = 0;
    this.setAside();
  }

  /** Bulwark draws every slot on the body's node, including shadows. Keep its records
   *  behind that visibility bit while another room is shown. A stowed copy can also
   *  enter already merged. Its first live pose must still pass stillPrepared. */
  park(previewRung = 0): void {
    if (this.obj.visible) throw new Error('cannot park a visible hero');
    this.parked = true;
    if (!this.built && this.paused && this.prepared && HERO_AS_ONE.on && HERO_AS_ONE.keep) {
      this.rung = previewRung;
      this.wearSlots(this.slots, this.prepared);
    }
  }

  /** Withdraw slots before releasing any bone. An unchosen spare can be parked again. */
  unpark(): void {
    this.parked = false;
    if (this.paused) {
      this.rung = 0;
      this.setAside();
    }
  }

  /** Re-enables merging on the next `sync`. */
  resume(): void {
    if (!this.paused) return;
    // A parked spare has never had a live view. Start its hysteresis at full detail
    // and check both lists even if the actual camera wants rung zero and its own caster.
    if (this.parked) {
      this.rung = 0;
      this.sun = -1;
    }
    this.paused = false;
    this.deferFrames = 0;
    this.dirty = true;
  }

  /** The village dais is under a roof. Silence the loose pieces too, but keep each piece's real casting
   *  choice for the merge so the selection screen can use exactly the same geometry. */
  muteShadows(mute: boolean): void {
    if (mute === !!this.muted) return;
    this.setAside();
    if (this.muted) {
      for (const o of this.muted) o.castShadow = true;
      this.muted = null;
    } else {
      const casters = new Set<Node>();
      this.obj.traverse((o) => { if (o.castShadow) { casters.add(o); o.castShadow = false; } });
      this.muted = casters;
    }
  }

  /** Syncs the hero's merged meshes, LOD index swap, and shadow caster detail; called once per hero per frame. */
  sync(distance: number): void {
    if (this.parked && this.obj.parent && !this.obj.visible) return;
    this.parked = false;
    // Draw the actual moving face, never its rigid copy in the merged skin.
    // Keep the slots to reuse unchanged when the voice ends.
    if (speakingHeroes.has(this.model)) {
      this.setAside();
      return;
    }
    if (!HERO_AS_ONE.on || this.paused || isViewModelActive(this.model)) {
      if (this.built) this.clear();
      return;
    }
    // (hidden, his slots are kept for when he's shown again: dropped, a display spot's card, which hides him while the
    // camera is staged, had him merged anew as it closed, a frame of some 100 ms; the owner's review of #1321)
    if (!this.obj.parent || !this.obj.visible) {
      this.setAside();
      return;
    }
    if (this.deferFrames > 0) {
      this.deferFrames--;
      if (this.built) this.takeOutChanged();
    } else if (this.dirty || !this.built || this.mergedPieces.some((piece) => this.pieceChanged(piece))) {
      this.rebuild();
    }
    if (!this.built) return;
    if (HERO_CLUSTERS.on !== this.clustersOn) this.switchClusters();
    // Step `shadowDetail` while any piece's far/shadow indices are still pending, then refresh only index buffers.
    if (!this.detailSettled) tickDetail();
    const dv = shadowDetailVersion();
    const whole = shadowsWhole();
    if ((!this.detailSettled && dv !== this.detailVersion) || whole !== this.wasShadowsWhole) {
      this.refreshIndices(dv, whole);
    }
    const rung = farDetailOn.on ? rungAt(this.rung, distance, 'merged') : 0;
    const sun = sunRung(rung);
    if (rung !== this.rung || sun !== this.sun) {
      this.rung = rung;
      this.sun = sun;
      this.applyFar();
    }
  }

  /** Permanently restores pieces and disposes all merged geometries, materials, textures, and skeleton. */
  dispose(): void {
    activeHeroes.delete(this);
    this.paused = true;
    this.clear();
  }

  /** Fast per-frame check whether a merged piece has the visibility, shadow casting, and material instance it was
   *  built with no more. (Material property updates on exact-bucket materials flow directly without rebuilding.) */
  private pieceChanged({ mesh, casts, material }: MergedPiece): boolean {
    return !shownUnder(mesh, this.model.root) || mesh.castShadow !== casts || mesh.material !== material
      || mesh.layers.mask !== 1 << CROWD_LAYER;
  }

  /** The merged pieces that changed drawn on their own (or not at all, a piece taken off), taken out of his slots, which
   *  go on drawing the rest of him. A gear change's are looked for once by what each was merged from too: one moved to
   *  another joint, or its geometry another. */
  private takeOutChanged(): void {
    const looked = this.gearChanged;
    this.gearChanged = false;
    const changed = this.mergedPieces.filter((piece) =>
      this.pieceChanged(piece) || (looked && this.keyNow(piece.mesh) !== piece.key));
    if (!changed.length) return;
    this.mergedPieces = this.mergedPieces.filter((piece) => !changed.includes(piece));
    for (const piece of changed) {
      restorePiece(piece);
      for (const slot of this.slots) takeOutOfSlot(slot, piece.mesh, this.gone!);
    }
  }

  /** What a merged piece would be merged from now, or none where it couldn't be. */
  private keyNow(mesh: Mesh): string {
    if (apartBecause(mesh, CROWD_LAYER)) return '';
    const look = slotKeyOf(mesh, mesh.material as Material);
    return pieceKey(look, partKey(this.partOf(mesh, look)));
  }

  /** `mesh` as a slot is merged of it, its bones not given yet. */
  private partOf(mesh: Mesh, look: SlotKeyResult): HeroPart {
    const mat = mesh.material as Material;
    return {
      mesh,
      casts: mesh.castShadow || !!this.muted?.has(mesh),
      wholeGeo: wholeGeometryOf(mesh),
      joint: -1,
      boneMap: null,
      color: mat instanceof LitMaterial ? mat.color : new Color(1, 1, 1),
      hasVertexColor: mat.vertexColors,
      uvRx: look.uvRx,
      uvRy: look.uvRy,
      uvOx: look.uvOx,
      uvOy: look.uvOy,
    };
  }

  /** whether his slots were last handed to the engine's pool (`HERO_CLUSTERS.on`) */
  private clustersOn = HERO_CLUSTERS.on;

  /** His slots handed to the engine's pool or taken back, as `HERO_CLUSTERS.on` now says (the lab calls it to draw
   *  one moment both ways). */
  switchClusters(): void {
    this.clustersOn = HERO_CLUSTERS.on;
    for (const slot of this.slots) {
      if (this.clustersOn) clusterSlot(slot, this.clustersTaken);
      else unclusterSlot(slot);
    }
    this.applyFar();
  }

  /** Whether every slot the pool can draw is drawn by it (the lab waits for it). */
  get clustersSettled(): boolean {
    return !this.built || this.slots.every((slot) => !clusterWanted(slot) || slotClustered(slot));
  }

  /** His merged meshes the engine draws by their clusters (the lab's census counts them apart). */
  clusteredMeshes(): SkinnedMesh[] {
    return this.built ? this.slots.filter((slot) => slotClustered(slot)).map((slot) => slot.mesh) : [];
  }

  /** a slot's clusters taken by the engine: its whole geometry drawn from now on */
  private clustersTaken = (): void => {
    // A display can finish clustering offstage. wearSlots will choose the live camera's rung.
    if (this.built) this.applyFar();
  };

  private applyFar(): void {
    const sun = sunRung(this.rung);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.shadowOnly) {
        // (his shadow at the rung the sun's map can hold, or its own: `sunRung`)
        const cast = sun && slot.rungs[sun] ? slot.rungs[sun]! : slot.wholeGeo;
        if (slot.mesh.geometry !== cast) slot.mesh.geometry = cast;
        continue;
      }
      // (the nearest rung under his that the slot has: a slot of pieces too small for a coarser one keeps a finer)
      let rung = this.rung;
      while (rung > 0 && !slot.rungs[rung]) rung--;
      // (drawn by its clusters, the engine picks its level: it draws the whole geometry, heroClusters.ts)
      const target = slotPooled(slot) ? slot.wholeGeo : slot.rungs[rung] ?? slot.wholeGeo;
      if (slot.mesh.geometry !== target) slot.mesh.geometry = target;
    }
  }

  /** Rebuilds the merged `far` and `shadow` index buffers from each piece's cached `shadowDetail` indices, for the
   *  slots whose indices aren't settled at this detail (a slot kept through a gear change keeps its own). */
  private refreshIndices(dv: number, whole: boolean): void {
    this.detailVersion = dv;
    this.wasShadowsWhole = whole;
    let settled = true;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      // Muted displays have no shadow records. Unmuting withdraws the body, so wearSlots
      // will check these levels before the first shadow is drawn in the selection room.
      if (this.muted && slot.shadowOnly) continue;
      const current = slot.indexWhole === whole && (slot.indexSettled || slot.indexVersion === dv);
      if (!current) this.refreshSlot(slot, dv, whole);
      clusterSlot(slot, this.clustersTaken);
      if (!slot.indexSettled) settled = false;
    }
    this.detailSettled = settled;
    this.applyFar();
  }

  /** One slot's far or shadow index made again from its pieces' cached indices. */
  private refreshSlot(slot: BuiltSlot, dv: number, whole: boolean): void {
    slot.indexVersion = dv;
    slot.indexWhole = whole;
    let settled = true;
    if (slot.shadowOnly) {
      // Preserve the worker's exact index and prepared upload until simplification changes it.
      const inputs = slot.shadowInputs;
      slot.shadowInputs = undefined;
      const current = inputs && slot.parts.every(({ wholeGeo }, i) =>
        inputs[i] === ((!whole ? coarseIndex(wholeGeo) : null) ?? wholeGeo.index?.array));
      const idx = current ? null : buildMergedIndex(slot.parts, slot.totalVertices, 'shadow', 0);
      if (idx) {
        slot.wholeGeo.setIndex(idx);
        slot.mesh.redraw();
      }
      for (let p = 0; p < slot.parts.length; p++) {
        if (!detailSettled(slot.parts[p].wholeGeo, 'shadow')) settled = false;
      }
      // (the rungs the sun's map may cast him from, `sunRung`: never the far rung, finer than the shadow's own)
      for (let rung = 2; rung <= TOP_RUNG; rung++) {
        if (!whole && !this.refreshShadowRung(slot, rung)) settled = false;
      }
    } else {
      for (let rung = 1; rung <= TOP_RUNG; rung++) {
        if (!this.refreshRung(slot, rung)) settled = false;
      }
    }
    slot.indexSettled = settled;
  }

  /** A shadow slot's caster at `rung` made again from its pieces' shadow indices there (each piece's own where it has
   *  none coarser): whether every piece's is settled. */
  private refreshShadowRung(slot: BuiltSlot, rung: number): boolean {
    const index = buildMergedIndex(slot.parts, slot.totalVertices, 'shadow', 0, rung);
    const had = slot.rungs[rung];
    if (index && had) had.setIndex(index);
    else if (index) slot.rungs[rung] = madeAside(() => makeFarTwin(slot.wholeGeo, index));
    return slot.parts.every((part) => shadowRungSettled(part.wholeGeo, rung));
  }

  /** A slot's geometry at `rung` made again from its pieces' indices there: whether every piece's is settled. */
  private refreshRung(slot: BuiltSlot, rung: number): boolean {
    const index = buildMergedIndex(slot.parts, slot.totalVertices, rung, slot.alphaTest);
    const had = slot.rungs[rung];
    if (index && had) had.setIndex(index);
    else if (index) slot.rungs[rung] = madeAside(() => makeFarTwin(slot.wholeGeo, index));
    else if (had) {
      if (slot.mesh.geometry === had) slot.mesh.geometry = slot.wholeGeo;
      had.dispose();
      slot.rungs[rung] = null;
    }
    if (slot.alphaTest > 0) return true;
    return slot.parts.every((part) => rungSettled(part.wholeGeo, rung));
  }

  /** The merged pieces put back on the layers they had and as placed as before they were merged. */
  private restorePieces(): void {
    for (const piece of this.mergedPieces) restorePiece(piece);
    this.mergedPieces = [];
  }

  /** The pieces drawn on their own again and the merged meshes taken out of the scene, their slots kept for the next
   *  rebuild to use again (`pause`): dropped, a gear swap with the inventory open (#1113) left the
   *  rebuild nothing to keep, and every slot was merged anew. */
  private setAside(): void {
    if (!this.built) return;
    this.withdrawSlots();
    this.restorePieces();
  }

  private withdrawSlots(): void {
    castersByRoot.delete(this.obj);
    for (const slot of this.slots) slot.mesh.removeFromParent();
    this.built = false;
  }

  /** A hidden hall rig about to leave the stage. Withdraw its slots now, but
   *  restore the pieces only after their draw records are gone, or before a
   *  quick return reclaims the rig. No hidden replacement records to write. */
  retireHidden(): () => void {
    if (this.obj.visible) throw new Error('cannot retire a visible hero');
    const pieces = this.mergedPieces;
    this.mergedPieces = [];
    if (this.built) this.withdrawSlots();
    return () => { for (const piece of pieces) restorePiece(piece); };
  }

  private clear(): void {
    this.prepared = undefined;
    if (this.built) {
      castersByRoot.delete(this.obj);
      this.restorePieces();
    }
    for (const slot of this.slots) dropSlot(slot);
    this.slots = [];
    this.rung = 0;
    this.detailSettled = false;
    this.detailVersion = -1;
    this.built = false;
  }

  /** A newly built hero offstage. Make and hand over a slot at a time, leaving his pieces alone until
   *  the first real draw checks the signatures again. No holder or shadow casters in the live scene. */
  *prepareSlots(): Generator<SkinnedMesh | void | Promise<void>, void, undefined> {
    if (!HERO_AS_ONE.on || !HERO_AS_ONE.keep || this.obj.parent) return;
    if (this.slots.length) {
      // The simplifier can finish after a spare's build. Catch up before the hall opens, without
      // remaking the slots or replacing a caster whose indices are already current.
      const dv = shadowDetailVersion(), whole = shadowsWhole();
      for (const slot of this.slots) {
        if (slot.indexWhole === whole && (slot.indexSettled || slot.indexVersion === dv)) continue;
        this.refreshSlot(slot, dv, whole);
        if (slot.shadowOnly) yield slot.mesh;
      }
      return;
    }
    const pieces: MergedPiece[] = [];
    for (const slot of this.slotsFor(pieces, true)) {
      if (slot instanceof Promise) { yield slot; continue; }
      if (!slot) { yield; continue; }
      this.slots.push(slot);
      if (slot.totalVertices > MERGE_TURN) yield;
      // Install the worker's vertices before a late shadow simplification can replace their index.
      // If it changed, the second handover only writes indices. The slot stays offstage throughout.
      const prepared = slot.shadowInputs && slot.wholeGeo.index;
      if (prepared) yield slot.mesh;
      this.refreshSlot(slot, shadowDetailVersion(), shadowsWhole());
      if (!prepared || slot.wholeGeo.index !== prepared) yield slot.mesh;
      // The display's first view is across the square. Ask for its settled levels a slot at a time,
      // after handing over the whole mesh. Otherwise the first draw copies all the worker inputs and
      // uploads a temporary distance level for every slot while it waits. Playable spares start close.
      if (!this.paused && clusterWanted(slot)) {
        clusterSlot(slot, this.clustersTaken);
        yield;
      }
    }
    if (!this.dirty && this.slots.length) this.prepared = pieces;
  }

  /** The first display can be built before the detail worker finishes. Catch up a scene slot per
   *  spare slice while the display waits offstage or stands frozen across the square. Never block
   *  the first view on a worker reply. A live hero handles later changes in refreshIndices. */
  prepareDisplayLevel(): boolean {
    if (this.built || !this.prepared || !HERO_CLUSTERS.on) return false;
    const version = shadowDetailVersion();
    if (version === this.detailVersion) return false;
    for (const slot of this.slots) {
      if (slot.shadowOnly || slot.indexSettled || slot.indexVersion === version) continue;
      this.refreshSlot(slot, version, shadowsWhole());
      clusterSlot(slot, this.clustersTaken);
      return true;
    }
    this.detailVersion = version;
    return false;
  }

  /** His slots for his pieces as they are now, each kept from before or made; `pieces` is given those merged. */
  private *slotsFor(pieces: MergedPiece[], background = false): Generator<BuiltSlot | void | Promise<void>, void, undefined> {
    // (the slots built before kept by their signatures: a slot whose pieces are all as they were is used again)
    const kept = new Map<string, BuiltSlot>();
    for (const slot of this.slots) kept.set(slot.signature, slot);
    const stale = new Map<string, BuiltSlot>();
    if (HERO_AS_ONE.stale) for (const slot of this.slots) stale.set(headOf(slot.signature), slot);
    this.lastRebuild.kept = 0;
    this.lastRebuild.made = 0;
    this.slots = [];
    this.restorePieces();
    this.dirty = false;

    const root = this.model.root;
    this.obj.updateMatrixWorld(true);
    const rootInv = this.obj.matrixWorld.clone().invert();

    const meshes: Mesh[] = [];
    root.traverseVisible((o) => {
      const m = o as Mesh;
      if (m.isMesh && mergeable(m)) meshes.push(m);
    });
    if (meshes.length < 2) {
      for (const slot of kept.values()) dropSlot(slot);
      castersByRoot.delete(this.obj);
      this.built = false;
      return;
    }

    interface SceneBucket {
      canColorMerge: boolean;
      baseMat: Material;
      parts: HeroPart[];
      keys: string[];
      uniqueSignature: string | null;
      multipleLooks: boolean;
      alphaTest: number;
    }

    const sceneBuckets = new Map<string, SceneBucket>();
    // (the casters by side, and the skinned body apart from the rigid pieces: a weapon or a plate swapped makes the rigid
    // one again alone, where merged as one every caster of the body was merged and handed over again)
    const shadowBuckets = new Map<string, { side: Side; parts: HeroPart[]; keys: string[] }>();

    for (const mesh of meshes) {
      // Computing a part's signature walks to its joint and encodes its transform. Do it once
      // for the piece, the scene and the shadow. Offstage builds can yield between groups.
      if (pieces.length && pieces.length % 24 === 0) yield;
      const mat = mesh.material as Material;
      const skinned = mesh as SkinnedMesh;
      const sk = slotKeyOf(mesh, mat);
      const part = this.partOf(mesh, sk);
      const signature = partKey(part);
      const litColor = part.color;
      pieces.push({
        mesh, key: pieceKey(sk, signature), layers: mesh.layers.mask, casts: mesh.castShadow, material: mat,
      });

      let bucket = sceneBuckets.get(sk.key);
      const lookSig = `${litColor.r.toFixed(4)},${litColor.g.toFixed(4)},${litColor.b.toFixed(4)}`
        + `|${sk.uvRx},${sk.uvRy},${sk.uvOx},${sk.uvOy}`;
      if (!bucket) {
        bucket = {
          canColorMerge: sk.canColorMerge,
          baseMat: mat,
          parts: [part],
          keys: [signature],
          uniqueSignature: lookSig,
          multipleLooks: false,
          alphaTest: mat.alphaTest,
        };
        sceneBuckets.set(sk.key, bucket);
      } else {
        bucket.parts.push(part);
        bucket.keys.push(signature);
        if (bucket.uniqueSignature !== lookSig) bucket.multipleLooks = true;
      }

      // (a card cut out by its picture casts here too: the sun's map is depth alone and cuts nothing, so it cast its
      // whole square either way, and from its slot it cast at the scene's rung, never the sun's)
      if (part.casts) {
        const shadowKey = `${mat.side}|${skinned.isSkinnedMesh ? 'skinned' : 'rigid'}`;
        let shadow = shadowBuckets.get(shadowKey);
        if (!shadow) shadowBuckets.set(shadowKey, shadow = { side: mat.side, parts: [], keys: [] });
        shadow.parts.push(part);
        shadow.keys.push(signature);
      }
    }

    /** The slot of `signature` kept from before (what was taken out of it back in), or made of `parts` now. */
    const counts = this.lastRebuild, hero = this.obj.name;
    function* slotOf(signature: string, parts: HeroPart[],
      make: (bones: SlotBones, parts: HeroPart[]) => Generator<void | Promise<void>, BuiltSlot, undefined>):
      Generator<BuiltSlot | void | Promise<void>, void, undefined> {
      const old = HERO_AS_ONE.keep ? kept.get(signature) ?? stale.get(headOf(signature)) : undefined;
      if (old && kept.get(old.signature) === old) {
        kept.delete(old.signature);
        counts.kept++;
        putBackInSlot(old);
        yield old;
        return;
      }
      counts.made++;
      const bones = new SlotBones(rootInv);
      const own = parts.map((part) => bones.boned(part));
      const steps = make(bones, own);
      for (;;) {
        // Restore the game's random source before each yield, even on an interrupted warm-up.
        const step = madeAside(() => steps.next());
        if (step.done) {
          step.value.signature = signature;
          yield step.value;
          return;
        }
        yield step.value;
      }
    }

    const configMesh = (mesh: SkinnedMesh, skeleton: Skeleton, name: string, receiveShadow: boolean,
      castShadow: boolean): void => {
      mesh.name = name;
      mesh.userData.bodyOf = this.obj;
      mesh.userData.drawnOn = this.obj;
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldAutoUpdate = false;
      mesh.bindMode = DetachedBindMode;
      mesh.bind(skeleton, IDENTITY);
      mesh.updateMatrixWorld = () => undefined;
      mesh.frustumCulled = false;
      mesh.raycast = () => undefined;
      mesh.receiveShadow = receiveShadow;
      mesh.castShadow = castShadow;
      mesh.layers.set(WORLD_LAYER);
    };

    for (const [key, bucket] of sceneBuckets) {
      const bakeColor = bucket.canColorMerge && bucket.multipleLooks;
      const signature = `scene|${key}|${bakeColor ? 1 : 0}|${bucket.parts[0].mesh.receiveShadow ? 1 : 0}#`
        + bucket.keys.join(';');
      yield* slotOf(signature, bucket.parts, function* (bones, parts) {
        let mat = bucket.baseMat;
        const materials: Material[] = [];
        const textures: Texture[] = [];
        if (bakeColor) {
          const made = makeMergedMaterial(bucket.baseMat as LitMaterial);
          mat = made.material;
          materials.push(mat);
          textures.push(...made.textures);
        } else {
          for (const p of parts) { p.uvRx = 1; p.uvRy = 1; p.uvOx = 0; p.uvOy = 0; }
        }
        const merged = yield* mergeHeroSlotIndexed(parts, rootInv, bakeColor, mat.vertexColors, 'whole', bucket.alphaTest, background);
        const casts = false;
        const skeleton = new Skeleton(bones.bones, bones.inverses);
        const mesh = new SkinnedMesh(merged.geometry, mat);
        configMesh(mesh, skeleton, `${hero} as one`, parts[0].mesh.receiveShadow, casts);
        return builtSlot(mesh, merged, bucket.alphaTest, false, skeleton, materials, textures);
      });
    }

    for (const [shadowKey, shadow] of shadowBuckets) {
      const side = shadow.side;
      const signature = `shadow|${shadowKey}#`
        + shadow.keys.join(';');
      yield* slotOf(signature, shadow.parts, function* (bones, parts) {
        const cleanParts = parts.map((p) => ({ ...p, uvRx: 1, uvRy: 1, uvOx: 0, uvOy: 0 }));
        const merged = yield* mergeHeroSlotIndexed(cleanParts, rootInv, false, false, 'shadow', 0, background);
        const skeleton = new Skeleton(bones.bones, bones.inverses);
        const mesh = new SkinnedMesh(merged.geometry, shadowOnlyMaterial(side));
        configMesh(mesh, skeleton, `${hero} shadow as one`, false, true);
        return builtSlot(mesh, merged, 0, true, skeleton, [], []);
      });
    }

    // (what no piece of now needs, let go: the old weapon's slots)
    for (const slot of kept.values()) dropSlot(slot);
  }

  /** The first pose can show or hide a piece. Check the live traversal in order, including additions,
   *  before accepting the prepared slots. No new buckets, part keys or inverse matrices in this case. */
  private stillPrepared(pieces: MergedPiece[]): boolean {
    let i = 0, same = true;
    this.model.root.traverseVisible(node => {
      const mesh = node as Mesh;
      if (!same || !mesh.isMesh) return;
      const layer = this.built && pieces[i]?.mesh === mesh ? CROWD_LAYER : WORLD_LAYER;
      if (apartBecause(mesh, layer)) return;
      const part = pieces[i++];
      // The dais silences shadows after preparation. Compare the original caster choice, as partOf does.
      same = part?.mesh === mesh && part.material === mesh.material
        && part.casts === (mesh.castShadow || !!this.muted?.has(mesh));
    });
    return same && i === pieces.length;
  }

  private rebuild(): void {
    const prepared = this.prepared;
    this.prepared = undefined;
    if (prepared && HERO_AS_ONE.keep && this.stillPrepared(prepared)) {
      this.lastRebuild.kept = this.slots.length;
      this.lastRebuild.made = 0;
      this.dirty = false;
      // pieceChanged watches the actual flag while the muted body is on stage.
      if (this.muted) for (const piece of prepared) piece.casts = piece.mesh.castShadow;
      if (!this.built) this.wearSlots(this.slots, prepared);
      return;
    }
    const pieces: MergedPiece[] = [];
    // A live draw consumes the same steps synchronously. Only the offstage builder can pause.
    const slots = Array.from(this.slotsFor(pieces)).filter((slot): slot is BuiltSlot => !!slot);
    if (!slots.length) return;
    this.wearSlots(slots, pieces);
  }

  private wearSlots(slots: BuiltSlot[], pieces: MergedPiece[]): void {
    let maxReach = 0;
    for (const slot of slots) {
      const bounds = slot.wholeGeo.boundingSphere!;
      maxReach = Math.max(maxReach, bounds.center.length() + bounds.radius);
    }
    const sceneReach = maxReach + REACH_SLACK;
    const shadowReach = sceneReach + SHADOW_MARGIN;
    // Only shadow-casting slots need SHADOW_MARGIN; keeping scene slots tight lets the engine frustum-cull off-screen
    // heroes (e.g. the Hall dais behind the camera when facing out the door).
    for (const slot of slots) {
      slot.mesh.castShadow = slot.casts && !this.muted;
      slot.mesh.userData.reach = slot.mesh.castShadow ? shadowReach : sceneReach;
    }

    // The stage still tracks these nodes under their joints. Only their draw layer
    // changes. Restoring it must not queue hundreds of unchanged local transforms.
    for (const { mesh } of pieces) mesh.layers.set(CROWD_LAYER);
    this.gone ??= madeAside(() => goneNode(this.obj));

    const holder = holderOf();
    for (const slot of slots) {
      if (slot.shadowOnly && this.muted) continue;
      if (slot.mesh.parent !== holder) holder.add(slot.mesh);
    }
    const casters = slots.filter((s) => s.mesh.castShadow).map((s) => s.mesh);
    if (casters.length) castersByRoot.set(this.obj, casters);
    else castersByRoot.delete(this.obj);
    this.slots = slots;
    this.mergedPieces = pieces;
    this.gearChanged = false;
    this.built = true;
    this.refreshIndices(shadowDetailVersion(), shadowsWhole());
  }
}

/** A slot as built, its indices not made yet. */
function builtSlot(mesh: SkinnedMesh, merged: MergedGeometry, alphaTest: number,
  shadowOnly: boolean, skeleton: Skeleton, materials: Material[], textures: Texture[]): BuiltSlot {
  return {
    mesh,
    wholeGeo: merged.geometry,
    casts: mesh.castShadow,
    rungs: new Array<Geometry | null>(TOP_RUNG + 1).fill(null),
    parts: merged.parts,
    totalVertices: merged.totalVertices,
    alphaTest,
    shadowOnly,
    signature: '',
    skeleton,
    bonesBuilt: null,
    materials,
    textures,
    shadowInputs: merged.shadowInputs,
    indexVersion: -1,
    indexWhole: false,
    indexSettled: false,
  };
}

/** A slot taken out of the scene and everything it owns let go. */
function dropSlot(slot: BuiltSlot): void {
  slot.mesh.removeFromParent();
  unclusterSlot(slot);
  for (const rung of slot.rungs) rung?.dispose();
  slot.wholeGeo.dispose();
  for (const material of slot.materials) material.dispose();
  for (const texture of slot.textures) texture.dispose();
  slot.skeleton.dispose();
}

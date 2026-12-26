// A built piece of furniture packed to cross from the worker that builds it to the page (furniture/world/furnitureBuild.worker.ts,
// furniture/world/furnitureWorker.ts), and made again there: its nodes in the order a walk meets them, its merged geometry's
// arrays as they are, its materials' fields, and its pictures named, never copied twice. A picture the page makes
// itself is named by what makes it: the kit's materials by their name in `paint()` (so the page's own are used,
// the shop's portraits' with them), a photo-made map by its recipe and repeat (`pbrMaterialMaps`). Any other is
// sent once as a bitmap, by a hash of its pixels, and kept by that on the page (furniture/world/furnitureUnpack.ts). The
// worker imports this as it first builds (it loads the builders): a return reads its packs back without either.
import { LitMaterial, Mesh, type Box3, type Geometry, type Material, type Node, type NodeTurn, type Texture, turnOf } from '../../engine/api/index.ts';
import { FIELDS } from '../../engine/api/material/index.ts';
import { mapRecipeOf, type MapRecipe } from '../../core/textures';
import { kitKeyOf, type Paint } from './joinery/joineryKit';
import { artFor, patterns, type Pattern } from '../game/filigreeArt';
import type { Mechanism } from '../data/joinery';

type Floats = Float32Array<ArrayBuffer>;
type Indices = Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;

/** a node: what it hangs from (-1: the piece's root), where it stands, its flags and what it draws */
export interface PackedNode {
  parent: number;
  name: string;
  /** position (3), scale (3) */
  place: number[];
  /** its turn, its angles with their order (a bird's wing is turned YZX: unpacked as XYZ, its angles were others) */
  turn: NodeTurn;
  visible: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  frustumCulled: boolean;
  renderOrder: number;
  layers: number;
  frozen: boolean;
  /** its user data as JSON (`mergedParts`' boxes as their corners) */
  userData: string;
  /** a mesh's geometry and materials (indices into the piece's), or none */
  geometry: number;
  materials: number[] | null;
}

/** a geometry's arrays as they are */
export interface PackedGeometry {
  attributes: { name: string; array: Floats; itemSize: number; normalized: boolean }[];
  index: Indices | null;
  groups: { start: number; count: number; materialIndex: number }[];
  range: [number, number];
  userData: string;
}

/** a picture's reading: how it's laid and filtered */
type TextureLaying = Pick<Texture, 'name' | 'wrapS' | 'wrapT' | 'magFilter' | 'minFilter' | 'generateMipmaps' |
  'anisotropy' | 'colorSpace' | 'flipY' | 'format' | 'type' | 'premultiplyAlpha' | 'unpackAlignment' | 'rotation'> & {
  repeat: [number, number];
  offset: [number, number];
  center: [number, number];
};

/** a map: a recipe's (the page makes it), or a picture sent by its hash */
export type PackedTexture =
  | { recipe: { name: string; args: readonly unknown[]; slot: MapRecipe['map']; repeat: [number, number] } }
  | { picture: string; laying: TextureLaying };

/** a material: the kit's by its name, or its own fields (a map by its index in the piece's) */
export type PackedMaterial =
  | { kit: keyof Paint }
  | {
    fields: Record<string, unknown>;
    maps: Record<string, number>;
    color: [number, number, number];
    emissive: [number, number, number];
    sheenColor: [number, number, number];
    normalScale: [number, number];
    name: string;
    userData: string;
  };

/** a picture's pixels, sent once by its hash */
export interface PackedPicture { hash: string; width: number; height: number; pixels: Uint8ClampedArray<ArrayBuffer> }

/** a built piece, ready to cross */
export interface PackedPiece {
  nodes: PackedNode[];
  geometries: PackedGeometry[];
  materials: PackedMaterial[];
  textures: PackedTexture[];
  /** Indices of the pictures used only when winding this design. */
  filigree?: [Pattern, number][];
  /** the pictures its textures name by hash */
  pictures: PackedPicture[];
}

/** a hash of `pixels` with its size (FNV-1a over its words) */
function hashOf(pixels: Uint8ClampedArray, width: number, height: number): string {
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.byteLength >> 2);
  let hash = 0x811c9dc5;
  for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words[i], 0x01000193);
  return `${width}x${height}:${(hash >>> 0).toString(36)}:${words.length}`;
}

/** user data as JSON, a merged part's boxes as their corners */
function userDataOf(userData: Record<string, unknown>): string {
  const parts = userData.mergedParts as Box3[] | undefined;
  if (!parts) return JSON.stringify(userData);
  const boxes = parts.map((box) => [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z]);
  return JSON.stringify({ ...userData, mergedParts: boxes });
}

const rgbOf = (color: { r: number; g: number; b: number }): [number, number, number] => [color.r, color.g, color.b];

/** Packs a built piece (in the worker): its nodes in walk order (the order `unpackPiece` makes them in again). */
export function packPiece(root: Node, mechanism?: Mechanism): PackedPiece {
  const piece: PackedPiece = { nodes: [], geometries: [], materials: [], textures: [], pictures: [] };
  const nodeIndex = new Map<Node, number>();
  const geometryIndex = new Map<Geometry, number>();
  const materialIndex = new Map<Material, number>();
  const textureIndex = new Map<Texture, number>();
  const pictureHashes = new Set<string>();
  const texture = (map: Texture): number => {
    let at = textureIndex.get(map);
    if (at !== undefined) return at;
    piece.textures.push(packTexture(map, piece.pictures, pictureHashes));
    textureIndex.set(map, at = piece.textures.length - 1);
    return at;
  };
  if (mechanism) piece.filigree = patterns[mechanism].map(key => [key, texture(artFor(key))]);
  const material = (m: Material): number => {
    let at = materialIndex.get(m);
    if (at !== undefined) return at;
    piece.materials.push(packMaterial(m, texture));
    materialIndex.set(m, at = piece.materials.length - 1);
    return at;
  };
  const geometry = (g: Geometry): number => {
    let at = geometryIndex.get(g);
    if (at !== undefined) return at;
    piece.geometries.push(packGeometry(g));
    geometryIndex.set(g, at = piece.geometries.length - 1);
    return at;
  };
  root.traverse((node) => {
    if (node === root) return;
    nodeIndex.set(node, piece.nodes.length);
    const mesh = node instanceof Mesh ? node : null;
    const materials = mesh ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : null;
    piece.nodes.push({
      parent: node.parent === root ? -1 : nodeIndex.get(node.parent!)!,
      name: node.name,
      place: [...node.position.toArray(), ...node.scale.toArray()],
      turn: turnOf(node),
      visible: node.visible,
      castShadow: node.castShadow,
      receiveShadow: node.receiveShadow,
      frustumCulled: node.frustumCulled,
      renderOrder: node.renderOrder,
      layers: node.layers.mask,
      frozen: !node.matrixAutoUpdate,
      userData: userDataOf(node.userData),
      geometry: mesh ? geometry(mesh.geometry) : -1,
      materials: materials ? materials.map(material) : null,
    });
  });
  return piece;
}

function packGeometry(g: Geometry): PackedGeometry {
  return {
    attributes: Object.entries(g.attributes).map(([name, attribute]) => ({
      name, array: attribute.array as Floats, itemSize: attribute.itemSize, normalized: attribute.normalized,
    })),
    index: (g.index?.array ?? null) as Indices | null,
    groups: g.groups.map(({ start, count, materialIndex }) => ({ start, count, materialIndex: materialIndex ?? 0 })),
    range: [g.drawRange.start, g.drawRange.count],
    userData: JSON.stringify(g.userData),
  };
}

function packMaterial(m: Material, texture: (map: Texture) => number): PackedMaterial {
  if (!(m instanceof LitMaterial)) throw new Error(`a piece's material is a ${m.type}: only lit ones are packed`);
  const kit = kitKeyOf(m);
  if (kit) return { kit };
  const fields: Record<string, unknown> = {};
  const maps: Record<string, number> = {};
  for (const [name, value] of Object.entries(m[FIELDS])) {
    if (value && typeof value === 'object' && 'image' in value) maps[name] = texture(value as Texture);
    else if (value === null || typeof value !== 'object') fields[name] = value;
    else throw new Error(`a material's field ${name} is neither a map nor a plain value`);
  }
  return {
    fields, maps, color: rgbOf(m.color), emissive: rgbOf(m.emissive), sheenColor: rgbOf(m.sheenColor),
    normalScale: [m.normalScale.x, m.normalScale.y], name: m.name, userData: JSON.stringify(m.userData),
  };
}

/** where packing's time went (ms, added up): its pictures read back and hashed */
export const PACK_SPENT = { read: 0, hash: 0 };

/** each picture read back, by its canvas: a picture painted once and shared by designs (the plumage's) is read once.
 *  Its pixels are copied as they're sent, never transferred, so they stay here for each pack that holds it. */
const readBacks = new WeakMap<object, { pixels: Uint8ClampedArray<ArrayBuffer>; hash: string }>();

function readBack(canvas: OffscreenCanvas | HTMLCanvasElement, context: OffscreenCanvasRenderingContext2D) {
  const had = readBacks.get(canvas);
  if (had) return had;
  const { width, height } = canvas;
  let at = performance.now();
  const pixels = context.getImageData(0, 0, width, height).data as Uint8ClampedArray<ArrayBuffer>;
  PACK_SPENT.read += -at + (at = performance.now());
  const read = { pixels, hash: hashOf(pixels, width, height) };
  PACK_SPENT.hash += performance.now() - at;
  readBacks.set(canvas, read);
  return read;
}

function packTexture(map: Texture, pictures: PackedPicture[], hashes: Set<string>): PackedTexture {
  const repeat: [number, number] = [map.repeat.x, map.repeat.y];
  const recipe = map.image && typeof map.image === 'object' ? mapRecipeOf(map.image) : null;
  if (recipe) return { recipe: { name: recipe.recipe, args: recipe.args, slot: recipe.map, repeat } };
  const canvas = map.image as OffscreenCanvas | HTMLCanvasElement;
  const { width, height } = canvas;
  const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
  if (!context) throw new Error(`a map's picture (${map.name}) has no 2D canvas`);
  const { pixels, hash } = readBack(canvas, context);
  if (!hashes.has(hash)) {
    hashes.add(hash);
    pictures.push({ hash, width, height, pixels });
  }
  const laying: TextureLaying = {
    name: map.name, wrapS: map.wrapS, wrapT: map.wrapT, magFilter: map.magFilter, minFilter: map.minFilter,
    generateMipmaps: map.generateMipmaps, anisotropy: map.anisotropy, colorSpace: map.colorSpace, flipY: map.flipY,
    format: map.format, type: map.type, premultiplyAlpha: map.premultiplyAlpha, unpackAlignment: map.unpackAlignment,
    rotation: map.rotation, repeat, offset: [map.offset.x, map.offset.y], center: [map.center.x, map.center.y],
  };
  return { picture: hash, laying };
}

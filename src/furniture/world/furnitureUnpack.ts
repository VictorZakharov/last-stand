// A piece of furniture built by the furniture's worker made again on the page (furniture/world/furniturePack.ts packs it):
// its pictures made bitmaps off the page's thread and kept by their hash for every piece after, the kit's materials
// and the photo-made maps the page's own.
import {
  Box3, CanvasTexture, Geometry, LitMaterial, Mesh, Node, Vec3, type Texture,
  keepTurn,
} from '../../engine/api/index.ts';
import { Attribute } from '../../engine/api/geometry/attribute.ts';
import { pbrMapsOf, pbrMaterialMaps } from '../../core/textures';
import { waterSurface } from './furnitureWater';
import { artwork } from '../game/filigreeArt';
import { paint } from './joinery/joineryKit';
import type { PackedGeometry, PackedMaterial, PackedPicture, PackedPiece, PackedTexture } from './furniturePack';

/** user data from its JSON, a merged part's corners as boxes again */
function userDataFrom(json: string): Record<string, unknown> {
  const userData = JSON.parse(json) as Record<string, unknown>;
  const boxes = userData.mergedParts as number[][] | undefined;
  if (boxes) userData.mergedParts = boxes.map((c) => new Box3(new Vec3(c[0], c[1], c[2]), new Vec3(c[3], c[4], c[5])));
  return userData;
}

/** the pictures sent so far, by hash, as the page made each (kept for every piece after) */
const PICTURES = new Map<string, ImageBitmap>();
const TEXTURES = new Map<string, Texture>();

/** Each of `pictures` made a bitmap the page keeps by its hash (off its thread: `createImageBitmap`). */
export async function receivePictures(pictures: readonly PackedPicture[]): Promise<void> {
  await Promise.all(pictures.filter((p) => !PICTURES.has(p.hash)).map(async (p) => {
    const bitmap = await createImageBitmap(new ImageData(p.pixels, p.width, p.height));
    PICTURES.set(p.hash, bitmap);
  }));
}

function textureFrom(packed: PackedTexture): Texture {
  if ('recipe' in packed) {
    const { name, args, slot, repeat } = packed.recipe;
    const maps = pbrMaterialMaps(pbrMapsOf(name, args), repeat);
    return slot === 'albedo' ? maps.map : slot === 'normal' ? maps.normalMap : maps.roughnessMap;
  }
  const { picture, laying } = packed;
  const key = `${picture}|${JSON.stringify(laying)}`;
  const had = TEXTURES.get(key);
  if (had) return had;
  const bitmap = PICTURES.get(picture);
  if (!bitmap) throw new Error(`picture ${picture} wasn't received`);
  const made = new CanvasTexture<ImageBitmap>(bitmap);
  const { repeat, offset, center, ...fields } = laying;
  Object.assign(made, fields);
  made.repeat.set(...repeat);
  made.offset.set(...offset);
  made.center.set(...center);
  made.needsUpdate = true;
  TEXTURES.set(key, made);
  return made;
}

function materialFrom(packed: PackedMaterial, textures: Texture[]): LitMaterial {
  if ('kit' in packed) return paint()[packed.kit] as LitMaterial;
  const made = new LitMaterial();
  const into = made as unknown as Record<string, unknown>;
  for (const [name, value] of Object.entries(packed.fields)) into[name] = value;
  for (const [name, at] of Object.entries(packed.maps)) into[name] = textures[at];
  made.color.setRGB(...packed.color);
  made.emissive.setRGB(...packed.emissive);
  made.sheenColor.setRGB(...packed.sheenColor);
  made.normalScale.set(...packed.normalScale);
  made.name = packed.name;
  made.userData = JSON.parse(packed.userData) as Record<string, unknown>;
  waterSurface(made);
  return made;
}

function geometryFrom(packed: PackedGeometry): Geometry {
  const made = new Geometry();
  for (const { name, array, itemSize, normalized } of packed.attributes) {
    made.setAttribute(name, new Attribute(array, itemSize, normalized));
  }
  if (packed.index) made.setIndex(new Attribute(packed.index, 1));
  for (const { start, count, materialIndex } of packed.groups) made.addGroup(start, count, materialIndex);
  made.setDrawRange(packed.range[0], packed.range[1]);
  made.userData = JSON.parse(packed.userData) as Record<string, unknown>;
  return made;
}

/** A piece made again on the page under `root` (its pictures received first: `receivePictures`): its nodes in the
 *  order they were packed, for an animation sent by index (`furniture/world/furnitureWorker.ts`). */
export function unpackPiece(packed: PackedPiece, root: Node): Node[] {
  const textures = packed.textures.map(textureFrom);
  for (const [key, index] of packed.filigree ?? []) artwork.set(key, textures[index]);
  const materials = packed.materials.map((m) => materialFrom(m, textures));
  const geometries = packed.geometries.map(geometryFrom);
  const nodes: Node[] = [];
  for (const p of packed.nodes) {
    const node = p.materials
      ? new Mesh(geometries[p.geometry], p.materials.length === 1 ? materials[p.materials[0]] : p.materials.map((at) => materials[at]))
      : new Node();
    node.name = p.name;
    node.position.fromArray(p.place, 0);
    keepTurn(node, p.turn);
    node.scale.fromArray(p.place, 3);
    node.visible = p.visible;
    node.castShadow = p.castShadow;
    node.receiveShadow = p.receiveShadow;
    node.frustumCulled = p.frustumCulled;
    node.renderOrder = p.renderOrder;
    node.layers.mask = p.layers;
    node.userData = userDataFrom(p.userData);
    (p.parent < 0 ? root : nodes[p.parent]).add(node);
    if (p.frozen) node.matrixAutoUpdate = false;
    nodes.push(node);
  }
  return nodes;
}

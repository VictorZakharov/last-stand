// The chair field's GLB (engine/chairField.ts) read as sdf-harness's chair-field script read it, so its levels' indices
// match: every scene node's mesh's primitives in turn, their vertices one after another. Each vertex's uv carries its
// material besides its own (`MATERIAL_U`: its u plus a hundred a material), as the clustered path draws the whole
// field with one material (looks/chairField.ts reads them apart); each material's colour, finish and picture.

/** how far apart the materials' uvs are moved along u: a chair's own uvs span less than `MATERIAL_U / 2` */
export const MATERIAL_U = 100;

/** A material of the chair's: its colour (linear, the picture's multiplier), its finish, and its picture's index in
 *  `ChairMesh.pictures` (-1 none). */
export interface ChairMaterial {
  color: [number, number, number];
  roughness: number;
  metalness: number;
  picture: number;
}

/** The chair's vertices, each uv moved by its material (`MATERIAL_U`), its materials and its pictures. */
export interface ChairMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  materials: ChairMaterial[];
  /** its pictures, decoded off the page's thread */
  pictures: ImageBitmap[];
}

interface Accessor { bufferView: number; byteOffset?: number; componentType: number; count: number; sparse?: unknown }
interface View { buffer?: number; byteOffset?: number; byteLength: number; byteStride?: number }
interface Pbr {
  baseColorFactor?: number[];
  baseColorTexture?: { index: number };
  metallicFactor?: number;
  roughnessFactor?: number;
}
interface Gltf {
  accessors: Accessor[];
  bufferViews: View[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material?: number }[] }[];
  nodes: { mesh?: number }[];
  scenes: { nodes: number[] }[];
  scene?: number;
  materials?: { pbrMetallicRoughness?: Pbr }[];
  textures?: { source: number }[];
  images?: { bufferView: number; mimeType: string }[];
}

const TYPES: Record<number, { new (buffer: ArrayBuffer, offset: number, length: number): ArrayLike<number> }> = {
  5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
};

export async function readChairGlb(buffer: ArrayBuffer): Promise<ChairMesh> {
  const head = new DataView(buffer);
  if (head.getUint32(0, true) !== 0x46546c67) throw new Error('chair field: not a GLB');
  const jsonLength = head.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength))) as Gltf;
  const binAt = 20 + jsonLength + 8;
  const read = (id: number, width: number): ArrayLike<number> => {
    const accessor = gltf.accessors[id], view = gltf.bufferViews[accessor.bufferView];
    if (view.byteStride || accessor.sparse) throw new Error('chair field: expected packed attributes');
    const type = TYPES[accessor.componentType];
    if (!type) throw new Error(`chair field: component type ${accessor.componentType}`);
    const offset = binAt + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return new type(buffer.slice(offset, offset + accessor.count * width * 4), 0, accessor.count * width);
  };
  const materials = gltf.materials ?? [{}];
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [];
  for (const node of gltf.scenes[gltf.scene ?? 0].nodes) {
    const mesh = gltf.nodes[node].mesh;
    if (mesh === undefined) continue;
    for (const primitive of gltf.meshes[mesh].primitives) {
      const place = read(primitive.attributes.POSITION, 3), normal = read(primitive.attributes.NORMAL, 3);
      const uv = read(primitive.attributes.TEXCOORD_0, 2), moved = (primitive.material ?? 0) * MATERIAL_U;
      for (let i = 0; i < place.length; i++) {
        positions.push(place[i]);
        normals.push(normal[i]);
      }
      for (let i = 0; i < place.length / 3; i++) uvs.push(uv[i * 2] + moved, uv[i * 2 + 1]);
    }
  }
  const pictures = await Promise.all((gltf.images ?? []).map((image) => {
    const view = gltf.bufferViews[image.bufferView];
    const bytes = new Uint8Array(buffer, binAt + (view.byteOffset ?? 0), view.byteLength);
    return createImageBitmap(new Blob([bytes as BlobPart], { type: image.mimeType }));
  }));
  const chairMaterials = materials.map((material): ChairMaterial => {
    const pbr = material.pbrMetallicRoughness ?? {};
    const factor = pbr.baseColorFactor ?? [1, 1, 1, 1];
    const texture = pbr.baseColorTexture && gltf.textures?.[pbr.baseColorTexture.index];
    return {
      color: [factor[0], factor[1], factor[2]],
      roughness: pbr.roughnessFactor ?? 1,
      metalness: pbr.metallicFactor ?? 1,
      picture: texture ? texture.source : -1,
    };
  });
  return {
    positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs),
    materials: chairMaterials, pictures,
  };
}

// Bake rigid or weighted pieces to a static mesh, gathering only referenced vertices.
interface Attribute {
  readonly array: ArrayLike<number>;
  readonly itemSize: number;
  getComponent(vertex: number, channel: number): number;
}
type TypedArray = { [i: number]: number };
export interface BoneMatrices { readonly places: Float32Array; readonly normals: Float32Array }

/** A part's vertices that its index draws, in order, and its index into them. */
export interface Used { readonly vertices: Uint32Array; readonly index: Uint32Array }

export function usedVertices(count: number, own: ArrayLike<number> | null): Used {
  if (!own) {
    const all = new Uint32Array(count);
    for (let i = 0; i < count; i++) all[i] = i;
    return { vertices: all, index: all };
  }
  const into = new Int32Array(count).fill(-1);
  const vertices: number[] = [];
  const index = new Uint32Array(own.length);
  for (let i = 0; i < own.length; i++) {
    const vertex = own[i];
    if (into[vertex] < 0) {
      into[vertex] = vertices.length;
      vertices.push(vertex);
    }
    index[i] = into[vertex];
  }
  return { vertices: Uint32Array.from(vertices), index };
}

/** An attribute's values for `vertices` copied into `into` from vertex `from`. */
export function layCopied(source: Attribute, into: TypedArray, from: number, vertices: Uint32Array): void {
  const size = source.itemSize;
  const array = source.array;
  for (let v = 0; v < vertices.length; v++) {
    const at = vertices[v] * size;
    for (let c = 0; c < size; c++) into[(from + v) * size + c] = array[at + c];
  }
}

export function layTurned(source: Attribute, into: TypedArray, from: number, vertices: Uint32Array,
  place: boolean, bones: BoneMatrices, skin: Record<string, Attribute> | null): void {
  const a = source.array;
  const ids = skin?.skinIndex, weights = skin?.skinWeight;
  const m = place ? bones.places : bones.normals;
  const stride = place ? 4 : 3;
  const influences = ids && weights ? 4 : 1;
  for (let v = 0; v < vertices.length; v++) {
    const vertex = vertices[v], i = vertex * 3;
    const x = a[i], y = a[i + 1], z = a[i + 2];
    let u = 0, w = 0, t = 0;
    for (let k = 0; k < influences; k++) {
      const weight = influences === 1 ? 1 : weights!.getComponent(vertex, k);
      if (!weight) continue;
      const b = influences === 1 ? 0 : ids!.getComponent(vertex, k) * stride * stride;
      const j = b + stride, h = j + stride;
      u += (m[b] * x + m[j] * y + m[h] * z + (place ? m[b + 12] : 0)) * weight;
      w += (m[b + 1] * x + m[j + 1] * y + m[h + 1] * z + (place ? m[b + 13] : 0)) * weight;
      t += (m[b + 2] * x + m[j + 2] * y + m[h + 2] * z + (place ? m[b + 14] : 0)) * weight;
    }
    const scale = place ? 1 : 1 / (Math.sqrt(u * u + w * w + t * t) || 1);
    const to = (from + v) * 3;
    into[to] = u * scale;
    into[to + 1] = w * scale;
    into[to + 2] = t * scale;
  }
}

export function layTriangles(index: Uint16Array | Uint32Array, corner: number,
  used: Used, from: number, mirrored: boolean): void {
  for (let i = 0; i < used.index.length; i += 3) {
    for (let c = 0; c < 3; c++) index[corner + i + c] = from + used.index[i + (mirrored ? 2 - c : c)];
  }
}

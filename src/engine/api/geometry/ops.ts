// What's done to whole geometries: several merged into one (three's `mergeGeometries`), vertices alike welded into
// one (`mergeVertices`), an indexed geometry laid out a vertex a corner (`toNonIndexed`).
import { Attribute, InstancedAttribute, sameKind } from './attribute.ts';
import type { TypedArray } from './attribute.ts';
import { Geometry } from './geometry.ts';

/** The same names, in any order. */
function sameNames(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((name) => right.includes(name));
}

/** `attributes` end to end in one, of the first one's kind; they must agree in kind, size and normalization. */
function joined(name: string, attributes: readonly Attribute[]): Attribute {
  const first = attributes[0];
  let length = 0;
  for (const attribute of attributes) {
    const alike = attribute.array.constructor === first.array.constructor
      && attribute.itemSize === first.itemSize
      && attribute.normalized === first.normalized;
    if (!alike) throw new Error(`mergeGeometries: the attribute '${name}' differs in kind, size or normalization`);
    length += attribute.count * attribute.itemSize;
  }
  const array = sameKind(first.array, length);
  let offset = 0;
  for (const attribute of attributes) {
    array.set(attribute.array, offset);
    offset += attribute.count * attribute.itemSize;
  }
  return new Attribute(array, first.itemSize, first.normalized);
}

/**
 * One geometry of all of `geometries`, their vertices end to end and their indices moved past those before; with
 * `useGroups`, a group a geometry (its materialIndex its place in the list). All must be indexed or none, with the
 * same attributes. Follows three's `BufferGeometryUtils.mergeGeometries` (three.js, MIT, 0.187.0); where three
 * logs and returns null, this throws.
 */
export function mergeGeometries(geometries: readonly Geometry[], useGroups = false): Geometry {
  const first = geometries[0];
  const indexed = first.index !== null;
  const names = Object.keys(first.attributes);
  const merged = new Geometry();
  let offset = 0;
  geometries.forEach((geometry, i) => {
    if (indexed !== (geometry.index !== null)) {
      throw new Error(`mergeGeometries: geometry ${i} differs in having an index`);
    }
    if (!sameNames(names, Object.keys(geometry.attributes))) {
      throw new Error(`mergeGeometries: geometry ${i} has other attributes than the first`);
    }
    if (!useGroups) return;
    const count = geometry.index ? geometry.index.count : geometry.getAttribute('position')?.count;
    if (count === undefined) throw new Error(`mergeGeometries: geometry ${i} has neither an index nor positions`);
    merged.addGroup(offset, count, i);
    offset += count;
  });
  if (indexed) {
    let totalIndices = 0;
    let totalVertices = 0;
    for (const geometry of geometries) {
      totalIndices += (geometry.index as Attribute).count;
      totalVertices += geometry.attributes.position.count;
    }
    const values = totalVertices > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);
    let base = 0;
    let write = 0;
    for (const geometry of geometries) {
      const index = geometry.index as Attribute;
      const src = index.array;
      const count = index.count;
      for (let j = 0; j < count; j++) values[write++] = src[j] + base;
      base += geometry.attributes.position.count;
    }
    merged.setIndex(new Attribute(values, 1));
  }
  for (const name of names) merged.setAttribute(name, joined(name, geometries.map((each) => each.attributes[name])));
  return merged;
}

/** `attribute` read at `sources`' vertices in turn: a new one of the same kind, size, usage and step. */
function remapped(attribute: Attribute, sources: Int32Array, count: number): Attribute {
  const size = attribute.itemSize;
  const src = attribute.array;
  const array = sameKind(src, count * size);
  if (size === 3) {
    for (let i = 0; i < count; i++) {
      const s = sources[i] * 3, d = i * 3;
      array[d] = src[s]; array[d + 1] = src[s + 1]; array[d + 2] = src[s + 2];
    }
  } else if (size === 2) {
    for (let i = 0; i < count; i++) {
      const s = sources[i] * 2, d = i * 2;
      array[d] = src[s]; array[d + 1] = src[s + 1];
    }
  } else {
    for (let i = 0; i < count; i++) {
      const s = sources[i] * size, d = i * size;
      for (let j = 0; j < size; j++) array[d + j] = src[s + j];
    }
  }
  const made = attribute instanceof InstancedAttribute
    ? new InstancedAttribute(array, size, attribute.normalized, attribute.meshPerAttribute)
    : new Attribute(array, size, attribute.normalized);
  made.setUsage(attribute.usage);
  made.name = attribute.name;
  return made;
}

/**
 * `geometry` with the vertices alike in every attribute (to within `tolerance`) made one, and indexed: each kept
 * where it's first met, the rest pointing at it. Follows three's `BufferGeometryUtils.mergeVertices` (three.js,
 * MIT, 0.187.0): the same rounding of each number into a key, so the same vertices are welded.
 */
export function mergeVertices(geometry: Geometry, tolerance = 1e-4): Geometry {
  const step = Math.max(tolerance, Number.EPSILON);
  const multiplier = Math.pow(10, Math.log10(1 / step));
  const additive = step * 0.5 * multiplier;
  const index = geometry.getIndex();
  const indexArr = index ? index.array : null;
  const position = geometry.attributes.position;
  const corners = index ? index.count : position.count;
  const entries = Object.entries(geometry.attributes);
  const attrCount = entries.length;
  const attrs = new Array<Attribute>(attrCount);
  const arrays = new Array<TypedArray>(attrCount);
  const sizes = new Int32Array(attrCount);
  const normed = new Uint8Array(attrCount);
  let totalComps = 0;
  let anyNormed = false;
  for (let a = 0; a < attrCount; a++) {
    const attr = entries[a][1];
    attrs[a] = attr;
    arrays[a] = attr.array;
    sizes[a] = attr.itemSize;
    totalComps += attr.itemSize;
    if (attr.normalized) { normed[a] = 1; anyNormed = true; }
  }
  const sources = new Int32Array(corners);
  let unique = 0;
  const welded = corners > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  // Fast open-addressed integer hash table for single non-normalized 3-component position attribute (wornBox, fireRing).
  if (attrCount === 1 && !anyNormed && sizes[0] === 3) {
    const arr = arrays[0];
    let cap = 16;
    while (cap < corners * 2) cap <<= 1;
    const mask = cap - 1;
    const buckets = new Int32Array(cap).fill(-1);
    const qx = new Float64Array(corners);
    const qy = new Float64Array(corners);
    const qz = new Float64Array(corners);
    for (let i = 0; i < corners; i++) {
      const vertex = indexArr ? indexArr[i] : i;
      const base = vertex * 3;
      const kx = Math.trunc(arr[base] * multiplier + additive);
      const ky = Math.trunc(arr[base + 1] * multiplier + additive);
      const kz = Math.trunc(arr[base + 2] * multiplier + additive);
      let slot = (Math.imul(kx | 0, 73856093) ^ Math.imul(ky | 0, 19349663) ^ Math.imul(kz | 0, 83492791)) & mask;
      for (;;) {
        const id = buckets[slot];
        if (id < 0) {
          buckets[slot] = unique;
          qx[unique] = kx; qy[unique] = ky; qz[unique] = kz;
          sources[unique] = vertex;
          welded[i] = unique++;
          break;
        }
        if (qx[id] === kx && qy[id] === ky && qz[id] === kz) {
          welded[i] = id;
          break;
        }
        slot = (slot + 1) & mask;
      }
    }
  } else if (!anyNormed) {
    // General flat hash table for multi-attribute non-normalized geometries (zero string allocation).
    let cap = 16;
    while (cap < corners * 2) cap <<= 1;
    const mask = cap - 1;
    const buckets = new Int32Array(cap).fill(-1);
    const keys = new Float64Array(corners * totalComps);
    const cur = new Float64Array(totalComps);
    for (let i = 0; i < corners; i++) {
      const vertex = indexArr ? indexArr[i] : i;
      let h = 2166136261 | 0;
      let k = 0;
      for (let a = 0; a < attrCount; a++) {
        const size = sizes[a], arr = arrays[a], base = vertex * size;
        for (let c = 0; c < size; c++) {
          const q = Math.trunc(arr[base + c] * multiplier + additive);
          cur[k++] = q;
          h = Math.imul(h ^ (q | 0), 16777619);
        }
      }
      let slot = h & mask;
      for (;;) {
        const id = buckets[slot];
        if (id < 0) {
          buckets[slot] = unique;
          keys.set(cur, unique * totalComps);
          sources[unique] = vertex;
          welded[i] = unique++;
          break;
        }
        const off = id * totalComps;
        let same = true;
        for (let j = 0; j < totalComps; j++) {
          if (keys[off + j] !== cur[j]) { same = false; break; }
        }
        if (same) {
          welded[i] = id;
          break;
        }
        slot = (slot + 1) & mask;
      }
    }
  } else {
    const firstOf = new Map<string, number>();
    for (let i = 0; i < corners; i++) {
      const vertex = indexArr ? indexArr[i] : i;
      let key = '';
      for (let a = 0; a < attrCount; a++) {
        const size = sizes[a];
        if (normed[a]) {
          const attr = attrs[a];
          for (let c = 0; c < size; c++) {
            key += Math.trunc(attr.getComponent(vertex, c) * multiplier + additive) + ',';
          }
        } else {
          const arr = arrays[a];
          const base = vertex * size;
          for (let c = 0; c < size; c++) {
            key += Math.trunc(arr[base + c] * multiplier + additive) + ',';
          }
        }
      }
      const known = firstOf.get(key);
      if (known !== undefined) {
        welded[i] = known;
        continue;
      }
      firstOf.set(key, unique);
      sources[unique] = vertex;
      welded[i] = unique++;
    }
  }
  // Copy geometry metadata without cloning every source attribute array just to discard it immediately.
  const kind = geometry.constructor as new () => Geometry;
  const result = new kind();
  result.name = geometry.name;
  result.type = geometry.type;
  result.parameters = { ...geometry.parameters };
  for (const [name, list] of Object.entries(geometry.morphAttributes)) {
    result.morphAttributes[name] = list.map((attribute) => attribute.clone());
  }
  result.groups = geometry.groups.map((group) => ({ ...group }));
  result.boundingBox = geometry.boundingBox ? geometry.boundingBox.clone() : null;
  result.boundingSphere = geometry.boundingSphere ? geometry.boundingSphere.clone() : null;
  result.drawRange.start = geometry.drawRange.start;
  result.drawRange.count = geometry.drawRange.count;
  result.userData = geometry.userData;
  for (let a = 0; a < attrCount; a++) {
    result.setAttribute(entries[a][0], remapped(attrs[a], sources, unique));
  }
  return result.setIndex(new Attribute(welded, 1));
}

/** `attribute` read at each of `indices` in turn: a plain attribute of the same kind and normalization. */
function laidOut(attribute: Attribute, indices: TypedArray): Attribute {
  const size = attribute.itemSize;
  const src = attribute.array;
  const count = indices.length;
  const array = sameKind(src, count * size);
  if (size === 3) {
    for (let i = 0; i < count; i++) {
      const s = indices[i] * 3, d = i * 3;
      array[d] = src[s]; array[d + 1] = src[s + 1]; array[d + 2] = src[s + 2];
    }
  } else if (size === 2) {
    for (let i = 0; i < count; i++) {
      const s = indices[i] * 2, d = i * 2;
      array[d] = src[s]; array[d + 1] = src[s + 1];
    }
  } else {
    for (let i = 0; i < count; i++) {
      const s = indices[i] * size, d = i * size;
      for (let j = 0; j < size; j++) array[d + j] = src[s + j];
    }
  }
  return new Attribute(array, size, attribute.normalized);
}

/**
 * `geometry` laid out a vertex a corner, no index: each triangle's vertices its own (its groups kept). Unindexed
 * already, it's given back as it is. Follows three's `BufferGeometry.toNonIndexed` (three.js, MIT, 0.187.0).
 */
export function unindexed(geometry: Geometry): Geometry {
  if (geometry.index === null) return geometry;
  const indices = geometry.index.array;
  const result = new Geometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    result.setAttribute(name, laidOut(attribute, indices));
  }
  for (const group of geometry.groups) result.addGroup(group.start, group.count, group.materialIndex);
  return result;
}


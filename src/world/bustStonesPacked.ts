// The Marble Bust's stone parts as its worker sends them (bustStone.worker.ts, bustAhead.ts): each
// geometry's arrays, moved, not copied, and made a geometry again on the page.
import { Attribute, Geometry } from '../engine/api/index.ts';

/** A geometry's arrays, as a worker sends them. */
export interface PackedStone {
  attributes: Record<string, { array: Float32Array; itemSize: number; normalized: boolean }>;
  index: Uint16Array | Uint32Array | null;
  groups: { start: number; count: number; materialIndex?: number }[];
}

/** `stones` packed to be sent, and the buffers to move. */
export function packStones(stones: Geometry[]): { packed: PackedStone[]; buffers: ArrayBuffer[] } {
  const buffers: ArrayBuffer[] = [];
  const packed = stones.map((geo): PackedStone => {
    const attributes: PackedStone['attributes'] = {};
    for (const [name, attribute] of Object.entries(geo.attributes) as [string, Attribute][]) {
      const array = attribute.array as Float32Array;
      attributes[name] = { array, itemSize: attribute.itemSize, normalized: attribute.normalized };
      buffers.push(array.buffer as ArrayBuffer);
    }
    const index = geo.index ? geo.index.array as Uint16Array | Uint32Array : null;
    if (index) buffers.push(index.buffer as ArrayBuffer);
    return { attributes, index, groups: geo.groups.map((group) => ({ ...group })) };
  });
  // (a part made from another's arrays shares them: each buffer moved once)
  return { packed, buffers: [...new Set(buffers)] };
}

/** A packed stone made a geometry again. */
export function unpackStone(packed: PackedStone): Geometry {
  const geo = new Geometry();
  for (const [name, attribute] of Object.entries(packed.attributes)) {
    geo.setAttribute(name, new Attribute(attribute.array, attribute.itemSize, attribute.normalized));
  }
  if (packed.index) geo.setIndex(new Attribute(packed.index, 1));
  for (const group of packed.groups) geo.addGroup(group.start, group.count, group.materialIndex);
  return geo;
}

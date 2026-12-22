// A sculpted piece's geometry as plain arrays, to cross from the worker that made it to the page (form/sculpts.ts).
import { Attribute, Geometry, mergeVertices } from '../../../engine/api/index.ts';

/** a piece as its worker hands it over: its attributes and index */
export interface PackedPiece {
  attributes: Record<string, { array: Float32Array; itemSize: number }>;
  index: Uint32Array | null;
}
/** a kind's pieces, by name */
export type PackedPieces = Record<string, PackedPiece>;

/** `made` packed, its triangles sharing the corners they have alike (`Sculpt.shareCorners`), each buffer it holds added
 *  to `buffers` (what a message may hand over whole). */
export function packed(made: Geometry, buffers: Set<ArrayBuffer>): PackedPiece {
  const geometry = made.index ? made : mergeVertices(made);
  const attributes: PackedPiece['attributes'] = {};
  for (const [name, value] of Object.entries(geometry.attributes)) {
    const { array, itemSize } = value as Attribute;
    attributes[name] = { array: array as Float32Array, itemSize };
    buffers.add(array.buffer as ArrayBuffer);
  }
  const index = geometry.index ? Uint32Array.from(geometry.index.array) : null;
  if (index) buffers.add(index.buffer);
  return { attributes, index };
}

/** A packed piece as a geometry again. */
export function unpacked({ attributes, index }: PackedPiece): Geometry {
  const geometry = new Geometry();
  for (const [name, { array, itemSize }] of Object.entries(attributes)) {
    geometry.setAttribute(name, new Attribute(array, itemSize));
  }
  if (index) geometry.setIndex(new Attribute(index, 1));
  return geometry;
}

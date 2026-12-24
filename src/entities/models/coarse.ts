// A geometry made coarse to be drawn from far off (the village's animals, world/beasts/bodies.ts): its points gathered
// in a grid of cells, each cell's drawn as one of them, and only the triangles that still span three cells kept.
import { Attribute, Geometry } from '../../engine/api/index.ts';

/** `geometry` with its points gathered in cells `cell` across (m); null where nothing of it is as big as a cell. Points
 *  facing away from each other keep apart, or a cloth's two sides would close on each other. */
export function coarsened(geometry: Geometry, cell: number): Geometry | null {
  const { position, normal } = geometry.attributes, index = geometry.index;
  const cells = new Map<string, number>(), kept: number[] = [], cellOf = new Uint32Array(position.count);
  const side = (n: number): number => (n > 0.35 ? 2 : n < -0.35 ? 0 : 1);
  for (let v = 0; v < position.count; v++) {
    const facing = normal ? side(normal.getX(v)) * 9 + side(normal.getY(v)) * 3 + side(normal.getZ(v)) : 0;
    const key = `${Math.round(position.getX(v) / cell)},${Math.round(position.getY(v) / cell)},${Math.round(position.getZ(v) / cell)},${facing}`;
    let at = cells.get(key);
    if (at === undefined) {
      at = kept.length;
      cells.set(key, at);
      kept.push(v);
    }
    cellOf[v] = at;
  }
  const corners: number[] = [], laid = new Set<string>(), count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => cellOf[index ? index.getX(i + k) : i + k]);
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((p, q) => p - q).join();
    if (laid.has(key)) continue;
    laid.add(key);
    corners.push(a, b, c);
  }
  if (!corners.length) return null;
  const out = new Geometry();
  for (const [name, from] of Object.entries(geometry.attributes)) {
    const source = from as Attribute, size = source.itemSize;
    const Kind = source.array.constructor as new (length: number) => Float32Array;
    const into = new Kind(kept.length * size);
    kept.forEach((v, k) => { for (let c = 0; c < size; c++) into[k * size + c] = source.array[v * size + c]; });
    out.setAttribute(name, new Attribute(into, size, source.normalized));
  }
  out.setIndex(new Attribute(kept.length > 65535 ? new Uint32Array(corners) : new Uint16Array(corners), 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

// One big still geometry cut into cells on the ground, each a geometry of its own, so the engine culls it cell by
// cell: it culls a mesh by the sphere round it, and one as wide as its place (a cavern's roof) is never out of view.
import { Attribute, Geometry } from '../engine/api/index.ts';

/** `geometry` (no index: every triangle its own three vertices) cut by the cell of a grid `size` m square each
 *  triangle's middle stands over: its attributes copied out, a geometry a cell that has any. */
export function cutInCells(geometry: Geometry, size: number): Geometry[] {
  if (geometry.index) throw new Error('cutInCells: an indexed geometry');
  const position = geometry.attributes.position;
  const cells = new Map<string, number[]>();
  for (let first = 0; first < position.count; first += 3) {
    const middle = (read: (at: number) => number): number => (read(first) + read(first + 1) + read(first + 2)) / 3;
    const x = middle((at) => position.getX(at)), z = middle((at) => position.getZ(at));
    const key = `${Math.floor(x / size)},${Math.floor(z / size)}`;
    const cell = cells.get(key);
    if (cell) cell.push(first);
    else cells.set(key, [first]);
  }
  return [...cells.values()].map((firsts) => {
    const cut = new Geometry();
    for (const [name, { array, itemSize, normalized }] of Object.entries(geometry.attributes)) {
      const each = itemSize * 3, own = array.slice(0, firsts.length * each);
      firsts.forEach((first, at) => own.set(array.subarray(first * itemSize, first * itemSize + each), at * each));
      cut.setAttribute(name, new Attribute(own, itemSize, normalized));
    }
    return cut;
  });
}

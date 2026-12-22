// A net without what's sealed inside it: strands wound over a core leave hollows between them, and the surface of each
// is meshed as the outside is. No one sees them, and they take triangles from the skin. (In the Barkhide Hulk's trunk
// they were 872 of its 3,400.)
import type { Net } from '../surfaceNets';

/** `net` but its sealed hollows: every closed piece of its surface that faces inward. */
export function withoutHollows(net: Net): Net {
  const { positions, index } = net;
  const pieceOf = pieces(index, positions.length / 3);
  const volume = new Map<number, number>();
  for (let k = 0; k < index.length; k += 3) {
    const piece = pieceOf(index[k]);
    volume.set(piece, (volume.get(piece) ?? 0) + under(positions, index[k], index[k + 1], index[k + 2]));
  }
  if (volume.size < 2) return net;
  const open = openPieces(index, pieceOf);
  const kept = (k: number): boolean => {
    const piece = pieceOf(index[k - (k % 3)]);
    return open.has(piece) || volume.get(piece)! > 0;
  };
  return { ...net, index: index.filter((_, k) => kept(k)) };
}

/** `net` with every triangle wound to the side its corners' normals look to: a net simplified leaves a few folded over,
 *  and from outside each was a hole, or black where its material draws both sides. */
export function facingOut(net: Net): Net {
  const { positions, normals } = net;
  const index = net.index.slice();
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
    const [ux, uy, uz] = [0, 1, 2].map((axis) => positions[b + axis] - positions[a + axis]);
    const [vx, vy, vz] = [0, 1, 2].map((axis) => positions[c + axis] - positions[a + axis]);
    const [nx, ny, nz] = [0, 1, 2].map((axis) => normals[a + axis] + normals[b + axis] + normals[c + axis]);
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) continue;
    [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
  }
  return { ...net, index };
}

/** The piece of the surface each vertex is part of, by one of its vertices. */
function pieces(index: Uint32Array, vertices: number): (vertex: number) => number {
  const parent = Uint32Array.from({ length: vertices }, (_, i) => i);
  const top = (vertex: number): number => {
    let at = vertex;
    while (parent[at] !== at) at = parent[at] = parent[parent[at]];
    return at;
  };
  for (let k = 0; k < index.length; k += 3) {
    parent[top(index[k])] = top(index[k + 1]);
    parent[top(index[k + 1])] = top(index[k + 2]);
  }
  return top;
}

/** Six times the volume between a triangle and the origin, negative where it faces the origin. */
function under(at: Float32Array, a: number, b: number, c: number): number {
  const [ax, ay, az] = [at[a * 3], at[a * 3 + 1], at[a * 3 + 2]];
  const [bx, by, bz] = [at[b * 3], at[b * 3 + 1], at[b * 3 + 2]];
  const [cx, cy, cz] = [at[c * 3], at[c * 3 + 1], at[c * 3 + 2]];
  return ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
}

/** The pieces with an open edge (the box's cut), whose volume says nothing. */
function openPieces(index: Uint32Array, pieceOf: (vertex: number) => number): Set<number> {
  const span = index.reduce((most, vertex) => Math.max(most, vertex), 0) + 1;
  const sides = new Set<number>();
  for (let k = 0; k < index.length; k += 3) {
    for (let e = 0; e < 3; e++) sides.add(index[k + e] * span + index[k + ((e + 1) % 3)]);
  }
  const open = new Set<number>();
  for (const side of sides) {
    const from = Math.floor(side / span);
    const to = side - from * span;
    if (!sides.has(to * span + from)) open.add(pieceOf(from));
  }
  return open;
}

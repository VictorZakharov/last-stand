// Chipped rock's edges (form/plates.ts's `facetsOf`): a net shaded smooth draws every ridge between two facets round,
// and a giant of rock reads as one of clay. Here each face takes its normals from the faces round it that lie nearly as
// it does, so a ridge is an edge and a facet stays one soft plane.
import { Attribute, Geometry } from '../../../engine/api/index.ts';

/** `geometry` with an edge wherever two of its faces meet by more than `angle` (rad). */
export function creased(geometry: Geometry, angle: number): Geometry {
  const index = geometry.index!.array;
  const positions = geometry.attributes.position.array;
  const faces = index.length / 3;
  const vertices = positions.length / 3;
  /** each face's normal, as long as twice its area */
  const across = new Float32Array(faces * 3);
  const round: number[][] = Array.from({ length: vertices }, () => []);
  for (let face = 0; face < faces; face++) {
    const [a, b, c] = [0, 1, 2].map((corner) => index[face * 3 + corner] * 3);
    const [ux, uy, uz] = [0, 1, 2].map((axis) => positions[b + axis] - positions[a + axis]);
    const [vx, vy, vz] = [0, 1, 2].map((axis) => positions[c + axis] - positions[a + axis]);
    across.set([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], face * 3);
    for (let corner = 0; corner < 3; corner++) round[index[face * 3 + corner]].push(face);
  }
  const least = Math.cos(angle);
  const long = (face: number): number => Math.hypot(across[face * 3], across[face * 3 + 1], across[face * 3 + 2]) || 1e-12;
  const from: number[] = [];
  const normals: number[] = [];
  const corners = new Uint32Array(index.length);
  const made = new Map<string, number>();
  for (let at = 0; at < index.length; at++) {
    const face = Math.floor(at / 3);
    const vertex = index[at];
    const sum = [0, 0, 0];
    for (const other of round[vertex]) {
      const dot = [0, 1, 2].reduce((total, axis) => total + across[face * 3 + axis] * across[other * 3 + axis], 0);
      if (dot < least * long(face) * long(other)) continue;
      for (let axis = 0; axis < 3; axis++) sum[axis] += across[other * 3 + axis];
    }
    const size = Math.hypot(...sum) || 1e-12;
    const normal = sum.map((share) => share / size);
    const key = `${vertex},${normal.map((share) => Math.round(share * 200)).join()}`;
    let corner = made.get(key);
    if (corner === undefined) {
      made.set(key, corner = from.length);
      from.push(vertex);
      normals.push(...normal);
    }
    corners[at] = corner;
  }
  const edged = new Geometry();
  for (const [name, { array, itemSize }] of Object.entries(geometry.attributes)) {
    const values = new Float32Array(from.length * itemSize);
    from.forEach((vertex, to) => {
      for (let item = 0; item < itemSize; item++) values[to * itemSize + item] = array[vertex * itemSize + item];
    });
    edged.setAttribute(name, new Attribute(values, itemSize));
  }
  edged.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  edged.setIndex(new Attribute(corners, 1));
  return edged;
}

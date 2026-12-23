// What is wrong with a sculpted piece whatever it looks like: a number in it that isn't one (its triangles are never
// drawn, and nothing says why), and faces wound against their own normals (drawn from their inside alone).
import type { PackedPiece } from '../../src/entities/models/form/packed';

/** the share of a piece's faces wound the wrong way that is a fault, not a sliver's noise */
const MOST_TURNED = 0.04;

/** The faults of `piece`, each in words; none, an empty list. */
export function faultsOf({ attributes, index }: PackedPiece): string[] {
  const faults = Object.entries(attributes)
    .filter(([, { array }]) => array.some((value) => !Number.isFinite(value)))
    .map(([name]) => `NaN in its ${name}`);
  if (faults.length || !index || !attributes.normal) return faults;
  const turned = turnedShare(index, attributes.position.array, attributes.normal.array);
  if (turned > MOST_TURNED) faults.push(`${Math.round(turned * 100)}% of its faces wound against their normals`);
  return faults;
}

/** The share of the triangles whose own normal points away from their corners'. */
function turnedShare(index: Uint32Array, positions: Float32Array, normals: Float32Array): number {
  let turned = 0;
  for (let corner = 0; corner < index.length; corner += 3) {
    const [a, b, c] = [index[corner] * 3, index[corner + 1] * 3, index[corner + 2] * 3];
    const edge = (from: number, to: number): number[] => [0, 1, 2].map((k) => positions[to + k] - positions[from + k]);
    const [one, other] = [edge(a, b), edge(a, c)];
    const face = [
      one[1] * other[2] - one[2] * other[1],
      one[2] * other[0] - one[0] * other[2],
      one[0] * other[1] - one[1] * other[0],
    ];
    const along = [0, 1, 2].reduce((sum, k) => sum + face[k] * (normals[a + k] + normals[b + k] + normals[c + k]), 0);
    if (along < 0) turned++;
  }
  return turned / (index.length / 3);
}

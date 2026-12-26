// A large mesh in several, so each is handed to the engine in a frame of its own: his hairs up close are some 300,000
// points. Runs in the grower's worker: no page, no engine.
import type { PartMesh } from './growing';

/** the most points a piece holds */
const MOST_POINTS = 60000;

/** The triangles of `whole` at `corners` (their points' numbers) as a mesh of their own, its points `points` of them. */
function pieceOf(whole: PartMesh, points: Uint32Array, indices: Uint32Array): PartMesh {
  const picked = (from: Float32Array, wide: number): Float32Array => {
    const into = new Float32Array(wide * points.length);
    points.forEach((point, at) => {
      for (let part = 0; part < wide; part++) into[wide * at + part] = from[wide * point + part];
    });
    return into;
  };
  return {
    positions: picked(whole.positions, 3), normals: picked(whole.normals, 3), colors: picked(whole.colors, 4),
    uv: picked(whole.uv, 2), indices,
  };
}

/** `whole` as meshes of at most `MOST_POINTS` points, its triangles in their order: itself where it has no more. */
export function pieces(whole: PartMesh): PartMesh[] {
  const count = whole.positions.length / 3;
  if (count <= MOST_POINTS) return [whole];
  const made: PartMesh[] = [], place = new Uint32Array(count), into = new Int32Array(count).fill(-1);
  const points = new Uint32Array(MOST_POINTS);
  let held = 0, first = 0;
  const renamed = new Uint32Array(whole.indices.length);
  const close = (end: number): void => {
    made.push(pieceOf(whole, points.slice(0, held), renamed.slice(first, end)));
    first = end;
    held = 0;
  };
  for (let corner = 0; corner < whole.indices.length; corner += 3) {
    // (a triangle brings three new points at most)
    if (held + 3 > MOST_POINTS) close(corner);
    for (let at = corner; at < corner + 3; at++) {
      const point = whole.indices[at];
      if (into[point] !== made.length) {
        into[point] = made.length;
        place[point] = held;
        points[held++] = point;
      }
      renamed[at] = place[point];
    }
  }
  close(whole.indices.length);
  return made;
}
